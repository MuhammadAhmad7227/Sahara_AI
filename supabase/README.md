# Research services backend (first phase)

This phase is backend-only: the existing website and its demo accounts are not
connected to these APIs. No data is published by import. The 570 source records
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
API functions use the service role after checking real reviewer membership. No
AI grounding, user-facing review interface, per-field evidence approval, search,
rate limiting, or production operational monitoring is included yet. Add those
and independently verify sources before relying on records for consequential
advice. Source links receive only syntax validation, not ownership or safety
verification. The current website is unchanged and does not use this backend.
