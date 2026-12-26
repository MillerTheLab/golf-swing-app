import { useMemo } from 'react';
import * as THREE from 'three';

/** Low morning sun, mown tee, treeline, one flag on the target line. */
export function Course() {
  const turf = useMemo(() => {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!;
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    g.fillStyle = '#5d9a47'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 26000; i++) { const l = 30 + rnd() * 22; g.fillStyle = `hsla(${96 + rnd() * 18},${34 + rnd() * 16}%,${l}%,.5)`; g.fillRect(rnd() * 512, rnd() * 512, 1.2, 2 + rnd() * 5); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(260, 260); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
  }, []);
  const stripes = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 4; c.height = 64; const g = c.getContext('2d')!;
    g.clearRect(0, 0, 4, 64); g.fillStyle = 'rgba(235,255,190,.16)'; g.fillRect(0, 0, 4, 32); g.fillStyle = 'rgba(10,50,20,.13)'; g.fillRect(0, 32, 4, 32);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 9); t.colorSpace = THREE.SRGBColorSpace; return t;
  }, []);
  const sky = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 p; void main(){ float h=max(p.y,0.); vec3 lo=vec3(.94,.90,.80), mid=vec3(.62,.80,.90), hi=vec3(.25,.50,.76);
      vec3 c=mix(lo,mid,smoothstep(0.,.16,h)); c=mix(c,hi,smoothstep(.12,.75,h)); c+=vec3(.22,.14,.03)*pow(max(dot(p,normalize(vec3(-.5,.32,.55))),0.),24.); gl_FragColor=vec4(c,1.); }`,
  }), []);
  const trees = useMemo(() => {
    let s = 41; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    return Array.from({ length: 150 }, () => { const a = r() * Math.PI * 2, d = 75 + r() * 70, h = 6 + r() * 9; return { x: Math.cos(a) * d + 40, z: Math.sin(a) * d, h, w: h * (.28 + r() * .24), c: r() }; })
      .filter(t => !(Math.abs(t.z) < 26 && t.x > 0));
  }, []);
  return <group>
    <mesh material={sky} scale={400}><sphereGeometry args={[1, 32, 16]} /></mesh>
    <mesh rotation-x={-Math.PI / 2} receiveShadow><circleGeometry args={[320, 64]} /><meshStandardMaterial map={turf} roughness={1} /></mesh>
    <mesh rotation-x={-Math.PI / 2} position={[70, .003, 0]}><planeGeometry args={[170, 44]} /><meshBasicMaterial map={stripes} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-60} /></mesh>
    <mesh rotation-x={-Math.PI / 2} position={[140, .02, 0]}><circleGeometry args={[13, 48]} /><meshStandardMaterial color="#8cc466" roughness={1} /></mesh>
    <group position={[140, 0, 0]}>
      <mesh position-y={1.6}><cylinderGeometry args={[.06, .06, 3.2, 8]} /><meshStandardMaterial color="#fff" /></mesh>
      <mesh position={[0, 2.7, .75]}><boxGeometry args={[.04, .9, 1.4]} /><meshStandardMaterial color="#e5352b" /></mesh>
    </group>
    <Trees list={trees} />
  </group>;
}

interface Tree { x: number; z: number; h: number; w: number; c: number }
function Trees({ list }: { list: Tree[] }) {
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ flatShading: true, roughness: 1 }), list.length);
    const o = new THREE.Object3D(), c = new THREE.Color();
    list.forEach((t, i) => { o.position.set(t.x, t.h * .5, t.z); o.scale.set(t.w, t.h * .52, t.w); o.rotation.y = t.c * 6; o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setHSL(.29 + t.c * .05, .32, .2 + t.c * .09)); });
    m.frustumCulled = false; return m;
  }, [list]);
  return <primitive object={mesh} />;
}
