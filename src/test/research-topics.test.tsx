import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import ResearchTopicsPage from '@/pages/public/ResearchTopicsPage';
afterEach(() => vi.unstubAllGlobals());
describe('research topics', () => {
  it('searches published records and links to their details without promising eligibility', async () => {
    const fetcher = vi.fn(async () => ({ok:true,json:async () => ({total:1,pageSize:20,services:[{id:'SRV-5',name:'Published record',department:'Office',jurisdiction:'Punjab',summary:'Research summary'}]})}));
    vi.stubGlobal('fetch', fetcher);
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={['/welfare']}><ResearchTopicsPage /></MemoryRouter>);
    expect(await screen.findByText('Published record')).toBeInTheDocument();
    expect(screen.getByText(/not an eligibility checker/)).toBeInTheDocument();
    expect(screen.getByRole('link', {name:/View record and source links/})).toHaveAttribute('href','/services?id=SRV-5');
    await user.click(screen.getByRole('button', {name:'zakat'}));
    await waitFor(() => expect(fetcher).toHaveBeenCalledWith('/api/research-services?q=zakat&page=1', expect.anything()));
  });
  it('shows a failure rather than fabricated results', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ok:false,status:503})));
    render(<MemoryRouter initialEntries={['/legal']}><ResearchTopicsPage /></MemoryRouter>);
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be loaded');
  });
});
