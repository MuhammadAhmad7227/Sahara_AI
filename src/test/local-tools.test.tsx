import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import LocalDraftPage from '@/pages/public/LocalDraftPage';
import OfficeMapPage from '@/pages/public/OfficeMapPage';

describe('local citizen tools', () => {
  it('creates and edits a local complaint without submitting it', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={['/complaints']}><LocalDraftPage /></MemoryRouter>);
    await user.type(screen.getByLabelText('Recipient or office'), 'Municipal office');
    await user.type(screen.getByLabelText('Subject'), 'Road issue');
    await user.type(screen.getByLabelText('Details and request'), 'Please inspect the road.');
    await user.type(screen.getByLabelText('Your name'), 'Citizen');
    await user.click(screen.getByRole('button', { name: 'Create draft' }));
    expect((screen.getByLabelText('Edit before copying') as HTMLTextAreaElement).value).toContain('Please inspect the road.');
    expect(screen.getByText(/Nothing is submitted or saved/)).toBeInTheDocument();
  });
  it('only creates an external map search after a query is entered', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><OfficeMapPage /></MemoryRouter>);
    expect(screen.queryByRole('link', { name: /Search OpenStreetMap/ })).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Office or place and city'), 'office & Lahore');
    expect(screen.getByRole('link', { name: /Search OpenStreetMap/ })).toHaveAttribute('href', 'https://www.openstreetmap.org/search?query=office%20%26%20Lahore');
  });
});
