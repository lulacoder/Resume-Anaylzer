import { respond } from '@/lib/backend';

export const maxDuration = 60;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  return respond('rewrite', { analysisId: body?.analysisId }, request);
}
