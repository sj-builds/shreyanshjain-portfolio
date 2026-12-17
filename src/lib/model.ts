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
// Four immutable project meshes. Share the same decode across hover, tap and
// subsequent visits. A viewer that closes must not abort the next viewer's load.
const meshes = new Map<string, Promise<Model>>();
export function loadModel(name: string) {
  const cached = meshes.get(name);
  if (cached) return cached;
  const pending = fetchModel(name, AbortSignal.timeout(15000)).catch((error) => {
    meshes.delete(name);
    throw error;
  });
  meshes.set(name, pending);
  return pending;
}
async function fetchModel(name: string, signal: AbortSignal) {
  const read = async (lite: boolean) => {
    const r = await fetch("/work/" + name + (lite ? ".lite" : "") + ".mesh", { signal });
    if (!r.ok) throw Error("Model unavailable");
    if (lite) return unpack(await r.arrayBuffer());
    return unpack(
      await new Response(r.body!.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(),
    );
  };
  try {
    if ("DecompressionStream" in window) return await read(false);
  } catch (e) {
    if (signal.aborted) throw e;
  }
  return read(true);
}
export interface View {
  yaw: number;
  pitch: number;
  zoom: number;
  wire: boolean;
}
function basis({ yaw, pitch }: View) {
  const co = Math.cos(yaw),
    si = Math.sin(yaw),
    cv = Math.cos(pitch),
    sv = Math.sin(pitch);
  return [co, -si * sv, si * cv, si, co * sv, -co * cv, 0, cv, sv];
}
const vertexShader = `
attribute vec3 pos;
attribute vec3 normal;
attribute vec4 tint;
uniform mat3 view;
uniform vec2 zoom;
varying mediump vec3 n;
varying mediump vec4 paint;
void main(){
 vec3 p=view*pos;
 n=view*normal;
 paint=tint;
 gl_Position=vec4(zoom*p.xy,-p.z*.17,1.-p.z*.10);
}`;
const fragmentShader = `
precision mediump float;
varying vec3 n;
varying vec4 paint;
uniform float wire;
void main(){
 if(wire>.5){gl_FragColor=vec4(.36+paint.r*.4,.88,.97,.39);return;}
 vec3 N=normalize(n);
 vec3 v=vec3(0.,0.,1.);
 vec3 light=normalize(vec3(-.38,.68,.64));
 vec3 r=reflect(-v,N);
 float d=max(dot(light,N),0.);
 float edge=pow(1.-abs(N.z),3.);
 float strip=pow(max(dot(r,normalize(vec3(.64,.36,.31))),0.),18.)+.76*pow(max(dot(r,light),0.),45.);
 vec3 color=paint.rgb*(.49+.42*d+.24*max(N.y,0.)+paint.a*.53);
 color+=paint.a*paint.rgb*.19+vec3(.45,.78,1.)*(.42*edge+.6*strip);
 color+=vec3(.12,.18,.38)*max(-N.x,0.);
 gl_FragColor=vec4(color,1.);
}`;
export function hardware(canvas: HTMLCanvasElement, m: Model) {
  const gl = canvas.getContext("webgl", {
    alpha: true,
    antialias: true,
    premultipliedAlpha: false,
    powerPreference: "low-power",
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return;
  const program = gl.createProgram()!;
  for (const [text, type] of [
    [vertexShader, gl.VERTEX_SHADER],
    [fragmentShader, gl.FRAGMENT_SHADER],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return;
  }
  gl.useProgram(program);
  function buf(type: number, arr: Float32Array | Uint16Array) {
    const b = gl!.createBuffer();
    gl!.bindBuffer(type, b);
    gl!.bufferData(type, arr, gl!.STATIC_DRAW);
    return b;
  }
  const vertices = buf(gl.ARRAY_BUFFER, m.points);
  const tris = buf(gl.ELEMENT_ARRAY_BUFFER, m.indices),
    lines = buf(gl.ELEMENT_ARRAY_BUFFER, m.edges);
  for (const [attr, count, offset] of [
    ["pos", 3, 0],
    ["normal", 3, 12],
    ["tint", 4, 24],
  ] as const) {
    const loc = gl.getAttribLocation(program, attr);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, count, gl.FLOAT, false, 40, offset);
  }
  const view = gl.getUniformLocation(program, "view"),
    zoom = gl.getUniformLocation(program, "zoom"),
    wire = gl.getUniformLocation(program, "wire");
  return {
    gpu: true,
    draw(cam: View, width = canvas.width, height = canvas.height) {
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      const w = canvas.width,
        h = canvas.height,
        s = Math.min(w, h) * cam.zoom;
      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix3fv(view, false, basis(cam));
      gl.uniform2f(zoom, s / w, s / h);
      gl.uniform1f(wire, cam.wire ? 1 : 0);
      if (cam.wire) {
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, lines);
        gl.drawElements(gl.LINES, m.edges.length, gl.UNSIGNED_SHORT, 0);
      } else {
        gl.enable(gl.DEPTH_TEST);
        gl.disable(gl.BLEND);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, tris);
        gl.drawElements(gl.TRIANGLES, m.indices.length, gl.UNSIGNED_SHORT, 0);
      }
    },
    free() {
      for (const b of [vertices, tris, lines]) gl.deleteBuffer(b);
      gl.deleteProgram(program);
    },
  };
}
// Software depth buffer for machines that cannot create an accelerated
// context. The worker consumes only the latest requested pose.
export function software(canvas: HTMLCanvasElement | OffscreenCanvas, m: Model) {
  const ctx = canvas.getContext("2d")!;
  const p = m.points,
    t = m.indices,
    n = p.length / 10,
    X = new Float32Array(n),
    Y = new Float32Array(n),
    Z = new Float32Array(n),
    lum = new Float32Array(n);
  let img: ImageData, depth: Float32Array;
  return {
    gpu: false,
    free() {},
    draw(cam: View) {
      const w = canvas.width,
        h = canvas.height,
        s = Math.min(w, h) * cam.zoom * 0.5;
      if (!img || img.width !== w || img.height !== h) {
        img = ctx.createImageData(w, h);
        depth = new Float32Array(w * h);
      }
      const out = img.data;
      if (!cam.wire) {
        out.fill(0);
        depth.fill(-100);
      }
      const [a, b, c, d, e, f, , g, l] = basis(cam);
      for (let i = 0; i < n; i++) {
        const j = i * 10;
        const x = p[j],
          y = p[j + 1],
          z = p[j + 2],
          r = x * c + y * f + z * l;
        const perspective = s / (1 - r * 0.1);
        X[i] = w * 0.5 + (x * a + y * d) * perspective;
        Y[i] = h * 0.5 - (x * b + y * e + z * g) * perspective;
        if (cam.wire) continue;
        Z[i] = r;
        const A = p[j + 3],
          B = p[j + 4],
          C = p[j + 5];
        const nx = A * a + B * d,
          ny = A * b + B * e + C * g,
          nz = A * c + B * f + C * l;
        lum[i] =
          0.5 +
          0.52 * Math.max(0, -nx * 0.5 + ny * 0.7 + nz * 0.65) +
          0.34 * (1 - Math.abs(nz)) +
          0.55 * p[j + 9];
      }
      if (cam.wire) {
        ctx.clearRect(0, 0, w, h);
        ctx.beginPath();
        for (let i = 0; i < m.edges.length; i += 2) {
          const a = m.edges[i],
            b = m.edges[i + 1];
          ctx.moveTo(X[a], Y[a]);
          ctx.lineTo(X[b], Y[b]);
        }
        ctx.lineWidth = 0.65;
        ctx.strokeStyle = "rgba(108,239,255,.65)";
        ctx.stroke();
        return;
      }
      for (let j = 0; j < t.length; j += 3) {
        const ia = t[j],
          ib = t[j + 1],
          ic = t[j + 2],
          x = X[ia],
          y = Y[ia],
          x1 = X[ib],
          y1 = Y[ib],
          x2 = X[ic],
          y2 = Y[ic];
        const det = (x1 - x) * (y2 - y) - (x2 - x) * (y1 - y);
        if (det >= -0.00001) continue;
        const minX = Math.max(0, Math.ceil(Math.min(x, x1, x2))),
          maxX = Math.min(w - 1, Math.floor(Math.max(x, x1, x2))),
          minY = Math.max(0, Math.ceil(Math.min(y, y1, y2))),
          maxY = Math.min(h - 1, Math.floor(Math.max(y, y1, y2)));
        if (minX > maxX || minY > maxY) continue;
        // Barycentric coordinates vary linearly along a scan line.
        // Hoist divisions and invariant edge slopes out of the pixel loop.
        const inv = 1 / det,
          dk = (y2 - y) * inv,
          dq = (y - y1) * inv,
          kx = (x - x2) * inv,
          qx = (x1 - x) * inv;
        const R = p[ia * 10 + 6] * 255,
          G = p[ia * 10 + 7] * 255,
          B = p[ia * 10 + 8] * 255;
        for (let v = minY; v <= maxY; v++) {
          let k = (minX - x) * dk + (v - y) * kx,
            q = (minX - x) * dq + (v - y) * qx;
          for (let u = minX; u <= maxX; u++, k += dk, q += dq) {
            const h0 = 1 - k - q;
            if (k < -0.0001 || q < -0.0001 || h0 < -0.0001) continue;
            const idx = v * w + u;
            const z = h0 * Z[ia] + k * Z[ib] + q * Z[ic];
            if (z < depth[idx]) continue;
            depth[idx] = z;
            const light = h0 * lum[ia] + k * lum[ib] + q * lum[ic];
            const px = idx * 4;
            out[px] = R * light;
            out[px + 1] = G * light + 6;
            out[px + 2] = B * light + 13;
            out[px + 3] = 255;
          }
        }
      }
      ctx.putImageData(img, 0, 0);
    },
  };
}
