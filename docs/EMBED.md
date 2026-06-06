# TTC Booking Widget

This is the lightweight frontend for the TTC multi-tenant booking channel. It resolves the tenant and brand from a publishable widget key, loads server-managed theme configuration, requests server-side quotes, creates booking holds, and launches the configured payment gateway.

## Inline Embed

```html
<div id="ttc-booking-widget"></div>
<script
  src="https://booking.thetripclub.com/widget.js"
  data-widget-key="ttcw_your_publishable_key"
  data-brand="tour-of-sicily"
  data-product="PID995184"
  data-currency="EUR"
  data-api-base="https://v1api.thetripclub.com/v2/public/widget">
</script>
```

## Local Demo

```sh
npm run dev
```

Open `http://127.0.0.1:3104`.

## Runtime Options

| Option | Example | Purpose |
| --- | --- | --- |
| `data-brand` | `tour-of-sicily` | Public brand id resolved by backend |
| `data-product` | `PID995184` | Activity, holiday, or package id |
| `data-widget-key` | `ttcw_...` | Publishable channel key created in admin API |
| `data-currency` | `EUR` | Initial display currency |
| `data-accent` | `#3159c9` | Brand primary color |
| `data-api-base` | `https://v1api.thetripclub.com/v2/public/widget` | Widget API base URL |

Set `data-api-base="mock"` to use the bundled demo data.

## Backend Contract To Connect

The widget calls:

```http
GET /v2/public/widget/config
GET /v2/public/widget/products/:productId
POST /v2/public/widget/quote
POST /v2/public/widget/hold
POST /v2/public/widget/checkout/order
POST /v2/public/widget/checkout/verify
```

Every request includes:

```http
x-widget-key: ttcw_your_publishable_key
x-widget-host: www.brandwebsite.com
```

The publishable key resolves `MasterCompanyId` and `brandId`. Product prices, currency conversion, availability, hold duration, and payment amounts are recalculated by the API.

## Create A Widget Channel

Use the authenticated admin API:

```http
PUT /v2/system/widget-channels/tour-of-sicily
Authorization: Bearer ADMIN_TOKEN
mcid: YOUR_MASTER_COMPANY_ID
Content-Type: application/json
```

```json
{
  "isActive": true,
  "allowedDomains": [
    "tourofsicily.com",
    "www.tourofsicily.com"
  ],
  "defaultCurrency": "EUR",
  "supportedCurrencies": ["EUR", "USD", "GBP"],
  "locale": "en-GB",
  "timezone": "Europe/Rome",
  "theme": {
    "accent": "#3159c9",
    "accentText": "#ffffff",
    "surface": "#ffffff",
    "page": "#f5f7fb",
    "text": "#263246",
    "muted": "#657287",
    "border": "#dfe5ef",
    "radius": 8,
    "logoUrl": "https://cdn.example.com/brand-logo.png",
    "poweredByLabel": "TTC Booking"
  },
  "productRules": {
    "mode": "allowlist",
    "productIds": ["PID995184"]
  },
  "checkout": {
    "confirmationMode": "instant",
    "holdMinutes": 30,
    "requirePhone": true,
    "collectAddress": false,
    "termsUrl": "https://www.tourofsicily.com/terms",
    "privacyUrl": "https://www.tourofsicily.com/privacy"
  }
}
```

The response contains the publishable `publicKey`. A key can be replaced with:

```http
POST /v2/system/widget-channels/tour-of-sicily/rotate-key
```

## Payment Gateways

The widget uses the active payment gateway configured for the tenant in TTC integrations:

- Razorpay opens Razorpay Checkout and verifies the signature server-side.
- Stripe mounts a Payment Element and verifies the PaymentIntent server-side.

Amounts are read from the held booking, never from the browser payment request.

## Production Notes

- Serve the widget over HTTPS.
- Add every embedding hostname to `allowedDomains`.
- Set a strong `WIDGET_TOKEN_SECRET`.
- Configure `QUOTE_SECRET` and tenant payment credentials.
- Use `productRules.mode = "allowlist"` for controlled brand catalogs.
- Rotate a publishable key when a brand website integration is retired.
