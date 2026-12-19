import { pose, rotation, rot, add, sub, blend, mul, slerp, type V } from "./pose";
import { initial, stops, smooth, mark, type Demo, type Path } from "./flight";
import { prop } from "./props";
import { cosmos } from "./cosmos";
import projects from "../data/projects.json";
const colors = projects.map((p) => p.accent.split(",").map((c) => Number(c) / 255));
// The exporter packs one indexed primitive per joint. Coordinates are in the
// original camera basis (metres), with the pivot as each node's local origin.
type GLB = {
  extras: { sockets: Record<string, V> };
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
uniform float distanceZ,scale;
out vec3 n,local,view;
out vec4 material;
out vec3 albedo;
vec3 rotateQ(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){
  material=surface;
  albedo=color.rgb;
  local=position;
  n=rotateQ(camera,rotateQ(joint,normal));
  vec3 point=rotateQ(camera,rotateQ(joint,position*scale)+pivot-aim);
  float depth=distanceZ-point.z;
  view=vec3(-point.xy,depth);
  gl_Position=vec4(projection.xy*point.xy+projection.zw*depth,1.002*depth-.10,depth);
}`;
const fragment = `#version 300 es
precision highp float;
in vec3 n,local,view;
in vec4 material;
in vec3 albedo;

uniform vec3 accent;
uniform float reflection,slide,detail,transfer,glass;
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
 c+=accent*reflection*.27*max(0.,dot(N,normalize(vec3(.55,.72,.25))));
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
     vec2 place=vec2(uv.x-.42,uv.y-.13);
     float d=length(place);
     c+=accent*(.29*(1.-smoothstep(.20,.21,d))+.29*exp(-abs(d-.2)*25.)+.3*exp(-abs(length(place*vec2(1.,3.))-.37)*51.))*reflection;
   }
 }
 frag=vec4(pow(min(vec3(1.),c),vec3(.4545)),glass);
}`;
export function suit(
  canvas: HTMLCanvasElement,
  bytes: ArrayBuffer,

  low: boolean,
) {
  const data = new DataView(bytes);
  if (data.getUint32(0, true) !== 0x46546c67) throw Error("Missing suit");
  const size = data.getUint32(12, true);
  const doc: GLB = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, size)));
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: !low,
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
  const rig = Object.fromEntries(doc.nodes.map((v) => [v.name, v.translation]));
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
      name: node.name,
    };
  });
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, payload, gl.STATIC_DRAW);
  const space = cosmos(gl);
  const u = Object.fromEntries(
    [
      "camera",
      "projection",
      "scale",
      "glass",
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

  const object = gl.createVertexArray()!,
    mesh = gl.createBuffer()!;
  gl.bindVertexArray(object);
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh);
  for (const [i, count, offset] of [
    [0, 3, 0],
    [1, 3, 3],
    [2, 4, 6],
    [3, 4, 10],
  ]) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, count, gl.FLOAT, false, 56, offset * 4);
  }
  // Keep the three chapter props resident. A fling never rebuilds geometry.
  const shapes = [5, 6, 7].map((i) => ({
    ...prop(i, initial),
    selected: mark(stops[i].id, initial),
    offset: 0,
  }));
  let bytesNeeded = 0;
  for (const item of shapes) {
    item.offset = bytesNeeded;
    bytesNeeded += item.data.byteLength;
  }
  gl.bufferData(gl.ARRAY_BUFFER, bytesNeeded, gl.DYNAMIC_DRAW);
  for (const item of shapes) gl.bufferSubData(gl.ARRAY_BUFFER, item.offset, item.data);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return {
    draw(
      width: number,
      height: number,
      path: Path,
      d: Demo,
      time: number,
      wave: number,
      listen: boolean,
      delivered: number,
      quality: number,
      dot: V,
      end: V,
      drift: V,
    ) {
      const ratio = Math.min(
        devicePixelRatio,
        quality >= 2 ? 0.8 : quality ? 0.95 : low ? 1.18 : 1.62,
        Math.sqrt((low ? 900000 : 1650000) / (width * height)),
      );
      const w = Math.round(width * ratio),
        h = Math.round(height * ratio);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const { active, index, u: travel, arc, turn, grip, p } = path;
      const mobile = path.mobile;
      const scene = active >= 1 && active <= 4;
      const focus = active === 7 ? 0.24 - d.role * 0.12 : scene ? 0.08 : 0;
      const joints = pose(rig, doc.extras.sockets, path, time, wave, focus, listen, delivered);
      const focal = height / (2 * Math.tan((path.fov * Math.PI) / 360));
      const extent = Math.min(height * path.height, width * (mobile ? 0.566 : 0.327));
      const distance =
        (5.28 * focal) / extent / (1 + arc * (mobile ? 0.075 : index === 2 ? 0.49 : 0.295));
      const a = stops[index],
        b = stops[path.next];
      const camera = slerp(
        rotation(path.pitch, (a.textSide === "right" ? 0.55 : 0) + 0.36 * turn, 0),
        rotation(path.pitch, (b.textSide === "right" ? 0.55 : 0) + 0.36 * turn, 0),
        travel,
      );
      const aim = [turn * 0.18, arc * (index === 2 ? 0.31 : 0.13), arc * 0.26];
      const size = focal / distance;
      const project = (v: V) => {
        const [x, y, z] = rot(camera, sub(v, aim));
        return [(x * focal) / (distance - z), (-y * focal) / (distance - z)];
      };
      const palm = project(joints.leftGrip.pos);
      let center = [
        path.x * width + Math.sin(time * 0.78) * 3,
        path.y * height + Math.sin(time * 1.13) * 4,
      ];
      const match = index === 0 ? smooth(0.05, 0.31, p) * (1 - smooth(0.32, 0.64, p)) : 0;
      if (!mobile && index === 0 && path.lead > 0 && travel < 1)
        center = blend(center, sub(dot, palm), match);
      if (index === 8 && !mobile)
        center = blend(
          center,
          sub(end, palm),
          smooth(0.38, 0.62, p) * (1 - smooth(0.62, 0.75, p)) * grip,
        );
      center[0] += drift[0] * (1 - grip) * 7;
      center[1] += drift[1] * (1 - grip) * 5;
      if (mobile) center[1] -= arc * Math.max(0, center[1] + extent * 0.65 - height);
      const screen = (v: V) => add(center, project(v));
      const side = [1, 4, 5, 8].includes(active) ? 1 : -1;
      const point = screen(joints[side < 0 ? "leftPoint" : "rightPoint"].pos);
      const tint = colors[active - 1] ?? [0.12, 0.96, 0.81];
      const reveal = scene ? 1 - smooth(0.06, 0.37, travel) + smooth(0.6, 0.94, travel) : 0;
      const radius =
        Math.min(
          size * (active === 2 ? 0.95 : 0.87),
          width * (mobile ? 0.085 : 0.057),
          height * 0.116,
        ) *
        (0.6 + 0.4 * reveal);
      const planet = [
        Math.max(
          radius * 1.71,
          Math.min(width - radius * 1.71, point[0] + side * size * (side > 0 ? 0.61 : 0.27)),
        ),
        Math.max(
          radius * 1.5 + (mobile ? 0 : Math.min(94, height * 0.12)),
          point[1] - radius * 1.46 + Math.sin(time * 0.68) * size * 0.052,
        ),
      ];
      space?.draw(width, height, ratio, path, time, tint, planet, radius, reveal, quality);
      gl.useProgram(program);
      gl.uniform4f(
        u.projection,
        (2 * focal) / width,
        (2 * focal) / height,
        (2 * center[0]) / width - 1,
        1 - (2 * center[1]) / height,
      );
      gl.uniform1f(u.distanceZ, distance);
      gl.uniform3fv(u.aim, aim);
      gl.uniform4fv(u.camera, camera);
      gl.uniform1f(u.transfer, arc * 0.33);
      gl.uniform1f(u.slide, 0.04 * Math.sin(time * 0.67) + 0.1 * arc);
      gl.uniform1f(u.detail, quality < 2 ? 1 : 0);
      gl.uniform1f(u.reflection, reveal * 0.58);
      gl.uniform3fv(u.accent, tint);
      gl.uniform1f(u.scale, 1);
      gl.uniform1f(u.glass, 1);
      for (const part of parts) {
        const frame = joints[part.name];
        gl.uniform3fv(u.pivot, frame.pos);
        gl.uniform4fv(u.joint, frame.q);
        gl.bindVertexArray(part.vao);
        gl.drawElements(gl.TRIANGLES, part.count, gl.UNSIGNED_SHORT, part.start);
      }
      const hand = screen(
          joints[index !== 8 && stops[index].textSide === "right" ? "rightGrip" : "leftGrip"].pos,
        ),
        helmet = screen(add(joints.head.pos, [1.09, 0.64, 0.52]));
      const shape = shapes[active - 5];
      if (!shape) {
        gl.bindVertexArray(null);
        return { hand, light: active === 8 ? helmet : point, center };
      }
      const selected = mark(stops[active].id, d);
      if (selected !== shape.selected) {
        const updated = prop(active, d);
        // Each variant uses the same boxes. Only their colors and socket change.
        shape.light = updated.light;
        shape.selected = selected;
        gl.bindBuffer(gl.ARRAY_BUFFER, mesh);
        gl.bufferSubData(gl.ARRAY_BUFFER, shape.offset, updated.data);
      }
      const scale = 1;
      const tilt = rotation(
        active === 5 ? -0.23 : 0.04,
        -path.yaw + 0.2 * side + turn * 0.75,
        turn * 0.15,
      );
      const origin = add(joints[side < 0 ? "leftPoint" : "rightPoint"].pos, [
        side * 0.35,
        -0.36,
        0.47,
      ]);
      const projectProp = (v: V) => screen(add(origin, rot(tilt, mul(v, scale))));
      const light = projectProp(shape.light);
      if (shape.data.length) {
        gl.enable(gl.BLEND);
        gl.bindVertexArray(object);
        gl.uniform1f(u.scale, scale);
        gl.uniform1f(u.glass, smooth(0, 0.25, Math.abs(0.5 - travel)));
        gl.uniform4fv(u.joint, tilt);
        gl.uniform3fv(u.pivot, origin);
        gl.drawArrays(gl.TRIANGLES, shape.offset / 56, shape.data.length / 14);
        gl.disable(gl.BLEND);
      }
      gl.bindVertexArray(null);
      return { hand, light, center };
    },
    dispose() {
      gl.deleteBuffer(mesh);
      gl.deleteVertexArray(object);
      for (const { vao } of parts) gl.deleteVertexArray(vao);
      space?.dispose();
      gl.deleteBuffer(buffer);
      gl.deleteBuffer(elements);
      gl.deleteProgram(program);
    },
  };
}
