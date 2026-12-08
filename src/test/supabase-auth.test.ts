import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
const auth = vi.hoisted(() => ({ signInWithPassword: vi.fn(), signUp: vi.fn(), getSession: vi.fn(), onAuthStateChange: vi.fn(), signOut: vi.fn(), updateUser: vi.fn() }));
vi.mock('@supabase/supabase-js', () => ({ createClient: vi.fn(() => ({ auth })) }));
const user = { id:'u1', email:'x@example.test', created_at:'2026-01-01', user_metadata:{ name:'Test', role:'admin', preferredLanguage:'ur' } };
const session = { user, access_token:'token', expires_at:2000000000 };
beforeEach(() => { vi.resetModules(); vi.clearAllMocks(); vi.stubEnv('VITE_SUPABASE_URL','https://test.example'); vi.stubEnv('VITE_SUPABASE_ANON_KEY','public-key'); });
afterEach(() => { vi.unstubAllEnvs(); });
describe('Supabase citizen auth', () => {
  it('signs in with a real provider session and never trusts user metadata for admin access', async () => {
    auth.signInWithPassword.mockResolvedValue({data:{session}, error:null});
    const { login } = await import('@/services/api/auth');
    const result = await login({email:'x@example.test', password:'password'});
    expect(result.user.role).toBe('citizen'); expect(result.user.preferredLanguage).toBe('ur');
  });
  it('does not invent a session when email confirmation is required', async () => {
    auth.signUp.mockResolvedValue({data:{user, session:null},error:null});
    const { register } = await import('@/services/api/auth');
    expect(await register({name:'Test',email:'x@example.test',password:'password1',confirmPassword:'password1',preferredLanguage:'en'})).toBeNull();
  });
  it('reports incorrect credentials without signing in', async () => {
    auth.signInWithPassword.mockResolvedValue({data:{session:null},error:{message:'Invalid login'}});
    const { login } = await import('@/services/api/auth');
    await expect(login({email:'x@example.test', password:'wrong'})).rejects.toMatchObject({code:'invalid_credentials'});
  });
  it('does not fall back to fake login if configuration is missing', async () => {
    vi.stubEnv('VITE_SUPABASE_URL',''); vi.resetModules();
    const { login } = await import('@/services/api/auth');
    await expect(login({email:'x@example.test',password:'x'})).rejects.toMatchObject({code:'not_configured'});
  });
});
