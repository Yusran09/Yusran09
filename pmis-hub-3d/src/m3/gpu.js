/* Draws the scene with the graphics card, at the full size of the screen also while it moves. engine.js starts it behind the picture of the processor
   (render.js), compares the two pictures and changes over only when the new one is right and fast enough. If the card fails, the processor goes on.
   One picture: 1. depth pictures of the lights that are out of date: the sun, and the sky from 32 directions, some of them per picture, 2. depth of the
   scene, 3. colour of what is visible: the same materials and light as in render.js, 4. gratings, ropes and rails, 5. parts to come, white with drawn
   edges, 6. outline of the selection. When the scene stands still, pictures with a shift of a part of a pixel, and with the sun at another place of its
   disc, are averaged. The first of them is the picture that was seen while moving, so nothing jumps.
   Objects take their state from a small table (the 16 numbers of engine.js): a change of colour or place costs next to nothing. */

const DIRS = 32;

/* ---------------- programs ---------------- */
/* uEye: w = metres per pixel at 1 m · uSun: w = lamp · uSunC: w = look (2 real, 1 plain, 0 white) · uSky: w = grain · uGnd: w = haze · uFil: w = distance · uAcc, uLo: w = near, far
   uBgA, uBgB: background top, bottom; uBgA.w = soft light behind the model · uSa, uSb: place in the picture of the sun, of the vessel and of the area · uSp: offsets of the look-ups · uWin: y = darker corners, z, w = width of the shadow edge */
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
layout(std140) uniform Frame { vec4 uEye, uSun, uSunC, uSky, uGnd, uFil, uAcc, uLo, uHi, uFt, uBgA, uBgB, uRim, uRimD, uCap, uIn, uSa[3], uSb[3], uSp, uGlow, uWin; };
`;
const STATE = `uniform sampler2D uS; uniform int uBase; uniform mat4 uL;
float upTo(float f) { return f >= .9999 ? 65535. : f <= 0. ? -1. : 65535. * (f + .0002); }
ivec2 cell(float o) { int id = int(o + .5) + uBase; return ivec2((id & 255) << 2, id >> 8); }
`;
const VERT = HEAD + STATE + `layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aC; layout(location=3) in vec2 aO; invariant gl_Position;
`;
const TONE = `vec3 tone(vec3 c) { vec3 x = min(c, 4.) * .72, v = (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14); v = pow(clamp(v, 0., 1.), vec3(.4545)); return v + (v * v * (3. - 2. * v) - v) * .22; }
`;
/* depth only. uWay 0: built part, 1: part to come, 2: what is selected */
const DEPTH_V = VERT + `out vec4 vD; uniform int uWay;
void main() { ivec2 at = cell(aO.x); vec4 s1 = texelFetch(uS, at + ivec2(1, 0), 0), s2 = texelFetch(uS, at + ivec2(2, 0), 0); vec3 w = aP + s2.xyz;
  vD = vec4(w, aO.y - (uWay == 2 ? (s2.w < .02 ? upTo(s1.x) : 65535.) : s1.y > .99 ? upTo(s1.x) : -1.)); gl_Position = uL * vec4(w, 1.); if (uWay == 2 && s1.z <= .5) gl_Position = vec4(2., 2., 2., 1.); }`;
const DEPTH_F = `out vec4 oC; in vec4 vD; uniform int uWay, uChk;
void main() {
#ifdef CUT
  if (any(lessThan(vD.xyz, uLo.xyz)) || any(greaterThan(vD.xyz, uHi.xyz))) discard; if (uWay == 1 ? vD.w <= 0. : vD.w > 0.) discard; if (uChk == 1 && ((int(gl_FragCoord.x) + int(gl_FragCoord.y)) & 1) == 0) discard;
#endif
  oC = vec4(1.); }`;
const MAIN_V = VERT + `uniform vec4 uPal[48], uMat[48]; out vec3 vW, vO, vN; out vec4 vC, vM, vX;
void main() {
  ivec2 at = cell(aO.x); vec4 s0 = texelFetch(uS, at, 0), s1 = texelFetch(uS, at + ivec2(1, 0), 0), s2 = texelFetch(uS, at + ivec2(2, 0), 0); int m = int(aC.x + .5); float sh = aC.y / 255., h = s1.z;
  vec3 w = aP + s2.xyz, c = uPal[m].rgb * sh; vec4 k = uMat[m]; if (uSunC.w < .5) { c = vec3(.82 * sh); k = vec4(.8, 0., 0., 0.); }
  if (s0.w > 0.) { float f = (.62 + .62 * sqrt(dot(c, vec3(.3, .55, .15)))) * s0.w; c = c * (1. - s0.w) + s0.rgb * f; k.y *= 1. - s0.w; if (s0.w > .5) k = vec4(.6, k.y, 0., 0.); }
  vW = w; vO = s2.xyz; vN = aN.xyz; vC = vec4(c, k.x); vM = vec4(k.yzw, aO.y); vX = vec4(h > 2.5 ? 1. : h > 1.5 ? 1.108 : h > .5 ? 1.16 : 1., h > 1.9 && h < 2.1 ? .144 : 0., aC.x < 2.5 && s0.w <= .5 && uSunC.w > .5 ? 1. : 0., s1.y > .99 ? upTo(s1.x) : -1.);
  gl_Position = uL * vec4(w, 1.); }`;
const MAIN_F = TONE + `layout(std140) uniform Sky { vec4 uD[32]; vec4 uK[96]; vec4 uQ[96]; };
uniform sampler2D uT, uEnv; uniform sampler2DShadow uMapS, uMapB, uMapK, uMapQ; uniform int uCapOn, uSelf, uN, uOff; in vec3 vW, vO, vN; in vec4 vC, vM, vX; out vec4 oC;
float gr(vec2 p, vec2 s, vec2 o, float fp) { return textureLod(uT, (p * s + o + .5) / 256., log2(max(1., fp * max(s.x, s.y)))).r; }
float row(float v, float s, float b, float f) { if (f > s * .7) return b / s; float t = v / s, d = abs(t - floor(t + .5)) * s, a = (b + f) * .5 - d; return a <= 0. ? 0. : a >= f ? 1. : min(a, b) / f; }
float bar(float d, float b, float s, float f) { float g = f / s; return g > .9 ? b : clamp((b * .5 + g * .5 - abs(d - floor(d + .5))) / g, 0., 1.); }
bool inside(vec3 q, float e) { return q.x > e && q.y > e && q.x < 1. - e && q.y < 1. - e; }
/* light of the sky: which of the directions reach the place, by the depth pictures of the area in full detail, else by those of the vessel */
vec4 sky(vec3 P, vec3 N) {
  vec3 c = vec3(0.); float hit = 0., all = 0.; vec4 A = vec4(P + N * uSp.x, 1.), B = vec4(P + N * uSp.y, 1.); int stp = 32 / uN; bool two = uSb[0].w > -1e5;
  for (int i = 0; i < 32; i++) { if (i >= uN) break; int j = i * stp, h = (j & 24) | ((j + uOff + (j >> 3)) & 7); vec4 D = uD[h]; float d = dot(N, D.xyz); if (d <= 0.) continue; float on = 1.; bool away = true; vec2 tl = vec2(float(h & 7), float(h >> 3));
    if (two) { vec3 q = vec3(dot(uQ[h * 3], B), dot(uQ[h * 3 + 1], B), dot(uQ[h * 3 + 2], B)); if (inside(q, .003)) { away = false; on = textureLod(uMapQ, vec3((q.xy + tl) * vec2(.125, .25), q.z - uSp.w), 0.); } }
    if (away) { vec3 q = vec3(dot(uK[h * 3], A), dot(uK[h * 3 + 1], A), dot(uK[h * 3 + 2], A)); if (inside(q, .003)) on = textureLod(uMapK, vec3((q.xy + tl) * vec2(.125, .25), q.z - uSp.z), 0.); }
    all += d; hit += d * on; c += d * (h < 24 ? .083333 : .25) * mix(uFil.rgb, (h < 24 ? uSky.rgb : uGnd.rgb) * D.w, on); }
  return vec4(c * float(stp), all > 0. ? hit / all : 1.); }
