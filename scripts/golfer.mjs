// Sculpt the golfer once and store it in public/, so phones only have to download it. Skipped when it is already up to date.
import { gzipSync } from 'node:zlib';
import { existsSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
const out = 'public/golfer.bin', src = ['src/scene/body.ts', 'src/scene/sculpt.ts', 'src/scene/pack.ts', 'scripts/golfer.mjs'];
if (!existsSync(out) || src.some(f => statSync(f).mtimeMs > statSync(out).mtimeMs)) {
  const vite = await createServer({ configFile: false, server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
  const { body } = await vite.ssrLoadModule('/src/scene/body.ts'), { pack } = await vite.ssrLoadModule('/src/scene/pack.ts');
  const raw = pack(body(1.25)), gz = gzipSync(raw, { level: 9 }); writeFileSync(out, gz); await vite.close();
  console.log(`golfer.bin: ${(raw.length / 1e6).toFixed(1)} MB, ${(gz.length / 1e6).toFixed(1)} MB compressed`);
}
