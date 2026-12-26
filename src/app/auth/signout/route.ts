import { backend, failure } from '@/lib/backend';
import { sameOrigin } from '@/lib/backend/origin';

export async function POST(request: Request) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  try {
    await backend('auth', { action: 'logout' });
    return new Response(null, { status: 303, headers: { Location: '/auth/login' } });
  } catch (error) {
    return failure(error);
  }
}
