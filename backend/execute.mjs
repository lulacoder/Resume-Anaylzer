import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

export class BackendError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Both targets use the same private, lockstep JSON-lines protocol. A fresh
// process per request isolates memory, session state and cancellation.
export async function execute(request, host, signal, target = process.env.RESUME_TARGET) {
  signal.throwIfAborted();
  const root = join(process.cwd(), 'backend');
  const native = target === 'native';
  const child = spawn(
    native ? join(root, process.platform === 'win32' ? 'resume.exe' : 'resume') : process.execPath,
    native ? [] : ['--no-warnings', join(root, 'wasi.mjs')],
    {
      env: {},
      stdio: native ? ['pipe', 'pipe', 'ignore'] : ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'],
      windowsHide: true,
    },
  );
  const input = child.stdio[native ? 0 : 3];
  const output = child.stdio[native ? 1 : 4];
  const stop = () => child.kill('SIGKILL');
  const lines = createInterface({ input: output, crlfDelay: Infinity });
  child.once('error', () => lines.close());
  input.on('error', stop);
  output.on('error', stop);
  lines.on('error', stop);
  signal.addEventListener('abort', stop, { once: true });
  function write(value) {
    const line = JSON.stringify(value);
    if (Buffer.byteLength(line) >= 8388608) throw new BackendError(413, 'Request too large.');
    input.write(line + '\n');
  }
  try {
    write(request);
    for await (const line of lines) {
      signal.throwIfAborted();
      const { kind, data } = JSON.parse(line);
      if (kind === 'result') return data;
      if (kind === 'error') throw new BackendError(data.status, data.error);
      try {
        const response = await host(kind, data);
        write({ status: 200, data: response });
      } catch (error) {
        if (!(error instanceof BackendError)) throw error;
        write({ status: error.status, error: error.message });
      }
    }
    signal.throwIfAborted();
    throw new BackendError(503, 'Resume backend unavailable.');
  } finally {
    signal.removeEventListener('abort', stop);
    lines.close();
    stop();
  }
}
