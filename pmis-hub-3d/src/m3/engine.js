/* WebGL 2 engine of the 3D model. One mesh, one draw call per pass; everything that depends on data (colour, progress,
   visibility, highlight, offset) sits in a small state texture, one row per object.
   Lighting: sun with a cached shadow map + ambient occlusion baked on the GPU when the model is loaded.
   Frames are drawn on demand only (camera or data change), so an idle page costs nothing. */
import { add, sub, mul, dot, cross, norm, clamp, mix, mix3, mat, persp, ortho, look, inv, project } from './math.js';

const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;
`;
const IN = `layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;layout(location=2) in uvec4 aC;layout(location=3) in uvec2 aO;
uniform sampler2D uS;uniform mat4 uV;
vec4 st(int c){return texelFetch(uS,ivec2(c,int(aO.x)),0);}
`;
/* faces */
const VS = HEAD + IN + `uniform vec3 uPal[40];uniform sampler2D uAO;uniform mat4 uM;uniform int uPass;
out vec3 vP;out vec3 vN;out vec3 vS;out float vT;out float vO;flat out vec4 vC;flat out vec4 vK;flat out vec4 vG;
void main(){vec4 a=st(0),b=st(1),c=st(2);vec3 p=aP+c.xyz;
 vP=p;vN=aN.xyz;vT=float(aO.y)/65535.;vC=vec4(uPal[aC.x]*(float(aC.y)/255.),float(aC.z)/255.);vK=b;vG=vec4(a.rgb,a.a);
 vec4 o=texelFetch(uAO,ivec2(gl_VertexID&511,gl_VertexID>>9),0);vO=o.g>.004?clamp(o.r/o.g,0.,1.):.8;
 vec4 s=uM*vec4(p+aN.xyz*.22,1.);vS=s.xyz*.5+.5;
 gl_Position=uV*vec4(p,1.);
 bool whole=b.x>=.9999&&b.y>.99;if(b.y<.004||(uPass==1&&whole)||(uPass==0&&b.y<.99))gl_Position=vec4(2.,2.,2.,1.);
 vG.a=a.a;vK.w=c.w;}`;
const LIGHT = `uniform vec3 uL,uSun,uSky,uGnd,uE,uSea;uniform float uWet;uniform sampler2DShadow uZ;
float shad(vec3 s){if(s.z>1.||abs(s.x-.5)>.5||abs(s.y-.5)>.5)return 1.;float r=0.,e=1.1/float(textureSize(uZ,0).x);
 r+=texture(uZ,s)*2.;r+=texture(uZ,s+vec3(e,e*.6,0.));r+=texture(uZ,s+vec3(-e,e*.7,0.));r+=texture(uZ,s+vec3(e*.7,-e,0.));r+=texture(uZ,s+vec3(-e*.8,-e*.8,0.));return r/6.;}
