import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const testDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-vecteur-stripe-test-'));
process.env.DATA_DIR = testDataDir;
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_unit_test_secret';

const [{ verifyStripeWebhookSignature }, { db }] = await Promise.all([
  import('../server/services/stripeService.ts'),
  import('../server/db/database.ts'),
]);
const body = Buffer.from(JSON.stringify({ type: 'checkout.session.completed', data: { object: { id: 'cs_test' } } }));

function signature(timestamp: number, payload = body): string {
  return crypto.createHmac('sha256', process.env.STRIPE_WEBHOOK_SECRET!)
    .update(`${timestamp}.${payload.toString('utf8')}`)
    .digest('hex');
}

test('accepts a valid Stripe signature and any matching v1 during key rotation', () => {
  const timestamp = Math.floor(Date.now() / 1000);
  const expected = signature(timestamp);
  const event = verifyStripeWebhookSignature(body, `t=${timestamp},v1=${'0'.repeat(64)},v1=${expected}`);
  assert.equal(event.type, 'checkout.session.completed');
});

test('rejects a correctly signed event outside the five-minute replay window', () => {
  const timestamp = Math.floor(Date.now() / 1000) - 301;
  assert.throws(() => verifyStripeWebhookSignature(body, `t=${timestamp},v1=${signature(timestamp)}`), /expirée/);
});

test('rejects an invalid signature and malformed signature header', () => {
  const timestamp = Math.floor(Date.now() / 1000);
  assert.throws(() => verifyStripeWebhookSignature(body, `t=${timestamp},v1=${'0'.repeat(64)}`), /invalide/);
  assert.throws(() => verifyStripeWebhookSignature(body, 'not-a-signature'), /invalide/);
});

after(() => {
  db.close();
  fs.rmSync(testDataDir, { recursive: true, force: true });
});
