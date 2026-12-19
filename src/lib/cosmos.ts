import type { Path } from "./flight";
import type { V } from "./pose";

// Two draws on the astronaut's context. Stars are projected from a volume.
// A tight quad bounds the ray intersections with the planet and ring plane.
const vertex = `#version 300 es
precision highp float;
uniform vec4 viewport;
uniform vec3 eye;
uniform float travel;
uniform float clock;
uniform highp int layer;
out vec2 coord;
out float light;
float hash(float n){return fract(sin(n*33.17)*4375.831);}
void main(){
  float id=float(gl_VertexID);
  if(layer==0){
    float z=fract(hash(id+31.)-travel*.152);
    float depth=.25+z*1.6;
    vec2 star=vec2(hash(id+702.),hash(id+17.))*2.-1.;
    star.x+=(eye.x-.5)*.14;
    star.y+=.017*sin(id+travel*.93);
    gl_Position=vec4(star*1.7/depth,.99,1.);
    gl_PointSize=clamp(viewport.z*(1.36+1.12*hash(id+51.))/depth,1.,6.);
    light=(.8+.2*sin(clock*1.23+id))*(1.-smoothstep(.63,1.,z))*smoothstep(0.,.13,z);
    coord=vec2(0.);
  }else{
    light=1.;
    coord=(vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1))*2.-1.)*2.35;
    vec2 center=vec2(eye.x,viewport.y-eye.y);
    gl_Position=vec4(2.*(center+coord*eye.z)/viewport.xy-1.,.975,1.);
  }
}`;
const fragment = `#version 300 es
precision highp float;
uniform highp int layer;
uniform highp int body;
uniform vec3 tint;
uniform float clock;
uniform float angle;
uniform float reveal;
uniform sampler2D grain;
in float light;
in vec2 coord;
out vec4 frag;
float rough(vec2 p){return texture(grain,p).r;}
void main(){
  if(layer==0){
    float d=length((gl_PointCoord-.5)*2.);
    frag=vec4(.65,.83,1.,light*(1.-smoothstep(.05,.98,d))*.76);
    return;
  }
  float c=cos(angle),s=sin(angle);
  vec2 uv=mat2(c,-s,s,c)*coord;
  vec3 k=normalize(vec3(-.76,.65,.17));
  float r=length(uv);
  float z=sqrt(max(0.,1.-r*r));
  float inclination=.30+.055*sin(angle*4.);
  // The near arc crosses the illuminated face. The far arc vanishes behind it.
  vec2 plane=vec2(uv.x,uv.y/inclination);
  float ring=length(plane);
  float visible=step(1.,r)+step(0.,-uv.y)*step(r,1.);
  float band=0.;
  if(ring>1.12 && ring<2.30 && visible>0.){
    float grainA=rough(vec2(ring*1.5,.5));
    band=smoothstep(1.13,1.34,ring)*(1.-smoothstep(1.57,1.94,ring))*(.27+.36*grainA+.1*sin(235.*ring));
    band*=.38+.62*smoothstep(.0,.025,abs(ring-1.61));
    band+=.71*exp(-abs(ring-1.99)*66.)+.27*exp(-abs(ring-2.19)*90.);
    band*=1.-.8*step(.0,uv.x)*(1.-smoothstep(.46,.91,abs(plane.y+.23)));
  }
  if(body==2)band*=.085;
  if(body==4)band*=.34;
  float haze=.46*exp(-abs(r-1.)*6.)+.1*exp(-abs(r-1.)*1.8);
  vec3 color=tint*.76;
  float alpha=haze;
  if(r<1.){
    vec3 n=vec3(uv,z);
    vec2 tex=vec2(atan(n.x,n.z)*.12+clock*.004,asin(n.y)*.38);
    float a=rough(tex*.42);
    float b=rough(tex+vec2(a*.023,0.));
    float swirl=sin(23.*tex.y+6.*a)*.18+sin(66.*tex.y+a*3.)*.09;
    vec2 clouds=tex*vec2(.44,1.7)+.024*b+.011*a;
    float albedo=rough(clouds)*.36+rough(clouds*2.4)*.21+rough(clouds*7.5)*.15+.14*swirl+.25*a;
    if(body==2||body==4){
      vec2 q=tex*vec2(1.9,.90);
      float land=rough(q*.18+.13*rough(q*.07))*.49+rough(q*.39)*.26+rough(q*1.6)*.17+rough(q*5.)*.08;
      albedo=body==2?smoothstep(.17,.91,land):smoothstep(.43,.60,land);
      swirl=.26*land;
    }
    float terminator=max(0.,dot(n,k));
    vec3 base=mix(tint*.35,tint,albedo);
    base=mix(base,vec3(.99,.96,1.),smoothstep(.48,.86,albedo+.32*swirl));
    if(body==4)base=mix(vec3(.015,.26,.33),base,albedo);
    color=base*(.09+1.25*sqrt(terminator));
    color+=vec3(.032,.029,.084)*(1.-terminator);
    color+=mix(tint,vec3(.96,.99,1.),.45)*pow(1.-z,2.6)*(.47+1.35*terminator);
    alpha=1.;
  }
  vec3 dust=mix(tint,vec3(1.),.41);
  color=mix(color,dust,clamp(band,0.,1.));
  alpha=max(alpha,band);
  frag=vec4(color,alpha*reveal);
}`;

export function cosmos(gl: WebGL2RenderingContext) {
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
  const u = Object.fromEntries(
    ["viewport", "eye", "travel", "clock", "layer", "body", "tint", "angle", "reveal"].map(
      (name) => [name, gl.getUniformLocation(program, name)],
    ),
  );
  const noise = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, noise);
  let seed = 826;
  const data = Uint8Array.from({ length: 128 * 128 }, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return seed >>> 24;
  });
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 128, 128, 0, gl.RED, gl.UNSIGNED_BYTE, data);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  return {
    draw(
      width: number,
      height: number,
      ratio: number,
      path: Path,
      time: number,
      tint: V,
      position: V,
      radius: number,
      amount: number,
      quality: number,
    ) {
      gl.useProgram(program);
      gl.bindVertexArray(null);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.uniform4f(u.viewport, width, height, ratio, 1);
      gl.uniform1f(u.clock, time);
      gl.uniform1f(u.travel, path.index + path.u);
      gl.uniform1i(u.layer, 0);
      gl.uniform3f(u.eye, path.x, path.y, 0);
      gl.drawArrays(gl.POINTS, 0, quality > 1 ? 160 : path.mobile ? 310 : 730);
      if (amount > 0.008) {
        gl.uniform1i(u.layer, 1);
        gl.uniform1i(u.body, path.active);
        gl.uniform3fv(u.tint, tint);
        gl.uniform1f(
          u.angle,
          [0, 0.4, -0.26, 0.21, -0.42][path.active] +
            0.09 * Math.sin(0.24 * time) +
            0.72 * path.turn,
        );
        gl.uniform1f(u.reveal, amount);
        gl.uniform3f(u.eye, position[0], position[1], radius);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
    },
    dispose() {
      gl.deleteProgram(program);
      gl.deleteTexture(noise);
    },
  };
}
