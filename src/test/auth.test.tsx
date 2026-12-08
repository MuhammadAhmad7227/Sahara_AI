import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import LoginPage from '@/pages/auth/LoginPage';
import RegisterPage from '@/pages/auth/RegisterPage';
import { renderWithProviders } from '@/test/testUtils';

function renderLogin() {
  return renderWithProviders(
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/dashboard" element={<p>Dashboard page</p>} />
    </Routes>,
    { route: '/login' },
  );
}

describe('Login form', () => {
  it('validates the email before submitting', async () => {
    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText(/^Email/), 'not-an-email');
    await user.type(screen.getByLabelText(/^Password/), 'demo1234');
    await user.click(screen.getByRole('button', { name: /^Log in$/ }));

    expect(await screen.findByText(/Enter a valid email address/i)).toBeInTheDocument();
  });


});

describe('Registration form', () => {
  it('reports mismatched passwords', async () => {
    const user = userEvent.setup();
    renderWithProviders(<RegisterPage />, { route: '/register' });

    await user.type(screen.getByLabelText(/Full name/), 'Ayesha Khan');
    await user.type(screen.getByLabelText(/^Email/), 'ayesha@example.com');
    await user.type(screen.getByLabelText(/^Password/), 'secret123');
    await user.type(screen.getByLabelText(/Confirm password/), 'secret999');
    await user.click(screen.getByRole('button', { name: /Create account/i }));

    expect(await screen.findByText(/Passwords do not match/i)).toBeInTheDocument();
  });

  it('requires the responsible-use acknowledgement', async () => {
    const user = userEvent.setup();
    renderWithProviders(<RegisterPage />, { route: '/register' });

    await user.type(screen.getByLabelText(/Full name/), 'Ayesha Khan');
    await user.type(screen.getByLabelText(/^Email/), 'ayesha@example.com');
    await user.type(screen.getByLabelText(/^Password/), 'secret123');
    await user.type(screen.getByLabelText(/Confirm password/), 'secret123');
    await user.click(screen.getByRole('button', { name: /Create account/i }));

    expect(
      await screen.findByText(/understand that Sahara AI provides information that may need independent verification/i),
    ).toBeInTheDocument();
  });
});
