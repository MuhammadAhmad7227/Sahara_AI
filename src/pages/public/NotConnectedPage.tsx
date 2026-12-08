import { Link } from 'react-router-dom';

/** Do not present sample records as public information. */
export default function NotConnectedPage() {
  return <div className="container-page py-12 space-y-4">
    <h1 className="text-3xl font-semibold">This feature is not connected yet</h1>
    <p className="max-w-2xl text-ink-600">Real data is not available for this feature yet, so sample information is not shown. Please check with the responsible official office.</p>
    <Link className="text-brand-800 underline" to="/services">Browse published research services</Link>
  </div>;
}
