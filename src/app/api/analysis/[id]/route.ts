import { respond } from '@/lib/backend';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return respond('metadata', { analysisId: (await params).id }, request);
}
