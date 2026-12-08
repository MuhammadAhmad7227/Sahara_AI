# Research intake — v51

`services-v51.csv` was provided by the project owner. It is a research source,
not an approved or verified catalogue. Dates, fees, source URLs, and reviewer
claims in it have not been independently checked by this import. Some fields
contain prose instead of links; preserve that prose for review, never make it a
clickable link automatically. Avoid deploying these records as authoritative.

Create a local review artifact:

```bash
python3 scripts/import_research.py data/research/services-v51.csv /tmp/sahara-review.json
python3 -m unittest discover -s tests -p 'test_research_import.py'
```

The importer validates the 18-column schema, required IDs, uniqueness and CSV
structure; records the source hash; preserves original fields; identifies URL
candidates and duplicate-name groups; and marks every record unpublished and
unreviewed. URL syntax checks do **not** establish ownership, safety, reachability
or factual accuracy. Reports may contain claims of past/future verification;
those are research statements, not this project's review or current validation.

The generated JSON is an offline review artifact, not a database, admin UI,
production publication workflow, or AI integration. A real authenticated review
backend and per-field source verification must be added before publishing facts.
The report and other ZIP tables have not yet been ingested.
