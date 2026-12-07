/**
 * LighthouseShapes — code-authored flat geometry (planned in the build plan, not a fallback).
 *
 * Owns: building small flat meshes with MeshBuilder — star, disc, ring/arc, regular polygon,
 * beam wedge and chevron. Every shape lies in the local XY plane facing +Z (CCW winding seen
 * from +Z, so back-face culling keeps the front). Callers rotate it flat onto the table.
 * Meshes are cached by key so 50 stars share one mesh.
 * Must not: create SceneObjects or materials.
 */
const cache: { [key: string]: RenderMesh } = {};

type P2 = [number, number];

function buildFan(key: string, centre: P2, rim: P2[], closed: boolean): RenderMesh {
  if (cache[key]) return cache[key];
  const mb = new MeshBuilder([
    { name: "position", components: 3 },
    { name: "normal", components: 3, normalized: true },
    { name: "texture0", components: 2 },
  ]);
  mb.topology = MeshTopology.Triangles;
  mb.indexType = MeshIndexType.UInt16;
  const v: number[] = [centre[0], centre[1], 0, 0, 0, 1, 0.5, 0.5];
  for (const p of rim) v.push(p[0], p[1], 0, 0, 0, 1, 0.5, 0.5);
  mb.appendVerticesInterleaved(v);
  const idx: number[] = [];
  const n = rim.length;
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) idx.push(0, 1 + i, 1 + ((i + 1) % n));
  mb.appendIndices(idx);
  mb.updateMesh();
  cache[key] = mb.getMesh();
  return cache[key];
}

