# Proxic on Railway

This standalone Next.js service restores the frontend from the repository's starter archive and ports its Azure Functions and Task 5 payment-policy/approval logic to same-origin Next.js Node HTTP routes. The original Azure files at the repository root are unchanged.

## Railway deployment
Connect DSangHub/proxic (main), root directory /railway. Node 22, build npm ci --include=dev && npm run build, pre-deploy npm run db:migrate, start npm start. Health check /api/health. PostgreSQL uses a persistent volume and the private Railway reference DATABASE_URL. The included initial migration is intended for a new empty database; do not point it at an existing Azure database without a migration review.

Required for account features: FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY (Firebase service-account credential, retain line breaks or use literal backslash-n), FIREBASE_WEB_API_KEY (public Firebase web API key; enable email/password registration and sign-in). Enter these in Railway service variables, never commit them. Firebase Admin verifies bearer tokens including revocation; only each authenticated user's records are queried. Missing Firebase configuration leaves protected routes unavailable; public proxy proposals are nonpersistent and must not contain secrets. APPROVAL_TTL_MINUTES defaults to 30.

Routes: GET /api/health, POST /api/proxy, GET/POST /api/payment-policies, GET/PATCH/DELETE /api/payment-policies/:id, GET/POST /api/bills (manual entries, not bank data), POST /api/bills/:id/evaluate-policy, GET /api/approvals, GET /api/approvals/:id, POST /api/approvals/:id/approve|reject|cancel.

No AI provider, banking provider, calendar integration, payment execution, or automated external actions is enabled. "Approved" means approval recorded, not paid. BankConnection remains an inactive-by-default model for future verified connectors. Existing task approval model renamed TaskApproval in the new database to avoid a model name collision with Task 5 Approval. Run npm test and npm run typecheck before deployment; npm run build checks production compilation.


## Account workspace

The dashboard provides registration, login, password reset, profile editing and persistent daily tasks and appointment requests. Firebase ID tokens are exchanged for five-day HttpOnly, Secure (production), SameSite=Lax session cookies; session revocation is checked on protected requests. Cookie mutations require a same-origin custom request header. Existing bearer-token payment clients remain supported. User records are linked only by verified Firebase UID, never email matching. The account workspace migration is additive and preserves legacy tables.

New routes: POST/DELETE /api/session, GET/PATCH /api/me, GET/POST /api/tasks, PATCH/DELETE /api/tasks/:id, GET/POST /api/appointments, PATCH/DELETE /api/appointments/:id. Tasks have date, notes, priority and progress status. Appointment requests retain preferred date/time/timezone, provider and notes. Confirmation is manually recorded by the user; no provider is contacted or booked. No reminders, recurring task execution, calendar OAuth or payments are enabled.


## AI and Google Calendar

OPENAI_API_KEY must be a server-only Railway secret. OPENAI_MODEL defaults to gpt-6.1-terra. Authenticated users may generate 20 drafts per UTC day; the app-wide limit is 100 per UTC day. Drafts are validated and require a manual save; no payment or scheduling tool is exposed to the model. The request uses store:false but this is not a guarantee of zero provider retention.

For Google Calendar, enable the Calendar API in your Google Cloud project and configure Google Auth Platform consent, test users, and a Web application client. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_CALENDAR_TOKEN_KEY (32 random bytes base64-encoded, preserve across deployments) in Railway. The authorized redirect URI is https://proxic.app/api/calendar/callback. Calendar access is per-user, OAuth state and PKCE are single-use, and refresh tokens are encrypted with AES-256-GCM. Users can check primary-calendar availability and explicitly add a personal event from an existing appointment request (no external invitations, provider reservation or appointment confirmation). Existing calendar events remain in Google after disconnect. During Google OAuth testing, only authorized test users can connect; refresh tokens may expire. Reconnect after expiry. Normal Google production OAuth verification may be needed for public use.


## Phone-only sign-in (United States)
Firebase project proxic-b160e must have the Phone provider enabled, Blaze billing linked for real SMS, proxic.app added to Authorized domains, and the SMS region policy restricted to United States. Use Firebase fictional phone numbers/codes to test before sending live billable SMS. Set PHONE_AUTH_ENABLED=true in Railway only after those are configured. FIREBASE_APP_ID (Firebase web app ID) and FIREBASE_AUTH_DOMAIN (default project.firebaseapp.com) can optionally be supplied. The web SDK uses Firebase's reCAPTCHA challenge, one-time-code login, in-memory credentials, and exchanges the Firebase ID token for the existing secure server session cookie. Phone-only profiles use the verified phone claim and the same Firebase UID-based record isolation; existing email/password accounts remain separate. No email required for phone-only accounts. SMS proves control of a number, not identity; do not treat it alone as authorization for real payments.
