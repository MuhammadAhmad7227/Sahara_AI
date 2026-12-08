import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PublishedServiceHighlights } from '@/components/services/PublishedServiceHighlights';
import { renderWithProviders } from '@/test/testUtils';

const response = (services: unknown[], total = services.length) => ({ ok: true, json: async () => ({ services, total }) });
afterEach(() => vi.unstubAllGlobals());

describe('Published service highlights', () => {
  it('shows only the returned published records and their real categories', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response([{ id: 'r-1', name: 'Actual service', category: 'Civic', summary: 'Actual summary', department: 'Office' }]));
    vi.stubGlobal('fetch', fetchMock);
    renderWithProviders(<PublishedServiceHighlights />);
    expect(screen.getByText('Loading published services…')).toBeInTheDocument();
    expect(await screen.findByText('Actual service')).toBeInTheDocument();
    expect(screen.getByText('Actual summary')).toBeInTheDocument();
    expect(screen.getAllByText('Civic')).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'View service details' })).toHaveAttribute('href', '/services#service-r-1');
    expect(fetchMock).toHaveBeenCalledWith('/api/research-services?page=1', expect.objectContaining({ signal: expect.any(AbortSignal) }));
  });
  it('explains when there are no published records', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response([])));
    renderWithProviders(<PublishedServiceHighlights />);
    expect(await screen.findByText(/No research services have been published yet/)).toBeInTheDocument();
  });
  it('shows an error and can retry', async () => {
    const fetchMock = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(response([{ id: 'r-2', name: 'Recovered service' }]));
    vi.stubGlobal('fetch', fetchMock);
    renderWithProviders(<PublishedServiceHighlights />);
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be loaded');
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.getByText('Recovered service')).toBeInTheDocument());
  });
});
