# Proxic on Railway

This standalone Next.js service restores the frontend from the repository's starter archive and ports its Azure Functions and Task 5 payment-policy/approval logic to same-origin Next.js Node HTTP routes. The original Azure files at the repository root are unchanged.

## Railway deployment
Connect DSangHub/proxic (main), root directory /railway. Node 22, build npm ci --include=dev && npm run build, pre-deploy npm run db:migrate, start npm start. Health check /api/health. PostgreSQL uses a persistent volume and the private Railway reference DATABASE_URL. The included initial migration is intended for a new empty database; do not point it at an existing Azure database without a migration review.

Required for account features: FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY (Firebase service-account credential, retain line breaks or use literal backslash-n), FIREBASE_WEB_API_KEY (public Firebase web API key; enable email/password for existing accounts). Enter these in Railway service variables, never commit them. Firebase Admin verifies bearer tokens including revocation; only each authenticated user's records are queried. Missing Firebase configuration leaves protected routes unavailable; public proxy proposals are nonpersistent and must not contain secrets. APPROVAL_TTL_MINUTES defaults to 30.

Routes: GET /api/health, POST /api/proxy, GET/POST /api/payment-policies, GET/PATCH/DELETE /api/payment-policies/:id, GET/POST /api/bills (manual entries, not bank data), POST /api/bills/:id/evaluate-policy, GET /api/approvals, GET /api/approvals/:id, POST /api/approvals/:id/approve|reject|cancel.

No AI provider, banking provider, calendar integration, payment execution, or automated external actions is enabled. "Approved" means approval recorded, not paid. BankConnection remains an inactive-by-default model for future verified connectors. Existing task approval model renamed TaskApproval in the new database to avoid a model name collision with Task 5 Approval. Run npm test and npm run typecheck before deployment; npm run build checks production compilation.
