import crypto from 'node:crypto';
import { getSiteSettings } from '../db/database';

export interface StripeConfigurationStatus {
  configured: boolean;
  publishableKey: string | null;
  webhookConfigured: boolean;
  mode: 'live' | 'test' | 'unconfigured';
}

function resolveStripeSecretKey(): string {
  const envKey = process.env.STRIPE_SECRET_KEY?.replace(/\\/g, '').trim();
  if (envKey) return envKey;
  const settings = getSiteSettings();
  return (settings.stripeSecretKey || '').replace(/\\/g, '').trim();
}

export function getStripeStatus(): StripeConfigurationStatus {
  const secretKey = resolveStripeSecretKey();
  const publishableKey = process.env.STRIPE_PUBLISHABLE_KEY?.trim() || '';
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim() || '';

  const configured = Boolean(
    secretKey &&
      (secretKey.startsWith('sk_live_') || secretKey.startsWith('sk_test_') || secretKey.startsWith('rk_'))
  );

  let mode: 'live' | 'test' | 'unconfigured' = 'unconfigured';
  if (configured) {
    mode = secretKey.includes('_live_') ? 'live' : 'test';
  }

  return {
    configured,
    publishableKey: publishableKey || null,
    webhookConfigured: Boolean(webhookSecret && webhookSecret.startsWith('whsec_')),
    mode,
  };
}

export async function createStripeCheckoutSession(params: {
  orderId: number;
  orderReference: string;
  projectName: string;
  amountEuros: number;
  customerEmail: string;
  successUrl: string;
  cancelUrl: string;
}): Promise<{ id: string; url: string }> {
  const secretKey = resolveStripeSecretKey();
  if (!secretKey) {
    throw new Error(
      'STRIPE_SECRET_KEY non configurée sur le serveur. Activez vos clés API Stripe dans votre environnement avant d’encaisser des paiements.'
    );
  }

  const unitAmountCents = Math.round(params.amountEuros * 100);
  if (unitAmountCents <= 0) {
    throw new Error('Le montant de la commande doit être strictement positif.');
  }

  const body = new URLSearchParams();
  body.set('mode', 'payment');
  body.set('customer_email', params.customerEmail);
  body.set('client_reference_id', String(params.orderId));
  body.set('success_url', params.successUrl);
  body.set('cancel_url', params.cancelUrl);
  body.set('metadata[order_id]', String(params.orderId));
  body.set('metadata[order_reference]', params.orderReference);
  body.set('line_items[0][quantity]', '1');
  body.set('line_items[0][price_data][currency]', 'eur');
  body.set('line_items[0][price_data][unit_amount]', String(unitAmountCents));
  body.set(
    'line_items[0][price_data][product_data][name]',
    `Création de site Internet — ${params.projectName} (${params.orderReference})`
  );

  const response = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });

  const payload = (await response.json()) as { id?: string; url?: string; error?: { message?: string } };
  if (!response.ok || !payload.id || !payload.url) {
    throw new Error(payload.error?.message || 'Erreur lors de la création de la session Stripe Checkout.');
  }

  return { id: payload.id, url: payload.url };
}

export async function fetchStripeSessionPaymentStatus(
  sessionId: string
): Promise<{ paid: boolean; orderId?: number }> {
  const secretKey = resolveStripeSecretKey();
  const cleanId = (sessionId || '').trim();
  if (!secretKey || !cleanId) {
    return { paid: false };
  }

  const response = await fetch(
    `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(cleanId)}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${secretKey}`,
      },
    }
  );

  if (!response.ok) {
    return { paid: false };
  }

  const data = (await response.json()) as {
    payment_status?: string;
    client_reference_id?: string;
    metadata?: { order_id?: string };
  };

  const rawOrderId = data.metadata?.order_id || data.client_reference_id;
  return {
    paid: data.payment_status === 'paid',
    orderId: rawOrderId ? Number(rawOrderId) : undefined,
  };
}

export function verifyStripeWebhookSignature(
  rawBody: Buffer,
  signatureHeader: string | undefined
): Record<string, unknown> {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!webhookSecret) {
    throw new Error('STRIPE_WEBHOOK_SECRET non configuré.');
  }
  if (!signatureHeader) {
    throw new Error('En-tête Stripe-Signature manquant.');
  }

  const values = new Map<string, string[]>();
  for (const part of signatureHeader.split(',')) {
    const separator = part.indexOf('=');
    if (separator < 1) continue;
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    values.set(key, [...(values.get(key) || []), value]);
  }
  const timestamp = values.get('t')?.[0];
  const signatures = values.get('v1') || [];
  const timestampSeconds = Number(timestamp);
  if (!timestamp || !Number.isSafeInteger(timestampSeconds) || signatures.length === 0) {
    throw new Error('Format Stripe-Signature invalide.');
  }
  // Stripe signs the timestamp into the payload; reject stale signatures to limit replay.
  if (Math.abs(Math.floor(Date.now() / 1000) - timestampSeconds) > 300) {
    throw new Error('Signature webhook Stripe expirée.');
  }

  const signedPayload = `${timestamp}.${rawBody.toString('utf8')}`;
  const expectedSig = crypto
    .createHmac('sha256', webhookSecret)
    .update(signedPayload, 'utf8')
    .digest();
  const signatureValid = signatures.some((signature) => {
    if (!/^[a-f0-9]{64}$/i.test(signature)) return false;
    const sigBuf = Buffer.from(signature, 'hex');
    return sigBuf.length === expectedSig.length && crypto.timingSafeEqual(sigBuf, expectedSig);
  });
  if (!signatureValid) throw new Error('Signature webhook Stripe invalide.');

  return JSON.parse(rawBody.toString('utf8')) as Record<string, unknown>;
}
