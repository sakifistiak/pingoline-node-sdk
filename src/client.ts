import {
  AuthenticationError,
  PingoLineError,
  QuotaExceededError,
  ValidationError,
} from './errors.js';
import type {
  CreateOrderCallParams,
  ListOrderCallsParams,
  OriginateCallParams,
  PingoLineOptions,
  SendBulkSmsParams,
  SendSmsParams,
} from './types.js';
import { constructWebhookEvent, verifyWebhookSignature, WebhookEvent } from './webhooks.js';

export class PingoLine {
  private readonly apiKey: string;
  private readonly apiUrl: string;
  private readonly webhookSecret?: string;
  private readonly timeout: number;

  constructor(options: PingoLineOptions) {
    if (!options.apiKey) {
      throw new Error('PingoLine apiKey is required.');
    }

    this.apiKey = options.apiKey.trim();
    this.apiUrl = (options.apiUrl || 'https://pingoline.com/api/v1').replace(/\/+$/, '');
    this.webhookSecret = options.webhookSecret?.trim();
    this.timeout = options.timeout ?? 15000;
  }

  /*
  |--------------------------------------------------------------------------
  | Order Confirmation Calls API
  |--------------------------------------------------------------------------
  */

  public async createOrderCall(params: CreateOrderCallParams): Promise<{ data: any }> {
    return this.request('POST', '/order-calls', params);
  }

  public async getOrderCall(id: string): Promise<{ data: any }> {
    return this.request('GET', `/order-calls/${encodeURIComponent(id)}`);
  }

  public async listOrderCalls(params: ListOrderCallsParams = {}): Promise<{ data: any[]; meta?: any }> {
    const query = new URLSearchParams();
    if (params.order_id) query.set('order_id', params.order_id);
    if (params.status) query.set('status', params.status);
    if (params.per_page) query.set('per_page', String(params.per_page));
    if (params.page) query.set('page', String(params.page));

    const qs = query.toString();
    return this.request('GET', `/order-calls${qs ? `?${qs}` : ''}`);
  }

  /*
  |--------------------------------------------------------------------------
  | SMS Gateway API
  |--------------------------------------------------------------------------
  */

  public async sendSms(params: SendSmsParams): Promise<{ success: boolean; data?: any }> {
    return this.request('POST', '/sms/send', params);
  }

  public async sendBulkSms(params: SendBulkSmsParams): Promise<{ success: boolean; data?: any }> {
    return this.request('POST', '/sms/bulk', params);
  }

  public async getSmsBalance(): Promise<any> {
    return this.request('GET', '/sms/balance');
  }

  public async getSmsLogs(params: Record<string, any> = {}): Promise<any> {
    const query = new URLSearchParams(params as Record<string, string>);
    const qs = query.toString();
    return this.request('GET', `/sms/logs${qs ? `?${qs}` : ''}`);
  }

  /*
  |--------------------------------------------------------------------------
  | Telephony & Click-to-Call
  |--------------------------------------------------------------------------
  */

  public async originateCall(params: OriginateCallParams): Promise<{ data: any }> {
    return this.request('POST', '/calls/originate', params);
  }

  public async getCalls(params: Record<string, any> = {}): Promise<{ data: any[] }> {
    const query = new URLSearchParams(params as Record<string, string>);
    const qs = query.toString();
    return this.request('GET', `/calls${qs ? `?${qs}` : ''}`);
  }

  /*
  |--------------------------------------------------------------------------
  | Account & Diagnostics
  |--------------------------------------------------------------------------
  */

  public async getBalance(): Promise<{ data: any }> {
    return this.request('GET', '/balance');
  }

  public async ping(): Promise<any> {
    return this.request('GET', '/ping');
  }

  /*
  |--------------------------------------------------------------------------
  | Webhooks
  |--------------------------------------------------------------------------
  */

  public verifyWebhook(payload: string | Buffer, signature: string, secret?: string): boolean {
    const sec = secret || this.webhookSecret;
    if (!sec) {
      throw new Error('Webhook secret is required for signature verification.');
    }
    return verifyWebhookSignature(payload, signature, sec);
  }

  public constructEvent(
    rawBody: string | Buffer,
    signature: string,
    secret?: string,
    eventHeader?: string,
    deliveryId?: string
  ): WebhookEvent {
    const sec = secret || this.webhookSecret;
    if (!sec) {
      throw new Error('Webhook secret is required to construct event.');
    }
    return constructWebhookEvent(rawBody, signature, sec, eventHeader, deliveryId);
  }

  /*
  |--------------------------------------------------------------------------
  | HTTP Request Handler
  |--------------------------------------------------------------------------
  */

  private async request<T = any>(method: string, path: string, body?: any): Promise<T> {
    const url = `${this.apiUrl}${path}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeout);

    try {
      const headers: Record<string, string> = {
        'Accept': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
        'User-Agent': 'PingoLine-Node-SDK/1.0',
        'X-PingoLine-SDK': 'node',
      };

      if (body && ['POST', 'PUT', 'PATCH'].includes(method.toUpperCase())) {
        headers['Content-Type'] = 'application/json';
      }

      const response = await fetch(url, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      const json = await response.json().catch(() => ({}));

      if (!response.ok) {
        this.handleError(response.status, json);
      }

      return json as T;
    } finally {
      clearTimeout(timer);
    }
  }

  private handleError(status: number, data: any): never {
    const error = data?.error;
    const message = typeof error === 'object' ? error?.message : (error || `Request failed with HTTP status ${status}`);
    const code = typeof error === 'object' ? error?.code : undefined;

    if (status === 401) {
      throw new AuthenticationError(message, data);
    }
    if (status === 422) {
      throw new ValidationError(message, data);
    }
    if (status === 429) {
      throw new QuotaExceededError(message, data);
    }

    throw new PingoLineError(message, status, code, data);
  }
}
