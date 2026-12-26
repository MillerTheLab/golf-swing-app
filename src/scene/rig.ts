import * as THREE from 'three';
import { PAIL, type JointName, type Pose } from '../biomech/solver';
import type { PartId } from '../content/types';
import type { Look } from '../store';

const V = THREE.Vector3, UP = new V(0, 1, 0);
const HEAD_LAYER = 1; // hidden from the golfer's own eyes
type Slot = 'skin' | 'shirt' | 'trouser' | 'shoe' | 'sole' | 'glove' | 'cap' | 'belt' | 'steel' | 'grip' | 'bone' | 'joint' | 'muscle';
const COLORS: Record<Slot, string> = {
  skin: '#c98f6b', shirt: '#f4f6f5', trouser: '#27364a', shoe: '#ffffff', sole: '#d9d9d2', glove: '#fbfbfb', cap: '#1f3d6b',
  belt: '#8a5a34', steel: '#cdd3d8', grip: '#1c1d20', bone: '#efe8d6', joint: '#6fb7d6', muscle: '#c23b3b',
};
const ACCENT = new THREE.Color('#ff7a1a');

/** How hard each muscle group is typically working, 0-3, per stage. Simplified teaching values. */
const GROUPS = ['glutes', 'quads', 'obliques', 'lats', 'pecs', 'delts', 'forearms', 'calves'] as const;
type Group = typeof GROUPS[number];
const EFFORT: Record<Group, number[]> = {
  //          add tk eb mb top tr ed de im et fi
  glutes:   [.5, .6, .8, 1, 1.4, 2.4, 3, 2.8, 2.4, 1.6, .8],
  quads:    [.8, .8, .8, .9, 1, 1.8, 2.4, 2.6, 2.4, 1.4, .8],
  obliques: [.3, 1, 1.2, 1.4, 1.6, 2, 2.8, 3, 2.6, 1.8, .8],
  lats:     [.3, .6, .8, 1, 1.2, 2, 2.6, 2.2, 1.6, 1, .5],
  pecs:     [.3, .5, .5, .6, .8, 1.4, 2.6, 3, 2.6, 1.6, .5],
  delts:    [.3, .8, 1.2, 1.4, 1.4, 1, 1, 1.2, 1.4, 1.4, .9],
  forearms: [.8, .9, 1.2, 1.3, 1.4, 1.5, 1.8, 2.4, 3, 2, .8],
  calves:   [.4, .5, .5, .5, .6, 1, 1.4, 2, 2.4, 1.6, 1],
};

const lathe = (pts: [number, number][]) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 32);
interface Limb { o: THREE.Object3D; a: JointName; b: JointName; stretch: boolean }

export class GolferRig {
  root = new THREE.Group();
  private mats = new Map<string, THREE.MeshStandardMaterial>();
  private limbs: Limb[] = [];
  private flesh: THREE.Object3D[] = []; private bones: THREE.Object3D[] = []; private muscles: { o: THREE.Object3D; g: Group; m: THREE.MeshStandardMaterial }[] = [];
  private place: ((p: Pose) => void)[] = [];
  private balls: THREE.Object3D[] = [];
  constructor() { this.torso(); this.arms(); this.legs(); this.head(); this.club(); this.pail(); this.skeleton(); this.muscleMap(); }

