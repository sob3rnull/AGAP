/* =====================================================================
   AGAP export — the two formats a slicer actually wants.

   STL: binary, millimetres, one solid per file. Universal, but unitless and
   materialless, so the print list has to carry the rest.
   3MF: zip, declares unit="millimeter" explicitly, carries one object per
   part with a name, so a whole plate arrives labelled and correctly scaled.

   Written here rather than pulled from a CDN so the standalone build stays
   offline and the byte layout stays inspectable.
   ===================================================================== */
import * as THREE from 'three';

const PRINTED = /petg|pla/i;

/** world-space triangles of every printed mesh under root */
function triangles(root, filter = (m) => PRINTED.test(m.material.name || '')) {
  root.updateMatrixWorld(true);
  const tris = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), n = new THREE.Vector3();
  root.traverse((o) => {
    if (!o.isMesh || !filter(o)) return;
    const g = o.geometry, pos = g.attributes.position, idx = g.index;
    const count = idx ? idx.count : pos.count;
    for (let i = 0; i < count; i += 3) {
      const j0 = idx ? idx.getX(i) : i, j1 = idx ? idx.getX(i + 1) : i + 1, j2 = idx ? idx.getX(i + 2) : i + 2;
      a.fromBufferAttribute(pos, j0).applyMatrix4(o.matrixWorld);
      b.fromBufferAttribute(pos, j1).applyMatrix4(o.matrixWorld);
      c.fromBufferAttribute(pos, j2).applyMatrix4(o.matrixWorld);
      ab.subVectors(b, a); ac.subVectors(c, a); n.crossVectors(ab, ac);
      if (n.length() < 1e-9) continue;                     // slivers help nobody
      n.normalize();
      tris.push([n.x, n.y, n.z, a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z]);
    }
  });
  return tris;
}

/** Binary STL. Coordinates are millimetres. */
export function stlBinary(root) {
  const tris = triangles(root);
  const buf = new ArrayBuffer(84 + tris.length * 50);
  const dv = new DataView(buf);
  const header = 'AGAP part — millimetres — binary STL';
  for (let i = 0; i < 80; i++) dv.setUint8(i, i < header.length ? header.charCodeAt(i) : 32);
  dv.setUint32(80, tris.length, true);
  let o = 84;
  for (const t of tris) {
    for (let k = 0; k < 12; k++) { dv.setFloat32(o, t[k], true); o += 4; }
    dv.setUint16(o, 0, true); o += 2;
  }
  return new Blob([buf], { type: 'model/stl' });
}

/* ---------------------------- minimal ZIP ---------------------------- */
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();
function crc32(u8) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
/** store-only zip (no deflate): a few MB of XML, written in one pass */
function zip(files) {
  const enc = new TextEncoder();
  const parts = [], central = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
    const crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0, true);
    lh.setUint16(8, 0, true);                                  // stored
    lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true);
    lh.setUint16(26, name.length, true);
    parts.push(new Uint8Array(lh.buffer), name, data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true);
    ch.setUint16(10, 0, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true);
    ch.setUint16(28, name.length, true); ch.setUint32(42, offset, true);
    central.push(new Uint8Array(ch.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const cdSize = central.reduce((s, p) => s + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)], {
    type: 'application/vnd.ms-package.3dmanufacturing-3dmodel+xml'
  });
}

/* index the world-space triangles of one root into a vertex/triangle pair */
function indexed(root) {
  const tris = triangles(root);
  const map = new Map(), verts = [], faces = [];
  const at = (x, y, z) => {
    const k = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
    let i = map.get(k);
    if (i === undefined) { i = verts.length; verts.push([x, y, z]); map.set(k, i); }
    return i;
  };
  for (const t of tris)
    faces.push([at(t[3], t[4], t[5]), at(t[6], t[7], t[8]), at(t[9], t[10], t[11])]);
  return { verts, faces };
}

const esc = (s) => String(s).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
const f4 = (n) => (Math.abs(n) < 1e-6 ? 0 : +n.toFixed(4));

/**
 * 3MF containing one object per entry, laid out left-to-right on the plate.
 * items: [{ name, object }]
 */
export function threeMF(items, gap = 8) {
  const objs = [], build = [];
  let x = 0, id = 1;
  for (const it of items) {
    const { verts, faces } = indexed(it.object);
    if (!faces.length) continue;
    let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity;
    for (const v of verts) {
      if (v[0] < minX) minX = v[0]; if (v[0] > maxX) maxX = v[0];
      if (v[1] < minY) minY = v[1]; if (v[2] < minZ) minZ = v[2];
    }
    // 3MF is Z-up and the plate is the z=0 plane; the parts are modelled Y-up
    const V = verts.map((v) => [f4(v[0] - minX), f4(v[2] - minZ), f4(v[1] - minY)]).map(
      (v) => `<vertex x="${v[0]}" y="${v[1]}" z="${v[2]}"/>`).join('');
    const T = faces.map((t) => `<triangle v1="${t[0]}" v2="${t[2]}" v3="${t[1]}"/>`).join('');
    objs.push(`<object id="${id}" type="model" name="${esc(it.name)}"><mesh><vertices>${V}</vertices><triangles>${T}</triangles></mesh></object>`);
    build.push(`<item objectid="${id}" transform="1 0 0 0 1 0 0 0 1 ${f4(x)} 0 0"/>`);
    x += (maxX - minX) + gap;
    id++;
  }
  const model = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
<metadata name="Application">AGAP parts browser</metadata>
<resources>${objs.join('')}</resources>
<build>${build.join('')}</build>
</model>`;
  return zip([
    { name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>` },
    { name: '_rels/.rels', data: `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>` },
    { name: '3D/3dmodel.model', data: model }
  ]);
}

export function download(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
