import { respond } from '@/lib/backend';
import { sameOrigin } from '@/lib/backend/origin';
import { getClientIP, rateLimiter, RATE_LIMITS } from '@/lib/rate-limiting';

export async function POST(request: Request) {
  if (!sameOrigin(request) ||
      !request.headers.get('content-type')?.startsWith('application/json')) {
    return Response.json({ error: 'Invalid origin or content type.' }, { status: 403 });
  }
  const input = await request.json().catch(() => null);
  if (!input || input.action === 'callback') return Response.json({ error: 'Invalid request.' }, { status: 400 });
  const { limit, windowMs } = RATE_LIMITS.AUTH;
  if (input.action !== 'logout' && !rateLimiter.check('auth:' + getClientIP(request), limit, windowMs).allowed) {
    return Response.json({ error: 'Too many requests.' }, { status: 429 });
  }
  return respond('auth', input, request);
}
