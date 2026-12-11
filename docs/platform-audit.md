# Sahara AI: initial platform audit and implementation plan

This is a code and configuration audit, not a claim that every interactive element or live integration has been tested. No research records were modified during the initial audit; the separately approved usage-controls migration was subsequently applied.

## Current architecture
- React 19, TypeScript, Vite, React Router and Tailwind; existing language infrastructure keeps the shell left-to-right and uses Urdu and Shahmukhi Punjabi text direction on content.
- Vercel serves the SPA and serverless API routes: `research-services`, `research-review`, `assistant`, and `realtime-session`. Server-side Supabase credentials and OpenAI keys must not be exposed to the browser.
- Citizen authentication uses Supabase Auth. Reviewer authorization is enforced separately by the server. Real signup, email delivery, confirmation, password recovery, and cross-device behavior have not been fully tested. Password recovery is explicitly unavailable.
- The connected Supabase public schema contains `research_services`, `research_import_staging`, `research_reviewers`, and `research_review_events`. The review RPC updates records with optimistic version checks and an audit event. RLS is enabled; direct anonymous and authenticated SELECT on those tables was absent at the last inspection. The API uses the server role and must retain its explicit published-only filter.
- The database reported 570 records marked published. The count and publication status are not evidence of independent verification. The dataset includes source claims and some source fields that are not valid URLs; fees, deadlines and requirements need source review. Published records are read-only in the public API.
- The homepage and `/services` read the published-research API. The API contains research descriptions, departments, categories, jurisdiction, documents, steps, fees, processing times and candidate source links where available. It does not currently provide official eligibility, contacts, service images, genuine popularity metrics, or a separate legal document library.

## Feature status and risks
- **Service directory:** published-only listing and pagination. This branch adds keyword, department, category, and jurisdiction filters; local mocked tests do not establish production integration or completeness of matches.
- **Research reviewer:** authenticated and restricted server-side; live bulk publication and the accuracy of all individual records have not been independently verified.
- **Text assistant:** server-side OpenAI Responses integration with web-search tool and published-record tool, authenticated requests, citations and streaming code. It fails closed unless its database usage function and limits are configured. The owner later approved and applied the usage-controls migration; quota configuration and live testing are still required. No live paid model, web search, citation or multilingual end-to-end test has been completed. Request limits do not guarantee a financial spending limit.
- **Realtime voice:** The branch adds Supabase authentication and shared request quotas to the WebRTC preview; it does not integrate the research/web workflow and has no server-enforced call duration or monetary spending cap. The deployed version may differ until redeployed. Actual Punjabi speech understanding and voice output have not been tested. Do not portray it as production-ready or independently verified.
- **Other public routes:** applications, readiness, complaints, documents, welfare, emergency, offices, legal, lawyers, feedback and saved services currently show unavailable notices. Underlying earlier demo modules remain in the repository but are not a source of verified public information.
- **Dashboard:** some drafts and history are browser-local and not account-synced; saved services are unavailable. Notifications, synced checklists, legal bookmarks and synced conversation history are not implemented.
- **External data:** no scheduled, authorized government-source sync, news/RSS pipeline, document version tracking or legal library is implemented. Internet access via a model search, once tested and enabled, is not equivalent to official verification or a continuously updated dataset.
- **UI QA:** route and component tests are primarily mocked. A complete browser audit of every form and control, real authentication and voice tests, and the requested screenshots at widths 320, 375, 390, 414, 768, 1024, 1280, 1440, and 1920 remain outstanding.

## Phased plan
1. Make published research searchable with clear loading, error and empty states, retaining publication controls and source caveats. Validate the production API and real data after review and deployment.
2. Verify the installed assistant usage controls, configure per-user and global limits and provider spending controls, then test signed-in database, current-web, follow-up, citation and multilingual paths end to end. The existing code should not be described as working before those tests.
3. Test authenticated, rate-limited preview session creation and add server-enforced duration, consent, concurrency and spending controls. Integrate source-aware retrieval, transcripts and interruption/reconnection; test actual speech in each requested language before claiming support.
4. Agree on authoritative sources, access permissions, schedules and provenance requirements. Build one permitted connector at a time, recording source URLs, dates, status, and failures. Do not mark information verified without an actual review process; do not bypass access restrictions.
5. Design separate versioned legal and departmental records, review workflows, and user-owned data with RLS. Preserve existing research; migrations must be reviewed and approved before applying. Add saved services, checklists and history only when account isolation and retention are tested.
6. Perform end-to-end, security, accessibility, responsive and production deployment checks before declaring the platform complete.

