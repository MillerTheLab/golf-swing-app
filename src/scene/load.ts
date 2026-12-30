import type { Body } from './body';
import { unpack } from './pack';
import { useUI } from '../store';

let job: Promise<Body> | null = null;
/** Fetch the sculpted golfer once. If the file can't be read, sculpt it here instead: slower, but it always works. */
export function loadBody(): Promise<Body> {
  return job ??= (async () => {
    try {
      const r = await fetch('./golfer.bin'); if (!r.ok || !r.body) throw new Error(`golfer.bin: ${r.status}`);
      const total = +(r.headers.get('content-length') ?? 0) || 2.5e6, read = r.body.getReader(), parts: Uint8Array[] = []; let got = 0;
      for (;;) { const { done, value } = await read.read(); if (done) break; parts.push(value); got += value.length; useUI.setState({ loaded: Math.min(.95, got / total) }); }
      const raw = new Blob(parts as BlobPart[]), first = new Uint8Array(await raw.slice(0, 2).arrayBuffer()), zipped = first[0] === 0x1f && first[1] === 0x8b; // some hosts unzip it on the way
      return unpack(await (zipped ? new Response(raw.stream().pipeThrough(new DecompressionStream('gzip'))) : new Response(raw)).arrayBuffer());
    } catch (e) { console.warn('Sculpting the golfer on this device', e); return (await import('./body')).body(1.6); }
  })();
}
