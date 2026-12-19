import { createHmac, timingSafeEqual } from 'node:crypto';
import { WebhookVerificationError } from './errors.js';
import type { WebhookEventPayload } from './types.js';

export class WebhookEvent {
  public readonly event: string;
  public readonly deliveryId?: string;
  public readonly payload: WebhookEventPayload;
  public readonly rawBody: string;

  constructor(event: string, deliveryId: string | undefined, payload: WebhookEventPayload, rawBody: string) {
    this.event = event;
    this.deliveryId = deliveryId;
    this.payload = payload;
    this.rawBody = rawBody;
  }

  public isOrderCallCompleted(): boolean {
    return this.event === 'order_call.completed';
  }

  /**
   * Returns the order-call object from `payload.data`. Falls back to the
   * top-level payload only when `data` is missing (legacy flat payloads).
   */
  public getCall(): Record<string, unknown> {
    const data = this.payload.data;
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      return data;
    }
    return this.payload;
  }

  public isConfirmed(): boolean {
    const call = this.getCall();
    return call.status === 'confirmed' || call.dtmf_result === 'confirmed';
  }

  public isCancelled(): boolean {
    const call = this.getCall();
    return call.status === 'cancelled' || call.dtmf_result === 'cancelled';
  }

  public getOrderId(): string | undefined {
    const value = this.getCall().order_id;
    return typeof value === 'string' ? value : undefined;
  }

  public getPhone(): string | undefined {
    const value = this.getCall().phone;
    return typeof value === 'string' ? value : undefined;
  }

  /**
   * Get call status: queued, calling, retrying, confirmed, cancelled, agent,
   * no_response, unreached, or failed.
   */
  public getStatus(): string | undefined {
    const value = this.getCall().status;
    return typeof value === 'string' ? value : undefined;
  }

  /**
   * Get the DTMF digit pressed by the customer (e.g. '1', '2', '0').
   */
  public getDigit(): string | null {
    const value = this.getCall().digit;
    return typeof value === 'string' ? value : null;
  }

  /**
   * Get the per-call shop name, if one was sent for a multi-seller platform call.
   */
  public getShopName(): string | null {
    const value = this.getCall().shop_name;
    return typeof value === 'string' ? value : null;
  }

  /**
   * Get the call metadata object (empty object when none).
   */
  public getMetadata(): Record<string, unknown> {
    const value = this.getCall().metadata;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
    return {};
  }

  /**
   * @deprecated Use getDigit() instead. Returns the pressed digit.
   */
  public getDtmfResult(): string | null {
    return this.getDigit();
  }

  /**
   * @deprecated The server never sends a call duration; always returns 0.
   */
  public getDuration(): number {
    return 0;
  }
}

export function verifyWebhookSignature(payload: string | Buffer, signature: string, secret: string): boolean {
  if (!secret || !signature) {
    return false;
  }

  const rawPayload = typeof payload === 'string' ? payload : payload.toString('utf8');
  let cleanSignature = signature.trim();

  if (cleanSignature.startsWith('sha256=')) {
    cleanSignature = cleanSignature.slice(7);
  }

  const expected = createHmac('sha256', secret).update(rawPayload).digest('hex');

  const bufExpected = Buffer.from(expected, 'hex');
  const bufActual = Buffer.from(cleanSignature, 'hex');

  if (bufExpected.length !== bufActual.length) {
    return false;
  }

  return timingSafeEqual(bufExpected, bufActual);
}

export function constructWebhookEvent(
  rawBody: string | Buffer,
  signature: string,
  secret: string,
  eventHeader?: string,
  deliveryId?: string
): WebhookEvent {
  const isValid = verifyWebhookSignature(rawBody, signature, secret);

  if (!isValid) {
    throw new WebhookVerificationError('Invalid PingoLine webhook signature.');
  }

  const bodyStr = typeof rawBody === 'string' ? rawBody : rawBody.toString('utf8');
  const payload = JSON.parse(bodyStr) as WebhookEventPayload;
  const event = eventHeader || payload.event || 'order_call.completed';

  return new WebhookEvent(event, deliveryId, payload, bodyStr);
}
