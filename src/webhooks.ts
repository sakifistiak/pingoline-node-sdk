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

  public isConfirmed(): boolean {
    return this.payload.status === 'confirmed' || this.payload.dtmf_result === 'confirmed';
  }

  public isCancelled(): boolean {
    return this.payload.status === 'cancelled' || this.payload.dtmf_result === 'cancelled';
  }

  public getOrderId(): string | undefined {
    return this.payload.order_id;
  }

  public getPhone(): string | undefined {
    return this.payload.phone;
  }

  public getStatus(): string | undefined {
    return this.payload.status;
  }

  public getDtmfResult(): string | undefined {
    return this.payload.dtmf_result;
  }

  public getDuration(): number {
    return Number(this.payload.duration_seconds || 0);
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
