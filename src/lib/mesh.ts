// Each mesh is exported from artwork/work.py. Positions are signed fixed point
// Blender units, followed by the split normal and a color with an emission value.
export interface Model {
  points: Float32Array;
  indices: Uint16Array;
  edges: Uint16Array;
}
export function unpack(buffer: ArrayBuffer): Model {
  const data = new DataView(buffer),
    length = data.getUint32(0, true),
    count = data.getUint32(4, true);
  if (!length || length >= 65536 || count % 3 || buffer.byteLength !== 8 + length * 13 + count * 2)
    throw Error("Invalid model");
  const points = new Float32Array(length * 10);
  let k = 8;
  for (let i = 0; i < length; i++) {
    const a = 10 * i;
    for (let j = 0; j < 3; j++, k += 2) points[a + j] = data.getInt16(k, true) / 9000;
    for (let j = 3; j < 6; j++) points[a + j] = data.getInt8(k++) / 127;
    for (let j = 6; j < 10; j++) points[a + j] = data.getUint8(k++) / 255;
  }
  const indices = new Uint16Array(count),
    edges = new Uint16Array(count * 2);
  for (let i = 0; i < count; i++, k += 2) {
    indices[i] = data.getUint16(k, true);
    if (indices[i] >= length) throw Error("Invalid index");
  }
  // Adjacent triangles share a wire. Submit each edge only once in X-ray mode.
  const seen = new Set<number>();
  let used = 0;
  for (let i = 0; i < count; i++) {
    const a = indices[i],
      b = indices[i % 3 === 2 ? i - 2 : i + 1];
    const key = Math.min(a, b) * 65536 + Math.max(a, b);
    if (seen.has(key)) continue;
    seen.add(key);
    edges[used++] = a;
    edges[used++] = b;
  }
  return { points, indices, edges: edges.slice(0, used) };
}
