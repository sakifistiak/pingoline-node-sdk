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
  /** For platforms calling for many shops: the shop name spoken on the call. */
  shop_name?: string;
  language?: OrderCallLanguage;
  number?: string;
  callback_url?: string;
  send_sms?: boolean;
  sms_message?: string;
  metadata?: Record<string, unknown>;
}

export interface OrderCall {
  id: string;
  order_id: string;
  phone: string;
  customer_name: string | null;
  amount: string | null;
  currency: string;
  items: Array<{ name: string; quantity: number }>;
  shop_name: string | null;
  metadata: Record<string, unknown>;
  status:
    | 'queued'
    | 'calling'
    | 'retrying'
    | 'confirmed'
    | 'cancelled'
    | 'agent'
    | 'no_response'
    | 'unreached'
    | 'failed';
  digit: string | null;
  attempts: number;
  max_attempts: number;
  last_result: string | null;
  next_attempt_at: string | null;
  completed_at: string | null;
  created_at: string | null;
  test: boolean;
}

export interface ListOrderCallsParams {
  order_id?: string;
  status?: string;
  /** Filter by metadata key/value pairs (serialized as metadata[key]=value). */
  metadata?: Record<string, string | number>;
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
  /** The agent's extension (e.g. '101'): it rings first. */
  extension: string;
  /** Number to call. Spaces, dashes and +880 are fine. */
  phone: string;
  /** Optional: your own id (order, lead, ticket). A-Z a-z 0-9 _ -, max 64. Comes back in getCalls() as `reference`. */
  reference?: string;
}

export interface OriginateCallResult {
  status: 'ringing_extension';
  extension: string;
  phone: string;
  reference: string | null;
}

export interface ListCallsParams {
  from?: string;
  to?: string;
  phone?: string;
  extension?: string;
  direction?: 'inbound' | 'outbound' | 'internal';
  disposition?: 'ANSWERED' | 'NO ANSWER' | 'UNAVAILABLE' | 'BUSY' | 'FAILED';
  /** click_to_call, crm, api, woocommerce, broadcast, manual… */
  source?: string;
  reference?: string;
  per_page?: number;
  page?: number;
}

export interface CrmCallsParams extends Omit<ListCallsParams, 'extension'> {
  /** Comma-separated extension numbers. */
  extensions?: string;
  /** ISO-8601: only calls changed after this, in change order (sync cursor). */
  updated_since?: string;
}

export interface WebhookEventPayload {
  event?: string;
  data?: Partial<OrderCall> & Record<string, unknown>;
  sent_at?: string;
  order_id?: string;
  phone?: string;
  status?: string;
  digit?: string | null;
  shop_name?: string | null;
  metadata?: Record<string, unknown>;
  /** @deprecated Legacy flat-payload field. Use `data.digit` instead. */
  dtmf_result?: string;
  /** @deprecated The server never sends a duration. */
  duration_seconds?: number;
  [key: string]: unknown;
}
