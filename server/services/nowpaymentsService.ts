import { getSiteSettings } from '../db/database';

export function getNowPaymentsApiKey(): string {
  const envKey = process.env.NOWPAYMENTS_API_KEY?.trim();
  if (envKey) return envKey;
  const settings = getSiteSettings();
  return (settings.nowpaymentsApiKey || '').trim();
}

export function isNowPaymentsConfigured(): boolean {
  return Boolean(getNowPaymentsApiKey());
}

export async function createNowPaymentsInvoice(params: {
  orderReference: string;
  projectName: string;
  amountEuros: number;
  successUrl: string;
  cancelUrl: string;
}): Promise<{ id: string; url: string }> {
  const apiKey = getNowPaymentsApiKey();
  if (!apiKey) {
    throw new Error('Clé API NOWPayments non configurée.');
  }

  const response = await fetch('https://api.nowpayments.io/v1/invoice', {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      price_amount: Math.max(1, Number(params.amountEuros.toFixed(2))),
      price_currency: 'eur',
      order_id: params.orderReference,
      order_description: `${params.orderReference} — ${params.projectName}`,
      success_url: params.successUrl,
      cancel_url: params.cancelUrl,
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      `Impossible de créer la facture NOWPayments (${response.status})${errText ? ` : ${errText}` : ''}`
    );
  }

  const data = (await response.json()) as { id?: string | number; invoice_url?: string };
  if (!data.invoice_url) {
    throw new Error('NOWPayments n’a pas retourné d’URL de paiement.');
  }

  return {
    id: String(data.id || params.orderReference),
    url: data.invoice_url,
  };
}
