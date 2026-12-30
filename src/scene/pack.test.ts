import { expect, it } from 'vitest';
import { body, type Piece } from './body';
import { pack, unpack } from './pack';

it('the sculpted golfer survives being packed', () => {
  const a = body(3), raw = pack(a), b = unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
  const pairs: [Piece, Piece][] = [[a.shirt, b.shirt], [a.belt, b.belt], [a.head, b.head], [a.arm.trail, b.arm.trail], [a.grip.lead, b.grip.lead], [a.sole, b.sole]];
  for (const [p, q] of pairs) {
    const A = p.geo.attributes, B = q.geo.attributes; let far = 0, turn = 1, weight = 0;
    expect(Array.from(q.geo.index!.array)).toEqual(Array.from(p.geo.index!.array)); expect(q.keys).toEqual(p.keys); expect(q.geo.groups).toEqual(p.geo.groups);
    for (let i = 0; i < A.position.count; i++) {
      far = Math.max(far, Math.hypot(A.position.getX(i) - B.position.getX(i), A.position.getY(i) - B.position.getY(i), A.position.getZ(i) - B.position.getZ(i)));
      turn = Math.min(turn, A.normal.getX(i) * B.normal.getX(i) + A.normal.getY(i) * B.normal.getY(i) + A.normal.getZ(i) * B.normal.getZ(i));
      weight = Math.max(weight, Math.abs(1 - B.skinWeight.getX(i) - B.skinWeight.getY(i) - B.skinWeight.getZ(i) - B.skinWeight.getW(i)));
    }
    expect(far).toBeLessThan(.0001); expect(turn).toBeGreaterThan(.97); expect(weight).toBeLessThan(1e-6);
  }
}, 20000);
