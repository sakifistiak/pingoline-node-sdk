export interface PingoLineOptions {
  apiKey: string;
  apiUrl?: string;
  webhookSecret?: string;
  timeout?: number;
}

export type OrderCallLanguage = 'bn' | 'en';

export interface CreateOrderCallParams {
  phone: string;
  order_id: string | number;
  customer_name?: string;
  amount?: number;
  currency?: string;
  /** What was ordered: with the dynamic voice on, the call says the product names. */
  items?: Array<{ name: string; quantity?: number }>;
  language?: OrderCallLanguage;
  number?: string;
  callback_url?: string;
  send_sms?: boolean;
  sms_message?: string;
  metadata?: Record<string, unknown>;
}

export interface OrderCall {
  id: string;
  public_id: string;
  order_id: string;
  phone: string;
  customer_name: string | null;
  amount: number | null;
  currency: string;
  items?: Array<{ name: string; quantity: number }>;
  status: 'queued' | 'calling' | 'retrying' | 'confirmed' | 'cancelled' | 'no_answer' | 'failed';
  dtmf_result: string | null;
  attempts: number;
  duration_seconds: number;
  created_at: string;
  updated_at: string;
}

export interface ListOrderCallsParams {
  order_id?: string;
  status?: string;
  per_page?: number;
  page?: number;
}

export interface SendSmsParams {
  phone: string;
  message: string;
  type?: 'otp' | 'order_confirmation' | 'transactional' | 'general' | 'alert';
}

export interface SendBulkSmsParams {
  recipients: string[] | string;
  message: string;
  type?: string;
}

export interface SmsSendResult {
  status: string;
  recipient: string;
  parts: number;
  cost: number;
  message_id: string | null;
  wallet_balance?: number;
}

export interface OriginateCallParams {
  extension: string;
  phone: string;
}

export interface WebhookEventPayload {
  event?: string;
  order_id?: string;
  phone?: string;
  status?: string;
  dtmf_result?: string;
  duration_seconds?: number;
  [key: string]: unknown;
}
