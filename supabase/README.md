# Research services backend (first phase)

The website uses the published research API and Supabase Auth. No data is published by import. The 570 source records
are owner-provided research, not demo data; their verification claims remain
attributed to the source, not independently endorsed by this application.

## Setup

1. Create a Supabase project. Run the SQL migration in
   `supabase/migrations/202611240001_research_services.sql` once in its SQL editor.
2. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` as **server-only** Vercel
   environment variables. Never use `VITE_`, commit secrets, or paste keys in chat.
3. Prepare and import the supplied data from a secure server environment:

   ```sh
   python3 scripts/import_research.py data/research/services-v51.csv /tmp/sahara-review.json
   node scripts/load-research.mjs /tmp/sahara-review.json
   ```

   The second command uses the two environment variables above. It performs
   insert-only batches and never overwrites previously reviewed data. If it fails,
   earlier batches may already be inserted; reconcile the database before retrying.
   Use a trusted local environment, not the browser. Do not deploy `/tmp` output.
4. Create a real Supabase Auth user for each reviewer, then grant review access
   using the SQL editor: insert that user's real `auth.users.id` into
   `public.research_reviewers`. Do not use the app's demo login. Only a trusted
   project administrator should manage grants.
5. Deploy the serverless functions with Vercel. `npm run dev` runs Vite only; use
   a Vercel-compatible local function runtime to test the HTTP endpoints.

## API and safety

- `GET /api/research-services?page=1` returns only published records, 20 per page.
- `GET /api/research-review?page=1` requires a real Supabase Auth bearer token
  for a user present in the reviewer table.
- `POST /api/research-review` requires the same token and same-origin request;
  JSON body: `id`, `version`, `status` (`needs_review` or `published`) and a
  review `note` (10–2000 characters). A stale version returns HTTP 409. The
  transaction records the reviewer and a review event. Reviewers must check all
  published fields and their sources; one free-text status is not field-level
  proof. The public endpoint includes source verification notes as source claims.

Direct access to research tables is revoked for `anon` and `authenticated` roles;
API functions use the service role after checking real reviewer membership. The assistant can retrieve published records when configured; the review interface and directory search exist. Per-field evidence approval and production operational monitoring are not included. Add those
and independently verify sources before relying on records for consequential
advice. Source links receive only syntax validation, not ownership or safety
verification. Source claims require independent review.

## Research review interface

The separate `/research-review` page signs in directly with Supabase Auth, not
with the demo application login. Set `VITE_SUPABASE_URL` and
`VITE_SUPABASE_ANON_KEY` (the project's **publishable/anon** key, never the
service role or secret key) in Vercel for the deployment target and rebuild.
These two values are intentionally public in browser code. Supabase RLS must
remain enabled; the backend additionally checks reviewer membership on each
request. Sessions are held in memory and cleared on reload or sign-out. The
public `/research-services` page lists only records the review API publishes;
`/services` also uses this published research catalogue.

The staging-based SQL import may set candidate links to null; source URL text
remains in the original fields for review. Publication needs manual source and
field verification; the interface does not perform it automatically. Real
Supabase authentication and end-to-end review should be tested before use.

## Citizen signup and login

Citizen sign-in and registration use Supabase Auth and the same public Vite URL
and publishable key; service-role keys must never go into Vite variables. New
users always receive the citizen UI role, regardless of user-editable metadata.
This does not grant admin or research reviewer permissions. No citizen role grants access to the reviewer API. Reviewer accounts continue
to use `/research-review` and the server-side grant.

Enable email/password signups and configure email confirmation, email delivery,
and the production `/login` redirect in Supabase Auth settings before use.
Confirmation links and live signup/login must be verified end-to-end. Session
state is stored in sessionStorage (per browser tab); credentials are sent to
Supabase, not persisted by the application. Password reset is disabled until a
complete recovery flow and mail delivery are configured. Drafts remain local and are not synced by signing in; saved services are unavailable. Confirm Supabase email quotas and abuse controls before public launch.

### Text assistant and voice setup

The text and voice endpoints require Supabase authentication and the server-only `OPENAI_API_KEY`, `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`; the browser also needs `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. `OPENAI_CHAT_MODEL`, `OPENAI_REALTIME_MODEL` and `OPENAI_TRANSCRIPTION_MODEL` are optional model overrides. The OpenAI project must have access to the models and tools used. The user explicitly requested removal of the app's per-user, global and minute usage quotas and its browser five-minute voice timer. The old usage table and function remain untouched but these endpoints no longer use them.

**Cost and abuse risk:** no application request quota, server-enforced call duration or concurrency cap is currently applied. Any authenticated user can generate provider charges; configure OpenAI billing limits, monitor usage, and evaluate abuse protection before a public launch. The provider may impose its own limits and maximum session duration. Voice is not verified production-ready; real provider, speech quality and transcript behavior require end-to-end tests. Audio and conversation content are sent to OpenAI; do not put server secrets in `VITE_` variables.
