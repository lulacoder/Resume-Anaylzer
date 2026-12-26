import { backend, failure } from '@/lib/backend';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const file = form?.get('resume');
  if (!(file instanceof File)) return Response.json({ error: 'Resume file is required.' }, { status: 400 });
  const input = {
    size: file.size,
    jobTitle: String(form?.get('jobTitle') ?? '').trim(),
    jobDescription: String(form?.get('jobDescription') ?? '').trim(),
  };
  if (input.jobTitle.length > 160 || input.jobDescription.length > 20000) {
    return Response.json({ error: 'Job title or description is too long.' }, { status: 400 });
  }
  const writer = new TransformStream<Uint8Array>();
  const output = writer.writable.getWriter();
  const encoder = new TextEncoder();
  const cancel = new AbortController();
  const signal = AbortSignal.any([request.signal, cancel.signal]);
  const publish = (event: Record<string, unknown>) => {
    if (!signal.aborted) {
      void output.write(encoder.encode(JSON.stringify(event) + '\n')).catch(() => cancel.abort());
    }
  };
  // Preserve HTTP errors until Blood requests the first streaming operation.
  let start!: (response: Response) => void;
  const response = new Promise<Response>(resolve => { start = resolve; });
  let streaming = false;
  const stream = (event: Record<string, unknown>) => {
    if (!streaming) {
      streaming = true;
      start(new Response(writer.readable, { headers: {
        'Content-Type': 'application/x-ndjson; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
      } }));
    }
    publish(event);
  };
  void backend('analyze', input, { file, signal, publish: stream })
    .then(analysis => stream({ type: 'complete', analysis }))
    .catch(async error => {
      const result = failure(error);
      if (!streaming) start(result);
      else publish({ type: 'error', ...await result.json() });
    })
    .finally(() => output.close().catch(() => {}));
  return response;
}
