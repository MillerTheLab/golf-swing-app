import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Line, OrbitControls } from '@react-three/drei';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { BALL, CLUB, TEE, solve, type JointName, type Pose } from '../biomech/solver';
import { SWING_END, T_IMPACT } from '../biomech/keys';
import { faultById } from '../content/faults';
import { partById } from '../content/parts';
import { STAGES } from '../content/stages';
import { clock, swingOptions, useUI, type View } from '../store';
import { useMemory } from '../coach/memory';
import { Course } from './Course';
import { Fire, Water } from './Fire';
import { insetBox } from './inset';
import { GolferRig } from './rig';

type V3 = [number, number, number];
/** External cameras for a right-handed golfer (target = +X, golfer faces +Z). */
const SHOTS: Record<Exclude<View, 'eyes'>, { from: V3; at: V3 }> = {
  face: { from: [0, 1.25, 5.0], at: [0, 1.12, .2] },
  line: { from: [-5.0, 1.35, .42], at: [0, 1.12, .32] },
  rear: { from: [.1, 1.35, -4.8], at: [0, 1.12, .2] },
  free: { from: [2.7, 1.9, 3.7], at: [0, 1.05, .2] },
};
/** With the fire on the ground, step the camera back and aim lower so it stays in frame. */
const shot = (v: Exclude<View, 'eyes'>, fire: boolean) => { const s = SHOTS[v]; return fire ? { from: [s.from[0] * 1.16, s.from[1] + .1, s.from[2] * 1.16] as V3, at: [s.at[0] + .12, s.at[1] - .30, s.at[2]] as V3 } : s; };
/** Drag offset for looking around in first person. */
export const look = { yaw: 0, pitch: 0 };

function place(cam: THREE.PerspectiveCamera, view: View, pose: Pose, k: number, aspect: number, fire = false) {
  cam.aspect = aspect;
  if (view === 'eyes') {
    cam.near = .04; cam.fov = aspect < 1 ? 84 : 74;
    const eye = pose.j.eye.clone(), g = pose.gaze.clone(), up = pose.headUp.clone();
    eye.x *= k; g.x *= k; up.x *= k;
    const right = new THREE.Vector3().crossVectors(g, up);
    // tip the default gaze slightly toward the feet so hands, ball, club and shoes share the frame
    const down = THREE.MathUtils.clamp(-g.y, 0, 1);
    g.applyAxisAngle(right, -.13 * down + look.pitch); up.applyAxisAngle(right, -.13 * down + look.pitch); g.applyAxisAngle(up, look.yaw);
    cam.position.copy(eye); cam.up.copy(up); cam.lookAt(eye.add(g)); cam.layers.set(0);
  } else {
    const s = shot(view, fire); cam.near = .1; cam.up.set(0, 1, 0);
    cam.position.set(s.from[0] * k, s.from[1], s.from[2]); cam.lookAt(s.at[0] * k, s.at[1], s.at[2]);
    cam.fov = fitFov(aspect); cam.layers.set(0); cam.layers.enable(1);
  }
  cam.updateProjectionMatrix();
}
/** Keep a 2.7 m tall, 2.9 m wide swing in frame at 5 m, whatever the window shape. */
const fitFov = (aspect: number) => 2 * Math.atan(Math.max(1.36, 1.42 / aspect) / 5) * 180 / Math.PI;

