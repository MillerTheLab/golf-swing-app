import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { BALL } from '../biomech/solver';

/** Direction to the morning sun. The light, the sky and every reflection use this one value. */
export const SUN = new THREE.Vector3(-3.7, 4.7, 4.1).normalize();
const seeded = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const NOISE = `float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float n2(vec2 x){ vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n2(p); p=p*2.03+7.1; a*=.5; } return s; }`;
const skyMaterial = (land: boolean) => new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN } }, defines: land ? { LAND: '' } : {},
  vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 p; uniform vec3 sun; ${NOISE}
    void main(){ vec3 d=normalize(p); float h=max(d.y,0.), s=max(dot(d,sun),0.);
      vec3 c=mix(vec3(.86,.80,.66),vec3(.40,.62,.86),smoothstep(0.,.20,h)); c=mix(c,vec3(.085,.22,.52),smoothstep(.10,.85,h));
      c+=vec3(1.,.78,.45)*(pow(s,6.)*.16+pow(s,60.)*.45+pow(s,900.)*4.);
      if(h>.015){ vec2 q=d.xz/(h+.16)*1.05; float n=fbm(q+vec2(3.1,.4)), m=fbm(q*1.0+sun.xz*.16+vec2(3.1,.4)); float k=smoothstep(.50,.78,n)*smoothstep(.015,.13,h);
        vec3 lit=mix(vec3(.62,.66,.74),vec3(1.35,1.24,1.08),clamp(.62+(n-m)*3.2+s*.25,0.,1.)); c=mix(c,lit,k*.88); }
      #ifdef LAND
      if(d.y<0.) c=mix(vec3(.46,.50,.34),vec3(.075,.135,.035),smoothstep(0.,-.12,d.y));
      #endif
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

/** Image-based lighting: the sky and ground are rendered once into a blurred cube that lights and reflects off everything. */
function SkyLight() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const maker = new THREE.PMREMGenerator(gl), s = new THREE.Scene(), m = new THREE.Mesh(new THREE.SphereGeometry(50, 64, 32), skyMaterial(true)); s.add(m);
    const map = maker.fromScene(s, .012); scene.environment = map.texture; scene.environmentIntensity = 1.05;
    m.geometry.dispose(); m.material.dispose(); maker.dispose(); return () => { scene.environment = null; map.dispose(); };
  }, [gl, scene]);
  return null;
}

