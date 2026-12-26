type AccountRequest =
  | { action: 'login' | 'signup'; email: string; password: string }
  | { action: 'reset'; email: string }
  | { action: 'password'; password: string }
  | { action: 'profile'; name: string }
  | { action: 'logout' };

export async function authenticate(input: AccountRequest) {
  const response = await fetch('/api/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new Error(result?.error || 'Unable to complete the request.');
  }
}