/** How far the ball flies for each swing length, relative to the full one. Illustrative. */
const CARRY = { hip: .32, half: .55, three: .8, full: 1 };
/** Takeaway drill: the clubhead pushes a second ball until it leaves the grass, then the ball rolls on. */
const LEAVE = Array.from({ length: 300 }, (_, i) => i / 1000).find(t => solve(t).j.clubhead.y > .055) ?? .2;
function rolled(t: number) {
  const at = (x: number) => { const c = solve(x).j.clubhead; return new THREE.Vector3(c.x - .05, BALL.y, c.z); };
  if (t <= LEAVE) return at(t);
  const p = at(LEAVE), v = p.clone().sub(at(LEAVE - .01)).multiplyScalar(100); return p.addScaledVector(v, .22 * (1 - Math.exp(-(t - LEAVE) / .22)));
}
function Swing() {
  const rig = useMemo(() => new GolferRig(), []), right = useMemo(() => new GolferRig().asGhost(), []);
  const { look: skin, part, isolate, hidden, layers, solo, stage, mode, size: length, step, upright, prop, fault: faultId, fixed, ghost } = useUI(), bare = mode !== 'club';
  const opts = useMemo(() => swingOptions(), [mode, length, step, upright, faultId, fixed]), roller = useRef<THREE.Mesh>(null);
  const hand = useMemory(s => s.data.hand), k = hand === 'right' ? 1 : -1;
  const ball = useRef<THREE.Mesh>(null), face = useRef<THREE.Group>(null), lp = useRef<THREE.Mesh>(null), tp = useRef<THREE.Mesh>(null);
  const controls = useRef<any>(null), inset = useMemo(() => new THREE.PerspectiveCamera(), []);
  const { camera, gl, scene, size } = useThree(), view = useUI(s => s.view);
  useEffect(() => rig.setLook(skin, part, isolate, hidden), [rig, skin, part, isolate, hidden]);
  useEffect(() => {
    look.yaw = look.pitch = 0;
    if (view !== 'eyes') { const s = shot(view, prop === 'fire'); place(camera as THREE.PerspectiveCamera, view, solve(0), k, size.width / size.height, prop === 'fire'); if (controls.current) { controls.current.target.set(s.at[0] * k, s.at[1], s.at[2]); controls.current.update(); } }
  }, [view, k, camera, prop === 'fire']);
  useEffect(() => { if (view !== 'eyes') { const c = camera as THREE.PerspectiveCamera; c.fov = fitFov(size.width / size.height); c.updateProjectionMatrix(); } }, [size, view, camera]);

  useFrame((_, dt) => {
    clock.tick(dt);
    const t = clock.t, s = useUI.getState(), pose = solve(t, s.solo, swingOptions(s)); rig.update(pose, s.stage);
    const wrong = s.fault && !s.fixed ? faultById(s.fault) : undefined;
    right.root.visible = !!wrong && s.ghost && wrong.motion !== wrong.target; if (right.root.visible) right.update(solve(t, null, { upright: s.upright, fault: wrong!.target }), s.stage);
    // ball flight: simple ballistic arc, only for the real (unfrozen) swing
    const fl = wrong?.flight, pace = CARRY[s.size] * (fl?.pace ?? 1), f = s.solo ? 0 : Math.max(0, t - T_IMPACT) * pace; const b = ball.current!;
    b.position.set(BALL.x + 46 * f, BALL.y + (fl?.up ?? 17) * f - 4.9 * f * f, BALL.z + (fl ? fl.side * f + fl.curve * f * f : 0)); b.visible = s.mode === 'club' && !s.upright && f < 1.2 && b.position.y > 0;
    if (roller.current) roller.current.position.copy(rolled(t));
    if (face.current) { face.current.position.copy(pose.j.clubhead); face.current.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), pose.faceDir); }
    if (lp.current && tp.current) {
      const l = pose.leadPressure / 100;
      for (const [m, v] of [[lp.current, l], [tp.current, 1 - l]] as const) { const r = .35 + v * .85; m.scale.set(r, r * 1.35, 1); (m.material as THREE.MeshBasicMaterial).opacity = .18 + v * .72; }
    }
    // main view
    const cam = camera as THREE.PerspectiveCamera;
    if (s.view === 'eyes') place(cam, 'eyes', pose, k, size.width / size.height);
    gl.setViewport(0, 0, size.width, size.height); gl.setScissorTest(false); gl.autoClear = true; gl.render(scene, cam);
    gl.shadowMap.autoUpdate = false; // same light, same instant: reuse the shadow map
    // inset view: always shows the other perspective
    const box = insetBox(size.width, size.height), x = size.width - box.w - box.m, y = size.height - box.h - box.m;
    place(inset, s.inset, pose, k, box.w / box.h, s.prop === 'fire');
    gl.autoClear = false; gl.setScissorTest(true); gl.setScissor(x, y, box.w, box.h); gl.setViewport(x, y, box.w, box.h); gl.clearDepth(); gl.render(scene, inset);
    gl.setScissorTest(false); gl.autoClear = true; gl.shadowMap.autoUpdate = true;
  }, 1);

  const samples = useMemo(() => Array.from({ length: 700 }, (_, i) => solve(i / 699 * SWING_END, solo, opts)), [solo, opts]);
  const track = (j: JointName, a: number, b: number) => samples.filter(p => p.t >= a - 1e-6 && p.t <= b + 1e-6).map(p => p.j[j]);
  const shown = faultId ? faultById(faultId) : undefined;
  const ideal = useMemo(() => shown ? Array.from({ length: 300 }, (_, i) => solve(shown.win[0] + i / 299 * (shown.win[1] - shown.win[0]), null, { upright, fault: shown.target }).j.clubhead) : [], [shown, upright]);
  const trails = part ? partById(part)!.trails : [];
  const [w0, w1] = [STAGES[Math.max(0, stage - 1)].t, STAGES[Math.max(1, stage)].t];
  const planeQ = useMemo(() => {
    const a = solve(0), n = new THREE.Vector3().crossVectors(new THREE.Vector3(1, 0, 0), a.shaftDir).normalize(); return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
  }, []);
  return <>
    <group scale={[k, 1, 1]}>
      <primitive object={rig.root} /><primitive object={right.root} />
      <mesh ref={ball} castShadow><sphereGeometry args={[.0214, 24, 16]} /><meshStandardMaterial color="#ffffff" roughness={.35} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[5, .006, BALL.z]}><planeGeometry args={[10, .012]} /><meshBasicMaterial color="#fff" transparent opacity={.75} /></mesh>
      {layers.path && !part && bare && mode !== 'crossed' && <>
        <Line points={track('leadHand', 0, .85)} color="#3fa9f5" lineWidth={2.4} transparent opacity={.75} />
        <Line points={track('leadHand', .85, 1.19)} color="#ff7a1a" lineWidth={3.2} />
        <Line points={track('leadHand', 1.18, SWING_END)} color="#ffffff" lineWidth={1.6} transparent opacity={.5} />
      </>}
      {layers.path && shown && <>
        <Line points={ideal} color="#3fa9f5" lineWidth={fixed ? 3.6 : 2.4} transparent opacity={.85} />
        {!fixed && shown.motion !== shown.target && <Line points={track('clubhead', ...shown.win)} color="#e5352b" lineWidth={3.6} />}
      </>}
      {layers.path && !part && !bare && !shown && <>
        <Line points={track('clubhead', 0, .88)} color="#3fa9f5" lineWidth={2.4} transparent opacity={.75} />
        <Line points={track('clubhead', .85, 1.19)} color="#ff7a1a" lineWidth={3.2} />
        <Line points={track('clubhead', 1.18, SWING_END)} color="#ffffff" lineWidth={1.6} transparent opacity={.5} />
      </>}
      {upright && <group position={[TEE.x, 0, TEE.z]}><mesh position-y={TEE.y / 2} castShadow><cylinderGeometry args={[.009, .012, TEE.y, 12]} /><meshStandardMaterial color="#f4f6f5" /></mesh><mesh position-y={TEE.y + .02} castShadow><sphereGeometry args={[.034, 24, 16]} /><meshStandardMaterial color="#ff7a1a" roughness={.5} /></mesh></group>}
      {bare && !upright && <mesh rotation-x={-Math.PI / 2} position={[BALL.x, .009, BALL.z]}><circleGeometry args={[.032, 32]} /><meshBasicMaterial color="#ff7a1a" /></mesh>}
      {prop === 'fire' && <Fire wet={mode === 'bucket'} />}{mode === 'bucket' && <Water size={length} />}
      {prop === 'towel' && <mesh position={[BALL.x - .152 - .09, .006, BALL.z]} receiveShadow><boxGeometry args={[.18, .012, .36]} /><meshStandardMaterial color="#ffffff" roughness={1} /></mesh>}
      {prop === 'rods' && [.215, BALL.z + .13].map(z => <mesh key={z} position={[.05, .012, z]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[.007, .007, 1.1, 10]} /><meshStandardMaterial color="#ff7a1a" /></mesh>)}
      {prop === 'roller' && <mesh ref={roller} castShadow><sphereGeometry args={[.0214, 24, 16]} /><meshStandardMaterial color="#ffd23f" roughness={.35} /></mesh>}
      {trails.filter(j => !bare || j !== 'clubhead').map(j => <group key={j}>
        <Line points={track(j, 0, SWING_END)} color="#ffffff" lineWidth={1.6} transparent opacity={.55} depthTest={false} />
        <Line points={track(j, w0, w1)} color="#ff7a1a" lineWidth={5} depthTest={false} />
      </group>)}
      {layers.plane && !bare && !upright && <mesh quaternion={planeQ} position={[0, .78, BALL.z - .78 / Math.tan(CLUB.lie * Math.PI / 180)]}>
        <ringGeometry args={[.05, 1.55, 64]} /><meshBasicMaterial color="#3fa9f5" transparent opacity={.2} side={THREE.DoubleSide} depthWrite={false} /></mesh>}
      {layers.pressure && <>
        <mesh ref={lp} rotation-x={-Math.PI / 2} position={[.24, .012, .07]}><circleGeometry args={[.13, 40]} /><meshBasicMaterial color="#ff7a1a" transparent depthWrite={false} /></mesh>
        <mesh ref={tp} rotation-x={-Math.PI / 2} position={[-.23, .012, .07]}><circleGeometry args={[.13, 40]} /><meshBasicMaterial color="#ff7a1a" transparent depthWrite={false} /></mesh>
      </>}
      {layers.face && !bare && <group ref={face}>
        <mesh position-x={.17} rotation-z={-Math.PI / 2}><cylinderGeometry args={[.007, .007, .26, 10]} /><meshBasicMaterial color="#e5352b" /></mesh>
        <mesh position-x={.33} rotation-z={-Math.PI / 2}><coneGeometry args={[.024, .07, 16]} /><meshBasicMaterial color="#e5352b" /></mesh>
      </group>}
    </group>
    {view !== 'eyes' && <OrbitControls ref={controls} target={(([x, y, z]) => [x * k, y, z] as V3)(shot(view, prop === 'fire').at)} minDistance={.6} maxDistance={9} maxPolarAngle={1.62} enableDamping={false} />}
  </>;
}

