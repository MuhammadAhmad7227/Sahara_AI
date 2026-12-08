/** Citizen authentication uses the public Supabase client; reviewer permissions are separate. */
import { createClient, type Session, type User } from '@supabase/supabase-js';
import { ApiError, type AuthResult, type LoginRequest, type Language, type RegisterRequest, type UserProfile } from '@/types/domain';

const url = import.meta.env.VITE_SUPABASE_URL;
const publicKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const client = url && publicKey ? createClient(url, publicKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage: window.sessionStorage, storageKey: 'sahara.citizen.auth' },
}) : null;
function backend() {
  if (!client) throw new ApiError(503, 'Account sign-in is not configured yet.', 'not_configured');
  return client;
}
function profile(user: User): UserProfile {
  const language = user.user_metadata?.preferredLanguage;
  return { id: user.id, email: user.email || '', name: String(user.user_metadata?.name || user.email || 'Citizen'), role: 'citizen', preferredLanguage: language === 'ur' || language === 'pa' ? language : 'en', district: typeof user.user_metadata?.district === 'string' ? user.user_metadata.district : null, createdAt: user.created_at, sessionType: 'api' };
}
function result(session: Session): AuthResult { return { user: profile(session.user), token: session.access_token, expiresAt: new Date((session.expires_at || 0) * 1000).toISOString() }; }
export async function login(request: LoginRequest): Promise<AuthResult> {
  const { data, error } = await backend().auth.signInWithPassword({ email: request.email.trim(), password: request.password });
  if (error || !data.session) throw new ApiError(401, 'Unable to sign in. Check your email, password and email confirmation.', 'invalid_credentials');
  return result(data.session);
}
export async function register(request: RegisterRequest): Promise<AuthResult | null> {
  const { data, error } = await backend().auth.signUp({ email: request.email.trim(), password: request.password, options: { data: { name: request.name.trim(), preferredLanguage: request.preferredLanguage }, emailRedirectTo: `${window.location.origin}/login` } });
  if (error) throw new ApiError(400, 'Could not create the account. Check your details or try again later.', 'signup_failed');
  return data.session ? result(data.session) : null;
}
export async function logout(): Promise<void> { const { error } = await backend().auth.signOut(); if (error) throw new ApiError(502, 'Could not sign out. Please try again.', 'logout_failed'); }
export async function currentSession(): Promise<AuthResult | null> { if (!client) return null; const { data, error } = await client.auth.getSession(); return !error && data.session ? result(data.session) : null; }
export function subscribeToSession(callback: (session: AuthResult | null) => void): () => void {
  if (!client) return () => {};
  const { data } = client.auth.onAuthStateChange((_event, session) => { callback(session ? result(session) : null); });
  return () => data.subscription.unsubscribe();
}
export async function requestPasswordReset(_email: string): Promise<void> { throw new ApiError(503, 'Password reset is not available yet. Contact the project administrator.', 'not_available'); }
export async function updateProfile(patch: { name?: string; preferredLanguage?: Language; district?: string | null }): Promise<UserProfile> {
  const { data, error } = await backend().auth.updateUser({ data: patch });
  if (error || !data.user) throw new ApiError(502, 'Could not update your profile.', 'update_failed');
  return profile(data.user);
}
