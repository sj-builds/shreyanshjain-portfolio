import { frameSize, type Bone } from "./pose";

// Reconstruct each visible surface from the corresponding Blender camera rays.
// Pivot positions follow the same forward kinematics as the CSS renderer.
const vertex = `
attribute vec3 samplePoint;
attribute vec2 texcoord;
uniform vec4 camera;
uniform float advance;
uniform vec4 joint;
uniform vec4 rotation;
uniform vec3 tilt;
varying mediump vec2 uv;
varying mediump vec2 screen;
mat2 turn(vec2 cs){return mat2(cs.x,cs.y,-cs.y,cs.x);}
void main(){
  uv=texcoord;
  screen=samplePoint.xy;
  const float lens=68./36.;
  const float center=12.18;
  float d=9.5+samplePoint.z/48.;
  vec2 xy=joint.zw+turn(rotation.xy)*(screen-joint.xy);
  vec3 point=vec3((xy-.5)*vec2(1.,-1.)*d/lens,d);
  vec3 axis=vec3((joint.zw-.5)*vec2(1.,-1.)*tilt.z/lens,tilt.z);
  point-=axis;
  point.xz=turn(rotation.zw)*point.xz;
  point.yz=turn(tilt.xy)*point.yz;
  point+=axis;
  point.z-=center;
  point.xz=turn(camera.xy)*point.xz;
  point.yz=turn(camera.zw)*point.yz;
  gl_Position=vec4(2.*lens*point.xy,point.z,center+point.z-advance);
}`;
const fragment = `
precision mediump float;
uniform sampler2D portrait;
uniform float reflection;
varying mediump vec2 uv;
varying mediump vec2 screen;
void main(){
  vec4 color=texture2D(portrait,uv);
  vec2 p=(screen-vec2(.504,.29))*vec2(1.,1.24);
  float edge=1.-smoothstep(.103,.134,length(p));
  float sheen=max(0.,1.-abs((p.x+p.y*.43-reflection)*20.));
  color.rgb+=vec3(.046,.084,.135)*edge*sheen*sheen*color.a;
  gl_FragColor=color;
}`;

export function makeScene(
  canvas: HTMLCanvasElement,
  images: HTMLImageElement[],
  bones: Bone[],
  depth: Uint8Array,
) {
  const stride = 6;
  if (
    depth.length !== bones.reduce((n, b) => n + (b.width / stride + 1) * (b.height / stride + 1), 0)
  )
    return;
  const gl = canvas.getContext("webgl", {
    antialias: false,
    alpha: true,
    premultipliedAlpha: true,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return;
  const program = gl.createProgram();
  if (!program) return;
  for (const [source, kind] of [
    [vertex, gl.VERTEX_SHADER],
    [fragment, gl.FRAGMENT_SHADER],
  ] as const) {
    const shader = gl.createShader(kind);
    if (!shader) {
      gl.deleteProgram(program);
      return;
    }
    gl.shaderSource(shader, source);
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
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
  const vertices = new Float32Array(depth.length * 5);
  const faces = new Uint16Array(depth.length * 6);
  let offset = 0,
    count = 0;
  const parts = bones.map((b, idx) => {
    const columns = b.width / stride + 1,
      rows = b.height / stride + 1;
    const start = count;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const i = offset++;
        vertices[i * 5] = (b.left + col * stride) / frameSize;
        vertices[i * 5 + 1] = (b.top + row * stride) / frameSize;
        vertices[i * 5 + 2] = depth[i];
        vertices[i * 5 + 3] = col / (columns - 1);
        vertices[i * 5 + 4] = row / (rows - 1);
        if (
          col === columns - 1 ||
          row === rows - 1 ||
          !depth[i] ||
          !depth[i + 1] ||
          !depth[i + columns] ||
          !depth[i + columns + 1]
        )
          continue;
        faces[count++] = i;
        faces[count++] = i + 1;
        faces[count++] = i + columns;
        faces[count++] = i + columns;
        faces[count++] = i + 1;
        faces[count++] = i + columns + 1;
      }
    }
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, images[idx]);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return { texture, b, start: start * 2, size: count - start };
  });
  const positions = gl.createBuffer(),
    indices = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, positions);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  for (const [name, length, offset] of [
    ["samplePoint", 3, 0],
    ["texcoord", 2, 12],
  ] as const) {
    const attr = gl.getAttribLocation(program, name);
    gl.vertexAttribPointer(attr, length, gl.FLOAT, false, 20, offset);
    gl.enableVertexAttribArray(attr);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, faces.subarray(0, count), gl.STATIC_DRAW);
  const location = (key: string) => gl.getUniformLocation(program, key);
  const camera = location("camera"),
    tilt = location("tilt"),
    advance = location("advance"),
    joint = location("joint"),
    rotation = location("rotation"),
    reflection = location("reflection");
  const resize = () => {
    const px = Math.min(1056, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 1.65)));
    if (px && canvas.width !== px) canvas.width = canvas.height = px;
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  resize();
  return {
    resize,
    draw(x: number, y: number, scroll: number, time: number) {
      const horizontal = x * 0.079 + scroll * 0.065 + 0.026 * Math.sin(time * 0.77);
      gl.clear(gl.COLOR_BUFFER_BIT);
      // All vertices in one surface share the same pivot and camera.
      // Calculate sine and cosine once per joint instead of per vertex.
      const vertical = y * 0.056 - scroll * 0.06 + 0.015 * Math.cos(time * 0.88);
      gl.uniform4f(
        camera,
        Math.cos(horizontal),
        -Math.sin(horizontal),
        Math.cos(vertical),
        -Math.sin(vertical),
      );
      gl.uniform1f(advance, scroll * 0.25);
      gl.uniform1f(reflection, horizontal * 1.3 + 0.16 * Math.sin(time * 0.97));
      for (const { b, start, size, texture } of parts) {
        gl.uniform4f(joint, b.px / frameSize, b.py / frameSize, b.x / frameSize, b.y / frameSize);
        gl.uniform4f(
          rotation,
          Math.cos(b.angle),
          Math.sin(b.angle),
          Math.cos(b.yaw),
          -Math.sin(b.yaw),
        );
        gl.uniform3f(tilt, Math.cos(b.pitch), Math.sin(b.pitch), b.depth);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.drawElements(gl.TRIANGLES, size, gl.UNSIGNED_SHORT, start);
      }
    },
    dispose() {
      gl.deleteBuffer(positions);
      gl.deleteBuffer(indices);
      parts.forEach((p) => gl.deleteTexture(p.texture));
      gl.deleteProgram(program);
    },
  };
}