  private mat(part: PartId, slot: Slot) {
    const k = `${part}:${slot}`; let m = this.mats.get(k);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color: COLORS[slot], roughness: slot === 'steel' ? .28 : .72, metalness: slot === 'steel' ? .85 : 0 });
      this.mats.set(k, m);
    }
    return m;
  }
  private mesh(g: THREE.BufferGeometry, part: PartId, slot: Slot, list = this.flesh, parent: THREE.Object3D = this.root) {
    const m = new THREE.Mesh(g, this.mat(part, slot)); m.castShadow = true; m.receiveShadow = slot !== 'joint';
    m.userData.part = part; parent.add(m); if (parent === this.root) list.push(m); return m;
  }
  /** Tapered segment whose profile runs 0..1 along Y, stretched between two joints each frame. */
  private limb(part: PartId, slot: Slot, a: JointName, b: JointName, prof: [number, number][], list = this.flesh) {
    const o = this.mesh(lathe(prof), part, slot, list); this.limbs.push({ o, a, b, stretch: true }); return o;
  }
  private ball(part: PartId, slot: Slot, j: JointName, r: number, list = this.flesh) {
    const o = this.mesh(new THREE.SphereGeometry(r, 20, 14), part, slot, list); this.place.push(p => o.position.copy(p.j[j])); if (slot !== 'joint') this.balls.push(o); return o;
  }

  // ----- a lofted trunk: rings follow the spine and blend from pelvis to chest rotation, so twist is visible -----
  private loft(part: PartId, slot: Slot, rings: { s: number; rx: number; rz: number; dz?: number }[], stripe = false) {
    const N = 32, g = new THREE.BufferGeometry(), pos = new Float32Array((N + 1) * rings.length * 3), idx: number[] = [];
    for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < N; i++) {
      const a = r * (N + 1) + i, b = a + N + 1; idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = this.mesh(g, part, slot); m.frustumCulled = false;
    const q = new THREE.Quaternion(), v = new V(), c = new V();
    let line: THREE.Mesh | null = null, lp: Float32Array | null = null;
    if (stripe) { // button line: makes chest direction readable from every camera
      const lg = new THREE.BufferGeometry(); lp = new Float32Array(rings.length * 6); const li: number[] = [];
      for (let r = 0; r < rings.length - 1; r++) { const a = r * 2; li.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      lg.setIndex(li); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
      line = this.mesh(lg, part, 'cap'); line.frustumCulled = false; line.castShadow = false;
    }
    this.place.push(p => {
      rings.forEach((R, r) => {
        spinePoint(p, R.s, c); q.slerpQuaternions(p.pelvisQ, p.chestQ, THREE.MathUtils.smoothstep(R.s, .12, .72));
        for (let i = 0; i <= N; i++) {
          const a = i / N * Math.PI * 2, sx = Math.sin(a), cz = Math.cos(a);
          // superellipse: flatter chest and back than a plain ellipse
          const k = Math.pow(Math.pow(Math.abs(sx), 2.5) + Math.pow(Math.abs(cz), 2.5), -1 / 2.5);
          v.set(sx * k * R.rx, 0, cz * k * R.rz + (R.dz ?? 0)).applyQuaternion(q).add(c).toArray(pos, (r * (N + 1) + i) * 3);
        }
        if (lp) for (const e of [0, 1]) v.set(e ? .011 : -.011, 0, R.rz + (R.dz ?? 0) + .003).applyQuaternion(q).add(c).toArray(lp, (r * 2 + e) * 3);
      });
      g.attributes.position.needsUpdate = true; g.computeVertexNormals();
      // weld the seam normals
      const n = g.attributes.normal as THREE.BufferAttribute;
      for (let r = 0; r < rings.length; r++) { const a = r * (N + 1), b = a + N; v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); }
      if (line) { line.geometry.attributes.position.needsUpdate = true; line.geometry.computeVertexNormals(); }
    });
    return m;
  }
  private torso() {
    this.loft('pelvis', 'trouser', [
      { s: -.19, rx: .02, rz: .02 }, { s: -.17, rx: .12, rz: .08 }, { s: -.10, rx: .163, rz: .112, dz: -.012 }, { s: 0, rx: .168, rz: .118, dz: -.014 }, { s: .09, rx: .155, rz: .106, dz: -.004 }, { s: .15, rx: .147, rz: .10 },
    ]);
    this.loft('pelvis', 'belt', [{ s: .135, rx: .150, rz: .103 }, { s: .14, rx: .154, rz: .107 }, { s: .185, rx: .153, rz: .106 }, { s: .19, rx: .149, rz: .102 }]);
    this.loft('spine', 'shirt', [
      { s: .17, rx: .149, rz: .102 }, { s: .28, rx: .144, rz: .100, dz: .002 }, { s: .42, rx: .150, rz: .106, dz: .006 }, { s: .58, rx: .163, rz: .114, dz: .012 },
      { s: .72, rx: .172, rz: .114, dz: .012 }, { s: .84, rx: .178, rz: .100, dz: .006 }, { s: .92, rx: .172, rz: .080, dz: .004 }, { s: .965, rx: .140, rz: .068 }, { s: 1.0, rx: .088, rz: .060 }, { s: 1.035, rx: .055, rz: .052 },
    ], true);
  }
  private arms() {
    for (const s of ['lead', 'trail'] as const) {
      const sh = `${s}Shoulder` as JointName, el = `${s}Elbow` as JointName, wr = `${s}Wrist` as JointName;
      this.ball('shoulders', 'shirt', sh, .060);
      this.limb('arms', 'shirt', sh, el, [[.057, -.02], [.058, .12], [.055, .35], [.056, .50], [.0555, .515], [.048, .515]]);
      this.limb('arms', 'skin', sh, el, [[.044, .45], [.045, .60], [.040, .85], [.036, 1]]);
      this.ball('elbows', 'skin', el, .0375);
      this.limb('forearms', 'skin', el, wr, [[.037, 0], [.043, .14], [.044, .28], [.036, .6], [.027, .88], [.026, 1]]);
      this.ball('wrists', s === 'lead' ? 'glove' : 'skin', wr, .0262);
      this.hand(s);
    }
  }
  private hand(s: 'lead' | 'trail') {
    const slot: Slot = s === 'lead' ? 'glove' : 'skin', g = new THREE.Group(); this.root.add(g); this.flesh.push(g);
    const add = (geo: THREE.BufferGeometry) => { const m = this.mesh(geo, 'hands', slot, this.flesh, g); return m; };
    // local frame: +Y toward the butt, +Z from the shaft to the wrist, back of the hand on +X (trail) or -X (lead)
    const k = s === 'lead' ? -1 : 1, C = (x: number, y: number, z: number) => new V(x * k, y, z);
    for (let i = 0; i < 4; i++) { // each finger: knuckle on the back of the hand, over the far side, tip tucked under
      const y = -.030 + i * .0195, r = [.0088, .0094, .0092, .0082][i], lift = .004 * (1 - Math.abs(i - 1.3) / 2);
      const curve = new THREE.CatmullRomCurve3([C(.020, y + .006, .040), C(.031 + lift, y + .002, .016), C(.026, y, -.012), C(.004, y - .001, -.026), C(-.019, y - .001, -.014), C(-.021, y, .006)]);
      add(new THREE.TubeGeometry(curve, 22, r, 10)); 
      const tip = add(new THREE.SphereGeometry(r, 12, 10)); tip.position.copy(C(-.021, y, .006));
      const kn = add(new THREE.SphereGeometry(r * 1.16, 12, 10)); kn.position.copy(C(.031 + lift, y + .002, .016));
    }
    const palm = add(new THREE.SphereGeometry(1, 24, 18)); palm.scale.set(.025, .043, .031); palm.position.copy(C(.007, .004, .037)); palm.rotation.y = k * .35;
    const thumb = add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([C(-.012, .022, .040), C(-.020, .002, .030), C(-.015, -.022, .020), C(-.008, -.044, .015)]), 16, .0108, 10)); thumb.castShadow = true;
    const nail = add(new THREE.SphereGeometry(.0106, 12, 10)); nail.position.copy(C(-.008, -.044, .015));
    const heel = this.limb('hands', slot, `${s}Wrist`, `${s}Hand`, [[.025, 0], [.027, .25], [.028, .5], [.016, .68]]); heel.scale.x = 1;
    const y = new V(), z = new V(), x = new V(), m = new THREE.Matrix4();
    // open hand for club-free practice. Local frame: +Y fingers, +Z palm, thumb on k side of X
    const open = new THREE.Group(); this.root.add(open); this.flesh.push(open);
    const put = (geo: THREE.BufferGeometry) => this.mesh(geo, 'hands', slot, this.flesh, open), O = (x: number, y: number, z: number) => new V(x * k, y, z);
    const flat = put(new THREE.SphereGeometry(1, 24, 18)); flat.scale.set(.041, .050, .0145); flat.position.set(0, -.018, 0);
    for (let i = 0; i < 4; i++) {
      const fx = .029 - i * .0192, len = [.082, .092, .086, .068][i], r = [.0088, .0092, .009, .008][i];
      put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([O(fx * .85, .005, 0), O(fx, .03, -.001), O(fx, len, .003)]), 10, r, 10));
      put(new THREE.SphereGeometry(r, 12, 10)).position.copy(O(fx, len, .003));
    }
    put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([O(.022, -.040, .003), O(.045, -.012, .004), O(.052, .024, .003)]), 14, .0105, 10));
    put(new THREE.SphereGeometry(.0105, 12, 10)).position.copy(O(.052, .024, .003));
    this.place.push(p => {
      g.visible = !p.hands; open.visible = !!p.hands;
      if (p.hands) { const q = p.hands[s]; y.copy(q.fingers); z.copy(q.palm).addScaledVector(y, -q.palm.dot(y)).normalize(); x.crossVectors(y, z); open.quaternion.setFromRotationMatrix(m.makeBasis(x, y, z)); open.position.copy(p.j[`${s}Hand`]); return; }
      const h = p.j[`${s}Hand`], w = p.j[`${s}Wrist`];
      y.copy(p.shaftDir).negate(); z.copy(w).sub(h); z.addScaledVector(y, -z.dot(y)).normalize(); x.crossVectors(y, z);
      g.quaternion.setFromRotationMatrix(m.makeBasis(x, y, z)); g.position.copy(h);
    });
  }
  private legs() {
    for (const s of ['lead', 'trail'] as const) {
      const hi = `${s}Hip` as JointName, kn = `${s}Knee` as JointName, an = `${s}Ankle` as JointName;
      this.ball('hips', 'trouser', hi, .088);
      this.limb('hips', 'trouser', hi, kn, [[.090, -.02], [.092, .15], [.082, .45], [.068, .8], [.060, 1]]);
      this.ball('knees', 'trouser', kn, .060);
      this.limb('knees', 'trouser', kn, an, [[.059, 0], [.064, .18], [.064, .34], [.056, .62], [.052, .9], [.054, .97], [.03, .975]]);
      this.ball('feet', 'glove', an, .036);
      const shoe = new THREE.Group(), toe = new THREE.Group(); this.root.add(shoe, toe); this.flesh.push(shoe, toe);
      const part = (geo: THREE.BufferGeometry, slot: Slot, par: THREE.Object3D, y: number, z: number) => { const m = this.mesh(geo, 'feet', slot, this.flesh, par); m.position.set(0, y, z); return m; };
      const el = (x: number, y: number, z: number) => { const g = new THREE.SphereGeometry(1, 22, 14); g.scale(x, y, z); return g; };
      part(el(.042, .040, .105), 'shoe', shoe, .030, -.085); part(el(.038, .046, .058), 'shoe', shoe, .044, -.128);
      part(el(.044, .010, .110), 'sole', shoe, .002, -.085);
      part(el(.048, .031, .088), 'shoe', toe, .020, .015); part(el(.050, .010, .092), 'sole', toe, .002, .015);
      const e = new THREE.Euler(0, 0, 0, 'YXZ');
      this.place.push(p => {
        const q = p[`${s}FootQ`]; shoe.position.copy(p.j[`${s}Toe`]).y -= .008; shoe.quaternion.copy(q);
        toe.position.copy(shoe.position); e.setFromQuaternion(q); toe.rotation.set(Math.min(e.x, .25), e.y, 0);
      });
    }
  }
  private head() {
    const g = new THREE.Group(); this.root.add(g); this.flesh.push(g);
    const add = (geo: THREE.BufferGeometry, slot: Slot, x: number, y: number, z: number) => { const m = this.mesh(geo, 'head', slot, this.flesh, g); m.position.set(x, y, z); return m; };
    const skull = add(new THREE.SphereGeometry(1, 32, 24), 'skin', 0, .008, 0); skull.scale.set(.076, .104, .092);
    const jaw = add(new THREE.SphereGeometry(1, 24, 16), 'skin', 0, -.052, .022); jaw.scale.set(.055, .052, .064);
    const nose = add(new THREE.ConeGeometry(.013, .034, 10), 'skin', 0, -.012, .096); nose.rotation.x = -.35;
    for (const k of [-1, 1]) { const ear = add(new THREE.SphereGeometry(1, 12, 10), 'skin', k * .076, -.008, -.006); ear.scale.set(.010, .024, .016); add(new THREE.SphereGeometry(.0085, 10, 8), 'grip', k * .029, .014, .084); }
    const cap = add(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI * .5), 'cap', 0, .034, -.004); cap.scale.set(.083, .088, .099);
    const brim = add(new THREE.CylinderGeometry(1, 1, .05, 32, 1), 'cap', 0, .038, .078); brim.scale.set(.070, .12, .078); brim.rotation.x = .12;
    const neck = this.limb('head', 'skin', 'c7', 'head', [[.056, -.05], [.050, .15], [.047, .5], [.045, .9]]);
    this.place.push(p => { g.position.copy(p.j.head); g.quaternion.copy(p.headQ); });
    g.traverse(o => o.layers.set(HEAD_LAYER)); neck.layers.set(HEAD_LAYER);
  }
  private club() {
    const shaft = this.mesh(new THREE.CylinderGeometry(.0062, .0046, 1, 12).translate(0, .5, 0).rotateX(Math.PI), 'club', 'steel');
    const grip = this.mesh(new THREE.CylinderGeometry(.0135, .0098, .27, 16).translate(0, -.135, 0), 'club', 'grip');
    const head = new THREE.Group(); this.root.add(head); this.flesh.push(head, shaft, grip);
    // iron blade in (sole, up) plane, extruded along the face normal, then lofted
    const s = new THREE.Shape(); s.moveTo(-.034, -.018); s.lineTo(.030, -.020); s.quadraticCurveTo(.050, -.016, .050, .008); s.quadraticCurveTo(.049, .036, .036, .037); s.lineTo(-.030, .012); s.quadraticCurveTo(-.038, 0, -.034, -.018);
    const bg = new THREE.ExtrudeGeometry(s, { depth: .007, bevelEnabled: true, bevelSize: .0025, bevelThickness: .0035, bevelSegments: 3, curveSegments: 14 });
    bg.translate(0, 0, -.0095);
    const blade = this.mesh(bg, 'club', 'steel', this.flesh, head); blade.rotation.set(-31 * Math.PI / 180, 0, 0);
    for (let i = 0; i < 5; i++) { const gr = this.mesh(new THREE.BoxGeometry(.052, .0012, .0012), 'club', 'grip', this.flesh, blade); gr.position.set(.004, -.012 + i * .007, .0012); gr.castShadow = false; }
    const hosel = this.mesh(new THREE.CylinderGeometry(.0068, .0068, 1, 12).translate(0, .5, 0), 'club', 'steel');
    const m = new THREE.Matrix4(), up = new V(), sole = new V(), a = new V(), b = new V(), lie = 62 * Math.PI / 180;
    this.place.push(p => {
      head.visible = shaft.visible = grip.visible = hosel.visible = !p.hands; if (p.hands) return;
      // shaft meets the ground at the lie angle, so the sole direction is the toe direction rotated by it
      sole.copy(p.toeDir).multiplyScalar(Math.sin(lie)).addScaledVector(p.shaftDir, Math.cos(lie));
      up.copy(p.toeDir).multiplyScalar(Math.cos(lie)).addScaledVector(p.shaftDir, -Math.sin(lie));
      // group axes: x = sole/toe, y = up, z = face
      const x = sole.clone(), handed = new V().crossVectors(x, up);
      head.quaternion.setFromRotationMatrix(m.makeBasis(x, up, handed));
      head.scale.z = handed.dot(p.faceDir) < 0 ? -1 : 1;
      head.position.copy(p.j.clubhead);
      a.copy(p.j.clubhead).addScaledVector(sole, -.034).addScaledVector(up, .008); b.copy(a).addScaledVector(p.shaftDir, -.055);
      aim(hosel, a, b); shaft.position.copy(p.j.butt); shaft.quaternion.setFromUnitVectors(UP, a.copy(b).sub(p.j.butt).normalize().negate()); shaft.scale.set(1, b.distanceTo(p.j.butt), 1);
      grip.position.copy(p.j.butt); grip.quaternion.setFromUnitVectors(UP, a.copy(p.shaftDir).negate());
    });
  }
  private pail() {
    const { r, h } = PAIL, g = new THREE.Group(), wall = new THREE.MeshStandardMaterial({ color: '#c8322b', roughness: .45, side: THREE.DoubleSide });
    this.root.add(g);
    const add = (geo: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; g.add(o); return o; };
    add(lathe([[.001, -h / 2], [r * .74, -h / 2], [r, h / 2]]), wall);
    add(new THREE.TorusGeometry(r, .006, 8, 36).rotateX(Math.PI / 2), wall).position.y = h / 2;
    const water = add(new THREE.CircleGeometry(r * .93, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#58b4e8', roughness: .12 }));
    const x = new V(), m = new THREE.Matrix4();
    this.place.push(p => {
      g.visible = !!p.bucket; if (!p.bucket) return;
      const { center, axis, side } = p.bucket; x.crossVectors(axis, side); g.quaternion.setFromRotationMatrix(m.makeBasis(x, axis, side)); g.position.copy(center);
      water.visible = p.t < 1.15; const full = 1 - THREE.MathUtils.smoothstep(p.t, 1.07, 1.15); water.position.y = -h * .35 + full * h * .70; water.scale.setScalar(.78 + full * .2);
    });
  }
  private skeleton() {
    const L = this.bones, bone = (part: PartId, a: JointName, b: JointName, r: number) =>
      this.limb(part, 'bone', a, b, [[r * .9, 0], [r * 1.7, .03], [r, .13], [r * .82, .5], [r, .87], [r * 1.7, .97], [r * .9, 1]], L);
    for (const s of ['lead', 'trail'] as const) {
      const j = (n: string) => `${s}${n}` as JointName;
      bone('arms', j('Shoulder'), j('Elbow'), .013); bone('forearms', j('Elbow'), j('Wrist'), .010); bone('hands', j('Wrist'), j('Hand'), .009);
      bone('hips', j('Hip'), j('Knee'), .017); bone('knees', j('Knee'), j('Ankle'), .014); bone('feet', j('Ankle'), j('Toe'), .010);
      bone('shoulders', 'c7', j('Shoulder'), .008); bone('pelvis', 'pelvis', j('Hip'), .016);
      const parts: [PartId, string, number][] = [['shoulders', 'Shoulder', .030], ['elbows', 'Elbow', .024], ['wrists', 'Wrist', .019], ['hips', 'Hip', .032], ['knees', 'Knee', .032], ['feet', 'Ankle', .023]];
      for (const [p, n, r] of parts) this.ball(p, 'joint', j(n), r, L);
    }
    // vertebrae: 5 lumbar, 12 thoracic, 7 cervical
    const c = new V(), d = new V(), q = new THREE.Quaternion();
    const vert = (s: number, r: number, part: PartId, neck = false) => {
      const o = this.mesh(new THREE.CylinderGeometry(r, r, .013, 14), part, 'bone', L);
      if (neck) o.layers.set(HEAD_LAYER);
      this.place.push(p => {
        if (neck) { c.lerpVectors(p.j.c7, p.j.head, s); q.slerpQuaternions(p.chestQ, p.headQ, s); } else { spinePoint(p, s, c); q.slerpQuaternions(p.pelvisQ, p.chestQ, THREE.MathUtils.smoothstep(s, .12, .72)); }
        o.position.copy(c).add(d.set(0, 0, -.045).applyQuaternion(q)); o.quaternion.copy(q);
      });
    };
    for (let i = 0; i < 5; i++) vert(.10 + i * .062, .024 - i * .0008, 'pelvis');
    for (let i = 0; i < 12; i++) vert(.41 + i * .049, .020 - i * .0007, 'spine');
    for (let i = 0; i < 7; i++) vert(.02 + i * .09, .012, 'head', true);
    // ribs
    for (let i = 0; i < 8; i++) {
      const s = .50 + i * .057, w = [.118, .13, .137, .14, .137, .126, .108, .08][i];
      const o = this.mesh(new THREE.TorusGeometry(1, .036, 6, 30), 'spine', 'bone', L); o.scale.set(w, w * .72, .16);
      this.place.push(p => { spinePoint(p, s, c); o.position.copy(c); o.quaternion.copy(p.chestQ).multiply(q.setFromAxisAngle(new V(1, 0, 0), Math.PI / 2 + .22)); });
    }
    for (const k of [-1, 1]) {
      const il = this.mesh(new THREE.TorusGeometry(.058, .015, 8, 22, Math.PI * 1.25), 'pelvis', 'bone', L);
      this.place.push(p => { il.position.copy(p.j.pelvis).add(d.set(k * .068, .035, 0).applyQuaternion(p.pelvisQ)); il.quaternion.copy(p.pelvisQ).multiply(q.setFromEuler(new THREE.Euler(0, k * 1.05, k * .3))); });
    }
  }
  private muscleMap() {
    const make = (g: Group, part: PartId, size: [number, number, number], place: (p: Pose, o: THREE.Object3D) => void) => {
      const m = new THREE.MeshStandardMaterial({ color: COLORS.muscle, roughness: .6, transparent: true });
      const o = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), m); o.scale.set(...size); o.userData.part = part; this.root.add(o);
      this.muscles.push({ o, g, m }); this.place.push(p => place(p, o));
    };
    const d = new V(), mid = new V(), q = new THREE.Quaternion();
    const on = (which: 'pelvisQ' | 'chestQ', s: number, off: [number, number, number], tiltZ = 0) => (p: Pose, o: THREE.Object3D) => {
      spinePoint(p, s, mid); o.position.copy(mid).add(d.set(...off).applyQuaternion(p[which])); o.quaternion.copy(p[which]).multiply(q.setFromAxisAngle(new V(0, 0, 1), tiltZ));
    };
    const along = (a: JointName, b: JointName, u: number, frame: 'pelvisQ' | 'chestQ', off: [number, number, number]) => (p: Pose, o: THREE.Object3D) => {
      mid.lerpVectors(p.j[a], p.j[b], u); o.position.copy(mid).add(d.set(...off).applyQuaternion(p[frame])); o.quaternion.setFromUnitVectors(UP, d.copy(p.j[b]).sub(p.j[a]).normalize());
    };
    for (const k of [1, -1]) {
      const s = k > 0 ? 'lead' : 'trail', j = (n: string) => `${s}${n}` as JointName;
      make('glutes', 'pelvis', [.078, .085, .06], on('pelvisQ', -.03, [k * .082, 0, -.075]));
      make('obliques', 'spine', [.035, .10, .07], on('pelvisQ', .33, [k * .118, 0, .03], k * .15));
      make('lats', 'spine', [.062, .13, .03], on('chestQ', .60, [k * .088, 0, -.085], k * -.25));
      make('pecs', 'spine', [.07, .055, .028], on('chestQ', .78, [k * .078, 0, .095], k * .2));
      make('delts', 'shoulders', [.05, .062, .055], along(j('Shoulder'), j('Elbow'), .1, 'chestQ', [k * .02, .01, 0]));
      make('forearms', 'forearms', [.036, .085, .036], along(j('Elbow'), j('Wrist'), .32, 'chestQ', [0, 0, 0]));
      make('quads', 'knees', [.058, .16, .05], along(j('Hip'), j('Knee'), .5, 'pelvisQ', [0, 0, .035]));
      make('calves', 'knees', [.042, .10, .042], along(j('Knee'), j('Ankle'), .3, 'pelvisQ', [0, 0, -.028]));
    }
  }

  setLook(look: Look, part: PartId | null, isolate: boolean, hidden: PartId[]) {
    const see = look !== 'body';
    this.bones.forEach(o => { o.visible = see; });
    this.muscles.forEach(m => { m.o.visible = look === 'muscle' && !hidden.includes(m.o.userData.part); });
    // a picked joint swells slightly so small ones (wrists) still read at a distance
    this.balls.forEach(o => o.scale.setScalar(o.userData.part === part && ['wrists', 'elbows', 'knees'].includes(part!) ? 1.32 : 1));
    for (const [k, m] of this.mats) {
      const [p, slot] = k.split(':') as [PartId, Slot], bone = slot === 'bone' || slot === 'joint';
      const picked = p === part, ghost = isolate && part && !picked;
      let op = bone || p === 'club' ? 1 : look === 'xray' ? .16 : look === 'muscle' ? .10 : 1;
      if (ghost) op = bone ? .14 : Math.min(op, .10);
      if (picked && !bone && see) op = .45;
      m.color.set(COLORS[slot]); m.emissive.set(0); if (picked) { m.color.lerp(ACCENT, .82); m.emissive.copy(ACCENT).multiplyScalar(.18); }
      m.transparent = op < 1; m.opacity = op; m.depthWrite = op >= 1; m.visible = !hidden.includes(p); m.needsUpdate = true;
    }
  }
  /** Turn this rig into a see-through outline of the correct swing, invisible to the golfer's own eyes. */
  asGhost() {
    const m = new THREE.MeshBasicMaterial({ color: '#2f8fff', transparent: true, opacity: .30, depthWrite: false });
    this.root.traverse(o => { o.layers.set(HEAD_LAYER); o.renderOrder = 2; if ((o as THREE.Mesh).isMesh) { const x = o as THREE.Mesh; x.material = m; x.castShadow = x.receiveShadow = false; } });
    this.bones.forEach(o => { o.visible = false; }); this.muscles.forEach(x => { x.o.visible = false; });
    return this;
  }
  update(p: Pose, stage: number) {
    for (const l of this.limbs) aim(l.o, p.j[l.a], p.j[l.b]);
    for (const f of this.place) f(p);
    for (const m of this.muscles) if (m.o.visible) {
      const e = EFFORT[m.g][stage] / 3; m.m.color.setRGB(.42 + e * .50, .30 - e * .19, .30 - e * .20); m.m.emissive.setRGB(e * e * .42, .01, 0); m.m.opacity = .5 + e * .5;
    }
  }
}
const d = new V();
function aim(o: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) {
  d.copy(b).sub(a); const l = d.length(); o.position.copy(a); o.quaternion.setFromUnitVectors(UP, d.divideScalar(l || 1)); o.scale.set(1, l, 1);
}
/** Point on the trunk centre line; s: 0 = pelvis, 1 = base of neck. */
const pu = new V();
function spinePoint(p: Pose, s: number, out: THREE.Vector3) {
  const { pelvis, lumbar, thoracic, c7 } = p.j;
  if (s < 0) return out.copy(pelvis).addScaledVector(pu.set(0, 1, 0).applyQuaternion(p.pelvisQ), s * .5);
  if (s > 1) return out.copy(c7).addScaledVector(pu.set(0, 1, 0).applyQuaternion(p.chestQ), (s - 1) * .5);
  // quadratic blends round off the corners at the lumbar and thoracic joints
  const P = [pelvis, lumbar, thoracic, c7], u = s, w = 1 - u;
  return out.set(0, 0, 0).addScaledVector(P[0], w * w * w).addScaledVector(P[1], 3 * w * w * u).addScaledVector(P[2], 3 * w * u * u).addScaledVector(P[3], u * u * u);
}
