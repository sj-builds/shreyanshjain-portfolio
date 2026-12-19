// Reuse the stage's physical document in the interactive mesh inspector.
import { prop } from "../src/lib/props.ts";
import { gzipSync } from "node:zlib";
import { writeFileSync } from "node:fs";
const { data } = prop(1, { step: 1 });
const indices = [0, 1, 2, 2, 3, 0];
const count = data.length / 14;
const n = (count * 2) / 3;
const bytes = Buffer.alloc(8 + n * 13 + count * 2);
bytes.writeUInt32LE(n, 0);
bytes.writeUInt32LE(count, 4);
for (let i = 0; i < n; i++) {
  const a = (6 * Math.floor(i / 4) + [0, 1, 2, 4][i % 4]) * 14,
    k = 8 + 13 * i;
  for (const [j, axis] of [0, 2, 1].entries()) {
    const sign = axis === 2 ? -1 : 1;
    bytes.writeInt16LE(Math.round(data[a + axis] * 9000 * sign), k + j * 2);
    bytes.writeInt8(Math.round(data[a + axis + 3] * 127 * sign), k + 6 + j);
  }
  for (let j = 0; j < 3; j++) bytes[k + 9 + j] = Math.round(data[a + 6 + j] * 255);
  bytes[k + 12] = Math.round(data[a + 13] * 255);
}
for (let i = 0; i < count; i++) {
  bytes.writeUInt16LE(Math.floor(i / 6) * 4 + indices[i % 6], 8 + n * 13 + i * 2);
}
writeFileSync("public/work/resumeiq.lite.mesh", bytes);
writeFileSync("public/work/resumeiq.mesh", gzipSync(bytes));
