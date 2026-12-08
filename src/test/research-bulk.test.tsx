import { afterEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ResearchReviewPage from '@/pages/public/ResearchReviewPage';
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth: { onAuthStateChange: (fn: (event: string, session: object) => void) => { fn('SIGNED_IN', { access_token: 'test-token' }); return { data: { subscription: { unsubscribe() {} } } }; }, signOut: vi.fn() } }) }));
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
it('selects unpublished records across pages and stops safely on a stale version', async () => {
  vi.stubEnv('VITE_SUPABASE_URL','https://example.test'); vi.stubEnv('VITE_SUPABASE_ANON_KEY','public-key');
  const one = { service_id:'SRV-001', source:{service_name:'One'}, publication_status:'unreviewed', version:1, candidate_links:{} };
  const two = { ...one, service_id:'SRV-002', source:{service_name:'Two'}, publication_status:'needs_review' };
  const three = { ...one, service_id:'SRV-003', publication_status:'published' };
  const fetchMock = vi.fn(async (url: string, opts?: RequestInit) => {
    if (opts?.method === 'POST') { const body = JSON.parse(String(opts.body)); return { ok: body.id === 'SRV-001', status: body.id === 'SRV-001' ? 200 : 409 }; }
    return { ok:true, json:async () => ({ records:url.endsWith('page=2') ? [three] : [one,two], total:3, pageSize:2 }) };
  });
  vi.stubGlobal('fetch', fetchMock); vi.stubGlobal('confirm', () => true);
  const user = userEvent.setup(); render(<ResearchReviewPage/>);
  await screen.findByText('One (SRV-001)');
  await user.click(screen.getByRole('button', {name:'Select all unpublished records'}));
  await screen.findByText(/2 selected/);
  await user.type(screen.getByLabelText('Bulk review note (applied to every selected record)'), 'Checked all the fields and sources');
  await user.click(screen.getByLabelText('I have reviewed every selected record and all its public fields and sources.'));
  await user.click(screen.getByRole('button', {name:'Publish selected records'}));
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('1 records confirmed published. Stopped at SRV-002'));
  expect(fetchMock.mock.calls.filter(([,opts]) => opts?.method === 'POST')).toHaveLength(2);
});
