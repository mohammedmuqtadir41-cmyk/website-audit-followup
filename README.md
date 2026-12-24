# Website Audit & Lead Follow-up

A local-first interview prototype that inspects basic website metadata, stores audit history in SQLite, records fictional lead consent, demonstrates WhatsApp follow-up, simulates fixed-price payment state, and creates outreach drafts.

## Status at a glance

- **Website metadata audit:** implemented; URL fetching uses DNS validation, pinned connection lookup, manual redirect validation, a 10-second timeout, and a 1 MiB HTML limit. Public-site checks still need a live manual run in your environment.
- **SQLite persistence/history:** implemented. Local database is durable across restarts.
- **WhatsApp:** `mock` is the safe default and never sends messages. `cloud` code uses the official Graph API template request but is restricted to `WHATSAPP_TEST_RECIPIENT`. Live sending and webhook delivery have not been verified without organizer credentials.
- **SkipCash:** mock mode is the safe default. A sandbox adapter and webhook verification are present, but the available documentation is inconsistent: the legacy official v1.4 manual specifies HMAC-SHA256/Base64 signatures and a webhook key, while the current generated API docs describe an API key in `Authorization`. Confirm which contract your organizer's sandbox account uses before enabling live mode. No live payment was made or verified.
- **Tests/CI:** local commands are documented below. CI configuration exists; remote GitHub Actions status is not asserted here.

This is a basic metadata inspection, not a full SEO, security, performance, or ranking audit.

## Requirements gap review

| Requirement | Current state | Verification / remaining gap |
|---|---|---|
| Metadata audit and missing fields | Tested with mocked HTML | A live public-site request still needs a local run. |
| SSRF controls and redirect checks | Implemented, not yet runtime-verified | Rejects local/IP destinations, validates DNS and pins connection per hop; egress firewall would further harden it. |
| SQLite history and seed data | Implemented | Database migrations are additive; run `npm run seed` for fictional data. |
| Explicit WhatsApp opt-in and mock attempts | Implemented, tests added | Live Meta send/webhook delivery not verified without organizer test credentials. |
| SkipCash payment and repeated-event handling | Mock flow implemented, live adapter unverified | Current generated docs and legacy manual differ on Authorization; organizer must confirm applicable contract. |
| Activity and outreach drafts | Implemented | Inspect from UI; drafts are never sent automatically. |
| Automated tests and CI workflow | 13 tests, frontend lint and build passed locally (24 Dec 2026) | GitHub Actions has not been run remotely. |


## Requirements

- Node.js 22.x (CI uses Node 22)
- npm
- Windows PowerShell, macOS, or Linux

## Setup on Windows PowerShell

Open two terminals from the repository root.

### 1. Backend

```powershell
cd backend
Copy-Item .env.example .env
npm ci
npm run seed
npm run dev
```

The API starts at `http://localhost:5000`. The default integrations are both mock mode. The SQLite database defaults to `backend/data/website-audit.db`.

To start without seed records, omit `npm run seed`. The seed script is idempotent and creates one fictional demo audit and lead only once.

### 2. Frontend

```powershell
cd frontend
Copy-Item .env.example .env
npm ci
npm run dev
```

Open the Vite URL shown in the terminal, usually `http://localhost:5173`. The frontend uses `/api` and Vite proxies it to `http://localhost:5000`. For another backend URL, set `VITE_DEV_API_TARGET` in `frontend/.env`; for a deployed API set `VITE_API_BASE_URL` to the API base URL including `/api`.

### 3. Run tests and build

```powershell
cd backend
npm test
```

In another terminal:

```powershell
cd frontend
npm run lint
npm run build
```

The backend test suite uses an isolated temporary SQLite database when it starts. It mocks the HTTP response for metadata extraction and does not intentionally contact public sites or provider APIs.

## Environment variables

Copy the example files, then edit only what your test setup needs. **Never commit `.env` files or real credentials.**

### Backend (`backend/.env`)

