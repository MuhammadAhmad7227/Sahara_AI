import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { ConversationPreview } from '@/components/home/ConversationPreview';
import { renderWithProviders } from '@/test/testUtils';
import ResearchServicesPage from '@/pages/public/ResearchServicesPage';

describe('Scripted homepage conversation', () => {
  it('discloses that no search or microphone is active and can pause', () => {
    renderWithProviders(<ConversationPreview />);
    expect(screen.getByText(/Scripted example only/)).toBeInTheDocument();
    expect(screen.getByText('Example conversation transcript')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Pause animation' }));
    expect(screen.getByRole('button', { name: 'Play animation' })).toBeInTheDocument();
  });
  it('sends a homepage search to the published directory', async () => {
    const mock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ services: [], page: 1, pageSize: 20, total: 0 }) });
    vi.stubGlobal('fetch', mock);
    renderWithProviders(<ResearchServicesPage />, { route: '/services?q=birth' });
    expect(await screen.findByText(/No published services match/)).toBeInTheDocument();
    expect(screen.getByLabelText('Keywords')).toHaveValue('birth');
    expect(mock).toHaveBeenCalledWith('/api/research-services?page=1&q=birth', expect.anything());
    vi.unstubAllGlobals();
  });
});

describe('Reduced motion', () => {
  it('shows the complete example without animation for reduced-motion users', () => {
    const original = window.matchMedia;
    window.matchMedia = vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() });
    try {
      renderWithProviders(<ConversationPreview />);
      expect(screen.getByRole('button', { name: 'Play animation' })).toBeDisabled();
      expect(screen.getAllByText(/I want to apply for a domicile/).length).toBeGreaterThan(0);
    } finally { window.matchMedia = original; }
  });
});
