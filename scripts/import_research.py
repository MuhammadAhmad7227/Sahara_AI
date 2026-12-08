#!/usr/bin/env python3
"""Validate research CSV and prepare an explicitly unpublished review artifact.

The source's verification claims are retained verbatim, not treated as approval.
This tool does not modify the live catalogue or contact external websites.
"""
import argparse
import collections
import csv
import hashlib
import json
from pathlib import Path
from urllib.parse import urlsplit

FIELDS = (
    'service_id', 'service_name', 'department', 'department_original', 'jurisdiction',
    'category', 'procedure_summary', 'documents', 'application_steps', 'fee',
    'processing_time', 'primary_source_url', 'supporting_source_url',
    'service_portal_url', 'delivery_channel', 'evidence_notes',
    'verification_status', 'consolidation',
)
URL_FIELDS = ('primary_source_url', 'supporting_source_url', 'service_portal_url')


def safe_http_url(value):
    try:
        parsed = urlsplit(value.strip())
        return parsed.scheme.lower() in ('http', 'https') and bool(parsed.hostname) and not parsed.username and not parsed.password and not any(c.isspace() for c in value)
    except ValueError:
        return False


def prepare(path):
    data = path.read_bytes()
    text = data.decode('utf-8-sig')
    reader = csv.DictReader(text.splitlines(keepends=True), strict=True)
    if reader.fieldnames != list(FIELDS):
        raise ValueError('CSV headers do not match the expected v51 schema (18 columns in order).')
    records = []
    seen = set()
    names = collections.Counter()
    invalid_links = collections.Counter()
    blank_fields = collections.Counter()
    for row in reader:
        if None in row or any(value is None for value in row.values()):
            raise ValueError(f'Malformed row near line {reader.line_num}.')
        row = {k: v.strip() for k, v in row.items()}
        if not row['service_id'] or not row['service_name']:
            raise ValueError(f'Missing service ID or name near line {reader.line_num}.')
        if row['service_id'] in seen:
            raise ValueError(f"Duplicate service ID: {row['service_id']}")
        seen.add(row['service_id'])
        names[(row['service_name'].casefold(), row['jurisdiction'].casefold())] += 1
        for key in FIELDS:
            if not row[key]: blank_fields[key] += 1
        links = {}
        for field in URL_FIELDS:
            value = row[field]
            links[field] = value if value and safe_http_url(value) else None
            if value and links[field] is None: invalid_links[field] += 1
        records.append({
            'source': row,
            'candidate_links': links,
            # Only an authenticated, field-level human review can change this in a future backend.
            'publication_status': 'unreviewed',
            'published': False,
        })
    if not records: raise ValueError('The dataset is empty.')
    return {
        'schema_version': 1,
        'source_file': path.name,
        'source_sha256': hashlib.sha256(data).hexdigest(),
        'notice': 'Imported research claims; no record or source has been independently reviewed by this importer.',
        'summary': {
            'records': len(records),
            'duplicate_name_jurisdiction_groups': sum(count > 1 for count in names.values()),
            'non_url_link_field_values': dict(invalid_links),
            'blank_field_values': dict(blank_fields),
            'jurisdictions': dict(sorted(collections.Counter(r['source']['jurisdiction'] for r in records).items())),
        },
        'records': records,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path, help='Review JSON path (must differ from source)')
    args = parser.parse_args()
    if args.source.resolve() == args.output.resolve(): parser.error('Output must differ from the source file.')
    try:
        result = prepare(args.source)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        print(json.dumps(result['summary'], ensure_ascii=False, indent=2))
        print(f"Prepared {len(result['records'])} unpublished records at {args.output}")
    except (OSError, UnicodeError, csv.Error, ValueError) as exc:
        parser.exit(1, f'Import failed: {exc}\n')


if __name__ == '__main__': main()