/** Rim points must run counter-clockwise for a +Z-facing fan. */
function circlePts(r: number, n: number, start = Math.PI / 2): P2[] {
  const pts: P2[] = [];
  for (let i = 0; i < n; i++) {
    const a = start + (i / n) * Math.PI * 2;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

/** Five-point star, `diameter` across (tip to tip). */
export function star(diameter: number): RenderMesh {
  const R = diameter / 2;
  const r = R * 0.45;
  const pts: P2[] = [];
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i / 10) * Math.PI * 2;
    const rr = i % 2 === 0 ? R : r;
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  return buildFan("star" + diameter, [0, 0], pts, true);
}

export function disc(diameter: number, segments = 28): RenderMesh {
  return buildFan("disc" + diameter + "_" + segments, [0, 0], circlePts(diameter / 2, segments), true);
}

/** Axis-aligned rectangle `w` × `h`, centred on the origin. */
export function rect(w: number, h: number): RenderMesh {
  const x = w / 2;
  const y = h / 2;
  return buildFan("rect" + w + "_" + h, [0, 0], [[-x, -y], [x, -y], [x, y], [-x, y]], true);
}

/** Regular polygon (3 = triangle, 4 = square rotated as a diamond unless `squareUp`). */
export function polygon(sides: number, diameter: number, squareUp = true): RenderMesh {
  const start = sides === 4 && squareUp ? Math.PI / 4 : Math.PI / 2;
  return buildFan("poly" + sides + "_" + diameter + "_" + squareUp, [0, 0], circlePts(diameter / 2, sides, start), true);
}

/** Plus/cross shape built from two quads (distractor variety). */
export function cross(size: number): RenderMesh {
  const key = "cross" + size;
  if (cache[key]) return cache[key];
  const h = size / 2;
  const t = size / 6;
  const mb = new MeshBuilder([
    { name: "position", components: 3 },
    { name: "normal", components: 3, normalized: true },
    { name: "texture0", components: 2 },
  ]);
  mb.topology = MeshTopology.Triangles;
  mb.indexType = MeshIndexType.UInt16;
  const quads: number[][] = [
    [-h, -t, h, t],
    [-t, -h, t, h],
  ];
  const v: number[] = [];
  const idx: number[] = [];
  quads.forEach((q, i) => {
    const [x0, y0, x1, y1] = q;
    v.push(x0, y0, 0, 0, 0, 1, 0, 0, x1, y0, 0, 0, 0, 1, 1, 0, x1, y1, 0, 0, 0, 1, 1, 1, x0, y1, 0, 0, 0, 1, 0, 1);
    const b = i * 4;
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
  mb.appendVerticesInterleaved(v);
  mb.appendIndices(idx);
  mb.updateMesh();
  cache[key] = mb.getMesh();
  return cache[key];
}

/**
 * Annulus arc from the top, clockwise, covering `fraction` (0..1) of the circle.
 * fraction 1 = full ring. Quantised to `steps` so arcs can be cached.
 */
export function arc(innerD: number, outerD: number, fraction: number, steps = 48): RenderMesh {
  const n = Math.max(0, Math.min(steps, Math.round(fraction * steps)));
  const key = `arc${innerD}_${outerD}_${n}_${steps}`;
  if (cache[key]) return cache[key];
  const mb = new MeshBuilder([
    { name: "position", components: 3 },
    { name: "normal", components: 3, normalized: true },
    { name: "texture0", components: 2 },
  ]);
  mb.topology = MeshTopology.Triangles;
  mb.indexType = MeshIndexType.UInt16;
  const ri = innerD / 2;
  const ro = outerD / 2;
  const v: number[] = [];
  const idx: number[] = [];
  if (n > 0) {
    for (let i = 0; i <= n; i++) {
      // Clockwise from 12 o'clock: angle decreases.
      const a = Math.PI / 2 - (i / steps) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      v.push(c * ri, s * ri, 0, 0, 0, 1, 0, 0, c * ro, s * ro, 0, 0, 0, 1, 1, 0);
    }
    for (let i = 0; i < n; i++) {
      const a0 = i * 2; // inner i
      const b0 = a0 + 1; // outer i
      const a1 = a0 + 2; // inner i+1
      const b1 = a0 + 3; // outer i+1
      // Going clockwise, so (outer_i, inner_i, inner_i+1) is CCW from +Z.
      idx.push(b0, a0, a1, b0, a1, b1);
    }
  } else {
    // Degenerate placeholder so the mesh is valid.
    v.push(0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0);
    idx.push(0, 1, 2);
  }
  mb.appendVerticesInterleaved(v);
  mb.appendIndices(idx);
  mb.updateMesh();
  cache[key] = mb.getMesh();
  return cache[key];
}

/** Beam wedge: apex at origin, opening along +Y to `length`, `endWidth` wide at the far end. */
export function wedge(length: number, endWidth: number): RenderMesh {
  const w = endWidth / 2;
  return buildFan("wedge" + length + "_" + endWidth, [0, 0], [[w, length], [-w, length]], false);
}

/** Chevron arrow pointing +X, `size` long. */
export function chevron(size: number): RenderMesh {
  const key = "chev" + size;
  if (cache[key]) return cache[key];
  const s = size / 2;
  const t = size * 0.22;
  const mb = new MeshBuilder([
    { name: "position", components: 3 },
    { name: "normal", components: 3, normalized: true },
    { name: "texture0", components: 2 },
  ]);
  mb.topology = MeshTopology.Triangles;
  mb.indexType = MeshIndexType.UInt16;
  // Upper arm quad and lower arm quad meeting at the tip (s, 0).
  const pts = [
    [-s, s], [-s + t, s], [s, 0], [s - t, 0], // upper: outer-left, inner-left... tip
    [-s, -s], [-s + t, -s],
  ];
  const v: number[] = [];
  for (const p of pts) v.push(p[0], p[1], 0, 0, 0, 1, 0, 0);
  mb.appendVerticesInterleaved(v);
  // Upper arm: (-s,s) (s-t,0) (s,0) and (-s,s) (s,0) (-s+t,s) -> check CCW from +Z.
  mb.appendIndices([0, 3, 2, 0, 2, 1, 4, 2, 3, 4, 5, 2]);
  mb.updateMesh();
  cache[key] = mb.getMesh();
  return cache[key];
}
