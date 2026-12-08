import csv
import importlib.util
import tempfile
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location('research_import', Path(__file__).resolve().parents[1] / 'scripts/import_research.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

class ImportTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.path = Path(self.temp.name) / 'source.csv'
        self.row = {field: 'example' for field in module.FIELDS}
        self.row.update(service_id='SRV-1', service_name='Test service', primary_source_url='https://example.gov.pk/path', supporting_source_url='None', service_portal_url='javascript:alert(1)', verification_status='verified by someone')

    def tearDown(self): self.temp.cleanup()

    def write(self, rows):
        with self.path.open('w', encoding='utf-8', newline='') as stream:
            writer = csv.DictWriter(stream, fieldnames=module.FIELDS)
            writer.writeheader()
            writer.writerows(rows)

    def test_preserves_claims_without_publishing_and_rejects_unsafe_links(self):
        self.write([self.row])
        result = module.prepare(self.path)
        record = result['records'][0]
        self.assertEqual(record['source']['verification_status'], 'verified by someone')
        self.assertEqual(record['publication_status'], 'unreviewed')
        self.assertFalse(record['published'])
        self.assertEqual(record['candidate_links']['primary_source_url'], 'https://example.gov.pk/path')
        self.assertIsNone(record['candidate_links']['service_portal_url'])
        self.assertIsNone(record['candidate_links']['supporting_source_url'])

    def test_rejects_duplicate_ids(self):
        self.write([self.row, self.row])
        with self.assertRaisesRegex(ValueError, 'Duplicate service ID'): module.prepare(self.path)

    def test_rejects_wrong_schema(self):
        self.path.write_text('id,name\n1,test\n', encoding='utf8')
        with self.assertRaisesRegex(ValueError, 'headers'): module.prepare(self.path)

    def test_supports_multiline_and_unicode(self):
        self.row['documents'] = 'Identity card\nدستاویز'
        self.write([self.row])
        self.assertEqual(module.prepare(self.path)['records'][0]['source']['documents'], self.row['documents'])

if __name__ == '__main__': unittest.main()
