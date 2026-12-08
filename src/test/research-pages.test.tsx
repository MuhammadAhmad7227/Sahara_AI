import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { render } from '@testing-library/react';
import ResearchServicesPage from '@/pages/public/ResearchServicesPage';
import ResearchReviewPage from '@/pages/public/ResearchReviewPage';

afterEach(() => vi.unstubAllGlobals());
describe('Research services pages', () => {
  it('shows an honest empty state when no records are published', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ services: [], page: 1, pageSize: 20, total: 0 }) });
    vi.stubGlobal('fetch', fetchMock);
    render(<MemoryRouter><ResearchServicesPage /></MemoryRouter>);
    expect(await screen.findByText('No research services have been published yet.')).toBeInTheDocument();
    expect(fetchMock.mock.calls[0][0]).toBe('/api/research-services?page=1');
  });
  it('shows only safe research source links without calling them verified', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ services: [{ id: 'SRV-1', name: 'Service', links: { official_url: 'https://example.org/info', invalid: 'javascript:alert(1)' } }], page: 1, pageSize: 20, total: 1 }) }));
    render(<MemoryRouter><ResearchServicesPage /></MemoryRouter>);
    const link = await screen.findByRole('link', { name: /official url/i });
    expect(link).toHaveAttribute('href', 'https://example.org/info');
    expect(screen.queryByRole('link', { name: /invalid/i })).not.toBeInTheDocument();
    expect(screen.getByText(/not a guarantee of accuracy/i)).toBeInTheDocument();
  });
  it('reports backend failure rather than showing demo records', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    render(<MemoryRouter><ResearchServicesPage /></MemoryRouter>);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load published research services');
  });
  it('fails closed when browser authentication is not configured', () => {
    render(<ResearchReviewPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('Reviewer sign-in is not configured');
    expect(screen.queryByRole('button', { name: 'Sign in' })).not.toBeInTheDocument();
  });
});
