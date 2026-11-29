import { getSiteSettings } from '../db/database';
import type { OrderRecord, QuoteRecord } from '../../shared/types';

export async function sendAdminNotification(params: {
  eventType: 'new_quote' | 'new_order' | 'test';
  reference: string;
  projectName: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  amount: number;
  summaryText: string;
}): Promise<{ webhookSent: boolean; emailSent: boolean; details: string }> {
  const settings = getSiteSettings();
  const webhookUrl =
    settings.notificationWebhookUrl?.trim() || process.env.NOTIFICATION_WEBHOOK_URL?.trim() || '';
  const resendKey = process.env.RESEND_API_KEY?.trim() || '';
  const targetEmail =
    settings.notificationEmailTo?.trim() || settings.contactEmail?.trim() || '';

  let webhookSent = false;
  let emailSent = false;
  const messages: string[] = [];

  const title =
    params.eventType === 'new_order'
      ? `Nouvelle commande validée : ${params.reference} (${params.amount} € HT)`
      : params.eventType === 'new_quote'
      ? `Nouvelle demande de devis : ${params.reference} (${params.amount} € HT)`
      : `Notification test — ${settings.brandName}`;

  const fullText = [
    `📌 ${title}`,
    `Projet : ${params.projectName}`,
    `Client : ${params.clientName} (${params.clientEmail}${params.clientPhone ? ` • ${params.clientPhone}` : ''})`,
    `Montant : ${params.amount} ${settings.currencySymbol} HT`,
    params.summaryText ? `Détails : ${params.summaryText}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  // 1. Webhook (ntfy.sh iPhone push / Discord / Slack / Make / Zapier)
  if (webhookUrl) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);

      if (webhookUrl.includes('ntfy.sh/')) {
        const res = await fetch(webhookUrl, {
          method: 'POST',
          headers: {
            Title: title.replace(/[^\x20-\x7EÀ-ÿ]/g, ''),
            Priority: 'high',
            Tags: params.eventType === 'new_order' ? 'white_check_mark' : 'memo',
          },
          body: fullText,
          signal: controller.signal,
        });
        webhookSent = res.ok;
      } else if (webhookUrl.includes('discord.com/api/webhooks')) {
        const res = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content: fullText }),
          signal: controller.signal,
        });
        webhookSent = res.ok;
      } else {
        const res = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: fullText,
            event: params.eventType,
            reference: params.reference,
            projectName: params.projectName,
            clientName: params.clientName,
            clientEmail: params.clientEmail,
            clientPhone: params.clientPhone,
            amount: params.amount,
          }),
          signal: controller.signal,
        });
        webhookSent = res.ok;
      }
      clearTimeout(timer);
      messages.push(webhookSent ? 'Webhook transmis.' : 'Échec HTTP du webhook.');
    } catch (err) {
      messages.push(
        `Webhook non joignable (${err instanceof Error ? err.message : 'réseau'}).`
      );
    }
  }

  // 2. Email via Resend API (if RESEND_API_KEY is configured)
  if (resendKey && targetEmail) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      const fromAddr = process.env.RESEND_FROM_EMAIL?.trim() || 'onboarding@resend.dev';

      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: `${settings.brandName} <${fromAddr}>`,
          to: [targetEmail],
          subject: title,
          text: fullText,
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      emailSent = res.ok;
      messages.push(emailSent ? 'E-mail envoyé.' : 'Refus API Resend.');
    } catch (err) {
      messages.push(`E-mail non transmis (${err instanceof Error ? err.message : 'réseau'}).`);
    }
  }

  if (!webhookUrl && !resendKey) {
    messages.push('Aucun canal externe configuré (enregistrement en base SQLite uniquement).');
  }

  return {
    webhookSent,
    emailSent,
    details: messages.join(' '),
  };
}

export function triggerQuoteNotification(
  quote: QuoteRecord,
  userFullName: string,
  userEmail: string,
  userPhone: string
): void {
  const cfg = quote.configSnapshot;
  const summary = `Type: ${cfg.siteType} | Design: ${cfg.designStyle} | ${cfg.pages.length} pages | ${cfg.features.length} modules${quote.desiredDeadline ? ` | Délai: ${quote.desiredDeadline}` : ''}${quote.clientMessage ? ` | Message: ${quote.clientMessage}` : ''}`;

  sendAdminNotification({
    eventType: 'new_quote',
    reference: quote.reference,
    projectName: quote.projectName,
    clientName: userFullName,
    clientEmail: userEmail,
    clientPhone: cfg.company.phone || userPhone,
    amount: quote.estimatedTotal,
    summaryText: summary,
  }).catch(() => {
    // Non-blocking background alert
  });
}

export function triggerOrderNotification(
  order: OrderRecord,
  userFullName: string,
  userEmail: string,
  userPhone: string
): void {
  sendAdminNotification({
    eventType: 'new_order',
    reference: order.reference,
    projectName: order.projectName,
    clientName: userFullName,
    clientEmail: userEmail,
    clientPhone: order.configSnapshot.company.phone || userPhone,
    amount: order.amount,
    summaryText: `Devis validé par le client — Projet prêt à démarrer.`,
  }).catch(() => {
    // Non-blocking background alert
  });
}
