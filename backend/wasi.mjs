import { readFileSync } from 'node:fs';
import { WASI } from 'node:wasi';

// Dedicated descriptors keep the blocking WASI streams separate from Node's
// nonblocking standard streams. No environment or filesystem is preopened.
const wasi = new WASI({ version: 'preview1', stdin: 3, stdout: 4 });
const program = await WebAssembly.compile(readFileSync(new URL('./resume.wasm', import.meta.url)));
process.exitCode = wasi.start(await WebAssembly.instantiate(program, wasi.getImportObject()));
