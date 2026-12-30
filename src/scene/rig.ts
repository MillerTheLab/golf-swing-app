import * as THREE from 'three';
import { BODY_BONES, HAND_BONES, JOINTS, REST, SHOE_BONES, STATIONS, spineY, type Body, type Piece, type Side, type Slot } from './body';
import { pbr, type Finish, type Uniforms } from './materials';
import { PAIL, type JointName, type Pose } from '../biomech/solver';
import type { PartId } from '../content/types';
import type { Look } from '../store';

const V = THREE.Vector3, UP = new V(0, 1, 0);
const HEAD_LAYER = 1; // hidden from the golfer's own eyes
const COLORS: Record<Slot, string> = {
  skin: '#c68a66', shirt: '#dfe5e7', trouser: '#2b394e', shoe: '#f3f4f2', sole: '#c9ccc8', glove: '#f1f1ee', cap: '#1d3a68',
  belt: '#6b3f22', steel: '#d3d6da', grip: '#17181b', bone: '#efe8d6', joint: '#6fb7d6', muscle: '#c23b3b', hair: '#2a1b12', lens: '#0b0d12',
};
/** What each material is made of. */
const MADE: Record<Slot, [Finish, THREE.MeshPhysicalMaterialParameters & { line?: boolean }]> = {
  skin: ['skin', { roughness: .52, sheen: .35, sheenRoughness: .45, sheenColor: new THREE.Color('#ff8f6b'), specularIntensity: .7 }],
  shirt: ['pique', { roughness: .86, sheen: .5, sheenRoughness: .6, sheenColor: new THREE.Color('#ffffff'), line: true }],
  trouser: ['twill', { roughness: .78, sheen: .6, sheenRoughness: .5, sheenColor: new THREE.Color('#6f86a8') }],
  shoe: ['leather', { roughness: .42, clearcoat: .35, clearcoatRoughness: .35 }], sole: ['plain', { roughness: .7 }],
  glove: ['leather', { roughness: .56 }], cap: ['twill', { roughness: .8, sheen: .5, sheenRoughness: .5, sheenColor: new THREE.Color('#7f9ed0') }],
  belt: ['leather', { roughness: .45, clearcoat: .4, clearcoatRoughness: .3 }], steel: ['brushed', { roughness: .20, metalness: 1 }], grip: ['rubber', { roughness: .74 }],
  bone: ['plain', { roughness: .55 }], joint: ['plain', { roughness: .25, clearcoat: .6 }], muscle: ['plain', { roughness: .5 }], hair: ['hair', { roughness: .62, sheen: .6, sheenColor: new THREE.Color('#8a5c3a') }],
  lens: ['plain', { roughness: .06, metalness: .55, clearcoat: 1, iridescence: .7, iridescenceIOR: 1.6, side: THREE.DoubleSide }],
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

const lathe = (pts: [number, number][]) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 64);
interface Limb { o: THREE.Object3D; a: JointName; b: JointName; stretch: boolean }

export class GolferRig {
  root = new THREE.Group();
  private mats = new Map<string, THREE.MeshPhysicalMaterial>();
  private limbs: Limb[] = [];
  private flesh: THREE.Object3D[] = []; private bones: THREE.Object3D[] = []; private muscles: { o: THREE.Object3D; g: Group; m: THREE.MeshStandardMaterial }[] = [];
  private place: ((p: Pose) => void)[] = [];
  constructor(private body: Body) { this.frame(); this.clothes(); this.hands(); this.shoes(); this.glasses(); this.club(); this.pail(); this.skeleton(); this.muscleMap(); }

  private mat(part: PartId, slot: Slot, baked = false) {
    const k = `${part}:${slot}${baked ? ':baked' : ''}`; let m = this.mats.get(k);
    if (!m) { const [f, o] = MADE[slot]; m = pbr(f, { ...o, line: o.line && part === 'spine', color: COLORS[slot], vertexColors: baked, baked }); this.mats.set(k, m); }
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
    const o = this.mesh(new THREE.SphereGeometry(r, 40, 28), part, slot, list); this.place.push(p => o.position.copy(p.j[j])); return o;
  }

