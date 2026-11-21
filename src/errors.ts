export class PingoLineError extends Error {
  public readonly status: number;
  public readonly code?: string;
  public readonly details?: unknown;

  constructor(message: string, status: number = 0, code?: string, details?: unknown) {
    super(message);
    this.name = 'PingoLineError';
    this.status = status;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class AuthenticationError extends PingoLineError {
  constructor(message: string = 'Invalid or expired API token', details?: unknown) {
    super(message, 401, 'unauthenticated', details);
    this.name = 'AuthenticationError';
  }
}

export class ValidationError extends PingoLineError {
  constructor(message: string = 'Validation failed', details?: unknown) {
    super(message, 422, 'validation_failed', details);
    this.name = 'ValidationError';
  }
}

export class QuotaExceededError extends PingoLineError {
  constructor(message: string = 'API rate limit or account quota exceeded', details?: unknown) {
    super(message, 429, 'quota_exceeded', details);
    this.name = 'QuotaExceededError';
  }
}

export class WebhookVerificationError extends PingoLineError {
  constructor(message: string = 'Webhook signature verification failed') {
    super(message, 403, 'invalid_signature');
    this.name = 'WebhookVerificationError';
  }
}
