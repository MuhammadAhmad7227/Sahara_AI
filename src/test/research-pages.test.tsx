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
