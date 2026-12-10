/** Return only an allowlisted category; never expose the provider's raw error text. */
export async function classifyProviderLimit(response) {
  if (response.status !== 429) return 'provider_unavailable';
  try {
    if (!response.body) return 'provider_limit_unknown';
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let text = '';
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        text += decoder.decode(value, { stream: true });
        if (text.length > 16384) { await reader.cancel(); return 'provider_limit_unknown'; }
      }
      text += decoder.decode();
    } finally { reader.releaseLock(); }
    const error = JSON.parse(text)?.error;
    const codes = [error?.code, error?.type];
    if (codes.includes('insufficient_quota') || codes.includes('billing_hard_limit_reached')) return 'provider_billing';
    if (codes.includes('rate_limit_exceeded') || codes.includes('rate_limit_error')) return 'provider_rate_limit';
  } catch { /* malformed or unavailable provider response */ }
  return 'provider_limit_unknown';
}
