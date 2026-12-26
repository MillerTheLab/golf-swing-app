import type { PoseLandmarker } from '@mediapipe/tasks-vision';
export interface P { x: number; y: number; z: number; v: number }
/** px: image pixels (y down). world: metres relative to the hips, depth inferred by the model. */
export interface Frame { t: number; px: P[] | null; world: P[] | null }
const url = (f: string) => new URL(`./pose/${f}`, document.baseURI).href;
let lm: Promise<PoseLandmarker> | null = null;
async function bytes(u: string, on: (f: number) => void, size: number) {
  const r = await fetch(u); if (!r.ok || !r.body) throw new Error(`Could not load the pose model (${r.status}).`);
  const rd = r.body.getReader(), out: Uint8Array[] = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; out.push(value); n += value.length; on(Math.min(1, n / size)); }
  const b = new Uint8Array(n); let o = 0; for (const c of out) { b.set(c, o); o += c.length; } return b;
}
export function loadPose(on: (f: number) => void) {
  return lm ??= (async () => {
    const { PoseLandmarker } = await import('@mediapipe/tasks-vision');
    const model = await bytes(url('pose_landmarker_full.bin'), on, 9398198);
    const files = { wasmLoaderPath: url('vision_wasm_internal.js'), wasmBinaryPath: url('vision_wasm_internal.wasm') };
    const make = (delegate: 'GPU' | 'CPU') => PoseLandmarker.createFromOptions(files as any, { baseOptions: { modelAssetBuffer: model.slice(), delegate }, runningMode: 'VIDEO', numPoses: 1 });
    try { return await make('GPU'); } catch { return await make('CPU'); }
  })().catch(e => { lm = null; throw e; });
}
const seek = (v: HTMLVideoElement, t: number) => new Promise<void>((ok, no) => {
  const to = setTimeout(() => { v.removeEventListener('seeked', f); no(new Error('The browser stopped decoding this video.')); }, 8000);
  const f = () => { clearTimeout(to); ok(); }; v.addEventListener('seeked', f, { once: true }); v.currentTime = t;
});
let stamp = 0;
export async function trackVideo(v: HTMLVideoElement, on: (stage: 'model' | 'frames', f: number) => void, signal: AbortSignal): Promise<Frame[]> {
  const det = await loadPose(f => on('model', f));
  const D = v.duration, n = Math.min(260, Math.max(24, Math.round(D * 60))), W = v.videoWidth, H = v.videoHeight, out: Frame[] = [];
  v.pause(); stamp += 2000;
  for (let i = 0; i < n; i++) {
    if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');
    const t = Math.min(D - .001, i / (n - 1) * D); await seek(v, t);
    const r = det.detectForVideo(v, stamp += 16), a = r.landmarks[0], w = r.worldLandmarks[0];
    out.push({ t, px: a ? a.map(p => ({ x: p.x * W, y: p.y * H, z: p.z * W, v: p.visibility ?? 0 })) : null, world: w ? w.map(p => ({ x: p.x, y: p.y, z: p.z, v: p.visibility ?? 0 })) : null });
    on('frames', (i + 1) / n);
  }
  return out;
}
