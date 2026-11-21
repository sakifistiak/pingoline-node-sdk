import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import {
  PingoLine,
  WebhookEvent,
  verifyWebhookSignature,
  constructWebhookEvent,
  WebhookVerificationError,
} from '../dist/index.js';

test('verifyWebhookSignature validates correct signature', () => {
  const secret = 'whsec_secret_test_123';
  const payload = JSON.stringify({ order_id: 'ORD-101', status: 'confirmed' });
  const signature = 'sha256=' + createHmac('sha256', secret).update(payload).digest('hex');

  const isValid = verifyWebhookSignature(payload, signature, secret);
  assert.equal(isValid, true);
});

test('verifyWebhookSignature rejects invalid signature', () => {
  const secret = 'whsec_secret_test_123';
  const payload = JSON.stringify({ order_id: 'ORD-101', status: 'confirmed' });
  const fakeSignature = 'sha256=1111222233334444555566667777888899990000aaaabbbbccccddddeeeeffff';

  const isValid = verifyWebhookSignature(payload, fakeSignature, secret);
  assert.equal(isValid, false);
});

test('constructWebhookEvent parses valid event and helper methods', () => {
  const secret = 'whsec_secret_test_123';
  const body = {
    order_id: 'ORD-5544',
    phone: '01700000000',
    status: 'confirmed',
    dtmf_result: 'confirmed',
    duration_seconds: 18,
  };
  const rawBody = JSON.stringify(body);
  const signature = createHmac('sha256', secret).update(rawBody).digest('hex');

  const event = constructWebhookEvent(rawBody, signature, secret, 'order_call.completed', 'del_8899');

  assert.equal(event.isOrderCallCompleted(), true);
  assert.equal(event.isConfirmed(), true);
  assert.equal(event.isCancelled(), false);
  assert.equal(event.getOrderId(), 'ORD-5544');
  assert.equal(event.getPhone(), '01700000000');
  assert.equal(event.getDuration(), 18);
});

test('constructWebhookEvent throws WebhookVerificationError on bad signature', () => {
  const secret = 'whsec_secret_test_123';
  const rawBody = JSON.stringify({ order_id: 'ORD-5544' });

  assert.throws(() => {
    constructWebhookEvent(rawBody, 'invalid_sig', secret);
  }, WebhookVerificationError);
});