/* light of the sun, with a soft edge */
float sun(vec3 P, vec3 N) {
  if (uSb[0].w > -1e5) { vec4 B = vec4(P + N * .06, 1.); vec3 q = vec3(dot(uSb[0], B), dot(uSb[1], B), dot(uSb[2], B)); if (inside(q, .004)) { float s = 0.; for (int i = 0; i < 9; i++) s += textureLod(uMapB, vec3(q.xy + vec2(float(i % 3 - 1), float(i / 3 - 1)) * uWin.w, q.z - .0001), 0.); return s / 9.; } }
  vec4 A = vec4(P + N * .3, 1.); vec3 q = vec3(dot(uSa[0], A), dot(uSa[1], A), dot(uSa[2], A)); if (!inside(q, .003)) return 1.; float s = 0.; for (int i = 0; i < 9; i++) s += textureLod(uMapS, vec3(q.xy + vec2(float(i % 3 - 1), float(i / 3 - 1)) * uWin.z, q.z - .0004), 0.); return s / 9.; }
void main() {
#ifdef CUT
  if (any(lessThan(vW, uLo.xyz)) || any(greaterThan(vW, uHi.xyz)) || vM.w > vX.w) discard;
#endif
  bool back = !gl_FrontFacing; if (uCapOn == 1 && back) { oC = vec4(tone(uCap.rgb), 1.); return; }
  vec3 P = vW, V = normalize(uEye.xyz - P), n = normalize(vN); if (back) n = -n; vec3 g = n; float w = 1. / gl_FragCoord.w, fp = w * uEye.w, al = 1.;
#ifdef GRATE
  if (fp <= .14) { al = 1. - (1. - bar(P.y / .12, .36, .12, fp)) * (1. - bar(P.x / .5, .1, .5, fp)); if (fp > .03) al += (1. - al) * (fp - .03) * 9.1; if (al < .02) discard; }
#endif
  vec3 c = vC.rgb; float rg = vC.w, me = vM.x, dt = vM.z; int pt = int(vM.y + .5); if (back && vX.z > .5) { c = uIn.rgb; rg = uIn.w; me = 0.; pt = 3; dt = .3; }
  if (uSky.w > .5) {                                       /* grain of the material: seams, wear, dirt, at the place on the object */
    vec3 q = P - vO, an = abs(n); bool up = an.z > an.x && an.z > an.y; float u = q.x, v = q.y, h = q.z, su = up ? u : an.x > an.y ? v : u, sv = up ? v : h, k = 1.; vec2 s = vec2(su, sv);
    if (dt > 0.) { float d1 = gr(s, up ? vec2(.62) : vec2(.62, .2), vec2(0.), fp), d2 = gr(s, up ? vec2(5.1) : vec2(5.1, 1.3), vec2(31., 17.), fp); k = 1. - dt * (.3 * d1 * d1 + .13 * d2); rg += (d1 - .5) * .16 * dt; }
    if (pt == 1) { float st = floor(h / 2.9), e = max(row(h, 2.9, .05, fp), row(u + mod(st, 2.) * 6.5, 13., .05, fp)); k *= 1. - .2 * e; if (fp < .45) { float c1 = 1. - fp / .45; n.z += .02 * c1 * sin(h * 7.39); n.x += .016 * c1 * sin(u * 1.2566); n = normalize(n); } }
    else if (pt == 2) { float e = max(row(u, 6., .04, fp), row(v, 3.1, .04, fp)), wt = gr(q.xy, vec2(.31), vec2(90., 12.), fp); k *= 1. - .13 * e; if (wt > .6) { e = min(1., (wt - .6) * 9.); k *= 1. - .2 * e; rg -= .5 * e * dt; } }
    else if (pt == 3) { if (!up) k *= 1. - .1 * row(sv, 6., .03, fp); }
    else if (pt == 4) { if (fp > .09) k *= .86; }
    else if (pt == 5) { k *= 1. - .1 * max(row(su, 3., .03, fp), up ? row(sv, 3., .03, fp) : 0.); if (!up) { float w1 = gr(vec2(su, h), vec2(2.7, .1), vec2(5., 0.), fp); if (w1 > .6) k *= 1. - (w1 - .6) * .5; } }
    else if (pt == 6) { if (!up) { float p1 = su / .28, f = fp / .28; if (f < .5) { float e = cos(p1 * 6.283185) * .42 * (1. - 2. * f); if (an.x > an.y) n.y += e; else n.x += e; n = normalize(n); k *= 1. - .08 * (1. - 2. * f) * (1. - abs(2. * fract(p1) - 1.)); } } }
    else if (pt == 7) { float e = up ? max(row(u, 6., .03, fp), row(v, 6., .03, fp)) : row(su, 6., .03, fp); k *= (1. - .3 * e) * (.88 + .24 * gr(s, vec2(.21), vec2(3., 0.), fp)); }
    else if (pt == 8) { k *= .72 + .34 * gr(q.xy, vec2(.17), vec2(0.), fp) + .24 * gr(q.xy, vec2(1.7), vec2(0.), fp); c *= vec3(1.04, 1., .96); }
    else if (pt == 10) { float w1 = floor(su / .23); k *= (1. - .45 * row(su, .23, .012, fp)) * (.82 + .3 * textureLod(uT, vec2(fract(w1 * .37890625), fract(floor(sv / 3.9) / 256.)), 0.).r); }
    c *= k; }
  float nv = max(0., dot(n, V)); if (pt == 9) { vec3 f = floor(P / vec3(1.5, 1.5, 3.5)); c *= .5 + textureLod(uT, vec2(fract((f.x * 31. + f.y * 57. + f.z * 91.) * .28515625), .37), 0.).r; }
  vec4 sk = sky(P, g); vec3 ir = sk.rgb * (1. + .6 * (n.z - g.z)); float vs = sk.w;
  if (uSun.w > 0.) ir += (vec3(.95, .93, .88) - ir * .4) * (uSun.w * (.32 + .5 * nv) * (.45 + .55 * vs));
  float ln = dot(n, uSun.xyz), sn = ln > 0. && dot(g, uSun.xyz) > 0. ? sun(P, g) : 0.;
  if (uFt.w > .5 && uSelf == 0) {                            /* shadow of the person who walks */
    vec3 f = P - uFt.xyz; float q2 = dot(f.xy, f.xy); if (q2 < 14. && f.z > -3. && f.z < 2.5) { if (q2 < .3 && abs(f.z) < .3) ir *= 1. - .62 * (1. - q2 / .3);
      if (sn > 0.) { float h = dot(uSun.xy, uSun.xy), s = h > 1e-6 ? -dot(f.xy, uSun.xy) / h : -1.; vec3 a = f + uSun.xyz * s; float r = a.z < .8 ? .035 : a.z < 1.48 ? .062 : .02; if (s > 0. && a.z > 0. && a.z < 1.8) sn *= clamp((dot(a.xy, a.xy) / r - .45) / .55, 0., 1.); } } }
  /* what the surface sends to the eye: its colour, the sky and the bright part of it that it mirrors, the glint of the sun, a thin light along its edge from behind */
  float f = 1. - nv, f5 = f * f * f * f * f, di = 1. - me, sd = max(ln, 0.) * sn, k1 = .04 * di + f5 * (1. - rg) * (1. - rg * .5), ev = vs * (.35 + .65 * vs) + .06, gl = 0.; vec3 R = reflect(-V, n);
  vec3 mir = textureLod(uEnv, vec2(R.z * .5 + .5, clamp((rg - .06) / .56, 0., 1.) * .75 + .125), 0.).rgb; mir = (mir * mir + uGlow.rgb * (pow(max(0., dot(R, uSun.xyz)), mix(24., 3., rg)) * uGlow.w)) * ev;
  if (sd > 0.) { float hn = dot(n, normalize(uSun.xyz + V)); if (hn > .8) { float a = max(rg, .12), e = 2. / (a * a * a * a) - 1.9; gl = min(14., pow(hn, e) * (e + 8.) * .04 * sd); } }
  vec3 o = (c * di * (ir + uSunC.rgb * sd) + (vec3(k1) + c * me) * (mir + uSunC.rgb * gl)) * vX.x + vX.y * uAcc.rgb + uRim.rgb * (uRim.w * f * f * max(0., dot(n, uRimD.xyz)) * (.2 + .8 * vs)) * (.3 + c);
  float t = max(0., w - uFil.w) / (uFil.w * 1.3 + 90.); oC = vec4(mix(tone(o), mix(uBgB.rgb, uBgA.rgb, .4), uGnd.w * t / (1. + t)), al); }`;
/* parts to come: white like paper, hatched where the plan says they should be there */
const GHOST_V = VERT + `out vec3 vW, vN; out vec4 vC, vX;
void main() { ivec2 at = cell(aO.x); vec4 s0 = texelFetch(uS, at, 0), s1 = texelFetch(uS, at + ivec2(1, 0), 0), s2 = texelFetch(uS, at + ivec2(2, 0), 0), s3 = texelFetch(uS, at + ivec2(3, 0), 0); vec3 w = aP + s2.xyz; float lim = s1.y > .99 ? upTo(s1.x) : -1.;
  vW = w; vN = aN.xyz; vC = vec4(s0.rgb, s0.w * s1.w * .5); vX = vec4(aO.y, lim, s1.y > .99 && s3.x > s1.x ? upTo(s3.x) : -1., s2.w * min(1., s1.y)); gl_Position = uL * vec4(w, 1.); }`;
const GHOST_F = HEAD + TONE + `in vec3 vW, vN; in vec4 vC, vX; out vec4 oC; uniform vec4 uPap, uLate, uLat2;
void main() { if (any(lessThan(vW, uLo.xyz)) || any(greaterThan(vW, uHi.xyz)) || vX.x <= vX.y) discard;
  vec3 n = normalize(gl_FrontFacing ? vN : -vN); float l = (.8 + .1 * n.z + .1 * dot(n, uSun.xyz)) * .97, a = vX.w; vec3 c = mix(uPap.rgb, tone(vC.rgb * uPap.w), vC.w);
  if (vX.z >= 0. && vX.x <= vX.z) { c = fract((vW.x + vW.y + vW.z) * uLate.w) < .3 ? uLate.rgb : uLat2.rgb; a = a < .5 ? a * 1.7 : .88; } oC = vec4(c * l, a); }`;
/* ropes, rails and wires in the colour of their material (way 0), feature lines of the drawn styles (1) and of the parts to come (2) */
const LINE_V = HEAD + STATE + TONE + `uniform int uWay; uniform vec4 uPal[48]; uniform vec4 uInk; uniform float uPx; layout(location=0) in vec3 aP; layout(location=2) in vec4 aC; layout(location=3) in vec2 aO; out vec3 vW; out vec4 vC; out vec2 vX;
void main() { ivec2 at = cell(aO.x); vec4 s1 = texelFetch(uS, at + ivec2(1, 0), 0), s2 = texelFetch(uS, at + ivec2(2, 0), 0); vW = aP + s2.xyz; gl_Position = uL * vec4(vW, 1.); float w = max(gl_Position.w, .01); gl_Position.z -= .0024 * uAcc.w;
  float a = uWay == 0 ? min(1., uPx * aC.z * .01 / w) : aC.y / 255. * clamp(uPx / w / 5., .04, 1.) * uInk.w * (uWay == 2 ? s1.y : 1.); vC = vec4(uWay == 0 ? tone(uPal[int(aC.x + .5)].rgb * (uSky.rgb * .6 + uSunC.rgb * .45)) : uInk.rgb, a); vX = vec2(aO.y, s1.y > .99 ? upTo(s1.x) : -1.);
  if (a < .02 || (uWay == 0 && aC.z < .5) || s1.y < .004 || (uWay == 2 && s1.y * s2.w < .012)) gl_Position = vec4(2., 2., 2., 1.); }`;
const LINE_F = HEAD + `in vec3 vW; in vec4 vC; in vec2 vX; out vec4 oC; uniform int uWay;
void main() { if (any(lessThan(vW, uLo.xyz)) || any(greaterThan(vW, uHi.xyz)) || (uWay == 2 ? vX.x <= vX.y : vX.x > vX.y)) discard; oC = vC; }`;
const QUAD = `#version 300 es
precision highp float; out vec2 vU; void main() { vU = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(vU * 2. - 1., 0., 1.); }`;
/* plain background with a soft light behind the model */
const BACK_F = HEAD + `in vec2 vU; out vec4 oC; void main() { vec2 q = (vU - vec2(.5, .46)) * vec2(1.05, 1.25); oC = vec4(mix(uBgB.rgb, uBgA.rgb, vU.y) + uBgA.w * (exp(-dot(q, q) * 5.) - .35), 1.); }`;
/* ink along the edges, as in a drawing: where the depth picture jumps or bends. uAll = 1: on every surface, 0: on parts to come */
const INK_F = HEAD + `out vec4 oC; uniform sampler2D uA, uZ; uniform vec4 uInk; uniform float uAll, uPx;
float z(ivec2 p) { float d = texelFetch(uZ, p, 0).r; return d >= 1. ? 0. : (uLo.w - d * (uLo.w - uAcc.w)) / (uAcc.w * uLo.w); }
void main() { ivec2 p = ivec2(gl_FragCoord.xy), m = textureSize(uZ, 0) - 1; if (p.x < 1 || p.y < 1 || p.x >= m.x || p.y >= m.y) discard; float s = texelFetch(uA, p, 0).a; if (uAll < .5 ? s > .7 : s < .5) discard; float c = z(p); if (c <= 0.) discard;
  float n = uPx / c, a = (2. * c - z(p - ivec2(1, 0)) - z(p + ivec2(1, 0))) * n, b = (2. * c - z(p - ivec2(0, 1)) - z(p + ivec2(0, 1))) * n; if (a < 0.) a = a < -9. ? 0. : -a; if (b < 0.) b = b < -9. ? 0. : -b; float e = a + b, f = uPx * c; if (e < 1.) discard;
  oC = vec4(uInk.rgb, (f > 20. ? .78 : .2 + f * .029) * (e < 2.6 ? (e - 1.) / 1.6 : 1.) * uInk.w * (uAll < .5 ? 1. - s : 1.)); }`;
const SUM_F = `#version 300 es
precision highp float; precision highp sampler2D; out vec4 oC; uniform sampler2D uA; void main() { oC = vec4(texelFetch(uA, ivec2(gl_FragCoord.xy), 0).rgb, 1.); }`;
/* the picture as it goes to the screen: average of the series, darker corners, outline of the selection, and a noise smaller than a step of the screen against bands */
const OUT_F = HEAD + `in vec2 vU; out vec4 oC; uniform sampler2D uA, uMask; uniform float uDiv, uU; uniform int uSel; uniform vec4 uInk, uBand;
void main() { vec3 c = texture(uA, vU).rgb * uDiv; vec2 q = vU - .5; c *= 1. - uWin.y * smoothstep(.1, .6, dot(q, q) * 1.15);
  if (uSel == 1) { vec2 px = uU / vec2(textureSize(uMask, 0)); if (textureLod(uMask, vU, 0.).r < .5) { float a = 0., b = 0.; for (int i = 0; i < 16; i++) { float w = float(i) * .392699; vec2 d = vec2(cos(w), sin(w)) * px; a = max(a, max(textureLod(uMask, vU + d * 2.1, 0.).r, textureLod(uMask, vU + d * 1.1, 0.).r)); b = max(b, textureLod(uMask, vU + d * 3.2, 0.).r); } c = mix(mix(c, uInk.rgb, smoothstep(.25, .75, b) * .8), uBand.rgb, smoothstep(.25, .75, a)); } }
  oC = vec4(c + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255., 1.); }`;

/** tx = grain (256 x 256 numbers from 0 to 1). null = this browser has no usable graphics card */
export function gpu(tx, opt) {
  const O = Object.assign({ any: false }, opt || {}), cv = document.createElement('canvas'), gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !O.any }); if (!gl) return null;
  const P = (k) => gl.getParameter(gl[k]), wi = gl.getExtension('WEBGL_debug_renderer_info'), name = String((wi && gl.getParameter(wi.UNMASKED_RENDERER_WEBGL)) || P('RENDERER') || ''), bye = gl.getExtension('WEBGL_lose_context');
  if ((!O.any && /swiftshader|llvmpipe|software|basic render/i.test(name)) || P('MAX_TEXTURE_SIZE') < 4096 || P('MAX_VERTEX_TEXTURE_IMAGE_UNITS') < 1 || P('MAX_TEXTURE_IMAGE_UNITS') < 10) { if (bye) bye.loseContext(); return null; }
  const many = gl.getExtension('WEBGL_multi_draw'), side = gl.getExtension('KHR_parallel_shader_compile'), half = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'), T2 = gl.TEXTURE_2D, FB = gl.FRAMEBUFFER, U32 = gl.UNSIGNED_INT, SMP = P('MAX_SAMPLES'), MAXT = P('MAX_TEXTURE_SIZE');
  const G = { cv, gl, name, lost: false, n: 0, pictures: 0, draws: 0, triangles: 0 }; let S = null, sets = [], xs = null, off = new Set(), scene = 1, dead = false, series = 16;

  /* ---------------- programs: the driver makes them side by side ---------------- */
  const LIST = {
    dep: [DEPTH_V, HEAD + DEPTH_F], cut: [DEPTH_V, HEAD + '#define CUT\n' + DEPTH_F], main: [MAIN_V, HEAD + MAIN_F], mcut: [MAIN_V, HEAD + '#define CUT\n' + MAIN_F], grat: [MAIN_V, HEAD + '#define CUT\n#define GRATE\n' + MAIN_F],
    gho: [GHOST_V, GHOST_F], line: [LINE_V, LINE_F], back: [QUAD, BACK_F], ink: [QUAD, INK_F], sum: [QUAD, SUM_F], out: [QUAD, OUT_F],
  }, PR = {}, UNIT = { uS: 0, uT: 1, uEnv: 2, uMapS: 3, uMapB: 4, uMapK: 5, uMapQ: 6, uA: 7, uZ: 8, uMask: 9 };
  for (const k in LIST) { const p = gl.createProgram(), s = LIST[k].map((t, i) => { const q = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(q, t); gl.compileShader(q); gl.attachShader(p, q); return q; }); gl.linkProgram(p); PR[k] = { p, s, u: {} }; }
  /** 1 = the programs are ready, 0 = not yet, -1 = the driver refuses one of them */
  G.made = () => {
    if (gl.isContextLost()) return -1; if (side) for (const k in PR) if (!PR[k].ok && !gl.getProgramParameter(PR[k].p, side.COMPLETION_STATUS_KHR)) return 0;
    for (const k in PR) {
      const q = PR[k]; if (q.ok) continue; if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) { G.why = k + ': ' + q.s.map((s) => gl.getShaderInfoLog(s) || '').join(' ').trim().slice(0, 500) + ' ' + (gl.getProgramInfoLog(q.p) || '').slice(0, 200); return -1; } q.ok = true; q.s.forEach((s) => gl.deleteShader(s)); gl.useProgram(q.p);
      for (let i = 0, n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(q.p, i), nm = a.name.replace('[0]', ''), l = gl.getUniformLocation(q.p, a.name); if (l) { q.u[nm] = l; if (nm in UNIT) gl.uniform1i(l, UNIT[nm]); } }
      ['Frame', 'Sky'].forEach((b, i) => { const j = gl.getUniformBlockIndex(q.p, b); if (j !== gl.INVALID_INDEX) gl.uniformBlockBinding(q.p, j, i); }); if (!side) return 0;
    } return 1;
  };
  const use = (k) => { gl.useProgram(PR[k].p); return PR[k].u; };

  /* ---------------- tables ---------------- */
  const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(T2, t); }, par = (k, v) => gl.texParameteri(T2, gl['TEXTURE_' + k], v);
  const tex = (unit, f, w, h, lin, wrap) => { const t = gl.createTexture(); bind(unit, t); gl.texStorage2D(T2, wrap ? 9 : 1, f, w, h); par('MIN_FILTER', wrap ? gl.LINEAR_MIPMAP_LINEAR : lin ? gl.LINEAR : gl.NEAREST); par('MAG_FILTER', lin || wrap ? gl.LINEAR : gl.NEAREST); if (!wrap) { par('WRAP_S', gl.CLAMP_TO_EDGE); par('WRAP_T', gl.CLAMP_TO_EDGE); } return t; };
  const ub = [29, 224].map((n, i) => { const b = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, b); gl.bufferData(gl.UNIFORM_BUFFER, n * 16, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, i, b); return b; }), FR = new Float32Array(29 * 4), SK = new Float32Array(224 * 4), told = (i, a) => { gl.bindBuffer(gl.UNIFORM_BUFFER, ub[i]); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, a); };
  { const a = new Uint8Array(65536); for (let i = 0; i < 65536; i++) a[i] = tx[i] * 255 + 0.5; tex(1, gl.R8, 256, 256, 1, 1); gl.texSubImage2D(T2, 0, 0, 0, 256, 256, gl.RED, gl.UNSIGNED_BYTE, a); gl.generateMipmap(T2); }
  let st = null, rows = 0, env = null, thm = null;
  /** states of the objects: 16 numbers for each, a multiple of 256 objects */
  G.states = (s) => { S = s; const h = s.length / 4096; if (h !== rows) { if (st) gl.deleteTexture(st); st = tex(0, gl.RGBA32F, 1024, h); rows = h; } bind(0, st); gl.texSubImage2D(T2, 0, 0, 0, 1024, h, gl.RGBA, gl.FLOAT, s); };
  /** what smooth surfaces mirror, by height (across) and roughness (down); square roots, because a byte is coarse in the dark */
  const mirror = (T) => {
    const N = 256, D = new Uint8Array(N * 16), [zn, hz, lo] = [T.zenith, T.horizon, T.below], at = (e, i) => { if (e < -0.02) return lo[i] * (0.8 + 0.5 * (1 + e)); if (e < 0.02) { const k = (e + 0.02) / 0.04; return lo[i] * 1.29 * (1 - k) + hz[i] * k; } return hz[i] + (zn[i] - hz[i]) * Math.pow(e, 0.55); };
    for (let r = 0; r < 4; r++) { const w = [0.012, 0.09, 0.24, 0.5][r]; for (let j = 0; j < N; j++) { const o = (r * N + j) * 4; D[o + 3] = 255; for (let i = 0; i < 3; i++) { let s = 0, n = 0; for (let q = -6; q <= 6; q++) { const e = ((j + 0.5) / N) * 2 - 1 + (q / 6) * w * 1.6, g = Math.exp((-q * q) / 9); s += at(e < -1 ? -2 - e : e > 1 ? 2 - e : e, i) * g; n += g; } D[o + i] = Math.min(255, Math.sqrt(s / n) * 255 + 0.5); } } }
    if (!env) env = tex(2, gl.RGBA8, N, 4, 1); bind(2, env); gl.texSubImage2D(T2, 0, 0, 0, N, 4, gl.RGBA, gl.UNSIGNED_BYTE, D);
  };
  const theme = (T) => { if (thm === T) return; thm = T; mirror(T); const a = new Float32Array(192), b = new Float32Array(192); for (let i = 0; i < 48; i++) { a.set(T.pal.subarray(i * 3, i * 3 + 3), i * 4); b.set(T.mat.subarray(i * 4, i * 4 + 4), i * 4); } for (const k of ['main', 'mcut', 'grat', 'line']) { const u = use(k); gl.uniform4fv(u.uPal, a); if (u.uMat) gl.uniform4fv(u.uMat, b); } };

  /* ---------------- meshes ---------------- */
  const jobs = [];                                         // what still has to go to the card
  const buf = (kind, a, now) => { const b = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(kind, b); if (now) gl.bufferData(kind, a, gl.DYNAMIC_DRAW); else { gl.bufferData(kind, a.byteLength, gl.STATIC_DRAW); jobs.push({ kind, b, a: new Uint8Array(a.buffer, a.byteOffset, a.byteLength), i: 0 }); } return b; };
  /** sends the next of it, for ms milliseconds. True = everything is there */
  G.send = (ms) => { const t = performance.now(); gl.bindVertexArray(null); while (jobs.length) { const j = jobs[0], n = Math.min(1 << 20, j.a.length - j.i); if (!j.gone) { gl.bindBuffer(j.kind, j.b); gl.bufferSubData(j.kind, j.i, j.a, j.i, n); } j.i += n; if (j.gone || j.i >= j.a.length) jobs.shift(); if (performance.now() - t > ms) break; } return !jobs.length; };
  const layout = (L) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); for (const [i, b, w, t, nm] of L) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, w, t, nm, 0, 0); } return v; }, first = (a, n) => a.subarray(0, n);
  /** a mesh for the card. L = its chunks (render.js) with their places in the arrays of this mesh, shut(id) = closed part, base = number of its first object, now = small mesh without chunks, sent at once.
      The chunks are put in a new order, so that few calls draw many of them */
  G.mesh = (m, L, shut, base, now) => {
    const s = { n: 0, base: base || 0, ni: m.ni, nl: m.nl || 0, lo: m.lo, tri: m.ni / 3 }; let ix = first(m.ix, m.ni);
    if (L) {
      const n = (s.n = L.length), one = (k) => (shut(k.id) && !(k.f & 16) ? 1 : 0), key = L.map((k) => (k.g ? 32 : one(k) ? 0 : 16) + (k.f & 7)), Q = L.map((_, i) => i).sort((a, b) => key[a] - key[b] || a - b), src = m.ix; let at = 0; ix = new Uint32Array(m.ni); for (const k of ['x', 'y', 'z', 'r', 'd']) s[k] = new Float32Array(n); s.id = new Int32Array(n); s.k = new Uint8Array(n); s.a = new Int32Array(n); s.c = new Int32Array(n);
      Q.forEach((q, i) => { const k = L[q], l = k.e - k.a; ix.set(src.subarray(k.a, k.e), at); for (const w of ['id', 'x', 'y', 'z', 'r', 'd']) s[w][i] = k[w]; s.k[i] = (k.g ? 2 : 0) | one(k) | (shut(k.id) ? 4 : 0); s.a[i] = at; s.c[i] = l; at += l; });
    }
    const [p, n, c, o] = [[m.p, 3], [m.n, 4], [m.c, 4], [m.o, 2]].map(([a, w]) => buf(gl.ARRAY_BUFFER, first(a, m.nv * w), now)), I = buf(gl.ELEMENT_ARRAY_BUFFER, ix, now); s.v = layout([[0, p, 3, gl.FLOAT, false], [1, n, 4, gl.BYTE, true], [2, c, 4, gl.UNSIGNED_BYTE, false], [3, o, 2, gl.UNSIGNED_SHORT, false]]); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, I); s.b = [p, n, c, o, I];
    if (s.nl) { const [p, c, o] = [[m.lp, 3], [m.lc, 4], [m.lo, 2]].map(([a, w]) => buf(gl.ARRAY_BUFFER, first(a, m.nl * w), now)); s.l = layout([[0, p, 3, gl.FLOAT, false], [2, c, 4, gl.UNSIGNED_BYTE, false], [3, o, 2, gl.UNSIGNED_SHORT, false]]); s.b.push(p, c, o); } gl.bindVertexArray(null); return s;
  };
  G.free = (s) => { if (!s) return; s.b.forEach((b) => { for (const j of jobs) if (j.b === b) j.gone = 1; gl.deleteBuffer(b); }); gl.deleteVertexArray(s.v); if (s.l) gl.deleteVertexArray(s.l); };
  /** what is in the scene: the vessel, the area in full detail with the objects it stands for (hide), the small parts beside them */
  G.scene = (a, b, hide) => { sets = [a, b].filter(Boolean); off = new Set(hide || []); a.hid = new Uint8Array(65536); off.forEach((i) => { a.hid[i] = 1; }); a.lr = null; scene++; G.n = 0; };
  G.beside = (m) => { G.free(xs); xs = m && m.ni ? G.mesh(m, null, null, 0, 1) : null; G.n = 0; };
  /** something that throws a shadow has changed */
  G.stir = () => { scene++; G.n = 0; };

  /* ---------------- what is drawn: ranges of triangles. 0 closed parts, only their front, 1 both sides, 2 partly built or cut, 3 gratings, 4 parts to come, 5 closed parts that are cut ---------------- */
  const range = () => Array.from({ length: 6 }, () => ({ n: 0, a: new Int32Array(64), c: new Int32Array(64) })), push = (r, a, c) => { if (r.n && r.a[r.n - 1] + r.c[r.n - 1] * 4 === a * 4) { r.c[r.n - 1] += c; return; } if (r.n === r.a.length) for (const k of ['a', 'c']) { const o = new Int32Array(r.n * 2); o.set(r[k]); r[k] = o; } r.a[r.n] = a * 4; r.c[r.n++] = c; };
  /** m = matrix, px = pixels of a metre at a distance of 1 m (0 = every detail), flat = no perspective, C = section box, sel = only what is selected */
  const pick = (R, s, m, px, flat, near, C, sel) => {
    for (const r of R) r.n = 0; const [A, B, D, E] = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => { const q = [0, 1, 2, 3].map((i) => m[i * 4 + 3] + a * m[i * 4] + b * m[i * 4 + 1]), l = Math.hypot(q[0], q[1], q[2]); return q.map((v) => v / l); }), hid = s.hid; let tri = 0;
    for (let i = 0; i < s.n; i++) {
      const id = s.id[i], e = id * 16, al = S[e + 5]; if (al < 0.004 || (hid && hid[id]) || (sel && !(S[e + 6] > 0.5))) continue; const r = s.r[i], x = s.x[i] + S[e + 8], y = s.y[i] + S[e + 9], z = s.z[i] + S[e + 10];
      if (A[0] * x + A[1] * y + A[2] * z + A[3] < -r || B[0] * x + B[1] * y + B[2] * z + B[3] < -r || D[0] * x + D[1] * y + D[2] * z + D[3] < -r || E[0] * x + E[1] * y + E[2] * z + E[3] < -r) continue;
      if (px && s.d[i] < 9 && s.d[i] * px < (flat ? 1 : Math.max(near, m[3] * x + m[7] * y + m[11] * z + m[15] - r))) continue; let cut = false;
      if (C) { if (x + r < C[0] || x - r > C[3] || y + r < C[1] || y - r > C[4] || z + r < C[2] || z - r > C[5]) continue; cut = x - r < C[0] || y - r < C[1] || z - r < C[2] || x + r > C[3] || y + r > C[4] || z + r > C[5]; }
      const f = S[e + 4], k = s.k[i], full = al > 0.99 && f >= 0.9999; if (al > 0.99 && f > 0) { push(R[k & 2 ? 3 : cut && k & 4 ? 5 : cut || !full ? 2 : k & 1 ? 0 : 1], s.a[i], s.c[i]); tri += s.c[i] / 3; } if (!flat && !full && al * S[e + 11] >= 0.012) { push(R[4], s.a[i], s.c[i]); tri += s.c[i] / 3; }
    } return tri;
  };
  const run = (r) => { if (!r.n) return; G.draws += r.n; if (many && r.n > 1) many.multiDrawElementsWEBGL(gl.TRIANGLES, r.c, 0, U32, r.a, 0, r.n); else for (let i = 0; i < r.n; i++) gl.drawElements(gl.TRIANGLES, r.c[i], U32, r.a[i]); }, cull = (on) => (on ? gl.enable(gl.CULL_FACE) : gl.disable(gl.CULL_FACE)), whole = () => gl.drawElements(gl.TRIANGLES, xs.ni, U32, 0);

  /* ---------------- depth pictures of the lights ---------------- */
  const maps = {}, RL = range(); let sizeS = 0, sizeK = 0;
  const shade = (unit, f, w, h) => { const t = tex(unit, f, w, h, 1); par('COMPARE_MODE', gl.COMPARE_REF_TO_TEXTURE); par('COMPARE_FUNC', gl.LEQUAL); const b = gl.createFramebuffer(); gl.bindFramebuffer(FB, b); gl.framebufferTexture2D(FB, gl.DEPTH_ATTACHMENT, T2, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); return { t, f: b, unit, ver: new Int32Array(DIRS).fill(-1) }; }, away = (q) => { if (q) { gl.deleteTexture(q.t); gl.deleteFramebuffer(q.f); } };
  /** sun = side of the picture of the sun, k = side of a picture of the sky; each for the vessel and for the area in full detail. The 32 pictures of the sky lie in one, 8 beside each other */
  G.lights = (sun, k) => { sun = Math.min(sun, MAXT); k = Math.min(k, MAXT >> 3); if (sun !== sizeS) { away(maps.s); away(maps.b); maps.s = shade(3, gl.DEPTH_COMPONENT24, sun, sun); maps.b = shade(4, gl.DEPTH_COMPONENT24, sun, sun); sizeS = sun; } if (k !== sizeK) { away(maps.k); away(maps.q); maps.k = shade(5, gl.DEPTH_COMPONENT16, k * 8, k * 4); maps.q = shade(6, gl.DEPTH_COMPONENT16, k * 8, k * 4); sizeK = k; } G.n = 0; };
  /** picture q, part i with the side s, seen through the matrix m */
  const cast = (q, i, s, m, C) => {
    const x = (i & 7) * s, y = (i >> 3) * s, px = (s * Math.hypot(m[0], m[4], m[8])) / 2.4; gl.bindFramebuffer(FB, q.f); gl.viewport(x, y, s, s); gl.scissor(x, y, s, s); gl.enable(gl.SCISSOR_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
    for (const t of sets) {
      pick(RL, t, m, px, true, 0, C); gl.bindVertexArray(t.v); if (RL[0].n || RL[1].n) { const u = use('dep'); gl.uniformMatrix4fv(u.uL, false, m); gl.uniform1i(u.uBase, t.base); gl.uniform1i(u.uWay, 0); cull(true); run(RL[0]); cull(false); run(RL[1]); }
      if (RL[2].n || RL[3].n || RL[5].n) { const u = use('cut'); gl.uniformMatrix4fv(u.uL, false, m); gl.uniform1i(u.uBase, t.base); gl.uniform1i(u.uWay, 0); gl.uniform1i(u.uChk, 0); cull(false); run(RL[2]); run(RL[5]); gl.uniform1i(u.uChk, 1); run(RL[3]); }
    } gl.disable(gl.SCISSOR_TEST);
  };
  /** matrix of a light -> three rows that give the place in its picture and the depth, each from 0 to 1 */
  const place = (m, D, o) => { for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) D[o + r * 4 + c] = m[c * 4 + r] * 0.5 + (c === 3 ? 0.5 : 0); };

  /* ---------------- the picture ---------------- */
  let F = null; const empty = gl.createVertexArray(), quad = () => gl.drawArrays(gl.TRIANGLES, 0, 3), RV = [range(), range()], RM = range(), depthOnly = () => { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); };
  /** buffers for the size of the picture */
  const attach = (w, h, smp) => {
    if (F && F.w === w && F.h === h && F.smp === smp) return; if (F) { F.r.forEach((r) => gl.deleteRenderbuffer(r)); F.t.forEach((t) => gl.deleteTexture(t)); F.f.forEach((f) => gl.deleteFramebuffer(f)); } const R = (F = { w, h, smp, r: [], t: [], f: [] });
    const fb = (t, a) => { const f = gl.createFramebuffer(); R.f.push(f); gl.bindFramebuffer(FB, f); if (t) gl.framebufferTexture2D(FB, a || gl.COLOR_ATTACHMENT0, T2, t, 0); return f; }, col = (unit, f, lin) => { const t = tex(unit, f, w, h, lin); R.t.push(t); return t; };
    R.fa = fb((R.ta = col(7, gl.RGBA8, 1))); R.fk = fb((R.tk = col(9, gl.RGBA8, 1))); R.fz = fb((R.tz = col(8, gl.DEPTH_COMPONENT24)), gl.DEPTH_ATTACHMENT); depthOnly();
    R.fm = fb(); for (const [f, a] of [[gl.RGBA8, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) { const r = gl.createRenderbuffer(); R.r.push(r); gl.bindRenderbuffer(gl.RENDERBUFFER, r); if (smp > 1) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, smp, f, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, f, w, h); gl.framebufferRenderbuffer(FB, a, gl.RENDERBUFFER, r); }
    R.fs = null; if (half) { R.fs = fb((R.ts = col(7, gl.RGBA16F))); if (gl.checkFramebufferStatus(FB) !== gl.FRAMEBUFFER_COMPLETE) R.fs = null; } G.n = 0;
  };
  /** one picture. E = engine with camera, light, section and theme. q = { W, H, u: pixels of the picture for each of the page, smp: samples, n: directions of the sky per place, keep: the scene stands still, box: changes with the extent of the lights,
      series: pictures that are averaged then, sunAt(i): the sun at place i of its disc, skyAt(i): direction i, each { d, m, m2 }, turn: directions that may be drawn new now, fine: smallest detail }. True = there is more to refine */
  G.draw = (E, q) => {
    series = q.series || 16; const T = E.th, { W, H } = q, C = E.clip || null, near = E.near || 0.5, look = E.look == null ? 2 : E.look, real = look > 1, px = E.px * q.u; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; G.n = 0; } theme(T); attach(W, H, Math.min(q.smp, SMP)); G.draws = 0; const n = q.keep ? G.n : 0;
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.colorMask(true, true, true, true); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.disable(gl.POLYGON_OFFSET_FILL); gl.clearDepth(1);
    const M = E.vp.slice(); if (n) { const jx = ((n * 0.7549 + 0.5) % 1) - 0.5, jy = ((n * 0.5698 + 0.5) % 1) - 0.5; for (let i = 0; i < 16; i += 4) { M[i] += ((2 * jx) / W) * M[i + 3]; M[i + 1] += ((2 * jy) / H) * M[i + 3]; } }

    /* numbers of this picture */
    const L = q.sunAt(n), sc = Math.max(1, 900 / sizeK), v = E.vp, B = C || [-1e4, -1e4, -1e4, 1e4, 1e4, 1e4]; let k = 0; const f4 = (a, w) => { FR[k++] = a[0]; FR[k++] = a[1]; FR[k++] = a[2]; FR[k++] = w || 0; };
    f4(E.eye, 1 / px); f4(L.d, E.lamp || 0); f4(T.sun, look); f4(T.sky, real ? 1 : 0); f4(T.gnd, real ? T.haze : 0); f4(T.fill, E.dist * 0.9); f4(T.acc.map((c) => Math.pow(c, 2.2)), q.zn); f4(B, q.zf); f4(B.slice(3)); f4(E.foot || [0, 0, 0], E.foot ? 1 : 0); f4(T.bg, T.spot); f4(T.bg2); f4(T.rim, real ? T.rimK : 0);
    f4(E.rim);
    f4([0, 1, 2].map((i) => T.pal[96 + i] * (T.sky[i] * 0.75 + T.sun[i] * 0.35))); f4(T.pal.subarray(75, 78), T.mat[100]); place(L.m, FR, k); if (L.m2) place(L.m2, FR, k + 12); else FR[k + 15] = -1e6; k += 24; f4([0.42 * sc, 0.07 * sc, 0.0004 * sc], 0.00008 * sc); f4(T.glow, T.glowK); f4([0, real ? T.vig : 0, 0.9 / sizeS], 1 / sizeS); told(0, FR);

    /* 1. depth pictures of the lights */
    const s = maps.s, K = maps.k; if (s.ver[0] !== scene || s.at !== n || s.box !== q.box || s.sun !== L.d[1]) { cast(s, 0, sizeS, L.m, C); if (L.m2) cast(maps.b, 0, sizeS, L.m2, C); s.ver[0] = scene; s.at = n; s.box = q.box; s.sun = L.d[1]; } if (K.box !== q.box) { K.box = q.box; K.ver.fill(-1); }
    const old = []; for (let i = 0; i < DIRS; i++) if (K.ver[i] !== scene) old.push(i); old.sort((a, b) => K.ver[a] - K.ver[b] || ((a * 11) & 31) - ((b * 11) & 31)); const todo = old.slice(0, q.turn);
    for (const i of todo) { const a = q.skyAt(i), o = i * 4; cast(K, i, sizeK, a.m, C); if (a.m2) cast(maps.q, i, sizeK, a.m2, C); SK.set(a.d, o); place(a.m, SK, 128 + i * 12); if (a.m2) place(a.m2, SK, 512 + i * 12); K.ver[i] = scene; } if (todo.length || K.sun !== E.sun) { K.sun = E.sun; for (let i = 0; i < 24; i++) SK[i * 4 + 3] = 0.86 + 0.28 * (SK[i * 4] * E.sun[0] + SK[i * 4 + 1] * E.sun[1]); for (let i = 24; i < DIRS; i++) SK[i * 4 + 3] = 1; told(1, SK); } const stale = old.length - todo.length;
    for (const m of [maps.s, maps.b, maps.k, maps.q]) bind(m.unit, m.t);

    /* 2. depth of what is built, 3. its colour */
    gl.bindFramebuffer(FB, F.fm); gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT); gl.bindVertexArray(empty); gl.disable(gl.DEPTH_TEST); use('back'); quad(); gl.enable(gl.DEPTH_TEST); let tri = 0, gh = 0; sets.forEach((t, i) => { tri += pick(RV[i], t, M, px * (q.fine || 1.4), false, near, C); gh += RV[i][4].n; }); G.triangles = tri;
    const set = (u, t) => { gl.uniform1i(u.uBase, t.base); gl.uniformMatrix4fv(u.uL, false, M); if (u.uSelf) gl.uniform1i(u.uSelf, t === xs ? 1 : 0); if (u.uN) { gl.uniform1i(u.uN, q.n); gl.uniform1i(u.uOff, n); } if (u.uCapOn) gl.uniform1i(u.uCapOn, 0); }, each = (f) => sets.forEach((t, i) => { gl.bindVertexArray(t.v); f(RV[i], t); });
    gl.colorMask(false, false, false, false); each((r, t) => { if (!r[0].n && !r[1].n) return; const u = use('dep'); set(u, t); gl.uniform1i(u.uWay, 0); cull(true); run(r[0]); cull(false); run(r[1]); }); gl.colorMask(true, true, true, true);
    each((r, t) => { if (r[0].n || r[1].n) { set(use('main'), t); cull(true); run(r[0]); cull(false); run(r[1]); } if (r[2].n || r[5].n) { const u = use('mcut'); set(u, t); run(r[2]); gl.uniform1i(u.uCapOn, C ? 1 : 0); run(r[5]); } }); if (xs) { gl.bindVertexArray(xs.v); set(use('mcut'), xs); whole(); }

    /* 4. gratings, ropes and rails */
    gl.colorMask(true, true, true, false); if (F.smp > 1) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); else { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); } each((r, t) => { if (r[3].n) { set(use('grat'), t); run(r[3]); } }); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const wires = (way, ink) => { const u = use('line'); gl.uniform1i(u.uWay, way); gl.uniform4fv(u.uInk, ink); gl.uniform1f(u.uPx, px); gl.uniformMatrix4fv(u.uL, false, M); for (const t of sets) if (t.nl) { gl.bindVertexArray(t.l); gl.uniform1i(u.uBase, t.base); for (const [a, c] of spans(t)) gl.drawArrays(gl.LINES, a, c); } }; gl.depthMask(false); wires(real ? 0 : 1, [...T.ink, 0.62 * Math.min(1, q.u)]); gl.depthMask(true); gl.colorMask(true, true, true, true);

    /* 5. parts to come: first their depth, then the nearest of them in colour; the alpha of the picture is 0 there. Their edges are found in the depth picture */
    if (gh) {
      const way = (nm) => each((r, t) => { if (!r[4].n) return; const u = use(nm); set(u, t); if (nm === 'cut') { gl.uniform1i(u.uWay, 1); gl.uniform1i(u.uChk, 0); } else { gl.uniform4f(u.uPap, ...T.paper, T.lit); gl.uniform4f(u.uLate, ...T.late, 1 / Math.pow(2, Math.ceil(Math.log2((6 * E.dist) / E.px)))); gl.uniform4f(u.uLat2, ...T.late2, 0); } run(r[4]); });
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 4); gl.disable(gl.BLEND); gl.colorMask(false, false, false, false); way('cut'); gl.colorMask(true, true, true, true); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ZERO); way('gho'); gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.depthMask(false); gl.colorMask(true, true, true, false); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); wires(2, [...T.line, T.lineA * Math.min(1, q.u)]); gl.depthMask(true); gl.colorMask(true, true, true, true);
    } gl.disable(gl.BLEND);
    const copy = (to, bit) => { gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, bit, gl.NEAREST); }; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, F.fm); copy(F.fa, gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST);
    if (gh || !real) {
      copy(F.fz, gl.DEPTH_BUFFER_BIT); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, F.fa); copy(F.fk, gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(FB, F.fa); gl.bindVertexArray(empty); bind(7, F.tk); bind(8, F.tz); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); const u = use('ink'); gl.uniform1f(u.uPx, px);
      if (!real) { gl.uniform1f(u.uAll, 1); gl.uniform4f(u.uInk, ...T.ink, 1); quad(); } if (gh) { gl.uniform1f(u.uAll, 0); gl.uniform4f(u.uInk, ...T.line, T.lineA); quad(); } gl.disable(gl.BLEND);
    }

    /* 6. what is selected, as an area of its own; its outline is drawn when the picture goes to the screen */
    let sel = 0; const start = (t) => { if (!sel++) { gl.bindFramebuffer(FB, F.fk); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } const u = use('cut'); gl.bindVertexArray(t.v); gl.uniformMatrix4fv(u.uL, false, v); gl.uniform1i(u.uBase, t.base); gl.uniform1i(u.uChk, 0); gl.uniform1i(u.uWay, 2); };
    for (const t of sets) { pick(RM, t, v, 0, false, near, C, true); if (RM.some((r) => r.n)) { start(t); RM.forEach(run); } } if (xs) { start(xs); whole(); }

    /* the average of a scene that stands still, then the screen */
    let src = F.ta, div = 1; gl.bindVertexArray(empty); if (q.keep && F.fs) { bind(7, F.ta); gl.bindFramebuffer(FB, F.fs); if (n) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); } use('sum'); quad(); gl.disable(gl.BLEND); src = F.ts; div = 1 / (n + 1); }
    G.last = { src, div, sel, u: q.u, T }; show(); G.pictures++; if (!q.keep || stale) { G.n = 0; return !!(q.keep || stale); } G.n = n + 1; return !G.full();
  };
  /** lines of a mesh without the objects that the area in full detail stands for */
  const spans = (t) => { if (!t.hid || !off.size) return [[0, t.nl]]; if (!t.lr) { t.lr = []; let a = -1; for (let e = 0; e <= t.nl; e += 2) { const on = e < t.nl && !t.hid[t.lo[e * 2]]; if (on && a < 0) a = e; else if (!on && a >= 0) { t.lr.push([a, e - a]); a = -1; } } } return t.lr; };
  const show = () => { const { src, div, sel, u, T } = G.last, o = use('out'); gl.bindFramebuffer(FB, null); gl.viewport(0, 0, cv.width, cv.height); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(empty); bind(7, src); bind(9, F.tk); gl.uniform1f(o.uDiv, div); gl.uniform1f(o.uU, u); gl.uniform1i(o.uSel, sel ? 1 : 0); gl.uniform4f(o.uInk, ...T.ink, 1); gl.uniform4f(o.uBand, ...T.acc, 1); quad(); };
  /** the last picture once more, so that it can be copied in the same moment */
  G.again = () => { if (!G.last || G.lost || gl.isContextLost()) return false; show(); return true; };
  G.full = () => G.n >= (F && F.fs ? series : 1); G.error = () => gl.getError();
  /** f(ms) when the card has finished everything it was told so far */
  G.clock = (f) => { const t = performance.now(), s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); if (!s) return; const ask = () => { if (dead || G.lost) return; if (gl.getSyncParameter(s, gl.SYNC_STATUS) === gl.SIGNALED) { gl.deleteSync(s); f(performance.now() - t); } else setTimeout(ask, 2); }; setTimeout(ask, 1); };
  cv.addEventListener('webglcontextlost', () => { G.lost = true; if (!dead && G.fail) G.fail('lost'); });
  G.end = () => { dead = true; if (bye && !gl.isContextLost()) bye.loseContext(); cv.remove(); };
  return G;
}
