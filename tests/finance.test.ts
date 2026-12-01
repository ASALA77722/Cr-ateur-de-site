import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateRecordedBalanceCents } from '../server/services/financeService.ts';

test('recorded balance subtracts full recorded refunds and manually entered expense cents', () => {
  assert.equal(calculateRecordedBalanceCents(100, 20, 550), 7_450);
});

test('recorded balance remains negative when recorded costs exceed collected payments', () => {
  assert.equal(calculateRecordedBalanceCents(10, 0, 1_500), -500);
});
