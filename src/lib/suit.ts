import type { Bone } from "./pose";
import { mix, type flightPose } from "./flight";

// The exporter packs one indexed primitive per joint. Coordinates are in the
// original camera basis (metres), with the pivot as each node's local origin.
type GLB = {
  nodes: { mesh: number; name: string; translation: number[] }[];
  meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[];
  accessors: { bufferView: number; count: number }[];
  bufferViews: { byteOffset: number }[];
};
const vertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 color;
layout(location=3) in vec4 surface;
uniform vec3 pivot,aim;
uniform vec4 camera,projection,joint;
uniform float distanceZ;
out vec3 n,local,view;
out vec4 material;
out vec3 albedo;
vec3 rotateQ(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){
  material=surface;
  albedo=color.rgb;
  local=position;
  n=rotateQ(camera,rotateQ(joint,normal));
  vec3 point=rotateQ(camera,rotateQ(joint,position)+pivot-aim);
  float depth=distanceZ-point.z;
  view=vec3(-point.xy,depth);
  gl_Position=vec4(projection.xy*point.xy+projection.zw*depth,1.002*depth-.10,depth);
}`;
const fragment = `#version 300 es
precision highp float;
in vec3 n,local,view;
in vec4 material;
in vec3 albedo;
uniform sampler2D art;
uniform vec3 accent;
uniform float reflection,slide,detail,transfer;
out vec4 frag;
float shine(vec3 N, vec3 V, vec3 L, float power){
 return pow(max(0.,dot(N,normalize(V+L))),power);
}
void main(){
 vec3 N=normalize(n), V=normalize(view);
 float fresnel=pow(1.-clamp(dot(N,V),0.,1.),2.3);
 vec3 key=normalize(vec3(-.54,.79,.58));
 vec3 rim=normalize(vec3(.76,.28,-.55));
 vec3 earth=normalize(vec3(-.55,-.77,-.25));
 float metal=material.g, rough=material.r;
 vec3 blue=vec3(.14,.48,1.);
 vec3 lit=vec3(.053,.091,.18)+vec3(1.,1.05,1.18)*max(.0,dot(N,key))*1.13
   +vec3(.42,.66,1.)*max(.0,dot(N,rim))*1.73+blue*max(.0,dot(N,earth))*1.65;
 lit+=vec3(1.,.57,.29)*max(0.,dot(N,normalize(vec3(-.97,.28,-.01))))*.22;
 float power=mix(145.,12.,rough);
 vec3 c=albedo*lit*(1.-metal*.49)+albedo*material.w*4.;
 c+=(.10+.56*metal)*(shine(N,V,key,power)+vec3(.27,.59,1.)*shine(N,V,rim,power)*2.5+blue*shine(N,V,earth,power));
 c+=blue*fresnel*(.19+.18*metal);
 if(material.b>.5){
   vec3 R=reflect(-V,N);
   vec2 uv=vec2(local.x-.14,local.y-.78);
   float horizon=uv.y+.21*uv.x*uv.x-.13*uv.x-slide;
   float haze=exp(-abs(horizon)*(horizon<0.?7.:19.));
   c=vec3(.0008,.002,.009)+vec3(.008,.115,.63)*haze*(1.-transfer*.85)+vec3(.32,.85,1.)*exp(-abs(horizon)*102.)*(1.-transfer);
   c+=vec3(.06,.14,.33)*pow(max(.0,R.y),4.);
   if(detail>.5){
    vec2 box=abs(vec2(R.x+.54,R.y-.56));
    c+=vec3(.57,.8,1.)*(1.-smoothstep(.0,.052,max(box.x-.26,box.y-.042)));
    c+=vec3(.1,.27,.48)*exp(-abs(R.x-.76)*17.);
    c+=blue*.065*exp(-abs(horizon+.26)*8.)*max(.0,sin(21.*uv.x+3.*sin(17.*horizon)));
   }
   c+=fresnel*mix(blue,accent,reflection)*(.36+reflection);
   if(reflection>0.){
     vec2 st=vec2(.5)+vec2(-.69,-1.10)*uv*(1.+.22*dot(uv,uv));
     vec4 img=texture(art,st);
     c=mix(c,pow(img.rgb,vec3(2.2))*.9+c*.25,reflection*img.a);
   }
 }
 frag=vec4(pow(min(vec3(1.),c),vec3(.4545)),1.);
}`;
// Quaternion composition in camera space, with no roll on the camera arc.
function rotation(x: number, y: number, z: number) {
  const sx = Math.sin(x / 2),
    sy = Math.sin(y / 2),
    sz = Math.sin(z / 2);
  const cx = Math.cos(x / 2),
    cy = Math.cos(y / 2),
    cz = Math.cos(z / 2);
  return [
    sx * cy * cz - cx * sy * sz,
    cx * sy * cz + sx * cy * sz,
    cx * cy * sz - sx * sy * cz,
    cx * cy * cz + sx * sy * sz,
  ];
}
export function suit(
  canvas: HTMLCanvasElement,
  bytes: ArrayBuffer,
  bones: Bone[],
  targets: HTMLImageElement[],
) {
  const data = new DataView(bytes);
  if (data.getUint32(0, true) !== 0x46546c67) throw Error("Missing suit");
  const size = data.getUint32(12, true);
  const doc: GLB = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, size)));
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  if (!gl) return;
  const program = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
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
  gl.enable(gl.DEPTH_TEST);
  const buffer = gl.createBuffer()!,
    elements = gl.createBuffer()!;
  // WebGL requires separate storage targets for indices and attributes.
  const payload = new Uint8Array(bytes, 28 + size);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, payload, gl.STATIC_DRAW);
  const offset = (i: number) => doc.bufferViews[doc.accessors[i].bufferView].byteOffset;
  const parts = doc.nodes.map((node) => {
    const { attributes, indices } = doc.meshes[node.mesh].primitives[0];
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    ["POSITION", "NORMAL", "COLOR_0", "_SURFACE"].forEach((name, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(
        i,
        i < 2 ? 3 : 4,
        i < 2 ? gl.FLOAT : gl.UNSIGNED_BYTE,
        i >= 2,
        0,
        offset(attributes[name]),
      );
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements);
    return {
      vao,
      start: offset(indices),
      count: doc.accessors[indices].count,
      origin: node.translation,
      b: bones.find((b) => b.name === node.name)!,
    };
  });
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, payload, gl.STATIC_DRAW);
  const textures = targets.map((image) => {
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (image.naturalWidth)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    else
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array(4),
      );
    return tex;
  });
  const u = Object.fromEntries(
    [
      "camera",
      "projection",
      "joint",
      "pivot",
      "distanceZ",
      "aim",
      "reflection",
      "accent",
      "detail",
      "slide",
      "transfer",
    ].map((k) => [k, gl.getUniformLocation(program, k)]),
  );
  return {
    draw(
      width: number,
      height: number,
      cx: number,
      cy: number,
      side: number,
      pose: ReturnType<typeof flightPose>,
      toX: number,
      toY: number,
      x: number,
      y: number,
      time: number,
      index: number,
      color: number[],
      quality: number,
    ) {
      const ratio = Math.min(devicePixelRatio, quality ? 1 : 1.5, (quality ? 1080 : 1920) / width);
      const w = Math.round(width * ratio),
        h = Math.round(height * ratio);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const t = pose.dive;
      const focal = height / (2 * Math.tan((39 * Math.PI) / 360));
      const rest = (12.72 * focal) / ((side * 68) / 36);
      const end = Math.max(0.63, focal / Math.max(width * 0.73, height * 0.82));
      const distance = Math.exp(mix(Math.log(rest), Math.log(end), t));
      const breath = Math.sin(time * 1.22);
      const X = mix(cx + Math.sin(time * 0.9) * 5, toX, t);
      const Y = mix(cy + breath * 7 + 5 * Math.exp(-time * 6), toY, t);
      gl.uniform4f(
        u.projection,
        (2 * focal) / width,
        (2 * focal) / height,
        (X * 2) / width - 1,
        1 - (Y * 2) / height,
      );
      gl.uniform1f(u.distanceZ, distance);
      const track = 1 - ((1 - t) * distance) / rest;
      gl.uniform3f(u.aim, 0.28 * track, 1.4 * track, 1.48 * t);
      gl.uniform4fv(
        u.camera,
        rotation(
          0.024 * y * (1 - t),
          (pose.arc * Math.PI) / 180 + 0.035 * x * (1 - t),
          0.013 * breath * (1 - t),
        ),
      );
      gl.uniform1f(u.transfer, pose.transfer);
      gl.uniform1f(u.slide, 0.025 * Math.sin(time * 0.61) + 0.12 * t);
      gl.uniform1f(u.detail, quality < 3 ? 1 : 0);
      gl.uniform1f(u.reflection, index < 0 ? 0 : Math.max(0.52, pose.reflection));
      gl.uniform3fv(u.accent, color);
      gl.bindTexture(gl.TEXTURE_2D, textures[Math.max(0, index)]);
      for (const {
        b,
        vao,
        start,
        count,
        origin: [px, py, pz],
      } of parts) {
        const scale = (b.depth * 36) / 68 / 1248;
        gl.uniform3f(u.pivot, px + (b.x - b.px) * scale, py - (b.y - b.py) * scale, pz);
        gl.uniform4fv(u.joint, rotation(b.pitch, b.yaw, -b.angle));
        gl.bindVertexArray(vao);
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, start);
      }
    },
    dispose() {
      for (const { vao } of parts) gl.deleteVertexArray(vao);
      for (const tex of textures) gl.deleteTexture(tex);
      gl.deleteBuffer(buffer);
      gl.deleteBuffer(elements);
      gl.deleteProgram(program);
    },
  };
}