/** Close-cut turf as a colour map and a matching normal map. */
function turfMaps() {
  const N = 512, rnd = seeded(7), h = new Float32Array(N * N), shade = new Float32Array(N * N);
  for (let i = 0; i < 15000; i++) { // blades drawn as short leaning strokes that wrap round the edges
    const x = rnd() * N, y = rnd() * N, a = rnd() * 6.283, l = 5 + rnd() * 9, t = .35 + rnd() * .65, c = rnd();
    for (let s = 0; s < l; s++) { const X = (x + Math.cos(a) * s + N) & (N - 1), Y = (y + Math.sin(a) * s + N) & (N - 1), k = Y * N + X, v = t * (.35 + .65 * s / l); if (v > h[k]) { h[k] = v; shade[k] = c; } }
  }
  const make = (f: (i: number, x: number, y: number) => [number, number, number]) => {
    const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d')!, d = g.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, [r, G, b] = f(i, x, y); d.data[i * 4] = r; d.data[i * 4 + 1] = G; d.data[i * 4 + 2] = b; d.data[i * 4 + 3] = 255; }
    g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(640, 640); t.anisotropy = 16; return t;
  };
  const map = make(i => { const v = .42 + .58 * h[i], w = shade[i]; return [(72 + 44 * w) * v, (126 + 24 * w) * v, (40 + 16 * w) * v]; }); map.colorSpace = THREE.SRGBColorSpace;
  const normalMap = make((i, x, y) => { const dx = h[y * N + ((x + 1) & (N - 1))] - h[i], dy = h[((y + 1) & (N - 1)) * N + x] - h[i], l = Math.hypot(dx, dy, .9); return [128 - 127 * dx / l, 128 + 127 * dy / l, 128 + 127 * .9 / l]; });
  return { map, normalMap };
}
const GREEN = 140;
function Ground() {
  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ ...turfMaps(), roughness: .92, normalScale: new THREE.Vector2(.8, .8) });
    m.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=vec2(position.x,-position.y);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vG; ${NOISE}`).replace('#include <map_fragment>', `#include <map_fragment>
        { float edge=(fbm(vG*.09)-.5)*9., fair=smoothstep(1.2,-1.2,abs(vG.y)-21.-edge)*smoothstep(-24.,-20.,vG.x), putt=smoothstep(.5,-.5,length((vG-vec2(${GREEN}.,0.))*vec2(1.,.82))-13.-edge*.25);
          float cut=smoothstep(-.06,.06,sin(vG.y*.86)), big=fbm(vG*.045), mid=fbm(vG*.7);
          vec3 rough=diffuseColor.rgb*vec3(1.12,1.04,.86)*(.72+.6*mid), mown=diffuseColor.rgb*mix(vec3(1.18,1.24,1.10),vec3(1.62,1.58,1.42),cut);
          diffuseColor.rgb=mix(rough,mown,fair); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.56,.16)*(.92+.14*step(0.,sin(vG.x*2.2))),putt); diffuseColor.rgb*=.78+.44*big;
          float sand=0.; vec2 b1=(vG-vec2(118.,15.))*vec2(.16,.27), b2=(vG-vec2(131.,-19.))*vec2(.20,.22); sand=max(smoothstep(1.06,.94,length(b1)+edge*.03),smoothstep(1.06,.94,length(b2)-edge*.03)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.64,.46)*(.86+.2*mid),sand); }`);
    };
    return m;
  }, []);
  return <mesh rotation-x={-Math.PI / 2} receiveShadow material={mat}><circleGeometry args={[340, 128]} /></mesh>;
}

/** Real blades around the golfer, thinning into the turf texture. */
function Grass({ count }: { count: number }) {
  const mesh = useMemo(() => {
    const g = new THREE.BufferGeometry(), S = 3, pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [];
    for (let i = 0; i <= S; i++) { const t = i / S, w = .5 * (1 - t * t * .92), z = t * t * .42, c = .34 + .78 * t; for (const s of [-1, 1]) { pos.push(s * w, t, z); nor.push(s * .35, .86, -.25); col.push(c, c, c * .9); } }
    for (let i = 0; i < S; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .62, vertexColors: true }), count), o = new THREE.Object3D(), c = new THREE.Color(), rnd = seeded(91);
    for (let i = 0; i < count; i++) {
      const r = 3.1 * Math.pow(rnd(), .72), a = rnd() * 6.283, x = Math.cos(a) * r + .1, z = Math.sin(a) * r + .35, near = Math.hypot(x - BALL.x, z - BALL.z), h = (.011 + rnd() * .014) * (1 - .8 * THREE.MathUtils.smoothstep(r, 1.7, 3.1)) * (near < .035 ? .45 : 1);
      o.position.set(x, 0, z); o.rotation.set((rnd() - .5) * .9, rnd() * 6.283, (rnd() - .5) * .7, 'YXZ'); o.scale.set(.0024 + rnd() * .0016, h, h); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.setHSL(.262 + rnd() * .045, .46 + rnd() * .16, .27 + rnd() * .13));
    }
    m.receiveShadow = true; m.frustumCulled = false; return m;
  }, [count]);
  useEffect(() => () => { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); mesh.dispose(); }, [mesh]);
  return <primitive object={mesh} />;
}

function leafTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!, r = seeded(5);
  for (let i = 0; i < 46; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 46; g.save(); g.translate(64 + Math.cos(a) * d, 64 + Math.sin(a) * d); g.rotate(r() * 6.283); const l = 175 + r() * 80; g.fillStyle = `rgb(${l},${l},${l * .92})`; g.beginPath(); g.ellipse(0, 0, 5 + r() * 3, 11 + r() * 5, 0, 0, 7); g.fill(); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** Leafy trees: a branching trunk and a few hundred leaf sprays set on overlapping crowns, lit as if each crown were round. */
function Trees({ leaves }: { leaves: number }) {
  const meshes = useMemo(() => {
    const r = seeded(41), tex = leafTexture(), leafMat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: .4, side: THREE.DoubleSide, roughness: .8 }), bark = new THREE.MeshStandardMaterial({ color: '#4a4138', roughness: .95 });
    leafMat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{ vec2 q=fwidth(vMapUv)*128.; diffuseColor.rgb/=max(texture2D(map,vMapUv).a,.25); diffuseColor.a*=1.+max(0.,log2(max(q.x,q.y)))*.45; }').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); }; // keep the crown's roundness on both sides of a leaf
    const spots = Array.from({ length: 170 }, () => { const a = r() * 6.283, d = 74 + r() * 74; return { x: Math.cos(a) * d + 40, z: Math.sin(a) * d, h: 9 + r() * 9, c: r() }; }).filter(t => !(Math.abs(t.z) < 27 && t.x > 0));
    const out: THREE.InstancedMesh[] = [], o = new THREE.Object3D(), col = new THREE.Color();
    for (let k = 0; k < 4; k++) {
      const crowns = Array.from({ length: 7 }, (_, i) => { const a = i * 2.4 + r(), d = i ? .15 + r() * .13 : 0; return { x: Math.cos(a) * d, y: .52 + r() * .30 + (i ? 0 : .10), z: Math.sin(a) * d, r: .13 + r() * .09 }; });
      const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], v = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Quaternion(), mid = new THREE.Vector3(0, .58, 0), color: number[] = [];
      for (let i = 0; i < leaves; i++) {
        const c = crowns[i % 7], u = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - u * u); n.set(Math.cos(a) * s, u, Math.sin(a) * s); const p = new THREE.Vector3(c.x, c.y, c.z).addScaledVector(n, c.r * (.72 + r() * .32));
        n.multiplyScalar(.6).add(v.copy(p).sub(mid).normalize()).normalize(); q.setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)); const w = .024 + r() * .018, b = pos.length / 3, deep = .45 + .55 * THREE.MathUtils.smoothstep(p.distanceTo(mid), .08, .32);
        for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(x * w, y * w, 0).applyQuaternion(q).add(p); pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); uv.push((x + 1) / 2, (y + 1) / 2); color.push(deep, deep, deep); }
        idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); g.setIndex(idx); leafMat.vertexColors = true;
      const trunk = new THREE.LatheGeometry([[.034, 0], [.022, .05], [.017, .3], [.010, .62]].map(([a, b]) => new THREE.Vector2(a, b)), 12), mine = spots.filter((_, i) => i % 4 === k);
      const A = new THREE.InstancedMesh(g, leafMat, mine.length), B = new THREE.InstancedMesh(trunk, bark, mine.length);
      mine.forEach((t, i) => { o.position.set(t.x, 0, t.z); o.scale.set(t.h * 1.12, t.h, t.h * 1.12); o.rotation.y = t.c * 40; o.updateMatrix(); A.setMatrixAt(i, o.matrix); B.setMatrixAt(i, o.matrix); A.setColorAt(i, col.setHSL(.22 + t.c * .07, .42, .19 + ((t.c * 7) % 1) * .10)); });
      A.frustumCulled = B.frustumCulled = false; out.push(A, B);
    }
    return out;
  }, [leaves]);
  return <>{meshes.map((m, i) => <primitive key={i} object={m} />)}</>;
}
/** Rolling hills behind the trees, fading into the haze. */
function Hills() {
  const parts = useMemo(() => [[205, 15, '#56734a', 3], [262, 30, '#7590a0', 8]].map(([R, H, c, s]) => {
    const n = 200, pos: number[] = [], idx: number[] = [], f = (a: number) => .45 + .28 * Math.sin(a * 3 + +s) + .17 * Math.sin(a * 7 + +s * 2) + .06 * Math.sin(a * 23 + +s);
    for (let i = 0; i <= n; i++) { const a = i / n * 6.28318, h = Math.max(.08, f(a)) * +H; for (const [y, k] of [[-1, 1], [h * .7, 1.03], [h, 1.08]]) pos.push(Math.cos(a) * +R * k + 40, y, Math.sin(a) * +R * k); }
    for (let i = 0; i < n; i++) for (const j of [0, 1]) { const a = i * 3 + j, b = a + 3; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return { g, c: c as string };
  }), []);
  return <>{parts.map((p, i) => <mesh key={i} geometry={p.g}><meshStandardMaterial color={p.c} roughness={1} side={THREE.DoubleSide} /></mesh>)}</>;
}
function Flag() {
  const g = useMemo(() => new THREE.PlaneGeometry(1.5, .95, 24, 12).translate(.75, 0, 0), []), base = useMemo(() => (g.attributes.position.array as Float32Array).slice(), [g]);
  useFrame(({ clock }) => {
    const p = g.attributes.position, t = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : clock.elapsedTime;
    for (let i = 0; i < p.count; i++) { const x = base[i * 3]; p.setZ(i, Math.sin(x * 5 - t * 5 + base[i * 3 + 1]) * .12 * x); } p.needsUpdate = true; g.computeVertexNormals();
  });
  return <group position={[GREEN, 0, 0]}><mesh position-y={1.6}><cylinderGeometry args={[.05, .05, 3.2, 16]} /><meshStandardMaterial color="#f4f4ee" roughness={.4} /></mesh><mesh geometry={g} position={[0, 2.7, 0]} rotation-y={-Math.PI / 2 - .3}><meshStandardMaterial color="#d8291f" side={THREE.DoubleSide} roughness={.7} /></mesh></group>;
}

/** Morning on the course: everything here is lit by the same sky and sun. */
export function Course({ tier }: { tier: number }) {
  const sky = useMemo(() => skyMaterial(false), []);
  return <group>
    <SkyLight />
    <mesh material={sky} scale={420}><sphereGeometry args={[1, 64, 32]} /></mesh>
    <Ground /><Grass count={[68000, 30000, 18000, 12000][tier]} /><Hills /><Trees leaves={[1300, 700, 700, 350][tier]} /><Flag />
  </group>;
}

/** Golf ball with real dimples. */
export function ballGeometry(r = .0214) {
  const g = new THREE.SphereGeometry(r, 160, 110), p = g.attributes.position, n = 336, c = Array.from({ length: n }, (_, i) => { const y = 1 - 2 * (i + .5) / n, s = Math.sqrt(1 - y * y), a = i * 2.399963; return [Math.cos(a) * s, y, Math.sin(a) * s]; }), w = .088;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r; let d = 9; const at = Math.round((1 - y) * n / 2);
    for (let k = Math.max(0, at - 26); k < Math.min(n, at + 26); k++) { const q = c[k], e = Math.hypot(x - q[0], y - q[1], z - q[2]); if (e < d) d = e; }
    const k = d < w ? 1 - .016 * (1 - (d / w) ** 2) : 1; p.setXYZ(i, x * r * k, y * r * k, z * r * k);
  }
  g.computeVertexNormals(); return g;
}
