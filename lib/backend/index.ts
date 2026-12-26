import { createClient } from '../supabase/server';
import { rateLimiter, RATE_LIMITS } from '../rate-limiting';
import { parsePdf } from '../parsePdf';
import { BackendError, execute } from '../../backend/execute.mjs';
import { storage } from './storage';
import { generate, type Publish } from './gemini';

export { BackendError };

type Client = Awaited<ReturnType<typeof createClient>>;
type Auth = { action: string; email: string; password: string; code: string; name: string };
type Options = { signal?: AbortSignal; file?: File; publish?: Publish; origin?: string };

async function authenticate(client: Client, { action, email, password, code, name }: Auth, origin?: string) {
  const auth = client.auth;
  const callback = origin + '/auth/callback';
  const submit = () => {
    switch (action) {
      case 'signup': return auth.signUp({ email, password, options: { emailRedirectTo: callback } });
      case 'login': return auth.signInWithPassword({ email, password });
      case 'callback': return auth.exchangeCodeForSession(code);
      case 'reset': return auth.resetPasswordForEmail(email, { redirectTo: callback + '?recovery=1' });
      case 'password': return auth.updateUser({ password });
      case 'profile': return auth.updateUser({ data: { full_name: name, display_name: name } });
      case 'logout': return auth.signOut();
      default: throw new BackendError(400, 'Invalid authentication request.');
    }
  };
  const { error } = await submit();
  if (error) {
    if (error.status === 429) throw new BackendError(429, 'Too many attempts. Please try again later.');
    throw new BackendError(400, action === 'login' ? 'Check your credentials and confirm your email.' : 'Authentication failed. Please try again.');
  }
  return { success: true };
}

async function extract(file?: File) {
  if (!file || file.size > 5 * 1024 * 1024 || (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf')) {
    throw new BackendError(400, 'Upload a PDF up to 5 MB.');
  }
  const buffer = await file.arrayBuffer();
  if (new TextDecoder().decode(buffer.slice(0, 5)) !== '%PDF-') throw new BackendError(400, 'Invalid PDF.');
  const text = await parsePdf(buffer).catch(() => null);
  if (!text) throw new BackendError(400, 'Upload a readable PDF containing selectable text.');
  return { text };
}

export async function backend(op: string, input: unknown = {}, options: Options = {}) {
  const { file, publish = () => {}, origin } = options;
  const timeout = AbortSignal.timeout(55000);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  const client = op === 'health' ? null : await createClient();
  let db: ReturnType<typeof storage> | undefined;
  let userId: string | undefined;

  // Only Blood can issue these calls. Client input is nested under input.
  async function host(kind: string, data: unknown) {
    signal.throwIfAborted();
    if (!client) throw new BackendError(503, 'Service unavailable.');
    if (kind === 'auth' && op === 'auth') return authenticate(client, data as Auth, origin);
    if (kind === 'identity') {
      const { data: { user } } = await client.auth.getUser();
      if (!user) return null;
      userId = user.id;
      db = storage(client, user.id, publish);
      return { id: user.id };
    }
    if (!userId || !db) throw new BackendError(401, 'Unauthorized');
    switch (kind) {
      case 'read': return db.read(data as Parameters<typeof db.read>[0]);
      case 'save': return db.save(data as Parameters<typeof db.save>[0]);
      case 'limit': {
        const policy = data === 'chat' ? RATE_LIMITS.CHAT : RATE_LIMITS.ANALYSIS;
        const result = rateLimiter.check(data + ':' + userId, policy.limit, policy.windowMs);
        if (!result.allowed) throw new BackendError(429, 'Rate limit exceeded. Please try again later.');
        return null;
      }
      case 'event':
        console.info('Analytics event', { event: data, userId });
        return { success: true };
      case 'parse': return extract(file);
      case 'upload':
        if (!file) throw new BackendError(400, 'Missing file.');
        return db.upload(file);
      case 'analyze':
      case 'rewrite':
      case 'chat':
      case 'package':
        return generate(kind, String(data), signal, publish);
      default: throw new Error('Unsupported backend command');
    }
  }

  try {
    return await execute({ op, input, now: new Date().toISOString(), version: process.env.npm_package_version || '0.1.0' }, host, signal);
  } catch (error) {
    if (timeout.aborted) throw new BackendError(504, 'Request timed out. Please try again.');
    if (error instanceof BackendError) throw error;
    throw new BackendError(503, 'Could not complete the request. Please try again.');
  } finally {
    await db?.cleanup().catch(() => console.error('Resume cleanup failed'));
  }
}

export function failure(error: unknown) {
  const known = error instanceof BackendError;
  return Response.json({ error: known ? error.message : 'Request failed.' }, { status: known ? error.status : 500 });
}

export async function respond(op: string, input: unknown, request: Request) {
  try {
    return Response.json(await backend(op, input, { signal: request.signal, origin: request.headers.get('origin') ?? undefined }));
  } catch (error) {
    return failure(error);
  }
}
