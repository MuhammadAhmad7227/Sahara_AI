import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import PublishedReadinessPage from '@/pages/public/PublishedReadinessPage';
import DocumentTextPage from '@/pages/public/DocumentTextPage';
vi.mock('@/services/api/scamImage', () => ({ extractScamImageText: vi.fn(async () => 'Recognized words') }));
afterEach(() => vi.unstubAllGlobals());
describe('published readiness and local OCR', () => {
  it('shows published document details and allows local notes', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({total: 1, page: 1, pageSize: 20, services: [{id:'SRV-001', name:'Birth registration', department:'Office', jurisdiction:'Punjab', documents:'Proof of birth'}]}) })));
    const user = userEvent.setup(); render(<MemoryRouter><PublishedReadinessPage /></MemoryRouter>);
    await user.click(await screen.findByRole('button', {name: /Birth registration/}));
    expect(screen.getByText('Proof of birth')).toBeInTheDocument();
    expect(screen.getByRole('link', {name: /View full record/})).toHaveAttribute('href', '/services?id=SRV-001');
    await user.type(screen.getByLabelText(/Your private notes/), 'Confirm with office');
    expect(screen.getByLabelText(/Your private notes/)).toHaveValue('Confirm with office');
  });
  it('requires consent and displays OCR output', async () => {
    const user = userEvent.setup(); render(<DocumentTextPage />);
    await user.upload(screen.getByLabelText('Document image'), new File(['image'], 'sample.png', {type:'image/png'}));
    expect(screen.getByRole('button', {name:'Extract text'})).toBeDisabled();
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', {name:'Extract text'}));
    await waitFor(() => expect(screen.getByLabelText('Extracted text — editable')).toHaveValue('Recognized words'));
  });
});
