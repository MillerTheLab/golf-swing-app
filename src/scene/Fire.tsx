import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { BALL, PAIL, solve, type Size } from '../biomech/solver';
import { clock } from '../store';

/** One step past the ball, on the target line. */
const AT = new THREE.Vector3(BALL.x + .82, 0, BALL.z), OUT = 1.27;
const FLAMES = [[0, 0, .20, .075], [.05, .03, .14, .05], [-.055, .02, .15, .052], [.02, -.05, .13, .048], [-.03, -.045, .11, .042]];
export function Fire({ wet }: { wet: boolean }) {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock: c }) => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, n = calm ? 0 : c.elapsedTime, out = wet ? THREE.MathUtils.smoothstep(clock.t, OUT - .06, OUT + .1) : 0;
    g.current?.children.forEach((o, i) => { o.scale.set(1 - out * .6, Math.max(.001, (1 + .22 * Math.sin(n * 9 + i * 2.1)) * (1 - out)), 1 - out * .6); });
  });
  return <group position={AT}>
    {[.5, 2.1, -.7].map(r => <mesh key={r} position-y={.018} rotation={[Math.PI / 2, 0, r]} castShadow><cylinderGeometry args={[.016, .018, .24, 8]} /><meshStandardMaterial color="#4a3223" roughness={1} /></mesh>)}
    <group ref={g}>{FLAMES.flatMap(([x, z, h, r], i) => [
      <mesh key={i} position={[x, .02, z]}><coneGeometry args={[r, h, 12]} onUpdate={s => { s.computeBoundingBox(); if (s.boundingBox!.min.y < -.001) s.translate(0, h / 2, 0); }} /><meshBasicMaterial color={i % 2 ? '#ff9a1f' : '#ff5a1a'} transparent opacity={.9} /></mesh>,
      <mesh key={i + 'c'} position={[x, .02, z]}><coneGeometry args={[r * .5, h * .55, 10]} onUpdate={s => { s.computeBoundingBox(); if (s.boundingBox!.min.y < -.001) s.translate(0, h * .275, 0); }} /><meshBasicMaterial color="#ffe27a" /></mesh>])}</group>
  </group>;
}
/** Water leaves the open end as it passes the ball and skims to the foot of the fire. Positions depend only on time, so scrubbing works. */
const DROPS = 220, FROM = 1.075, TO = 1.15;
export function Water({ size }: { size: Size }) {
  const ref = useRef<THREE.InstancedMesh>(null), m = useMemo(() => new THREE.Matrix4(), []);
  const drops = useMemo(() => Array.from({ length: DROPS }, (_, i) => {
    const r = (k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
    const t0 = FROM + (TO - FROM) * i / DROPS, b = solve(t0, null, { mode: 'bucket', size }).bucket!;
    const a = r(1) * 6.283, q = Math.sqrt(r(2)) * PAIL.r * .8, n = new THREE.Vector3().crossVectors(b.axis, b.side);
    const p = b.center.clone().addScaledVector(b.axis, PAIL.h * .5).addScaledVector(b.side, Math.cos(a) * q).addScaledVector(n, Math.sin(a) * q);
    const hit = new THREE.Vector3(AT.x + (r(3) - .62) * .62, .012, AT.z + (r(4) - .5) * .30), T = .12 + r(5) * .05;
    const v = hit.clone().sub(p).divideScalar(T); v.y += 4.9 * T;
    return { t0, T, p, v, hit, s: .007 + r(6) * .011 };
  }), [size]);
  useFrame(() => {
    const o = ref.current; if (!o) return;
    drops.forEach((d, i) => {
      const x = clock.t - d.t0, fade = Math.max(0, 1 - (x - d.T) * 1.4);
      if (x < 0 || fade === 0) m.makeScale(0, 0, 0);
      else if (x < d.T) m.makeScale(d.s * 1.9, d.s, d.s).setPosition(d.p.x + d.v.x * x, d.p.y + d.v.y * x - 4.9 * x * x, d.p.z + d.v.z * x);
      else m.makeScale(d.s * 2.4 * fade, .003, d.s * 2.4 * fade).setPosition(d.hit);
      o.setMatrixAt(i, m);
    });
    o.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[undefined, undefined, DROPS]} frustumCulled={false}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#6cc3f2" roughness={.1} transparent opacity={.88} /></instancedMesh>;
}