## Directory increment: validation notes

Read-only SQL against the connected database returned 10 published records with “birth” in the searched fields, 392 with “Punjab” in jurisdiction, and 5 matching both conditions. All 570 published IDs matched the exact-lookup input format. A search for the Urdu word for birth in service names returned zero; search matches stored text and is not translation. These SQL checks validate fields and representative data, **not** the PostgREST HTTP filter serialization or an end-to-end deployed request. Search strips punctuation into word separators and accepts at most six words per field.

The branch also adds exact published-record links from homepage cards and assistant research references. Unpublished or missing IDs return an unavailable state. API and UI tests are mocked; real deployed link behavior remains untested.

## Usage controls applied

The owner approved the assistant usage migration. The connected project now has the table and function; a read-only privilege check confirmed RLS, no anonymous or authenticated table SELECT, no anonymous function execution, and service-role execution. A null-user request returned false. Valid-user reservations, concurrent quota enforcement, live configuration and paid requests remain untested. The table contains counters, not prompts; request-count limits are not a monetary spending cap.

## Homepage conversation increment

The hero includes a scripted, explicitly labeled animated conversation, accessible transcript, pause control, reduced-motion support and an illustrative waveform; it performs no search and does not access the microphone. The service search submits to the published research directory. Voice links to the existing private preview and does not start audio automatically. No real voice, provider, or browser end-to-end test is implied by this illustration.

## Voice quota increment

Voice preview starts now require a Supabase bearer token and the shared assistant quota reservation, without an access code. Failed upstream starts count against quota. This change is locally mocked and not deployed or tested with OpenAI. The five-minute browser timer is not a server-side limit and cannot prevent a modified client from keeping a call open. There is no server-enforced concurrent-session cap, no automatic live transcript, no verified-source integration and no tested Punjabi speech. Do not offer this as production voice.

## Voice transcript increment

The private preview now requests optional provider-side input transcription and displays returned user and assistant transcript events in page memory, with a clear control and accuracy/cost disclosure. Server VAD is configured to request interruption on speech. It does not guarantee what the model heard, exact event ordering, Punjabi accuracy, privacy outside the application, or interruption behavior. The browser stores up to 100 turns of 4,000 characters; a new attempt resets the display. Tests simulate provider events and WebRTC. Live provider access, pronunciation, interruption, and production controls remain unverified. `OPENAI_TRANSCRIPTION_MODEL` may override the `gpt-transcribe` default if the OpenAI project supports the chosen model; transcription can incur additional charges.

## Voice access update

The owner requested removal of the shared access-code gate. Voice now starts by button after sign-in and microphone permission; authenticated per-user and global request reservations remain required. This broadens availability to signed-in users. Browser-side duration is not an enforceable spending cap, so provider budget controls and server-side duration/concurrency enforcement remain important before a broad launch.

## Usage policy update

The owner requested removing application request limits. The text and voice APIs no longer call the previously installed quota function or enforce per-user, per-minute, or global request caps; the browser five-minute voice stop was removed. The existing table and records are retained. Provider limits, availability and billing still apply. There is currently no app-level request-rate, concurrent-session or server-enforced voice-duration protection, creating a significant abuse and cost risk. Real provider calls and speech remain unverified.

### Published-service retrieval (keyword RAG)

The signed-in text assistant can call `search_published_services` before answering civic-service questions. The server extracts bounded Unicode keyword tokens, queries only `publication_status = published` records using the existing server-side Supabase connection, and ranks up to 60 candidates by matches in name, category, department, jurisdiction and procedure fields. Up to eight bounded records are returned as untrusted tool data; matching record IDs are linked in the assistant UI. Empty or unhelpful queries do not return an arbitrary first page. Database failures are reported rather than fabricated. The model is instructed to acknowledge missing evidence and confirm important details with the responsible office. Web citations are separate from catalogue record links; publication does not mean independent verification.

