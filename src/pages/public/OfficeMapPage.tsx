import { useState } from 'react';
import { PageHeader } from '@/components/common/Feedback';

export default function OfficeMapPage() {
  const [query, setQuery] = useState('');
  const link = `https://www.openstreetmap.org/search?query=${encodeURIComponent(query.trim())}`;
  return <div className="container-page py-8">
    <PageHeader eyebrow="Office finder" title="Search for an office on a map" description="Search OpenStreetMap for an office or place. Results come from a third party, not a verified Sahara AI directory." />
    <div className="mt-6 max-w-2xl space-y-4 rounded-xl border border-ink-200 bg-white p-5">
      <p className="text-sm text-ink-600">Try an office name and city. Map listings may be incomplete, incorrect or outdated; confirm the address and hours with the responsible office before travelling.</p>
      <label htmlFor="map-query" className="block text-sm font-medium">Office or place and city</label>
      <input id="map-query" type="search" maxLength={200} value={query} onChange={e => setQuery(e.target.value)} placeholder="Office name and city" className="w-full rounded-lg border border-ink-300 px-3 py-2" />
      <p className="text-sm text-ink-600">Opening the map sends your search to OpenStreetMap. Do not enter private information.</p>
      {query.trim() ? <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-lg bg-brand-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-900">Search OpenStreetMap ↗</a> : <p className="text-sm text-ink-500">Enter a search to open the map.</p>}
    </div>
  </div>;
}
