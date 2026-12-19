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

test('constructWebhookEvent parses real envelope payload and helper methods', () => {
  const secret = 'whsec_secret_test_123';
  const body = {
    event: 'order_call.completed',
    data: {
      id: '01J9X7K2M4N6P8Q0R2S4T6V8W0',
      order_id: 'seller42-5544',
      phone: '01700000000',
      shop_name: 'Rahman Fashion',
      metadata: { seller_id: 42 },
      status: 'confirmed',
      digit: '1',
      attempts: 1,
      max_attempts: 3,
      last_result: 'confirmed',
      next_attempt_at: null,
      completed_at: '2026-11-21T14:30:22+00:00',
      created_at: '2026-11-21T14:30:00+00:00',
      test: false,
    },
    sent_at: '2026-11-21T14:30:22+00:00',
  };
  const rawBody = JSON.stringify(body);
  const signature = createHmac('sha256', secret).update(rawBody).digest('hex');

  const event = constructWebhookEvent(rawBody, signature, secret, 'order_call.completed', 'del_8899');

  assert.equal(event.isOrderCallCompleted(), true);
  assert.equal(event.isConfirmed(), true);
  assert.equal(event.isCancelled(), false);
  assert.equal(event.getOrderId(), 'seller42-5544');
  assert.equal(event.getPhone(), '01700000000');
  assert.equal(event.getStatus(), 'confirmed');
  assert.equal(event.getDigit(), '1');
  assert.equal(event.getDtmfResult(), '1');
  assert.equal(event.getShopName(), 'Rahman Fashion');
  assert.equal(event.getMetadata().seller_id, 42);
  assert.deepEqual(event.getCall(), body.data);
  assert.equal(event.getDuration(), 0);
});

test('constructWebhookEvent falls back to legacy flat payload when data is missing', () => {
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
  assert.equal(event.getDigit(), null);
  assert.equal(event.getShopName(), null);
  assert.deepEqual(event.getMetadata(), {});
  assert.equal(event.getDuration(), 0);
});

test('constructWebhookEvent throws WebhookVerificationError on bad signature', () => {
  const secret = 'whsec_secret_test_123';
  const rawBody = JSON.stringify({ order_id: 'ORD-5544' });

  assert.throws(() => {
    constructWebhookEvent(rawBody, 'invalid_sig', secret);
  }, WebhookVerificationError);
});

test('originateCall posts the reference and crm errors keep their code', async () => {
  const { PingoLine, PingoLineError } = await import('../dist/index.js');
  const seen = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    seen.push({ url, init });
    if (url.endsWith('/crm/calls/originate')) {
      return new Response(JSON.stringify({ error: { code: 'call_already_started', message: 'busy' } }), { status: 409 });
    }
    return new Response(JSON.stringify({ data: { status: 'ringing_extension', extension: '101', phone: '017', reference: 'order-1' } }), { status: 202 });
  };

  try {
    const client = new PingoLine({ apiKey: 'k' });
    const res = await client.originateCall({ extension: '101', phone: '017', reference: 'order-1' });
    assert.equal(res.data.status, 'ringing_extension');
    assert.deepEqual(JSON.parse(seen[0].init.body), { extension: '101', phone: '017', reference: 'order-1' });

    await client.getCalls({ reference: 'order-1', page: undefined });
    assert.ok(seen[1].url.endsWith('/calls?reference=order-1'));

    await assert.rejects(client.crmOriginateCall({ extension: '101', phone: '017' }), (e) => e instanceof PingoLineError && e.status === 409 && e.code === 'call_already_started');
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('order calls support shop_name and metadata filters', async () => {
  const seen = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    seen.push({ url, init });
    return new Response(JSON.stringify({ data: [] }), { status: 200 });
  };

  try {
    const client = new PingoLine({ apiKey: 'k' });
    await client.createOrderCall({
      order_id: 'seller42-1001',
      phone: '01712345678',
      shop_name: 'Rahman Fashion',
      metadata: { seller_id: 42 },
    });
    assert.deepEqual(JSON.parse(seen[0].init.body), {
      order_id: 'seller42-1001',
      phone: '01712345678',
      shop_name: 'Rahman Fashion',
      metadata: { seller_id: 42 },
    });

    await client.listOrderCalls({ metadata: { seller_id: 42, region: 'dhaka' } });
    const parsedUrl = new URL(seen[1].url);
    assert.equal(parsedUrl.searchParams.get('metadata[seller_id]'), '42');
    assert.equal(parsedUrl.searchParams.get('metadata[region]'), 'dhaka');
  } finally {
    globalThis.fetch = realFetch;
  }
});
