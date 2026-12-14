/* =====================================================================
   AGAP print check.

   Two questions a slicer will ask that the viewer cannot answer by looking:

   1. Is the surface closed? A CSG result is a triangle soup, and the kernel
      retriangulates each side of a split independently: vertex m from one
      side lands in the middle of the neighbour's edge a-b, so a-b is met by
      a-m and m-b. Counting edge users alone calls that a hole. It is not —
      the gap has zero width, and every slicer resolves it the same way.
      Two invariants tell a T-junction from a real hole without needing any
      geometric tolerance:
        • vector area. Summing A·n over every triangle gives exactly zero on a
          closed surface, whatever the triangulation. A missing triangle
          leaves behind its own vector area, so the residual IS the area of
          the hole — in mm², printed in the table.
        • rim balance. Take the directed edges that have no opposite partner;
          at every vertex, as many must leave as arrive. A hole with a ragged
          rim breaks this even when its vector area happens to cancel.
      Both hold under T-junctions, which merely renumber edges.

   2. Will it print in the stated orientation? Faces pointing downwards
      steeper than the material can bridge need support; faces resting on the
      bed do not.

   Everything works on world-space triangles, so it sees what the exporter
   writes, not what the modeller intended.
   ===================================================================== */
import * as THREE from 'three';

const WELD_TOL = 1e-4;       // mm — vertices closer than this are one vertex
const BED_TOL = 0.2;         // mm — within this of the lowest point = on the bed
const SUPPORT_COS = Math.cos(Math.PI / 4);   // 45° from vertical
const BRIDGE_COS = Math.cos(Math.PI / 12);   // within 15° of dead flat = bridge

const key = (x, y, z) =>
  `${Math.round(x / WELD_TOL)},${Math.round(y / WELD_TOL)},${Math.round(z / WELD_TOL)}`;

/** Audit one mesh's geometry in world space. */
export function auditMesh(mesh) {
  mesh.updateWorldMatrix(true, false);
  const g = mesh.geometry;
  const pos = g.attributes.position;
  const idx = g.index;
  const n = idx ? idx.count : pos.count;
  const m = mesh.matrixWorld;

  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), nrm = new THREE.Vector3();

  /* Positions are float32. Cross products of large coordinates lose bits, and
     the vector-area sum is a cancelling sum, so the residual would drown in
     that noise. Working relative to the bounding-box centre keeps the numbers
     small; the vector area itself is translation invariant. */
  const pre = new THREE.Box3().setFromBufferAttribute(pos).applyMatrix4(m);
  const org = pre.getCenter(new THREE.Vector3());
  const diag = pre.getSize(new THREE.Vector3()).length();

  const edges = new Map();     // undirected key -> {fwd, rev, ka, kb}
  let tris = 0, degenerate = 0, volume = 0, area = 0, minY = Infinity;
  const vecArea = new THREE.Vector3();
  const faces = [];
  const bb = new THREE.Box3();

  for (let i = 0; i < n; i += 3) {
    for (let k = 0; k < 3; k++) {
      const j = idx ? idx.getX(i + k) : i + k;
      v[k].fromBufferAttribute(pos, j).applyMatrix4(m);
      bb.expandByPoint(v[k]);
      if (v[k].y < minY) minY = v[k].y;
      v[k].sub(org);
    }
    ab.subVectors(v[1], v[0]); ac.subVectors(v[2], v[0]);
    nrm.crossVectors(ab, ac);
    const mag = nrm.length();
    tris++;
    vecArea.addScaledVector(nrm, 0.5);   // zero over a closed surface
    if (mag < 1e-9) degenerate++;        // no area, but its three edges are real
    else {
      const a = mag / 2;
      area += a;
      // signed volume of the tetrahedron to the origin; sums to enclosed volume
      volume += v[0].dot(ab.clone().crossVectors(v[1], v[2])) / 6;
      nrm.divideScalar(mag);
      faces.push([nrm.y, a, Math.min(v[0].y, v[1].y, v[2].y)]);
    }

    const ks = v.map((p) => key(p.x, p.y, p.z));
    for (let k = 0; k < 3; k++) {
      const i0 = k, i1 = (k + 1) % 3;
      const fwd = ks[i0] < ks[i1];
      const ek = fwd ? ks[i0] + '|' + ks[i1] : ks[i1] + '|' + ks[i0];
      let e = edges.get(ek);
      if (!e) { e = { fwd: 0, rev: 0, ka: fwd ? ks[i0] : ks[i1], kb: fwd ? ks[i1] : ks[i0] }; edges.set(ek, e); }
      fwd ? e.fwd++ : e.rev++;
    }
  }

  /* ---- closure ---- */
  const balance = new Map();
  let tjunctions = 0, overused = 0;
  for (const e of edges.values()) {
    if (e.fwd + e.rev > 2) overused++;
    const excess = e.fwd - e.rev;
    if (!excess) continue;
    tjunctions += Math.abs(excess);
    balance.set(e.ka, (balance.get(e.ka) || 0) - excess);
    balance.set(e.kb, (balance.get(e.kb) || 0) + excess);
  }
  let unbalanced = 0;
  for (const b of balance.values()) if (b !== 0) unbalanced++;
  const gap = vecArea.length();                       // mm² of missing surface

  /* ---- overhangs, judged against this part's own lowest point ---- */
  let support = 0, bridge = 0;
  for (const [ny, a, lowY] of faces) {
    if (ny > -SUPPORT_COS) continue;
    if (lowY + org.y - minY <= BED_TOL) continue;
    if (ny <= -BRIDGE_COS) bridge += a; else support += a;
  }

  /* what a perfectly closed float32 mesh of this size can still show: each
     triangle contributes about diag·ε of error, and they accumulate as a random
     walk over the triangle count */
  const noise = Math.max(2e-3, 6e-8 * diag * diag * Math.sqrt(tris) / 4);

  return {
    tris, degenerate, tjunctions, overused, unbalanced, gap, noise,
    volume: volume / 1000,                            // cm³
    area,
    size: bb.getSize(new THREE.Vector3()),
    support, bridge,
    closed: gap <= noise && unbalanced === 0,
    solid: volume > 0
  };
}

