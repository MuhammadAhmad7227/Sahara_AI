import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { render, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
  it('sends searches and filters to the published service API and can clear them', async () => {
    const mock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ services: [], page: 1, pageSize: 20, total: 0 }) });
    vi.stubGlobal('fetch', mock);
    render(<MemoryRouter><ResearchServicesPage /></MemoryRouter>);
    await screen.findByText('No research services have been published yet.');
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Keywords'), 'birth certificate');
    await user.type(screen.getByLabelText('Location or jurisdiction'), 'Punjab');
    await user.click(screen.getByRole('button', { name: 'Search' }));
    await screen.findByText(/No published services match these filters/);
    expect(mock.mock.calls.at(-1)?.[0]).toBe('/api/research-services?page=1&q=birth+certificate&jurisdiction=Punjab');
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    await waitFor(() => expect(mock.mock.calls.at(-1)?.[0]).toBe('/api/research-services?page=1'));
    expect(screen.getByLabelText('Keywords')).toHaveValue('');
  });
  it('opens an exact published record from a shareable link', async () => {
    const mock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ services: [{ id: 'SRV-123', name: 'Test service' }], page: 1, pageSize: 20, total: 1 }) });
    vi.stubGlobal('fetch', mock);
    render(<MemoryRouter initialEntries={['/services?id=SRV-123']}><ResearchServicesPage /></MemoryRouter>);
    expect(await screen.findByText('Test service')).toBeInTheDocument();
    expect(mock.mock.calls[0][0]).toBe('/api/research-services?page=1&id=SRV-123');
    expect(screen.getByText('Details and source claims').parentElement).toHaveAttribute('open');
    expect(screen.getByRole('link', { name: 'Browse all published services' })).toHaveAttribute('href', '/services');
  });
  it('fails closed when browser authentication is not configured', () => {
    render(<ResearchReviewPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('Reviewer sign-in is not configured');
    expect(screen.queryByRole('button', { name: 'Sign in' })).not.toBeInTheDocument();
  });
});
