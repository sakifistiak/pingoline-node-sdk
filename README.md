# Official PingoLine Node.js & TypeScript SDK

[![npm version](https://img.shields.io/npm/v/pingoline.svg?style=flat-square)](https://www.npmjs.com/package/pingoline)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](https://opensource.org/licenses/MIT)

Official Node.js / TypeScript SDK for [PingoLine](https://pingoline.com) — Bangladesh's premier Cloud PBX, Automated IVR Order Confirmation Calling, and SMS Gateway platform.

---

## Installation

Install via npm, pnpm, or yarn:

```bash
npm install pingoline
# or
pnpm add pingoline
# or
yarn add pingoline
```

---

## Quick Start

Initialize the PingoLine client:

```typescript
import { PingoLine } from 'pingoline';

const pingoline = new PingoLine({
  apiKey: process.env.PINGOLINE_API_KEY!,
  webhookSecret: process.env.PINGOLINE_WEBHOOK_SECRET, // optional, for webhook verification
});
```

---

## Features & Usage

### 1. Automated Order Confirmation Calls (eCommerce COD)

Trigger an automated IVR phone call to confirm customer orders:

```typescript
const result = await pingoline.createOrderCall({
  order_id: 'ORD-98214',
  phone: '01712345678',
  customer_name: 'Tanvir Hossain',
  amount: 1750,
  items: [{ name: 'Cotton Panjabi', quantity: 1 }], // read out when Dynamic Voice is on
  language: 'bn', // 'bn' or 'en'
  send_sms: true, // Send SMS fallback if call unanswered
  sms_message: 'Your order ORD-98214 is awaiting confirmation.',
});

console.log(result.data.id); // e.g. 'oc_9f2a8c'
```

#### Check Call Status

```typescript
const call = await pingoline.getOrderCall('oc_9f2a8c');
console.log(call.data.status); // 'confirmed', 'cancelled', 'no_answer', etc.
```

---

### 2. Handling Incoming Webhooks (Express / Next.js)

When customers answer the call and press **1** (Confirm) or **2** (Cancel), PingoLine notifies your server.

#### Express.js Example:

```typescript
import express from 'express';
import { PingoLine } from 'pingoline';

const app = express();
const pingoline = new PingoLine({
  apiKey: process.env.PINGOLINE_API_KEY!,
  webhookSecret: process.env.PINGOLINE_WEBHOOK_SECRET!,
});

// Important: Express must preserve the raw body string for HMAC signature verification
app.post('/api/webhooks/pingoline', express.raw({ type: 'application/json' }), (req, res) => {
  const signature = req.headers['x-pingoline-signature'] as string;
  const rawBody = req.body.toString('utf8');

  try {
    const event = pingoline.constructEvent(rawBody, signature);

    if (event.isOrderCallCompleted()) {
      const orderId = event.getOrderId();

      if (event.isConfirmed()) {
        console.log(`Order ${orderId} confirmed by customer (pressed 1)!`);
        // Update order status in your database
      } else if (event.isCancelled()) {
        console.log(`Order ${orderId} cancelled by customer (pressed 2)!`);
      }
    }

    return res.status(200).json({ received: true });
  } catch (err) {
    return res.status(403).json({ error: 'Invalid webhook signature' });
  }
});
```

---

### 3. SMS Gateway

#### Send Single / OTP SMS

```typescript
const response = await pingoline.sendSms({
  phone: '01700000000',
  message: 'Your verification OTP is 492104. Valid for 5 minutes.',
  type: 'otp',
});
```

#### Send Bulk SMS

```typescript
const response = await pingoline.sendBulkSms({
  recipients: ['01700000000', '01800000000', '01900000000'],
  message: 'Special holiday sale! Get 25% off on all products.',
});
```

#### Check SMS Balance

```typescript
const balance = await pingoline.getSmsBalance();
console.log(balance);
```

---

### 4. Telephony & PBX Click-to-Call

```typescript
await pingoline.originateCall({
  extension: '101', // Your PBX agent extension
  phone: '01712345678', // Customer phone number
});
```

---

### 5. Account & Voice Wallet Balance

```typescript
const balance = await pingoline.getBalance();
console.log(balance.data.wallet.balance); // '1500.00'
```

---

## Documentation

Full API and developer documentation: [https://pingoline.com/portal/developers](https://pingoline.com/portal/developers)

## Support

- Website: [https://pingoline.com](https://pingoline.com)
- Email: [hello@pingoline.com](mailto:hello@pingoline.com)

## License

MIT © [PingoLine](https://pingoline.com)