/** Audit every printed mesh under an object, merged into one verdict. */
export function auditPart(root, isPrinted = (mat) => /petg|pla/i.test(mat.name || '')) {
  const parts = [];
  root.traverse((o) => { if (o.isMesh && isPrinted(o.material)) parts.push(o); });
  const out = {
    bodies: parts.length, tris: 0, degenerate: 0, tjunctions: 0, overused: 0, unbalanced: 0,
    gap: 0, noise: 0, volume: 0, support: 0, bridge: 0, collisions: 0, worstOverlap: 0,
    size: new THREE.Vector3(), closed: true, solid: true, unfused: false
  };
  root.traverse((o) => { if (/_piece\d+$/.test(o.name)) out.unfused = true; });
  const bb = new THREE.Box3();
  for (const p of parts) {
    const r = auditMesh(p);
    for (const k of ['tris', 'degenerate', 'tjunctions', 'overused', 'unbalanced', 'gap', 'noise', 'volume', 'support', 'bridge'])
      out[k] += r[k];
    out.closed = out.closed && r.closed;
    out.solid = out.solid && r.solid;
    bb.expandByObject(p);
  }
  if (parts.length) bb.getSize(out.size);

  /* Bodies sharing a plate must not interpenetrate. A closed solid per body is
     not enough: overlapping bodies export as one self-intersecting solid, which
     is the one failure a per-body closure test cannot see. */
  if (parts.length > 1) {
    const boxes = parts.map((p) => new THREE.Box3().setFromObject(p));
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], b = boxes[j];
        const ox = Math.min(a.max.x, b.max.x) - Math.max(a.min.x, b.min.x);
        const oy = Math.min(a.max.y, b.max.y) - Math.max(a.min.y, b.min.y);
        const oz = Math.min(a.max.z, b.max.z) - Math.max(a.min.z, b.min.z);
        const pen = Math.min(ox, oy, oz);
        if (pen > 0.2) { out.collisions++; out.worstOverlap = Math.max(out.worstOverlap, pen); }
      }
  }
  return out;
}

/** One-line verdict, worst problem first. */
export function verdict(r) {
  if (!r.bodies) return ['fail', 'no printed body'];
  if (r.unfused) return ['fail', 'CSG fell back — part would export unfused'];
  if (r.collisions) return ['fail',
    `${r.collisions} pair${r.collisions > 1 ? 's' : ''} of bodies interpenetrate by up to ${r.worstOverlap.toFixed(1)}mm`];
  if (!r.closed) return ['fail', r.unbalanced
    ? `${r.unbalanced} vertices on an open rim — hole in the surface`
    : `${r.gap.toFixed(2)}mm² of surface missing — hole`];
  if (!r.solid) return ['fail', 'surface encloses negative volume — inverted'];
  if (r.bodies > 1) return ['warn', `${r.bodies} separate bodies on the plate`];
  if (r.overused > 0) return ['warn', `${r.overused} edges with 3+ faces — coincident surface`];
  if (r.support > 60) return ['warn', `${Math.round(r.support)}mm² needs support`];
  if (r.bridge > 400) return ['warn', `${Math.round(r.bridge)}mm² of bridging`];
  return ['pass', `closed solid${r.tjunctions ? `, ${r.tjunctions} T-junctions` : ''}`];
}
