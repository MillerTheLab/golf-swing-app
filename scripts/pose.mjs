// The video tracker needs these beside its model. They ship inside the MediaPipe package, so copy them rather than commit them.
import { copyFileSync, mkdirSync } from 'node:fs';
mkdirSync('public/pose', { recursive: true });
for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) copyFileSync(`node_modules/@mediapipe/tasks-vision/wasm/${f}`, `public/pose/${f}`);