vec3 tone(vec3 c){c=1.-exp(-c*1.28);return pow(c,vec3(.4545));}
`;
const BG = `uniform vec3 uA,uB;uniform vec2 uR;uniform vec4 uF;
vec3 back(vec2 f){vec2 d=(f/uR-vec2(.5,.58))*vec2(1.,.9);float n=fract(sin(dot(f,vec2(12.9898,78.233)))*43758.5453)-.5;return mix(uA,uB,smoothstep(.05,.8,length(d)))+n/200.;}
float rim(vec2 p){return smoothstep(uF.z,uF.w,distance(p,uF.xy));}
`;
const FS = HEAD + LIGHT + BG + `in vec3 vP;in vec3 vN;in vec3 vS;in float vT;in float vO;flat in vec4 vC;flat in vec4 vK;flat in vec4 vG;
uniform int uPass;uniform float uSide;uniform vec3 uGh,uAcc;out vec4 o;
void main(){bool built=vT<=vK.x+.0002;
 if(uPass==0){if(!built)discard;}else{if(built&&vK.y>.99)discard;if(vP.z*uSide<0.)discard;}
 vec3 V=normalize(uE-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;float f=1.-max(dot(N,V),0.);
 if(uPass==1){float g=built?vK.y:vK.w*min(1.,vK.y*1.2);vec3 c=mix(uGh,pow(vG.rgb,vec3(.4545)),vG.a*.85);float a=g*(.3+1.5*f*f);
  if(built)c=mix(c,tone(mix(vC.rgb,vG.rgb,vG.a)*(uSky*.9)),.55);
  if(vK.z>1.5){c=mix(c,uAcc,.45);a=min(1.,a*1.7+.06);}else if(vK.z>.5)a=min(1.,a*1.5+.04);
  if(vP.z<0.)a*=mix(1.,exp(vP.z*uWet*.55),step(.001,uWet));o=vec4(c*min(a,.92),min(a,.92));return;}
 vec3 L=uL;float l=dot(vC.rgb,vec3(.3,.55,.15));vec3 b=mix(vC.rgb,vG.rgb*(.62+.62*sqrt(l)),vG.a);
 float sh=mix(shad(vS),1.,clamp(-vP.z/90.,0.,.85)),nl=max(dot(N,L),0.);vec3 am=mix(uGnd,uSky,N.z*.5+.5)*mix(.16,1.,vO);
 vec3 c=b*(am+uSun*nl*sh*mix(.6,1.,vO));vec3 H=normalize(L+V);
 c+=uSun*pow(max(dot(N,H),0.),mix(18.,70.,vC.a))*vC.a*.34*sh+uSky*f*f*f*.2*vC.a*vO;
 if(vK.z>1.5)c=mix(c,c*1.12+pow(uAcc,vec3(2.2))*.16,.9);else if(vK.z>.5)c*=1.13;
 c=tone(c);if(vP.z<0.){c=mix(uSea,c,exp(vP.z*uWet));c=mix(c,back(gl_FragCoord.xy),rim(vP.xy));}o=vec4(c,1.);}`;
/* feature lines */
const LV = HEAD + `layout(location=0) in vec3 aP;layout(location=2) in uvec4 aC;layout(location=3) in uvec2 aO;
uniform sampler2D uS;uniform mat4 uV;uniform float uPx;uniform vec3 uE;out float vT;out float vA;out float vZ;flat out vec4 vK;flat out vec4 vG;
void main(){vec4 a=texelFetch(uS,ivec2(0,int(aO.x)),0),b=texelFetch(uS,ivec2(1,int(aO.x)),0),c=texelFetch(uS,ivec2(2,int(aO.x)),0);vec3 p=aP+c.xyz;
 vT=float(aO.y)/65535.;vK=vec4(b.xyz,c.w);vG=a;vZ=p.z;vA=float(aC.y)/255.*clamp(uPx/distance(uE,p)/5.,.04,1.);
 gl_Position=uV*vec4(p,1.);gl_Position.z-=.00006*gl_Position.w;if(b.y<.004)gl_Position=vec4(2.,2.,2.,1.);}`;
const LF = HEAD + `in float vT;in float vA;in float vZ;flat in vec4 vK;flat in vec4 vG;uniform vec3 uGh,uLn,uAcc;uniform float uWet;out vec4 o;
void main(){bool bl=vT<=vK.x+.0002&&vK.y>.99;float a=bl?vA*.62:vA*min(1.,vK.w*3.2+.1)*min(1.,vK.y*1.1);vec3 c=bl?uLn:mix(uGh,pow(vG.rgb,vec3(.4545)),vG.a*.8);
 if(vK.z>1.5){c=mix(c,uAcc,.75);a=min(1.,a*1.6);}if(vZ<0.)a*=exp(vZ*uWet);o=vec4(c*a,a);}`;
/* shadow map and picking */
const DV = HEAD + IN + `out float vT;flat out float vF;flat out vec2 vI;out float vD;uniform vec3 uE;uniform int uPass;
void main(){vec4 b=st(1),c=st(2);vec3 p=aP+c.xyz;vT=float(aO.y)/65535.;vF=uPass==0?b.x:2.;gl_Position=uV*vec4(p,1.);vD=distance(uE,p);
 uint i=aO.x+1u;vI=vec2(float(i&255u),float(i>>8))/255.;
 if((uPass==0&&b.y<.99)||(uPass==1&&(b.y<.06||(b.x<.001&&c.w<.02)))||(uPass==2&&b.z<.5))gl_Position=vec4(2.,2.,2.,1.);}`;
const DF = HEAD + `in float vT;flat in float vF;flat in vec2 vI;in float vD;out vec4 o;void main(){if(vT>vF+.0002)discard;float d=clamp(vD/4000.,0.,.9999)*255.;o=vec4(vI,floor(d)/255.,fract(d));}`;
/* ambient occlusion: one point per vertex, one pass per sky direction, added up in a 10 bit target */
const BV = HEAD + `layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;uniform mat4 uV;uniform vec3 uL;uniform sampler2DShadow uZ;uniform vec2 uR;out vec2 vW;
void main(){float w=max(dot(aN.xyz,uL),0.);vec3 s=(uV*vec4(aP+aN.xyz*.3+uL*.15,1.)).xyz*.5+.5;float v=textureLod(uZ,vec3(s.xy,s.z-.0008),0.);vW=vec2(w*v,w);
 gl_Position=vec4((vec2(float(gl_VertexID&511),float(gl_VertexID>>9))+.5)/uR*2.-1.,0.,1.);gl_PointSize=1.;}`;
const BF = HEAD + `in vec2 vW;out vec4 o;uniform float uK;void main(){o=vec4(vW*uK,0.,1.);}`;
/* background, sea, selection outline */
const QV = HEAD + `out vec2 u;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);u=p*.5+.5;gl_Position=vec4(p,.99999,1.);}`;
const QF = HEAD + BG + `out vec4 o;void main(){o=vec4(back(gl_FragCoord.xy),1.);}`;
const WV = HEAD + `uniform mat4 uV,uM;uniform vec4 uF;out vec3 vP;out vec3 vS;void main(){vP=vec3(uF.xy+uF.w*1.02*(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.),0.);vec4 s=uM*vec4(vP,1.);vS=s.xyz*.5+.5;gl_Position=uV*vec4(vP,1.);}`;
const WF = HEAD + LIGHT + BG + `in vec3 vP;in vec3 vS;out vec4 o;uniform float uOp;uniform vec3 uHz;
void main(){vec3 d=uE-vP;float D=length(d),k=1.-rim(vP.xy);vec3 V=d/D;float s=.05*clamp(170./D,.12,1.);vec2 q=vP.xy;
 vec3 N=normalize(vec3(s*(sin(q.x*.23+q.y*.11)+sin(q.x*-.13+q.y*.31+1.3)+.7*sin(q.x*.61-q.y*.47)+.5*sin(q.x*1.1+q.y*.93)),s*(cos(q.x*.19-q.y*.27)+cos(q.x*.33+q.y*.17+2.1)+.7*cos(q.x*.43+q.y*.71)+.5*cos(q.x*.97-q.y*1.21)),1.));
 if(V.z<0.){float a=.3*uOp*k;o=vec4(uSea*a,a);return;}
 float f=.03+.97*pow(1.-max(dot(N,V),0.),5.);vec3 R=reflect(-V,N);float g=pow(max(dot(R,uL),0.),220.),sh=shad(vS);
 vec3 c=mix(uSea*mix(.76,1.,sh),uHz,min(f*1.05,.8))+vec3(1.,.93,.8)*g*.5*sh;float a=mix(uOp,1.,f*uOp)*k;o=vec4(c*a,a);}`;
const OF = HEAD + `in vec2 u;out vec4 o;uniform sampler2D uT;uniform vec3 uAcc;uniform vec2 uR;uniform float uW;
void main(){vec2 e=1./uR;float c=texture(uT,u).r+texture(uT,u).g;c=step(.002,c);float m=0.,n=0.;
 for(int i=0;i<12;i++){float a=float(i)*.5236;vec2 d=vec2(cos(a),sin(a))*e;vec4 t=texture(uT,u+d*uW);m+=step(.002,t.r+t.g);t=texture(uT,u+d*uW*2.6);n+=step(.002,t.r+t.g);}
 m/=12.;n/=12.;float a=c>.5?(1.-m)*.9:min(1.,m*2.6);a=max(a,c>.5?0.:n*.3);o=vec4(uAcc*a,a);}`;

export function engine(cv, opt) {
  const O = Object.assign({ shadow: 2048, dpr: 2, px: 3.4e6, bake: 72 }, opt || {});
  const gl = cv.getContext('webgl2', { antialias: true, alpha: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!O.keep });
  if (!gl) return null;
  const E = { gl, cv, cb: {}, cam: { t: [0, 0, 10], yaw: -0.7, pitch: 0.45, dist: 520 }, pad: [0, 0, 0, 0], sea: 1, wet: 1, rim: [20, 0, 230, 470], area: [-420, -430, 520, 590, 240], frames: 0 };
  const prog = (v, f) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('3D shader: ' + gl.getShaderInfoLog(h));
      gl.attachShader(p, h);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('3D program: ' + gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace(/\[0\]$/, ''); u[k] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  };
  const P = { main: prog(VS, FS), line: prog(LV, LF), depth: prog(DV, DF), bake: prog(BV, BF), bg: prog(QV, QF), sea: prog(WV, WF), out: prog(QV, OF) };
  const tex = (w, h, int, fmt, type, filt, cmp) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, int, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filt);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (cmp) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    return t;
  };
  const fbo = (c, d) => {
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    if (c) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c, 0); else { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }
    if (d) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0);
    return f;
  };
  const SZ = Math.min(O.shadow, gl.getParameter(gl.MAX_TEXTURE_SIZE));
  const depth = (s) => { const t = tex(s, s, gl.DEPTH_COMPONENT24, 0, 0, gl.LINEAR, 1); return { t, f: fbo(null, t), s }; };
  const SH = depth(SZ);
  const PK = 9, pt = tex(PK, PK, gl.RGBA8, 0, 0, gl.NEAREST), pd = tex(PK, PK, gl.DEPTH_COMPONENT24, 0, 0, gl.NEAREST), pick = fbo(pt, pd);
  let mask = null, M = null, N = 0, S = null, cur, tgt, raf = 0, last = 0, anim = null, vel = [0, 0], dirtyS = true, moving = true, bakeI = 0, bake = null, lost = false, dead = false;
  const U3 = (u, v) => gl.uniform3f(u, v[0], v[1], v[2]);
  const bindT = (unit, t, u) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u, unit); };

  /* ---------------- data ---------------- */
  const buf = (data, loc, n, type, norm, int) => {
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc);
    if (int) gl.vertexAttribIPointer(loc, n, type, 0, 0); else gl.vertexAttribPointer(loc, n, type, norm, 0, 0);
    return b;
  };
  E.load = (mesh, count) => {
    E.mesh = mesh; N = count;
    M = { v: gl.createVertexArray(), l: gl.createVertexArray(), w: gl.createVertexArray() };
    gl.bindVertexArray(M.v); buf(mesh.p, 0, 3, gl.FLOAT); buf(mesh.n, 1, 4, gl.BYTE, true); buf(mesh.c, 2, 4, gl.UNSIGNED_BYTE, false, 1); buf(mesh.o, 3, 2, gl.UNSIGNED_SHORT, false, 1);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.ix, gl.STATIC_DRAW);
    gl.bindVertexArray(M.l); buf(mesh.lp, 0, 3, gl.FLOAT); buf(mesh.lc, 2, 4, gl.UNSIGNED_BYTE, false, 1); buf(mesh.lo, 3, 2, gl.UNSIGNED_SHORT, false, 1);
    gl.bindVertexArray(null);
    S = tex(4, N, gl.RGBA32F, 0, 0, gl.NEAREST);
    if (!cur || cur.length !== N * 16) {
      cur = new Float32Array(N * 16); tgt = new Float32Array(N * 16);
      for (let i = 0; i < N; i++) { cur[i * 16 + 4] = tgt[i * 16 + 4] = 1; cur[i * 16 + 5] = tgt[i * 16 + 5] = 1; cur[i * 16 + 7] = tgt[i * 16 + 7] = 1; cur[i * 16 + 11] = tgt[i * 16 + 11] = 0.16; }
    }
    const R = [512, Math.ceil(mesh.nv / 512)]; bake = { t: tex(R[0], R[1], gl.RGB10_A2, 0, 0, gl.NEAREST), R, d: depth(Math.min(1024, SZ)) }; bake.f = fbo(bake.t);
    gl.bindFramebuffer(gl.FRAMEBUFFER, bake.f); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); bakeI = 0;
    dirtyS = true; push(); E.draw();
  };
  const push = () => { gl.bindTexture(gl.TEXTURE_2D, S); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 4, N, gl.RGBA, gl.FLOAT, cur); };
  /** change the state of one object; colours are linear rgb + strength */
  E.set = (i, s) => {
    const k = i * 16;
    if (s.tint) { for (let j = 0; j < 4; j++) tgt[k + j] = s.tint[j]; if (cur[k + 3] < 0.01) for (let j = 0; j < 3; j++) cur[k + j] = s.tint[j]; }
    if (s.fill != null) tgt[k + 4] = s.fill;
    if (s.alpha != null) tgt[k + 5] = s.alpha;
    if (s.hl != null) tgt[k + 6] = cur[k + 6] = s.hl;
    if (s.off) for (let j = 0; j < 3; j++) tgt[k + 8 + j] = s.off[j];
    if (s.ghost != null) tgt[k + 11] = s.ghost;
  };
  E.get = (i) => tgt.subarray(i * 16, i * 16 + 12);
  E.off = (i) => cur.subarray(i * 16 + 8, i * 16 + 11);
  E.commit = (now) => { if (now) { cur.set(tgt); push(); dirtyS = true; } else E.trans = true; E.draw(); };

  /* ---------------- light ---------------- */
  const LB = [-190, -60, -30, 190, 60, 128];            // box that casts shadows: the vessel
  const lightM = (d, box) => {
    const b = box || LB, c = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], v = look(add(c, mul(d, 400)), c, Math.abs(d[2]) > 0.98 ? [0, 1, 0] : [0, 0, 1]);
    let w = 0, h = 0;
    for (let i = 0; i < 8; i++) { const p = [b[i & 1 ? 3 : 0], b[i & 2 ? 4 : 1], b[i & 4 ? 5 : 2]], q = project(v, p); w = Math.max(w, Math.abs(q[0])); h = Math.max(h, Math.abs(q[1])); }
    return mat(ortho(w + 1, h + 1, 100, 720), v);
  };
  const sun = norm([0.42, -0.62, 0.78]);
  const drawDepth = (T, m) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.f); gl.viewport(0, 0, T.s, T.s); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND);
    const p = P.depth; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uV, false, m); gl.uniform1i(p.u.uPass, 0); U3(p.u.uE, [0, 0, 0]); bindT(0, S, p.u.uS);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3); gl.bindVertexArray(M.v); gl.drawElements(gl.TRIANGLES, E.mesh.ni, gl.UNSIGNED_INT, 0); gl.disable(gl.POLYGON_OFFSET_FILL);
  };
  const bakeStep = (n) => {
    if (!cur) return;
    const keep = cur.slice(); let ch = false;             // occlusion is measured on the complete model
    for (let i = 0; i < N; i++) { const k = i * 16; if (cur[k + 4] < 1 || cur[k + 5] < 1 || cur[k + 8] || cur[k + 9] || cur[k + 10]) { ch = true; cur[k + 4] = cur[k + 5] = 1; cur[k + 8] = cur[k + 9] = cur[k + 10] = 0; } }
    if (ch) push();
    for (let q = 0; q < n && bakeI < O.bake; q++, bakeI++) {
      const z = 0.06 + 0.94 * Math.sqrt((bakeI + 0.5) / O.bake), a = bakeI * 2.399963, r = Math.sqrt(1 - z * z), up = bakeI % 5 !== 4, d = up ? [r * Math.cos(a), r * Math.sin(a), z] : norm([Math.cos(a), Math.sin(a), -0.45]);
      const m = lightM(d); drawDepth(bake.d, m);
      gl.bindFramebuffer(gl.FRAMEBUFFER, bake.f); gl.viewport(0, 0, bake.R[0], bake.R[1]); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      const p = P.bake; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uV, false, m); U3(p.u.uL, d); gl.uniform2f(p.u.uR, bake.R[0], bake.R[1]); gl.uniform1f(p.u.uK, (up ? 1 : 0.35) * 1.6 / O.bake); bindT(1, bake.d.t, p.u.uZ);
      gl.bindVertexArray(M.v); gl.drawArrays(gl.POINTS, 0, E.mesh.nv);
    }
    if (ch) { cur.set(keep); push(); }
    dirtyS = true;
  };

  /* ---------------- camera ---------------- */
  const basis = (c) => { const cp = Math.cos(c.pitch), f = [Math.cos(c.yaw) * cp, Math.sin(c.yaw) * cp, Math.sin(c.pitch)], r = [-Math.sin(c.yaw), Math.cos(c.yaw), 0]; return { f, r, u: cross(f, r) }; };
  const FOV = 0.52;
  const viewM = () => {
    const c = E.cam, b = basis(c), e = add(c.t, mul(b.f, c.dist)), W = cv.width || 1, H = cv.height || 1, p = persp(FOV, W / H, Math.max(0.4, c.dist * 0.02), c.dist + 3200), d = E.dpr || 1;
    p[8] = -((E.pad[0] - E.pad[2]) * d) / W; p[9] = -((E.pad[3] - E.pad[1]) * d) / H;
    E.eye = e; E.vp = mat(p, look(e, c.t, [0, 0, 1])); E.px = H / 2 / Math.tan(FOV / 2);
    return E.vp;
  };
  /** camera that shows a box: direction kept or given; margins of the overlay panels respected */
  E.fitTo = (box, o) => {
    o = o || {}; const c = { t: [(box[0] + box[3]) / 2, (box[1] + box[4]) / 2, (box[2] + box[5]) / 2], yaw: o.yaw == null ? E.cam.yaw : o.yaw, pitch: o.pitch == null ? E.cam.pitch : o.pitch, dist: 10 };
    const b = basis(c), W = cv.clientWidth || 1, H = cv.clientHeight || 1, m = o.margin || 1.12, ty = Math.tan(FOV / 2) * clamp((H - E.pad[1] - E.pad[3]) / H, 0.2, 1) / m, tx = Math.tan(FOV / 2) * (W / H) * clamp((W - E.pad[0] - E.pad[2]) / W, 0.2, 1) / m;
    for (let i = 0; i < 8; i++) {
      const p = sub([box[i & 1 ? 3 : 0], box[i & 2 ? 4 : 1], box[i & 4 ? 5 : 2]], c.t);
      c.dist = Math.max(c.dist, Math.abs(dot(p, b.r)) / tx + dot(p, b.f), Math.abs(dot(p, b.u)) / ty + dot(p, b.f));
    }
    if (o.min) c.dist = Math.max(c.dist, o.min);
    return c;
  };
  E.go = (c, ms) => {
    const a = E.cam; let dy = (c.yaw - a.yaw) % 6.283185; if (dy > Math.PI) dy -= 6.283185; if (dy < -Math.PI) dy += 6.283185;
    vel = [0, 0];
    if (!ms || E.still) { E.cam = Object.assign({}, c); if (c.pad) E.pad = c.pad.slice(); anim = null; E.draw(); return; }
    anim = { a: Object.assign({}, a, { t: a.t.slice() }), b: Object.assign({}, c, { yaw: a.yaw + dy }), p0: E.pad.slice(), p1: (c.pad || E.pad).slice(), s: performance.now(), ms, hop: clamp(Math.hypot(...sub(c.t, a.t)) / 900, 0, 0.35) };
    E.draw();
  };

  /* ---------------- frame ---------------- */
  const size = () => {
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return false;
    E.dpr = Math.min(window.devicePixelRatio || 1, O.dpr); if (w * h * E.dpr * E.dpr > O.px) E.dpr = Math.sqrt(O.px / (w * h));
    const W = Math.round(w * E.dpr), H = Math.round(h * E.dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    return true;
  };
  const lightU = (u) => { const T = E.th; U3(u.uL, sun); U3(u.uSun, T.sun); U3(u.uSky, T.sky); U3(u.uGnd, T.gnd); U3(u.uE, E.eye); U3(u.uSea, T.sea); gl.uniform1f(u.uWet, 0.02 * E.wet); bindT(2, SH.t, u.uZ); gl.uniformMatrix4fv(u.uM, false, E.sm); };
  const faces = (pass, side) => {
    const p = P.main, T = E.th; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uV, false, E.vp); lightU(p.u); gl.uniform3fv(p.u.uPal, T.pal); backU(p.u); bindT(0, S, p.u.uS); bindT(1, bake.t, p.u.uAO);
    gl.uniform1i(p.u.uPass, pass); gl.uniform1f(p.u.uSide, side || 0); U3(p.u.uGh, T.ghost); U3(p.u.uAcc, T.acc);
    gl.bindVertexArray(M.v); gl.drawElements(gl.TRIANGLES, E.mesh.ni, gl.UNSIGNED_INT, 0);
  };
  const backU = (u) => { const T = E.th, f = E.rim; U3(u.uA, T.bg0); U3(u.uB, T.bg1); gl.uniform2f(u.uR, cv.width, cv.height); if (u.uF) gl.uniform4f(u.uF, f[0], f[1], f[2], f[3]); };
  const seaDraw = () => {
    if (E.sea < 0.01) return;
    const p = P.sea; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uV, false, E.vp); lightU(p.u); backU(p.u); gl.uniform1f(p.u.uOp, E.sea * E.th.seaA); U3(p.u.uHz, E.th.hz); gl.bindVertexArray(M.w); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const frame = () => {
    if (lost || dead || !M || !E.th || !size()) return;
    if (bakeI < O.bake) bakeStep(E.still ? O.bake : 6);
    if (dirtyS) { E.sm = lightM(sun); drawDepth(SH, E.sm); dirtyS = false; }
    viewM(); const W = cv.width, H = cv.height, T = E.th;
    let hl = false; for (let i = 0; i < N && !hl; i++) if (cur[i * 16 + 6] > 0.5) hl = true;
    if (hl) {
      if (!mask || mask.w !== W || mask.h !== H) { if (mask) { gl.deleteTexture(mask.t); gl.deleteFramebuffer(mask.f); } const t = tex(W, H, gl.RGBA8, 0, 0, gl.LINEAR); mask = { t, f: fbo(t), w: W, h: H }; }
      gl.bindFramebuffer(gl.FRAMEBUFFER, mask.f); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      const p = P.depth; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uV, false, E.vp); gl.uniform1i(p.u.uPass, 2); U3(p.u.uE, E.eye); bindT(0, S, p.u.uS); gl.bindVertexArray(M.v); gl.drawElements(gl.TRIANGLES, E.mesh.ni, gl.UNSIGNED_INT, 0);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.depthMask(false); gl.useProgram(P.bg.p); backU(P.bg.u); gl.bindVertexArray(M.w); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(true);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1); faces(0); gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    const above = E.eye[2] > 0; faces(1, above ? -1 : 1); seaDraw(); faces(1, above ? 1 : -1);
    const p = P.line; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uV, false, E.vp); gl.uniform1f(p.u.uPx, E.px / (E.dpr || 1)); U3(p.u.uE, E.eye); U3(p.u.uGh, T.ghost); U3(p.u.uLn, T.line); U3(p.u.uAcc, T.acc); gl.uniform1f(p.u.uWet, 0.02 * E.wet); bindT(0, S, p.u.uS);
    gl.bindVertexArray(M.l); gl.drawArrays(gl.LINES, 0, E.mesh.nl);
    if (hl) { gl.disable(gl.DEPTH_TEST); gl.useProgram(P.out.p); bindT(3, mask.t, P.out.u.uT); U3(P.out.u.uAcc, T.acc); gl.uniform2f(P.out.u.uR, W, H); gl.uniform1f(P.out.u.uW, 1.5 * E.dpr); gl.bindVertexArray(M.w); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.depthMask(true); E.frames++;
  };
  const tick = (now) => {
    raf = 0; if (dead) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; let more = false;
    if (anim) {
      const k = clamp((now - anim.s) / anim.ms, 0, 1), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, a = anim.a, b = anim.b;
      E.cam = { t: mix3(a.t, b.t, e), yaw: mix(a.yaw, b.yaw, e), pitch: mix(a.pitch, b.pitch, e), dist: Math.exp(mix(Math.log(a.dist), Math.log(b.dist), e)) * (1 + anim.hop * Math.sin(Math.PI * e)) };
      for (let i = 0; i < 4; i++) E.pad[i] = mix(anim.p0[i], anim.p1[i], e);
      if (k >= 1) anim = null; else more = true;
    } else if (Math.abs(vel[0]) + Math.abs(vel[1]) > 0.02) {
      E.cam.yaw += vel[0] * dt; E.cam.pitch = clamp(E.cam.pitch + vel[1] * dt, -0.35, 1.5); const f = Math.exp(-dt * 7); vel[0] *= f; vel[1] *= f; more = true;
    }
    if (E.seaT != null && Math.abs(E.sea - E.seaT) > 0.004) { E.sea += (E.seaT - E.sea) * (1 - Math.exp(-dt * 7)); E.wet = E.sea; more = true; }
    if (E.rimT) { let d = 0; const k = E.still ? 1 : 1 - Math.exp(-dt * 6); E.rim = E.rim.map((v, i) => { const q = E.rimT[i] - v; d = Math.max(d, Math.abs(q)); return v + q * k; }); if (d < 0.5) { E.rim = E.rimT; E.rimT = null; } else more = true; }
    if (E.trans) {
      const k = E.still ? 1 : 1 - Math.exp(-dt * 7); let d = 0, sh = false;
      for (let i = 0; i < cur.length; i++) { const q = tgt[i] - cur[i]; if (!q) continue; const a = Math.abs(q), c = (i & 15) > 7 && (i & 15) < 11 ? 0.02 : 0.002; if (a < c) cur[i] = tgt[i]; else { cur[i] += q * k; d = 1; } if ((i & 15) > 3 && (i & 15) < 11) sh = true; }
      push(); if (sh) dirtyS = true; if (d) more = true; else { E.trans = false; }
    }
    frame(); if (bakeI < O.bake) more = true;
    if (E.cb.frame) E.cb.frame(E);
    if (more) E.draw();
  };
  E.draw = () => { if (!raf && !dead) raf = requestAnimationFrame(tick); };
  E.busy = () => !!(anim || E.trans || bakeI < O.bake);
  E.now = () => { if (raf) { cancelAnimationFrame(raf); raf = 0; } tick(performance.now()); };
  E.screen = (p) => { const q = project(E.vp, p); return [(q[0] * 0.5 + 0.5) * cv.clientWidth, (0.5 - q[1] * 0.5) * cv.clientHeight, q[3], q[2]]; };

  /** object under a point (css px); r = radius of the finger */
  const px = new Uint8Array(PK * PK * 4);
  const pickDraw = (x, y, r) => {
    const W = cv.clientWidth, H = cv.clientHeight, s = 2 * (r || 1.5), cx = (x / W) * 2 - 1, cy = 1 - (y / H) * 2, a = W / s, b = H / s;
    const m = mat(new Float32Array([a, 0, 0, 0, 0, b, 0, 0, 0, 0, 1, 0, -cx * a, -cy * b, 0, 1]), E.vp);
    gl.bindFramebuffer(gl.FRAMEBUFFER, pick); gl.viewport(0, 0, PK, PK); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const p = P.depth; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uV, false, m); gl.uniform1i(p.u.uPass, 1); U3(p.u.uE, E.eye); bindT(0, S, p.u.uS); gl.bindVertexArray(M.v); gl.drawElements(gl.TRIANGLES, E.mesh.ni, gl.UNSIGNED_INT, 0);
  };
  const nearest = (x, y) => {
    let best = null, bd = 1e9; const h = (PK - 1) / 2;
    for (let j = 0; j < PK; j++) for (let i = 0; i < PK; i++) {
      const k = (j * PK + i) * 4, id = px[k] + px[k + 1] * 256; if (!id) continue;
      const d = (i - h) * (i - h) + (j - h) * (j - h); if (d < bd) { bd = d; best = { id: id - 1, d: ((px[k + 2] + px[k + 3] / 255) / 255) * 4000 }; }
    }
    if (best) best.p = add(E.eye, mul(E.ray(x, y), best.d));
    return best;
  };
  E.pick = (x, y, r) => {
    if (!M || !E.vp) return null;
    pickDraw(x, y, r); gl.readPixels(0, 0, PK, PK, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return nearest(x, y);
  };
  /** the same for the hover tip, without waiting for the GPU: the answer comes one or two frames later */
  let pbo = null, wait = false;
  E.peek = (x, y, cb) => {
    if (!M || !E.vp || wait || lost) return;
    pbo = pbo || gl.createBuffer(); wait = true; pickDraw(x, y); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, px.length, gl.STREAM_READ); gl.readPixels(0, 0, PK, PK, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
    const look = (n) => { if (dead || lost || !s) { wait = false; return; } const q = gl.clientWaitSync(s, 0, 0); if (q === gl.TIMEOUT_EXPIRED && n < 60) { setTimeout(look, 8, n + 1); return; } gl.deleteSync(s); wait = false; if (q === gl.WAIT_FAILED || q === gl.TIMEOUT_EXPIRED) return; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, px); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); cb(nearest(x, y)); };
    setTimeout(look, 8, 0);
  };
  E.ray = (x, y) => { const i = inv(E.vp), q = project(i, [(x / cv.clientWidth) * 2 - 1, 1 - (y / cv.clientHeight) * 2, 0.5]); return norm(sub(q, E.eye)); };

  /* ---------------- pointer and keyboard ---------------- */
  const pts = new Map(); let down = null, pinch = null, hov = 0, over = null;
  const xy = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const hoverSoon = () => { if (!hov) hov = requestAnimationFrame(() => { hov = 0; const p = over; if (!p || pts.size || dead) return; E.peek(p[0], p[1], (h) => { if (!over || pts.size || dead) return; E.cb.hover(h, over); if (over !== p) hoverSoon(); }); }); };
  const lim = () => { const c = E.cam, b = E.area; c.dist = clamp(c.dist, 9, 2600); c.pitch = clamp(c.pitch, -0.35, 1.5); c.t = [clamp(c.t[0], b[0], b[2]), clamp(c.t[1], b[1], b[3]), clamp(c.t[2], -b[4], 120)]; };
  const pan = (dx, dy) => { const c = E.cam, b = basis(c), k = (2 * Math.tan(FOV / 2) * c.dist) / (cv.clientHeight || 1); c.t = add(c.t, add(mul(b.r, -dx * k), mul(b.u, dy * k))); lim(); };
  const zoom = (f, x, y) => {
    const c = E.cam, d0 = c.dist; c.dist = clamp(c.dist * f, 9, 2600); const k = c.dist / d0;
    if (x != null && E.vp) { const b = basis(c), h = Math.tan(FOV / 2) * d0 * (1 - k), H = cv.clientHeight, u = ((x - (cv.clientWidth + E.pad[0] - E.pad[2]) / 2) / H) * 2, v = (((H + E.pad[1] - E.pad[3]) / 2 - y) / H) * 2; c.t = add(c.t, add(mul(b.r, u * h), mul(b.u, v * h))); }
    lim();
  };
  const H = {
    pointerdown(e) {
      if (e.button === 1) e.preventDefault();
      const p = xy(e); pts.set(e.pointerId, p); try { cv.setPointerCapture(e.pointerId); } catch (_) { /* pointer already gone */ }
      anim = null; vel = [0, 0];
      if (pts.size === 1) down = { p, t: performance.now(), mv: 0, btn: e.button, type: e.pointerType, sh: e.shiftKey, l: performance.now() }; else { down = null; pinch = null; }
      if (E.cb.down) E.cb.down();
    },
    pointermove(e) {
      const p = xy(e), q = pts.get(e.pointerId);
      if (!q) { if (e.pointerType === 'mouse' && E.cb.hover) { over = p; hoverSoon(); } return; }
      const dx = p[0] - q[0], dy = p[1] - q[1]; pts.set(e.pointerId, p);
      if (pts.size === 2) {
        const a = [...pts.values()], d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]), m = [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2];
        if (pinch) { pan(m[0] - pinch.m[0], m[1] - pinch.m[1]); if (d > 8) zoom(pinch.d / d, m[0], m[1]); }
        pinch = { d, m }; E.draw(); return;
      }
      if (!down) return; down.mv += Math.abs(dx) + Math.abs(dy); if (down.mv < 5) return;
      const n = performance.now(), dt = Math.max(0.008, (n - down.l) / 1000); down.l = n;
      if (down.btn === 2 || down.btn === 1 || down.sh) pan(dx, dy);
      else { const k = 0.0052; E.cam.yaw -= dx * k; E.cam.pitch = clamp(E.cam.pitch + dy * k, -0.35, 1.5); vel = [clamp((-dx * k) / dt, -5, 5), clamp((dy * k) / dt, -4, 4)]; }
      E.draw();
    },
    pointerup(e) {
      const p = pts.get(e.pointerId); pts.delete(e.pointerId); pinch = null; const d = down;
      if (!pts.size) down = null;
      if (!d) return;
      const n = performance.now(); if (n - d.l > 60 || E.still) vel = [0, 0];
      if (d.mv < (d.type === 'touch' ? 12 : 5) && n - d.t < 600 && d.btn === 0 && p) {
        const h = E.pick(p[0], p[1], d.type === 'touch' ? 11 : 2); vel = [0, 0];
        if (E.tap && n - E.tap.t < 330 && Math.hypot(E.tap.p[0] - p[0], E.tap.p[1] - p[1]) < 24) { E.tap = null; if (E.cb.dbl) E.cb.dbl(h, p); } else { E.tap = { t: n, p }; if (E.cb.click) E.cb.click(h, p, e); }
      }
      E.draw();
    },
    pointercancel(e) { pts.delete(e.pointerId); pinch = null; down = null; },
    pointerleave() { over = null; if (E.cb.hover) E.cb.hover(null); },
    wheel(e) { e.preventDefault(); const p = xy(e); anim = null; zoom(Math.exp(clamp(e.deltaY * (e.deltaMode ? 18 : 1), -160, 160) * 0.0016), p[0], p[1]); E.draw(); },
    contextmenu(e) { e.preventDefault(); },
    keydown(e) {
      const c = E.cam, k = e.key; let ok = true;
      if (k === 'ArrowLeft') c.yaw += 0.12; else if (k === 'ArrowRight') c.yaw -= 0.12; else if (k === 'ArrowUp') c.pitch += 0.1; else if (k === 'ArrowDown') c.pitch -= 0.1;
      else if (k === '+' || k === '=') zoom(0.85); else if (k === '-' || k === '_') zoom(1.18); else ok = false;
      if (ok) { e.preventDefault(); anim = null; lim(); E.draw(); }
    },
    webglcontextlost(e) { e.preventDefault(); lost = true; },
    webglcontextrestored() { lost = false; if (E.cb.restore) E.cb.restore(); },
  };
  Object.keys(H).forEach((k) => cv.addEventListener(k, H[k], k === 'wheel' ? { passive: false } : undefined));
  E.end = () => { dead = true; cancelAnimationFrame(raf); Object.keys(H).forEach((k) => cv.removeEventListener(k, H[k])); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); };
  return E;
}