This is lexical retrieval, not embedding/vector search, and relies on the model choosing a useful tool query. It does not translate queries or guarantee grounding, recall, relevance, source freshness or citation correctness. The candidate cap and service-ID ordering can omit better matches beyond the first 60; unrelated keyword matches are possible. Voice does not use this retrieval path. Existing RLS and publication state are unchanged; no new migration or public database access is required. Prompt injection in retrieved content remains a risk despite instruction boundaries. Test with real accounts, provider access, multilingual questions and reviewed source records before relying on it. Provider billing/key issues must be resolved separately; set server-only `OPENAI_API_KEY` in the deployment environment, never in a `VITE_` variable or the repository.

### Citizen tools increment

Applications and complaints now offer a simple editable, browser-memory-only draft based on the citizen's own text. It is not sent or saved and is lost on navigation or refresh. The scam detector runs existing local wording rules and optional on-device English/Urdu OCR; it is not proof of fraud or safety. The office page offers a user-initiated external OpenStreetMap search, not an embedded map or a verified directory; the entered query is sent to OpenStreetMap when opened. Addresses and opening hours must be confirmed independently. Readiness, documents, welfare, emergency, legal, lawyers and feedback remain unavailable rather than displaying mock data or simulated submissions. No new database, location tracking, map API key, or official listings were added. Real browser/OCR and external-map integration testing remains outstanding.

### Readiness and document increment

Readiness now searches the same published-only services API and displays the selected record's document text and source link, with optional unsaved in-page notes. It does not assess eligibility, verify documents or generate a definitive checklist. The document page uses browser-side Tesseract OCR for English and Urdu image files; PDF, document authenticity checks, and automated document assessment are not supported. Language assets are downloaded from this app; the image is processed locally. Recognition errors are possible. OCR and readiness UI are covered by mocked component tests; real image OCR, a real browser and responsive screenshots are still untested. These pages do not change the database or existing publication/RLS controls.

### Welfare and legal research discovery

The welfare and legal pages now search the published research-service catalogue, show bounded paginated results, and link to the full record and any research source links. The suggestions are search terms, not a verified list of programmes or laws. Searches may return unrelated services or miss relevant records; neither page makes an eligibility decision, claims a complete legal corpus, or replaces legal advice. No new dataset, verification status, or external integration has been introduced. Failure, empty results, pagination and topic selection are handled in the UI; component tests use a mocked API. The other previously unavailable resources still require reliable data or a functioning backend.

### Security increment: shared short-window rate protection

The current master request explicitly asks for API rate limiting, replacing the earlier request to remove all application limits. A new service-role-only RPC reserves an atomic fixed-minute counter shared by text requests and voice session starts. Defaults are 10 per signed-in user and 100 globally per minute, configurable using `ASSISTANT_USER_PER_MINUTE` and `ASSISTANT_GLOBAL_PER_MINUTE`. No daily quota has been reinstated. Invalid configuration or unavailable storage fails closed; errors distinguish application limits from provider limits, and counters retain no prompt or audio content. Old windows are removed when a later reservation runs. This is not a spending cap, does not end active voice sessions, and cannot prevent abuse from many accounts below the global threshold. Setting provider budget controls and protecting account signup remain necessary. The migration must be applied before deploying code using the RPC; otherwise the assistant fails closed. Current tests mock the RPC and upstream providers; live concurrency and provider tests remain necessary.

### Current implementation checklist against the master prompt

- Existing React/TypeScript frontend, Vercel Node serverless APIs and Supabase Auth/Postgres remain in place. Published service records are served via a server-only service-role connection; user auth and RLS must not be bypassed.
- Existing retrieval is bounded keyword matching over published research, not semantic or vector search; vector and pg_trgm extensions were not installed when inspected. Source publication is not verification. Web search uses the OpenAI tool and citations, but live provider behavior is not validated.
- Real WebRTC voice is implemented but has no retrieval, provider fallback, or proven Punjabi performance. Voice/provider billing currently requires an active provider account.
- Office search opens OpenStreetMap externally; Google Maps, verified office data, legal source corpus, feedback submission and several requested data-dependent features are not implemented. Research records, user authentication and current data have not been recreated or overwritten.
- Multi-provider fallback, embedding generation/index maintenance, robust citation validation, data-source synchronization, saved user features, administrator content editing, real external search fallback and comprehensive accessibility/responsive/E2E evaluation remain outstanding. No reliable API-key-dependent feature should be represented as tested without actual credentials and successful end-to-end tests.