| Variable | Purpose |
|---|---|
| `NODE_ENV` | Runtime environment (`development` or `test`). |
| `PORT` | Express port, defaults to `5000`. |
| `FRONTEND_URL` | Optional comma-separated CORS origins. |
| `DATABASE_PATH` | Optional absolute SQLite path; blank uses `backend/data/website-audit.db`. |
| `WHATSAPP_MODE` | `mock` or `cloud`; use `mock` unless the organizer approves a test recipient. |
| `WHATSAPP_ACCESS_TOKEN` | Server-only Meta access token. |
| `WHATSAPP_PHONE_NUMBER_ID` | Meta test phone-number ID. |
| `WHATSAPP_API_VERSION` | Graph API version, e.g. `v23.0`; confirm supported version in Meta dashboard. |
| `WHATSAPP_WEBHOOK_VERIFY_TOKEN` | Random value configured in Meta webhook setup. |
| `WHATSAPP_APP_SECRET` | Meta app secret used to verify webhook signatures. |
| `WHATSAPP_TEST_RECIPIENT` | Organizer-approved test phone in international format. Cloud sends are restricted to this number. |
| `SKIPCASH_MODE` | `mock` or `skipcash`; keep `mock` unless sandbox contract and credentials are confirmed. |
| `SKIPCASH_SANDBOX_URL` | Sandbox API base URL from the organizer/provider. |
| `SKIPCASH_KEY_ID` | SkipCash sandbox key ID. |
| `SKIPCASH_SECRET_KEY` | SkipCash key secret, server-only. |
| `SKIPCASH_WEBHOOK_KEY` | SkipCash webhook signing key, server-only. |
| `SKIPCASH_CLIENT_ID` | SkipCash client ID for payment status lookup if required by the account's API contract. |
| `SKIPCASH_AMOUNT` | Fixed demo amount, defaults to `49.00`. |
| `SKIPCASH_CURRENCY` | Display currency, defaults to `QAR` as used by the legacy manual. |
| `SKIPCASH_CALLBACK_URL` | Public HTTPS webhook URL configured with SkipCash. |
| `SKIPCASH_RETURN_URL` | Browser return URL; never trusted as proof of payment. |

### Frontend (`frontend/.env`)

- `VITE_API_BASE_URL`: optional deployed API base URL, including `/api`. Blank uses relative `/api`.
- `VITE_DEV_API_TARGET`: optional local Vite proxy target, defaults to `http://localhost:5000`.

## Manual acceptance walkthrough

1. Submit a public HTTP(S) page. Review the submitted URL, final URL, HTTP status and metadata. Missing metadata should be shown as unavailable by the UI.
2. Try `http://localhost`, `http://127.0.0.1`, a private IP, or a URL containing credentials. The server should reject it. Do not test against internal networks you do not own.
3. Restart the backend and check audit history. Records should persist.
4. Create a clearly fictional lead and explicitly tick WhatsApp consent. A lead without consent must be rejected.
5. Trigger a WhatsApp follow-up manually. In mock mode the result must say simulated and no message is sent. Do not switch to cloud mode until the recipient and credentials are organizer-approved.
6. Create the fixed-price extended audit. Mock mode creates a pending simulated payment. Use the mock buttons to simulate paid/failed and retry the same event ID to confirm duplicates are ignored.
7. Review the activity dashboard for audit, consent, message and payment states.
8. Generate outreach drafts. Each draft identifies its audience, call to action and one measurable metric. Draft generation does not send messages.

