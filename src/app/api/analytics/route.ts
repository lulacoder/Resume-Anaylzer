import { respond } from '@/lib/backend';

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  return respond('analytics', { event: body?.event }, request);
}
