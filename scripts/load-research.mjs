/** Load offline review JSON into Supabase. Insert only; never overwrite reviewed rows. */
import { readFile } from 'node:fs/promises';
import { createBackend } from '../server/supabase.js';

const path = process.argv[2];
if (!path) { console.error('Usage: node scripts/load-research.mjs <review.json>'); process.exit(1); }
const db = createBackend();
if (!db) { console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your environment.'); process.exit(1); }
try {
  const artifact = JSON.parse(await readFile(path, 'utf8'));
  if (artifact.schema_version !== 1 || !/^[a-f0-9]{64}$/.test(artifact.source_sha256) || !Array.isArray(artifact.records) || !artifact.records.length) throw new Error('Invalid review artifact');
  const ids = new Set();
  const rows = artifact.records.map((record) => {
    const id = record.source?.service_id;
    if (typeof id !== 'string' || !/^SRV-\d{1,8}$/.test(id) || ids.has(id) || record.published !== false || record.publication_status !== 'unreviewed') throw new Error('Invalid or duplicate unreviewed record');
    ids.add(id);
    return { service_id: id, source: record.source, candidate_links: record.candidate_links, import_sha256: artifact.source_sha256 };
  });
  // INSERT only. Existing IDs fail rather than silently overwrite or reset review.
  // Batches may partially succeed: reruns require operator reconciliation.
  let inserted = 0;
  for (let i = 0; i < rows.length; i += 100) {
    const { error } = await db.from('research_services').insert(rows.slice(i, i + 100));
    if (error) throw new Error(`Batch starting at ${i + 1} failed. ${inserted} rows already inserted; reconcile before retrying. (${error.code || 'database_error'})`);
    inserted += Math.min(100, rows.length - i);
  }
  console.log(`Imported ${inserted} unreviewed records. Nothing was published.`);
} catch (error) { console.error(`Import failed: ${error.message}`); process.exitCode = 1; }