## API overview

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/audits` | Audit and persist a URL. Body: `{"url":"https://example.com"}` |
| `GET` | `/api/audits` | Audit history |
| `GET` | `/api/audits/:id` | Audit details |
| `POST` | `/api/audits/:auditId/lead` | Create lead and record explicit opt-in |
| `POST` | `/api/audits/:auditId/lead/:leadId/send-whatsapp` | Manually create a mock/cloud send attempt |
| `POST` | `/api/audits/:auditId/payment` | Create extended-audit payment |
| `POST` | `/api/audits/payment/:paymentId/mock-event` | Test-only mock payment status event |
| `POST` | `/api/audits/skipcash/webhook` | SkipCash webhook (only when real mode is configured) |
| `GET` | `/api/audits/:auditId/activity` | Audit/lead/message/payment activity |
| `GET` | `/api/audits/:auditId/outreach` | LinkedIn and WhatsApp drafts |
| `GET/POST` | `/api/audits/webhook` | Meta webhook verification/status callback |

Lead request example (fictional data only):

```json
{
  "leadName": "Alex Example",
  "phone": "+10000000000",
  "email": "alex@example.test",
  "street": "123 Example Street",
  "city": "Doha",
  "state": "QA",
  "country": "QA",
  "postalCode": "00000",
  "whatsappOptIn": true
}
```

The current lead endpoint requires the extended customer address fields for compatibility with the existing SkipCash checkout form. They are fictional in local demos. Do not submit real customer details in this prototype.

## Provider setup and blockers

### WhatsApp Cloud API

Use the official [Meta WhatsApp Cloud API documentation](https://developers.facebook.com/docs/whatsapp/cloud-api/) and organizer-provided test setup. Required values are an access token, phone-number ID, supported Graph API version, app secret, webhook verify token and the approved test recipient. The current service uses the approved `hello_world` template in `en_US`. Configure the webhook at `/api/audits/webhook`, subscribe to message status notifications, and use HTTPS for a deployed callback. Provider acceptance means accepted by Meta, not delivered; delivery/read/failure status comes from webhooks. Live sending has not been verified here.

### SkipCash

Use the [current SkipCash API docs](https://skmtc.dev/skipcash/apis/skipcash-api/docs/api/v1/payments/post) and the [official legacy integration manual](https://skipcash.app/assets/doc/SkipCashIntegrationManual.pdf). The current generated API docs say `Authorization` uses an API key; the legacy manual specifies HMAC-SHA256/Base64 signing and a webhook key. Those contracts differ, so ask the organizer to confirm which applies to the provided sandbox account. Do not enter production credentials. In the legacy manual, sandbox configuration includes a sandbox URL, key ID, key secret, client ID and webhook key; webhook status values include `2` for paid and `3/4/5` for canceled/failed/rejected. The app never treats a browser return as payment proof. Real sandbox payment creation and status verification remain unverified until the organizer's applicable API contract and credentials are available.

## Security and known limitations

- SSRF protection rejects IP-literal destinations and local/private/link-local/non-public DNS results, pins the connection to a validated IP, and revalidates each redirect. DNS and network policy varies across environments; this is prototype-grade defense, not a substitute for a hardened outbound proxy/egress firewall.
- The application has no user authentication or authorization. Do not expose it publicly with personal data or live payment credentials.
- Rate limiting and abuse controls are not implemented.
- HTTP 4xx/5xx HTML pages may still be inspected and their status is recorded; non-HTML pages are rejected.
- Mock payment status simulation is intentionally unauthenticated for local demonstrations. Keep the app local and mock mode enabled.
- The generated outreach drafts are not sent automatically.
- Remote CI and live provider integration were not verified as part of this handover.

## CI

`.github/workflows/ci.yml` runs backend tests on pushes and pull requests to `main`/`master`. To reproduce locally, run `cd backend; npm ci; npm test`. The existence of the workflow does not imply that a remote GitHub Actions run passed.

## Provider verification steps

- **SkipCash:** set `SKIPCASH_MODE=skipcash` with sandbox keys, and register `https://<public-backend>/api/audits/skipcash/webhook` in the portal. Signature fields and PascalCase keys were checked against third-party SDKs and a copy of the integration manual, not the official site. Confirm them at https://dev.skipcash.app/. There is no status-lookup call, so a missed webhook leaves the order pending.
- **Meta:** add the test recipient in the app dashboard, set `WHATSAPP_MODE=cloud`, and set `WHATSAPP_TEST_RECIPIENT` to the same number with country code.
- **Vercel:** the database is in `/tmp` there and is not durable. Demo persistence locally.

## Demo checklist

1. Audit a public page, then try `http://localhost:5000` and show the rejection.
2. Restart the backend and show that the history is still there.
3. Save a fictional lead with consent and send in mock mode.
4. Create a mock payment, mark it paid, and show the activity view.
5. Edit and copy the outreach drafts, then run `npm test`.

## AI work log

Claude (AI assistant) reviewed the code and patched SkipCash webhook parsing and timeout handling, the fetch deadline, WhatsApp error categories, lead validation, outreach findings, the activity view, the `ipaddr.js` dependency and CI, and added three tests. It ran tests, lint and build in a Linux sandbox. No live provider call or browser check was made. Add your own work and any other AI tools used.

## WhatsApp buttons

- **Send via Cloud API / Mock** calls the backend. `mocked` means nothing was sent, `accepted` means Meta took the request, and `sent`, `delivered`, `read` or `failed` come from the webhook. The startup log shows the mode in use.
- **Open WhatsApp with Message** only opens a prefilled chat. The saved number must start with `+` (or `00`) and the country code.
- Phone testing: run `npm run dev -- --host` in `frontend` and open the Network URL on the same Wi-Fi.
