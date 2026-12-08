/** Test-only auth fixture for UI route-guard tests; not a production identity provider. */
import type { LoginRequest, UserProfile } from '@/types/domain';
const key = 'test.fixture.session';
export async function login(request: LoginRequest) {
  const role = request.email.startsWith('admin@') ? 'admin' : 'citizen';
  const user: UserProfile = { id: role, name: role === 'admin' ? 'Admin' : 'Citizen', email: request.email, role, preferredLanguage:'en', district:null, createdAt:'2026-01-01', sessionType:'api' };
  const session = { user, token:'fixture', expiresAt:'2099-01-01' }; localStorage.setItem(key,JSON.stringify(session)); return session;
}
export async function currentSession() { const v = localStorage.getItem(key); return v ? JSON.parse(v) : null; }
export function subscribeToSession() { return () => {}; }
export async function logout() { localStorage.removeItem(key); }
export async function register() { return null; }
export async function updateProfile() { throw new Error('Not implemented'); }
export async function requestPasswordReset() { throw new Error('Not implemented'); }