  /** Bones, and where each one rests in the unposed body. */
  private bones3 = new Map<string, THREE.Bone>(); private frameOf!: THREE.Skeleton;
  private rack(names: string[], rest: (n: string) => THREE.Vector3) {
    const list = names.map(() => { const b = new THREE.Bone(); this.root.add(b); return b; });
    return { list, skeleton: new THREE.Skeleton(list, names.map(n => new THREE.Matrix4().makeTranslation(rest(n).negate()))) };
  }
  private skin(piece: Piece, skeleton: THREE.Skeleton, head = false) {
    const m = new THREE.SkinnedMesh(piece.geo, piece.keys.map(k => this.mat(k.part, k.slot, true)));
    m.bind(skeleton, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; if (head) m.layers.set(HEAD_LAYER);
    this.root.add(m); this.flesh.push(m); return m;
  }
  private frame() {
    const at = (n: string) => {
      const sp = /^sp(\d)$/.exec(n); if (sp) return new V(0, spineY(STATIONS[+sp[1]]), 0);
      if (n === 'neck') return new V(...REST.c7).lerp(new V(...REST.head), .30); if (n === 'head') return new V(...REST.head);
      const base = /Sh0|Ua/.test(n) ? REST.shoulder : /El0|Fa/.test(n) ? JOINTS.elbow : /Hip0|Th/.test(n) ? REST.hip : JOINTS.knee; return new V(n.startsWith('trail') ? -base[0] : base[0], base[1], base[2]);
    };
    const { list, skeleton } = this.rack(BODY_BONES, at); BODY_BONES.forEach((n, i) => this.bones3.set(n, list[i])); this.frameOf = skeleton;
    const b = (n: string) => this.bones3.get(n)!, rest = new Map<string, THREE.Vector3>();
    for (const s of ['lead', 'trail']) for (const [n, d] of [['Ua', REST.upper], ['Fa', REST.fore], ['Th', REST.thigh], ['Shin', REST.shin]] as const) rest.set(s + n, new V(s === 'lead' ? d[0] : -d[0], d[1], d[2]));
    /** Swing a bone from its parent's frame onto the line between two joints, with no added twist. */
    const lay = (n: string, half: string, parent: THREE.Quaternion, a: THREE.Vector3, c: THREE.Vector3, share = .5) => {
      const o = b(n), r = rest.get(n)!; dir.copy(c).sub(a).normalize(); o.quaternion.setFromUnitVectors(v0.copy(r).applyQuaternion(parent), dir).multiply(parent); o.position.copy(a);
      b(half).quaternion.slerpQuaternions(parent, o.quaternion, share); b(half).position.copy(a); return o.quaternion;
    };
    const dir = new V(), v0 = new V();
    this.place.push(p => {
      STATIONS.forEach((x, i) => { const o = b(`sp${i}`); spinePoint(p, x, o.position); o.quaternion.slerpQuaternions(p.pelvisQ, p.chestQ, THREE.MathUtils.smoothstep(x, .12, .72)); });
      b('head').position.copy(p.j.head); b('head').quaternion.copy(p.headQ); b('neck').quaternion.slerpQuaternions(p.chestQ, p.headQ, .45); b('neck').position.lerpVectors(p.j.c7, p.j.head, .30);
      for (const s of ['lead', 'trail'] as const) {
        const j = (n: string) => p.j[`${s}${n}` as JointName];
        lay(`${s}Fa`, `${s}El0`, lay(`${s}Ua`, `${s}Sh0`, p.chestQ, j('Shoulder'), j('Elbow')), j('Elbow'), j('Wrist'));
        lay(`${s}Shin`, `${s}Kn0`, lay(`${s}Th`, `${s}Hip0`, p.pelvisQ, j('Hip'), j('Knee')), j('Knee'), j('Ankle'));
      }
    });
  }
  private clothes() {
    const { shirt, trousers, belt, arm, head, hair, cap } = this.body;
    for (const x of [shirt, trousers, belt, arm.lead, arm.trail]) this.skin(x, this.frameOf);
    for (const x of [head, hair, cap]) this.skin(x, this.frameOf, true);
  }
  private hands() {
    const ex = new V(), ey = new V(), ez = new V(), m = new THREE.Matrix4(), dir = new V(), v0 = new V();
    for (const s of ['lead', 'trail'] as Side[]) for (const grip of [true, false]) {
      const W = new V(...(grip ? REST.gripWrist : REST.openWrist)), F = new V(...(grip ? REST.gripFore : REST.openFore)), { list: [hand, half, fore], skeleton } = this.rack(HAND_BONES, n => n === 'hand' ? new V() : W.clone()), mesh = this.skin((grip ? this.body.grip : this.body.open)[s], skeleton);
      this.place.push(p => {
        mesh.visible = grip === !p.hands; if (!mesh.visible) return; const h = p.j[`${s}Hand`], w = p.j[`${s}Wrist`];
        if (grip) { ey.copy(p.shaftDir).negate(); ez.copy(w).sub(h); } else { const q = p.hands![s]; ey.copy(q.fingers); ez.copy(q.palm); }
        ez.addScaledVector(ey, -ez.dot(ey)).normalize(); ex.crossVectors(ey, ez); hand.quaternion.setFromRotationMatrix(m.makeBasis(ex, ey, ez)); hand.position.copy(h);
        dir.copy(p.j[`${s}Elbow`]).sub(w).normalize(); fore.quaternion.setFromUnitVectors(v0.copy(F).applyQuaternion(hand.quaternion), dir).multiply(hand.quaternion);
        half.quaternion.slerpQuaternions(hand.quaternion, fore.quaternion, .5); half.position.copy(w); fore.position.copy(w);
      });
    }
  }
  private shoes() {
    const e = new THREE.Euler(0, 0, 0, 'YXZ');
    for (const s of ['lead', 'trail'] as Side[]) {
      const { list: [shoe, toe], skeleton } = this.rack(SHOE_BONES, () => new V()); this.skin(this.body.shoe, skeleton); this.skin(this.body.sole, skeleton);
      this.limb('feet', 'glove', `${s}Knee`, `${s}Ankle`, [[.001, .80], [.034, .80], [.032, 1.08]]);
      this.place.push(p => {
        const q = p[`${s}FootQ`]; shoe.position.copy(p.j[`${s}Toe`]).y -= .008; shoe.quaternion.copy(q);
        toe.position.copy(shoe.position); e.setFromQuaternion(q); toe.quaternion.setFromEuler(e.set(Math.min(e.x, .25), e.y, 0));
      });
    }
  }
  private glasses() {
    const g = new THREE.Group(), U = 72, H = 14, pos: number[] = [], idx: number[] = []; this.root.add(g); this.flesh.push(g);
    const at = (u: number, v: number): [number, number, number] => { const a = u * 1.12, top = .0235 - .006 * u * u, low = -.0215 + .010 * u ** 4 + .0165 * Math.exp(-((u / .13) ** 2)); return [Math.sin(a) * .0795, .008 + low + (top - low) * v, .0105 + Math.cos(a) * .0905 - .05 * Math.abs(v - .5) ** 2]; };
    for (let j = 0; j <= H; j++) for (let i = 0; i <= U; i++) pos.push(...at(i / U * 2 - 1, j / H));
    for (let j = 0; j < H; j++) for (let i = 0; i < U; i++) { const a = j * (U + 1) + i, b = a + U + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const lens = new THREE.BufferGeometry(); lens.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lens.setIndex(idx); lens.computeVertexNormals(); this.mesh(lens, 'head', 'lens', this.flesh, g);
    const tube = (pts: [number, number, number][], r: number) => this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new V(...p))), 48, r, 10), 'head', 'grip', this.flesh, g);
    tube(Array.from({ length: 25 }, (_, i) => at(i / 12 - 1, 1)), .0022);
    for (const k of [-1, 1]) tube([at(k, .85), [k * .0815, .019, .018], [k * .0835, .016, -.006], [k * .0815, .002, -.030]], .0021);
    this.place.push(p => { g.position.copy(p.j.head); g.quaternion.copy(p.headQ); }); g.traverse(o => o.layers.set(HEAD_LAYER));
  }
  private club() {
    const shaft = this.mesh(new THREE.CylinderGeometry(.0062, .0046, 1, 32).translate(0, .5, 0).rotateX(Math.PI), 'club', 'steel');
    const grip = this.mesh(lathe([[.0001, 0], [.0112, 0], [.0134, -.0022], [.0136, -.008], [.0128, -.03], [.0112, -.14], [.0100, -.262], [.0088, -.268], [.0062, -.2685]].reverse() as [number, number][]), 'club', 'grip');
    const head = new THREE.Group(); this.root.add(head); this.flesh.push(head, shaft, grip);
    // iron blade in (sole, up) plane, extruded along the face normal, then lofted
    const s = new THREE.Shape(); s.moveTo(-.034, -.018); s.lineTo(.030, -.020); s.quadraticCurveTo(.050, -.016, .050, .008); s.quadraticCurveTo(.049, .036, .036, .037); s.lineTo(-.030, .012); s.quadraticCurveTo(-.038, 0, -.034, -.018);
    const bg = new THREE.ExtrudeGeometry(s, { depth: .007, bevelEnabled: true, bevelSize: .0025, bevelThickness: .0035, bevelSegments: 8, curveSegments: 48 });
    bg.translate(0, 0, -.0095);
    const blade = this.mesh(bg, 'club', 'steel', this.flesh, head); blade.rotation.set(-31 * Math.PI / 180, 0, 0);
    for (let i = 0; i < 9; i++) { const gr = this.mesh(new THREE.BoxGeometry(.050, .0007, .0006), 'club', 'grip', this.flesh, blade); gr.position.set(.004, -.0135 + i * .0038, .0009); gr.castShadow = false; }
    // cavity back: a dark badge set into a raised rim
    const badge = this.mesh(new THREE.ExtrudeGeometry(s, { depth: .0004, bevelEnabled: false, curveSegments: 32 }), 'club', 'grip', this.flesh, blade); badge.scale.set(.74, .60, 1); badge.position.set(.004, .004, -.0134);
    const hosel = this.mesh(lathe([[.0052, 0], [.0070, .05], [.0070, .80], [.0074, .81], [.0074, .97], [.0058, 1]]), 'club', 'steel');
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
    const { r, h } = PAIL, g = new THREE.Group(), wall = new THREE.MeshPhysicalMaterial({ color: '#c8322b', roughness: .35, clearcoat: .6, clearcoatRoughness: .2, side: THREE.DoubleSide });
    this.root.add(g);
    const add = (geo: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; g.add(o); return o; };
    add(lathe([[.001, -h / 2], [r * .74, -h / 2], [r, h / 2]]), wall);
    add(new THREE.TorusGeometry(r, .006, 16, 96).rotateX(Math.PI / 2), wall).position.y = h / 2;
    const water = add(new THREE.CircleGeometry(r * .93, 64).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#58b4e8', roughness: .04, clearcoat: 1 }));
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
      const o = this.mesh(new THREE.CylinderGeometry(r, r, .013, 32), part, 'bone', L);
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
      const o = this.mesh(new THREE.TorusGeometry(1, .036, 12, 72), 'spine', 'bone', L); o.scale.set(w, w * .72, .16);
      this.place.push(p => { spinePoint(p, s, c); o.position.copy(c); o.quaternion.copy(p.chestQ).multiply(q.setFromAxisAngle(new V(1, 0, 0), Math.PI / 2 + .22)); });
    }
    for (const k of [-1, 1]) {
      const il = this.mesh(new THREE.TorusGeometry(.058, .015, 16, 48, Math.PI * 1.25), 'pelvis', 'bone', L);
      this.place.push(p => { il.position.copy(p.j.pelvis).add(d.set(k * .068, .035, 0).applyQuaternion(p.pelvisQ)); il.quaternion.copy(p.pelvisQ).multiply(q.setFromEuler(new THREE.Euler(0, k * 1.05, k * .3))); });
    }
  }
  private muscleMap() {
    const make = (g: Group, part: PartId, size: [number, number, number], place: (p: Pose, o: THREE.Object3D) => void) => {
      const m = new THREE.MeshStandardMaterial({ color: COLORS.muscle, roughness: .6, transparent: true });
      const o = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), m); o.scale.set(...size); o.userData.part = part; this.root.add(o);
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
    for (const [k, m] of this.mats) {
      const [p, slot] = k.split(':') as [PartId, Slot], bone = slot === 'bone' || slot === 'joint';
      const picked = p === part, u = m.userData.u as Uniforms; u.uSwell.value = picked && !bone && ['wrists', 'elbows', 'knees'].includes(p) ? .008 : 0;
      const ghost = isolate && part && !picked;
      let op = bone || p === 'club' ? 1 : look === 'xray' ? .16 : look === 'muscle' ? .10 : 1;
      if (ghost) op = bone ? .14 : Math.min(op, .10);
      if (picked && !bone && see) op = .45;
      m.color.set(COLORS[slot]); m.emissive.set(0); u.uLine.value = slot === 'shirt' && p === 'spine' && !picked ? 1 : 0; if (picked) { m.color.lerp(ACCENT, .82); m.emissive.copy(ACCENT).multiplyScalar(.18); }
      m.transparent = op < 1; m.opacity = op; m.depthWrite = op >= 1; m.visible = !hidden.includes(p); m.needsUpdate = true;
    }
  }
  /** Turn this rig into a see-through outline of the correct swing, invisible to the golfer's own eyes. */
  asGhost() {
    const m = new THREE.MeshBasicMaterial({ toneMapped: false, color: '#2f8fff', transparent: true, opacity: .30, depthWrite: false });
    this.root.traverse(o => { o.layers.set(HEAD_LAYER); o.renderOrder = 2; if ((o as THREE.Mesh).isMesh) { const x = o as THREE.Mesh; x.material = Array.isArray(x.material) ? x.material.map(() => m) : m; x.castShadow = x.receiveShadow = false; } });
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
