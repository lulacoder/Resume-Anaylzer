import { respond } from '@/lib/backend';
import { ChatSchema } from '@/lib/backend/schemas';

export const maxDuration = 60;

export function GET(request: Request) {
  return respond('workspace', { analysisId: new URL(request.url).searchParams.get('analysisId') }, request);
}

export async function POST(request: Request) {
  const parsed = ChatSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0].message }, { status: 400 });
  return respond('chat', parsed.data, request);
}
