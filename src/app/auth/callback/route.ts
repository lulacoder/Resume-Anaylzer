import { backend } from '@/lib/backend';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  let destination = searchParams.get('recovery') === '1' ? '/auth/password' : '/dashboard';
  try {
    await backend('auth', { action: 'callback', code: searchParams.get('code') });
  } catch {
    destination = '/auth/login?error=auth_error';
  }
  return new Response(null, { status: 303, headers: { Location: destination } });
}