export default function Stage3D() {
  const drag = useRef<{ x: number; y: number } | null>(null);
  return <Canvas shadows="percentage" dpr={[1, 2]} camera={{ fov: 74, near: .04, far: 900 }} gl={{ antialias: true, preserveDrawingBuffer: false }}
    aria-label="3D golfer" role="img" style={{ touchAction: 'none' }}
    onPointerDown={e => { if (useUI.getState().view === 'eyes') { drag.current = { x: e.clientX, y: e.clientY }; (e.target as Element).setPointerCapture?.(e.pointerId); } }}
    onPointerMove={e => { if (!drag.current) return; look.yaw += (e.clientX - drag.current.x) * .004; look.pitch += (e.clientY - drag.current.y) * .004; look.yaw = THREE.MathUtils.clamp(look.yaw, -1.7, 1.7); look.pitch = THREE.MathUtils.clamp(look.pitch, -.7, 1.9); drag.current = { x: e.clientX, y: e.clientY }; }}
    onPointerUp={() => { drag.current = null; }} onDoubleClick={() => { look.yaw = look.pitch = 0; }}>
    <fog attach="fog" args={['#dfe3d6', 60, 330]} />
    <hemisphereLight args={['#dff0ff', '#6d8a4c', 1.5]} />
    <directionalLight position={[-3.2, 6, 4.2]} intensity={2.6} color="#fff0d6" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-.0004} shadow-normalBias={.012}
      shadow-camera-left={-2.4} shadow-camera-right={2.4} shadow-camera-top={2.6} shadow-camera-bottom={-1.6} shadow-camera-far={14} />
    <Course /><Swing />
  </Canvas>;
}
