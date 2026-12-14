/* =====================================================================
   2D polygon union.

   Why this exists: a flat printed part is naturally modelled as several
   overlapping slabs of the same thickness — a boss, a web, an arm, a rib.
   Union them in 3D and every overlapping pair contributes two exactly
   coplanar faces, which is the case boolean kernels handle worst; three-bvh-csg
   leaves overlapping surface behind and the part stops being closed.

   Merging the outlines in 2D first removes the problem rather than repairing
   it: one profile, one extrusion, no coplanar union anywhere.

   The algorithm is the textbook one. Split every edge at its crossings with
   every other polygon, throw away the pieces that lie inside another polygon,
   and walk what remains into rings. After the filter each junction has one
   outgoing edge, so the walk is unambiguous; where a tangency leaves several,
   take the sharpest right turn, which hugs the outer boundary.
   ===================================================================== */
import * as THREE from 'three';

const EPS = 1e-7;
const Q = 1e-6;                                  // point identity grid
const pk = (p) => `${Math.round(p[0] / Q)},${Math.round(p[1] / Q)}`;

const area2 = (poly) => {
  let a = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++)
    a += poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1];
  return a / 2;
};
const ccw = (poly) => (area2(poly) < 0 ? poly.slice().reverse() : poly);

function inside(pt, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > pt[1]) !== (yj > pt[1]) &&
        pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/* parameters along ab where cd crosses it */
function crossT(a, b, c, d) {
  const rx = b[0] - a[0], ry = b[1] - a[1];
  const sx = d[0] - c[0], sy = d[1] - c[1];
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-12) return null;                 // parallel
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / den;
  const u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / den;
  if (t < -EPS || t > 1 + EPS || u < -EPS || u > 1 + EPS) return null;
  return t;
}

/**
 * Union of several polygons (each an array of [x, y]).
 * Returns { outline, holes } as point arrays, or null if the walk fails.
 */
export function unionPolys(inputs) {
  const polys = inputs.filter((p) => p && p.length > 2).map(ccw);
  if (!polys.length) return null;
  if (polys.length === 1) return { outline: polys[0], holes: [] };

  /* split every edge at its crossings with every other polygon */
  const segs = [];
  polys.forEach((poly, pi) => {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const ts = [0, 1];
      polys.forEach((other, oi) => {
        if (oi === pi) return;
        for (let k = 0; k < other.length; k++) {
          const t = crossT(a, b, other[k], other[(k + 1) % other.length]);
          if (t !== null && t > EPS && t < 1 - EPS) ts.push(t);
        }
      });
      ts.sort((x, y) => x - y);
      for (let k = 0; k < ts.length - 1; k++) {
        if (ts[k + 1] - ts[k] < EPS) continue;
        const p0 = [a[0] + (b[0] - a[0]) * ts[k], a[1] + (b[1] - a[1]) * ts[k]];
        const p1 = [a[0] + (b[0] - a[0]) * ts[k + 1], a[1] + (b[1] - a[1]) * ts[k + 1]];
        const mid = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
        let drop = false;
        for (let oi = 0; oi < polys.length && !drop; oi++)
          if (oi !== pi && inside(mid, polys[oi])) drop = true;   // interior piece
        if (!drop) segs.push([p0, p1]);
      }
    }
  });
  if (!segs.length) return null;

  /* de-duplicate: two polygons sharing an edge contribute it twice */
  const seen = new Set(), kept = [];
  for (const s of segs) {
    const k = pk(s[0]) + '>' + pk(s[1]);
    if (seen.has(k)) continue;
    seen.add(k); kept.push(s);
  }

  const out = new Map();
  for (let i = 0; i < kept.length; i++) {
    const k = pk(kept[i][0]);
    let a = out.get(k); if (!a) { a = []; out.set(k, a); } a.push(i);
  }

  const used = new Array(kept.length).fill(false);
  const rings = [];
  for (let start = 0; start < kept.length; start++) {
    if (used[start]) continue;
    const ring = [];
    let cur = start;
    for (let guard = 0; guard <= kept.length; guard++) {
      used[cur] = true;
      ring.push(kept[cur][0]);
      const tail = kept[cur][1];
      const cand = (out.get(pk(tail)) || []).filter((i) => !used[i]);
      if (!cand.length) {
        // closed if we arrived back where we began
        if (pk(tail) !== pk(ring[0])) ring.length = 0;
        break;
      }
      if (cand.length === 1) { cur = cand[0]; continue; }
      // sharpest right turn keeps us on the outer boundary
      const inDir = Math.atan2(tail[1] - kept[cur][0][1], tail[0] - kept[cur][0][0]);
      let best = cand[0], bestA = Infinity;
      for (const i of cand) {
        const d = Math.atan2(kept[i][1][1] - tail[1], kept[i][1][0] - tail[0]);
        let turn = inDir - d;                            // positive = right
        while (turn <= -Math.PI) turn += 2 * Math.PI;
        while (turn > Math.PI) turn -= 2 * Math.PI;
        if (turn < bestA) { bestA = turn; best = i; }
      }
      cur = best;
    }
    if (ring.length > 2) rings.push(ring);
  }
  if (!rings.length) return null;

  rings.sort((a, b) => Math.abs(area2(b)) - Math.abs(area2(a)));
  const outline = ccw(rings[0]);
  const holes = rings.slice(1).filter((r) => Math.abs(area2(r)) > 1e-4);
  return { outline, holes };
}

/** THREE.Shape/Path -> polygon */
export const toPoly = (shape, n = 64) => shape.getPoints(n).map((p) => [p.x, p.y]);

/**
 * Merge several THREE.Shapes into one. Throws rather than returning a partial
 * profile: a silently dropped feature reads as a valid part, which is worse
 * than a part that visibly fails to build. Collinear shared edges are the one
 * case the splitter does not handle — author those outlines directly.
 */
export function mergeShapes(shapes, { curve = 64, name = 'profile' } = {}) {
  const r = unionPolys(shapes.map((s) => toPoly(s, curve)));
  if (!r) throw new Error(`2D union failed for ${name} (collinear shared edge?)`);
  const s = new THREE.Shape();
  r.outline.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])));
  s.closePath();
  for (const h of r.holes) {
    const p = new THREE.Path();
    h.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])));
    p.closePath();
    s.holes.push(p);
  }
  return s;
}

/** circle as a polygon, for merging a boss into a flat profile */
export function circlePoly(r, cx = 0, cy = 0, n = 36) {
  const p = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    p.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]);
  }
  return p;
}
