// Tegningen: et lysbord med polarisasjonsfilter, i sanntid med WebGL2.
// Spenningen lastes opp som tall og blir til farge først i hver piksel, så stripene er skarpe uansett zoom.
import { FARGE as MANNFARGE } from './mann.js';
import earcut from '../lib/earcut.js';
import { GLSL, PROVER, RADER, KURVE, NMAX, tabell, skala, slipper, farge, srgb, hexLin } from './optics.js';
import { utnyttelse } from './materials.js';
import { lengderetning } from './fem.js';
import { vekt, kraft, glatting, glatt, forflytt } from './lines.js';

const RUTE = 1024; // bredden på teksturene som holder tallene per punkt
const LAV = 3, LAV2 = 6; // css-piksler per piksel i det lille bildet som blir til skinn og skygger
const SLAG = { akryl: 0, glass: 1, pla: 2, gran: 3, betong: 4, staal: 5, is: 6, pepperkake: 7, isopor: 8 };
const FAST = 0, LODD = 1, KULE = 2, KASSE = 3, HJUL = 4, BLOKK = 5, STANG = 6, MAGNET = 7, BALLONG = 8, EGG = 9, LEKE = 10;
const TEGN = '0123456789,.-+kgNMtPam%'; // tegnene som kan graveres
const klem = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- skyggerprogrammer ----------
const HODE = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
layout(std140) uniform Ramme {
  vec4 uSyn;  // midten (m), 2k/b, 2k/h
  vec4 uPx;   // k (css-piksler per meter), dpr, b, h
  vec4 uLys;  // cos2b, sin2b, sin²b, natrium
  vec4 uVal;  // tid, visning (0 lys, 1 strekk, 2 bruk), ro, 1 = lite bilde til skinn og skygger
  vec4 uMal;  // skala på mønstre, avstand mellom de fineste rutene (m), overgang 0–1, styrke
  vec4 uMer;  // demping når kraftlinjene vises, bredden på verdenen, romlyset mens du bygger, 0
};`;
const VERT = `
uniform sampler2D uU; uniform vec4 uPos; uniform float uG;
vec2 flytt(vec2 p, uint i) { if (uG != 0.) p += uG * texelFetch(uU, ivec2(int(i % ${RUTE}u), int(i / ${RUTE}u)), 0).xy; return uPos.xy + vec2(uPos.z * p.x - uPos.w * p.y, uPos.w * p.x + uPos.z * p.y); }
vec4 klipp(vec2 v) { return vec4((v - uSyn.xy) * uSyn.zw, 0., 1.); }`;
const FELLES = `
uniform sampler2D uLut, uStoy;
${GLSL}
float korn(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
float ned(float a, float b, float x) { return 1. - smoothstep(a, b, x); } // faller fra 1 til 0 mellom a og b
vec2 skjerm() { return gl_FragCoord.xy / (uPx.zw * uPx.y); }
float felt(vec2 q) { q = (q - .5) * vec2(1., .92); return 1. - .34 * dot(q, q) - .5 * dot(q, q) * dot(q, q); } // lampene lyser litt svakere mot kantene
vec3 bordlys() { return mix(vec3(.955, .925, .855), NA * .93, uLys.w); }
float ruter(vec2 w, float s, float br) { vec2 d = abs(fract(w / s - .5) - .5) * s * uPx.x * uPx.y; d = clamp(.5 * br * uPx.y + .5 - d, 0., 1.); return max(d.x, d.y); }
float papir(vec2 w) { float s = uMal.y, f = uMal.z; if (f < 0.) return 0.; return max(max(ruter(w, s, 1.) * .34 * pow(f, .7), ruter(w, s * 5., 1.) * .62 * pow(f, .35)), ruter(w, s * 10., 1.1)); }
vec4 ferdig(vec3 c, float a) { vec3 k = tilSrgb(c); k += (korn(gl_FragCoord.xy) - .5) * 1.4 / 255.; return vec4(k * a, a); }`;

const PROG = {
  bord: [`${HODE} void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`, `${HODE}
out vec4 ut; uniform sampler2D uGlo; ${FELLES}
void main() {
  vec2 q = skjerm(), w = uSyn.xy + (q * 2. - 1.) / uSyn.zw; float L = uLys.z, v = felt(q), r = papir(w);
  float fil = texture(uStoy, gl_FragCoord.xy / 256.).g - .5, sky = texture(uStoy, q * vec2(.9, .6) + .2).r - .5;
  vec3 m = vec3(.0062, .0054, .0045) * (.42 + .58 * v * v) * (1. + .22 * sky) + vec3(.062, .041, .019) * r * .40 * v; // kryssede filtre: nesten svart
  vec3 l = bordlys() * v * (1. + .012 * sky) * (1. - r * mix(vec3(.12, .23, .35), vec3(.18), uLys.w)); // lysbordet gjennom begge filtrene
  vec4 g = texture(uGlo, q); g.rgb *= g.rgb; vec4 h = texture(uGlo, q + vec2(-7., 13.) / uPx.zw); h.rgb *= h.rgb;
  l *= clamp(1. - .66 * (vec3(h.a) - h.rgb), 0., 1.); // farget skygge
  vec3 c = m + L * l + (1. - L) * g.rgb * (.36 + .5 * r) * .62; // farget skinn, som også lyser opp rutene
  c *= 1. + fil * mix(.10, .018, sqrt(L)); ut = ferdig(c, 1.);
}`],

  del: [`${HODE}
layout(location = 0) in vec2 aP; layout(location = 1) in uvec2 aN; layout(location = 2) in uvec3 aE; layout(location = 3) in vec4 aT; ${VERT}
out vec2 vP; out vec2 vW; out vec3 vL; flat out uvec3 vE; flat out vec4 vT;
const vec3 HJ[6] = vec3[6](vec3(1., 0., 0.), vec3(0., 1., 0.), vec3(0., 0., 1.), vec3(.5, .5, 0.), vec3(0., .5, .5), vec3(.5, 0., .5));
void main() { vP = aP; vL = HJ[aN.y]; vE = aE; vT = aT; vW = flytt(aP, aN.x); gl_Position = klipp(vW); }`, `${HODE}
in vec2 vP; in vec2 vW; in vec3 vL; flat in uvec3 vE; flat in vec4 vT; out vec4 ut; ${FELLES}
uniform sampler2D uS; uniform vec4 uMat, uGrense, uRot; uniform vec3 uFarge; uniform float uFro;
vec3 hent(uint i) { return texelFetch(uS, ivec2(int(i % ${RUTE}u), int(i / ${RUTE}u)), 0).xyz; }
// Spenningen i punktet: en tredjegradsflate over hele elementet, bygget av verdi og stigning i de tre hjørnene.
// Stigningen er felles for naboene, så stripene går mykt over fra element til element.
vec3 spenning(vec3 L) {
  uvec3 e = vE * 3u; vec3 a = hent(e.x), ax = hent(e.x + 1u), ay = hent(e.x + 2u), b = hent(e.y), bx = hent(e.y + 1u), by = hent(e.y + 2u), c = hent(e.z), cx = hent(e.z + 1u), cy = hent(e.z + 2u); vec2 p = vT.xy / 3., q = vT.zw / 3., r = q - p;
  vec3 ab = a + ax * p.x + ay * p.y, ac = a + ax * q.x + ay * q.y, ba = b - bx * p.x - by * p.y, bc = b + bx * r.x + by * r.y, ca = c - cx * q.x - cy * q.y, cb = c - cx * r.x - cy * r.y, m = (ab + ac + ba + bc + ca + cb) * .25 - (a + b + c) / 6.; vec3 K = L * L;
  return a * (K.x * L.x) + b * (K.y * L.y) + c * (K.z * L.z) + 3. * (ab * (K.x * L.y) + ac * (K.x * L.z) + ba * (K.y * L.x) + bc * (K.y * L.z) + ca * (K.z * L.x) + cb * (K.z * L.y)) + 6. * m * (L.x * L.y * L.z);
}
vec4 st(vec2 p) { return texture(uStoy, p); }
// Hvordan stoffet ser ut inni: rgb = hva som slipper gjennom, a = hvor lyst det er forfra
vec4 stoff(int s, vec2 p) {
  if (s < 2) return vec4(1.);
  if (s == 2) { vec2 q = vec2(p.x + p.y, p.x - p.y) * .7071; float v = q.x / .0042, w = fwidth(v), l = .5 + .5 * cos(6.2832 * v), g = 1. - .16 * mix(l * l, .4, clamp(w * 1.6 - .3, 0., 1.)); return vec4(vec3(g) * (.97 + .06 * st(q * vec2(3., 40.)).g), g * 1.05); }
  if (s == 3) { vec2 q = vec2(dot(p, uRot.zw), dot(p, vec2(-uRot.w, uRot.z)));
    float v = q.y / .0085 + 3.4 * (st(q * vec2(.55, 2.2)).r - .5) + 1.1 * (st(q * vec2(2.2, 9.) + .37).r - .5), w = fwidth(v), f = fract(v), r = smoothstep(.05, .82, f) * (1. - smoothstep(.86, 1., f)); r = mix(r * r, .3, smoothstep(.25, .9, w));
    float fib = .62 * st(vec2(q.x * 5., q.y * 95.)).g + .38 * st(vec2(q.x * 14., q.y * 310.)).g + .6 * st(vec2(q.x * 2. + .3, q.y * 38.)).r - .3; vec3 c = mix(vec3(1.07, 1.03, .96), vec3(.74, .55, .36), r * .85) * (.86 + .28 * fib); return vec4(c, dot(c, vec3(.4, .4, .2))); }
  if (s == 4) { vec2 v = p + .010 * (st(p * 6.).rr - .5); vec4 a = st(v * 4.6), b = st(p * 13. + .4), d = st(v * 9. + .2); float sten = ned(.44, .50, a.b) * step(.40, a.a), grus = ned(.38, .46, d.b) * step(.5, d.a), g = .92 + .30 * (st(p * 2.4).r - .5) + .34 * (st(p * 17.).g - .5); g = mix(g, .66 + .62 * fract(d.a * 7.), grus * .34); g = mix(g, .60 + .66 * fract(a.a * 5.) + .1 * (b.g - .5), sten * .42); g *= 1. - .10 * smoothstep(.40, .47, a.b) * ned(.48, .54, a.b) * step(.40, a.a); g *= 1. - .6 * ned(.10, .20, b.b) * step(.80, b.a); return vec4(vec3(g), g); }
  if (s == 5) { float g = .93 + .22 * (st(vec2(p.x * 1.3, p.y * 34.)).g - .5) + .12 * (st(vec2(p.x * .7, p.y * 11.)).r - .5); return vec4(vec3(g), g * 1.05); }
  if (s == 6) { float n = st(p * 1.7).r + .5 * (st(p * 5.3 + .2).r - .5), v = pow(clamp(1. - abs(2. * n - 1.), 0., 1.), 9.); vec4 b = st(p * 4.); float bo = ned(.22, .30, b.b) * step(.86, b.a), kant = bo * smoothstep(.12, .26, b.b); return vec4(vec3(.96, .985, 1.) * (1. - .16 * v - .2 * kant), .6 + .9 * v + 1.2 * kant); }
  if (s == 8) { vec4 k = st(p * 9.); float g = .90 + .16 * smoothstep(.10, .42, k.b) - .10 * k.a * step(.7, k.a); return vec4(vec3(g, g * .995, g * .985), 2.7 * g * g); } // kuler presset sammen, og hvitt også når filtrene er kryssede
  vec4 a = st(p * 3.6), b = st(p * 9.5 + .3); float smule = st(p * 6.).r - .5, pore = ned(.18, .34, a.b) * step(.55, a.a), li = ned(.14, .30, b.b) * step(.62, b.a), g = 1. + .5 * smule + .24 * (st(p * 23.).g - .5); g *= 1. - .62 * pore - .38 * li; g += .10 * smoothstep(.34, .42, a.b) * ned(.42, .52, a.b) * step(.55, a.a);
  return vec4(vec3(g, g * (.97 + .08 * smule), g * (.93 + .1 * smule)), g);
}
void main() {
  vec3 s = spenning(vL);
  float c2 = s.x - s.y, n2 = 2. * s.z, d = length(vec2(c2, n2)), m = .5 * (s.x + s.y), lysf = uLys.z, v = felt(skjerm()), styrke = uMal.w; vec3 c; bool lite = uVal.w > .5; int slag = int(uMat.z);
  if (uVal.y < .5) {
    float N = d * uMat.x * styrke, si = d > 0. ? (n2 * uRot.x + c2 * uRot.y) / d : 0.; vec3 pol = polariskop(N, si, fwidth(N));
    vec4 t = lite ? vec4(1.) : stoff(slag, vP * uMal.x); float graa = 1. - uMat.y, fylt = smoothstep(.12, .7, N); vec3 egen = mix(vec3(1.), uFarge, clamp(.10 + graa * 1.5, 0., .92));
    vec3 T = mix(vec3(1.), egen * t.rgb, mix(1., .42 + .1 * graa, fylt)); // der spenningen er stor, trer stoffet til side for fargene
    c = pol * T * mix(1., v, .8) * mix(vec3(1.), vec3(.985, .975, .955), lysf * (1. - uLys.w));
    c *= 1. - papir(vW) * .16 * uMat.y * lysf * (1. - fylt * .6);
    vec2 q = skjerm(); if (!lite) c += (uFarge * t.a * graa * .20 + vec3(.0050, .0061, .0070) * (.55 + .95 * smoothstep(-.25, .75, q.y - .35 * q.x) + 1.1 * ned(.0, .5, abs(q.y - q.x * .8 + .02) * 2.2)) + uFarge * uMat.y * t.a * uMer.z * vec3(.030, .036, .042) * (.7 + .6 * smoothstep(-.25, .75, q.y - .35 * q.x))) * (1. - lysf * .85); // litt lys forfra, så stoffet kan sees også når filtrene er kryssede
  } else if (uVal.y < 1.5) {
    float r = .5 * d, a = clamp((m + r) * uGrense.w * styrke, 0., 1.), b = clamp((r - m) * uGrense.w * styrke, 0., 1.), w = smoothstep(-.14, .14, (a - b) / (a + b + 1e-5)), qa = .5 + .5 * pow(a, ${KURVE}) * smoothstep(0., .04, a), qb = .5 - .5 * pow(b, ${KURVE}) * smoothstep(0., .04, b);
    c = mix(mix(tabell(2., qb), tabell(2., qa), w), mix(tabell(3., qb), tabell(3., qa), w), lysf); c = tilLin(c);
  } else {
    float r = .5 * d, a = m + r, b = m - r, u = uGrense.z > 0. ? sqrt(max(0., a * a - a * b + b * b)) * uGrense.z : b >= 0. ? a * uGrense.x : a <= 0. ? -b * uGrense.y : a * uGrense.x - b * uGrense.y; u = pow(clamp(u * styrke, 0., 1.), ${KURVE});
    c = tilLin(mix(tabell(4., u), tabell(5., u), lysf));
  }
  if (lite) { ut = vec4(sqrt(clamp(c, 0., 1.)), 1.); return; }
  if (uVal.y > .5 && slag > 1) c *= mix(1., stoff(slag, vP * uMal.x).a, .35);
  if (uMer.x > 0.) { c = mix(vec3(dot(c, LUM)), c, .55); c = mix(c * .12 + .003, c * .16 + vec3(.74, .72, .68), lysf); } ut = ferdig(c, 1.); // kraftlinjene skal være det tydeligste
}`],

  kant: [`${HODE}
layout(location = 0) in vec2 aP; layout(location = 1) in vec2 aM; layout(location = 2) in vec2 aNv; layout(location = 3) in float aS; layout(location = 4) in uint aI; ${VERT}
uniform vec4 uSk; uniform vec4 uKant; out float vD; out vec2 vNv; out vec2 vP; out vec2 vW;
void main() { float o = aS > 0. ? uKant.x : -1.; vec2 m = vec2(uPos.z * aM.x - uPos.w * aM.y, uPos.w * aM.x + uPos.z * aM.y); vP = aP; vD = o; vNv = vec2(uPos.z * aNv.x - uPos.w * aNv.y, uPos.w * aNv.x + uPos.z * aNv.y); vW = flytt(aP * uSk.xy + uSk.zw, aI) + m * o / uPx.x; gl_Position = klipp(vW); }`, `${HODE}
in float vD; in vec2 vNv; in vec2 vP; in vec2 vW; out vec4 ut; ${FELLES} uniform vec4 uKant; uniform vec3 uKf;
void main() {
  float d = vD, w = uKant.x, px = 1. / uPx.y, L = uLys.z, ute = clamp((d + .6) / max(px, .6), 0., 1.), ly = dot(normalize(vNv), vec2(-.555, .832)), lj = smoothstep(.08, .55, L);
  float strek = ute * (1. - smoothstep(.55, .55 + max(px, .75), d)), fas = smoothstep(.2, 1.2, d) * (1. - smoothstep(w - max(px, .8), w, d)), indre = fas * smoothstep(w - 2.2, w - .9, d); vec3 c; float a;
  if (uKant.y < .5) { // klar kant: tar opp lys fra siden
    vec3 lysk = uKf * (.17 + .62 * pow(max(ly, 0.), 1.6) + .26 * pow(max(-ly, 0.), 2.5)), mork = uKf * uKf * .085;
    c = mix(lysk, mork, lj) * strek; a = strek * mix(.92, .74, lj);
    float b = fas * mix(.10 + .16 * max(ly, 0.), .05 + .15 * max(-ly, 0.) , lj); vec3 bc = mix(uKf * (.35 + .5 * max(ly, 0.)), uKf * .12, lj); c = c + bc * b * (1. - a); a = a + b * (1. - a);
    b = uKant.z > 0. ? 0. : indre * mix(.30, .13, lj); c *= 1. - b; a = a + b * (1. - a);
    if (uKant.z > 0.) { b = uKant.z * (1. - smoothstep(0., w, d)) * ute; c = c * (1. - b) + b * uKf * mix(.05, .16, lj); a = a + b * (1. - a); } // stekt skorpe
  } else { // maskinert kant på metall
    c = uKf * (.20 + 1.35 * pow(max(ly, 0.), 1.4) + .16 * max(-ly, 0.)) * mix(.8, 1., lj) * strek; a = strek * .95;
    float b = fas * (.14 + .5 * abs(ly)); vec3 bc = ly > 0. ? uKf * (.5 + .7 * ly) : uKf * .04; c += bc * b * (1. - a); a += b * (1. - a); b = indre * .4; c *= 1. - b; a += b * (1. - a);
  }
  if (uLys.w > .5) c = mix(c, dot(c, LUM) * NA * 1.6, L); ut = vec4(tilSrgb(c / max(a, .001)) * a, a);
}`],

  fast: [`${HODE}
layout(location = 0) in vec2 aP; ${VERT} uniform vec4 uSk; out vec2 vP; out vec2 vW;
void main() { vP = aP * uSk.xy + uSk.zw; vW = flytt(vP, 0u); gl_Position = klipp(vW); }`, `${HODE}
in vec2 vP; in vec2 vW; out vec4 ut; ${FELLES} uniform sampler2D uGlo; uniform vec4 uPos; uniform int uSlag; uniform vec4 uA; uniform float uProf[33];
float g(float x, float s) { x /= s; return exp(-x * x); }
const vec3 MESSING = vec3(.90, .585, .205);
float studio(float x) { return .15 + .95 * g(x + .43, .15) + .30 * g(x + .15, .30) + .42 * g(x - .60, .085) + .10 * g(x - .3, .25); } // to lysflater i et mørkt rom
vec3 metall(vec3 f, float e) { return f * f * .10 + f * e * .74 + vec3(1., .93, .8) * pow(max(e - .72, 0.), 2.) * .9; }
vec3 grafitt(vec2 p) { float n = texture(uStoy, p * uMal.x * vec2(.8, 21.)).g - .5, m = texture(uStoy, p * uMal.x * vec2(.5, .7)).r - .5; return vec3(.0225, .0238, .0262) * (1. + .32 * n + .22 * m); }
float boks(vec2 p, vec2 a, vec2 b, float r) { vec2 h = (b - a) * .5, q = abs(p - (a + b) * .5) - h + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float dekk(float d) { float w = max(fwidth(d), 1e-6); return clamp(.5 - d / w, 0., 1.); }
void main() {
  if (uVal.w > .5) { ut = vec4(0., 0., 0., 1.); return; }
  vec3 c, glo = texture(uGlo, skjerm()).rgb; glo *= glo; float L = uLys.z, k = mix(.80, 1.05, L); vec2 p = vP;
  if (uSlag == ${FAST}) {
    c = grafitt(p) * mix(1., 1.25, L); float s = uA.x, h = (p.x + p.y) / (1.41421 * s), u = abs(fract(h - .5) - .5) * s * uPx.x * uPx.y, l = clamp(.5 * uPx.y + .5 - u * 1., 0., 1.); l *= mod(round(h), 2.) < .5 ? 1. : uA.y; c += vec3(.030, .031, .033) * l * .62; c += glo * .055;
  } else if (uSlag == ${LODD}) {
    float r = uA.x, q = clamp((p.y / r + 1.) * 16., 0., 31.999); int i = int(q); float b = mix(uProf[i], uProf[i + 1], fract(q)), x = clamp(p.x / max(b, 1e-6), -1., 1.), sk = clamp(mix(uProf[max(i - 1, 0)] - uProf[i + 1], uProf[i] - uProf[min(i + 2, 32)], fract(q)) / (r * .125), -1.6, 1.6);
    vec3 n = normalize(vec3(x, sk * sqrt(max(0., 1. - x * x)) * .8, sqrt(max(1. - x * x, .0004)))); vec2 v = vec2(uPos.z * n.x - uPos.w * n.y, uPos.w * n.x + uPos.z * n.y);
    float dr = texture(uStoy, vec2(p.x * uMal.x * .35, p.y * uMal.x * 26.)).g - .5, e = studio(v.x + v.y * .12 + dr * .035) + .30 * max(v.y, 0.) - .15 * max(-v.y, 0.); e *= 1. + dr * .30; e *= 1. - .62 * pow(abs(x), 7.);
    float rl = abs(p.y / r + .86), rm = abs(p.y / r - .1); e *= 1. - .55 * g(rl, .018) - .5 * g(rm, .014); e += .22 * g(p.y / r + .825, .014) + .2 * g(p.y / r - .067, .012); // dreide spor
    c = metall(MESSING, e) * k + glo * MESSING * .5 * (.35 + pow(abs(x), 3.));
  } else if (uSlag == ${KULE}) {
    vec2 q = p / uA.x; float rr = min(dot(q, q), .9999); vec3 n = vec3(uPos.z * q.x - uPos.w * q.y, uPos.w * q.x + uPos.z * q.y, sqrt(1. - rr)), R = vec3(2. * n.z * n.xy, 2. * n.z * n.z - 1.);
    float h = dot(n.xy, vec2(-.53, .85)), e = .13 + .46 * smoothstep(-.75, 1., h) + 1.15 * ned(.25, 1., length((n.xy - vec2(-.36, .46)) * mat2(.83, -.55, .55, .83) * vec2(3.1, 5.2))) + .42 * smoothstep(.60, .86, sqrt(rr)) * ned(.90, 1., sqrt(rr)) * smoothstep(.15, 1., -h); e *= 1. - .34 * g(h + .22, .26); e *= 1. - .45 * smoothstep(.84, 1., rr);
    c = metall(MESSING, e) * k + glo * MESSING * (.25 + .9 * rr * rr);
  } else if (uSlag == ${KASSE}) {
    vec2 q = p / uA.x; q.x *= uA.y; float n = texture(uStoy, p * uMal.x * vec2(.8, 21.)).g - .5, ny = .62 + .5 * smoothstep(-.2, .2, q.y); vec3 gul = vec3(1., .43, .022);
    vec3 plan = vec3(.036, .038, .042) * (1. + .3 * n) * (.75 + .5 * smoothstep(-.12, .1, q.y)); float rib = abs(fract(q.x / .0385) - .5); plan *= 1. - .34 * smoothstep(.36, .44, rib) + .30 * smoothstep(.30, .36, rib) * ned(.36, .42, rib);
    plan = mix(plan, gul * .72, dekk(boks(q, vec2(-.6, -.128), vec2(.262, -.108), .001))); plan = mix(plan, vec3(.012), dekk(boks(q, vec2(-.135, -.082), vec2(.135, .070), .014))); plan += vec3(.05, .046, .04) * dekk(abs(boks(q, vec2(-.135, -.082), vec2(.135, .070), .014)) - .0022);
    vec3 hytte = gul * (.50 + .42 * smoothstep(-.15, .2, q.y) + .30 * g(q.y - .012, .012)) * (1. + .05 * n); float vx = .456 - (q.y - .02) * .30, vin = max(boks(q, vec2(.328, .034), vec2(.49, .186), .014), (q.x - vx) * .957); hytte = mix(hytte, vec3(.02, .014, .006), dekk(vin - .008)); vec3 glass = mix(vec3(.035, .052, .062), vec3(.30, .36, .38), smoothstep(.0, .012, sin((q.x * 1.1 + q.y) * 34. + 1.2) - .72)); hytte = mix(hytte, glass, dekk(vin));
    hytte *= 1. - .75 * dekk(abs(boks(q, vec2(.318, -.12), vec2(.425, .2), .012)) - .0016); hytte = mix(hytte, vec3(.05, .036, .02), dekk(boks(q, vec2(.332, -.002), vec2(.360, .008), .004)));
    hytte = mix(hytte, vec3(1., .93, .72) * 1.05, dekk(boks(q, vec2(.476, -.062), vec2(.52, -.022), .008))); hytte = mix(hytte, vec3(.9, .16, .02), dekk(boks(q, vec2(.476, -.082), vec2(.52, -.070), .003)));
    c = q.x < .262 ? plan : q.x < .277 ? vec3(.006) : hytte; c = mix(c, vec3(.015, .0155, .017) * (1. + .3 * n), dekk(q.y + .134)); float hb = min(length(q - vec2(.32, -.1325)), length(q - vec2(-.32, -.1325))) - .172; c = mix(c, vec3(.0045), dekk(hb)); c = c * k * 1.02 + glo * .06;
  } else if (uSlag == ${HJUL}) {
    float r = length(p) / uA.x, a = atan(p.y, p.x), wa = atan(uPos.w * p.x + uPos.z * p.y, uPos.z * p.x - uPos.w * p.y), ly = cos(wa - 2.15), m = abs(fract(a / 6.28318 * 26.) - .5);
    c = vec3(.0125) * (1. + .5 * ly * smoothstep(.7, 1., r)) + vec3(.012) * g(r - .80, .025); c *= 1. - .6 * smoothstep(.22, .30, m) * smoothstep(.90, .93, r);
    vec3 fe = vec3(1., .43, .022) * (.62 + .30 * ly * smoothstep(.2, .56, r)); fe *= 1. - .6 * g(r - .46, .03); float hu = length(vec2(r * cos(mod(a, 1.2566) - .6283) - .33, r * sin(mod(a, 1.2566) - .6283))); fe = mix(fe, vec3(.02, .012, .004), ned(.055, .075, hu)); fe = mix(fe, metall(MESSING, .3 + .5 * ly), ned(.15, .17, r));
    c = mix(c, fe, ned(.575, .60, r)); c = mix(c, vec3(.004), g(r - .605, .018) * .9); c = c * k * 1.05 + glo * .05;
  } else if (uSlag == ${BLOKK}) {
    vec2 q = p / uA.xy * 2.; float n = texture(uStoy, p * uMal.x * vec2(.6, 24.)).g - .5; c = vec3(.30, .305, .315) * (.62 + .30 * q.y + .42 * g(q.x + .35, .5) + .24 * n) * .62; c *= 1. - .6 * smoothstep(.80, 1., abs(q.x)); float st = dekk(abs(p.y + uA.y * .30) - uA.y * .055); c = mix(c, vec3(1., .43, .022) * .8 * (.75 + .3 * g(q.x + .35, .5)), st); c = c * k + glo * .22;
  } else if (uSlag == ${MAGNET}) { // rød halvdel mot nord, børstet nikkel mot sør
    vec2 q = p / uA.x; float d = length(q), ly = dot(vec2(uPos.z * q.x - uPos.w * q.y, uPos.w * q.x + uPos.z * q.y) / max(d, 1e-4), vec2(-.555, .832)), n = texture(uStoy, vec2(atan(q.y, q.x) * .16, d * 2.)).g - .5, e = .42 + .20 * dot(q, vec2(-.3, .5)) + .16 * n;
    c = mix(vec3(.52, .56, .60) * (e + .18), vec3(.80, .045, .022) * (e + .20), dekk(-q.x)); c = mix(c, vec3(.02), dekk(abs(q.x) - .012) * .8); c += vec3(.30, .30, .32) * max(ly, 0.) * smoothstep(.84, .95, d); c *= 1. - .5 * max(-ly, 0.) * smoothstep(.80, .97, d);
    vec2 o = vec2(-q.y, q.x - .50); float nn = max(min(abs(abs(o.x) - .135) - .042, abs(dot(o, normalize(vec2(.40, .27)))) - .038), max(abs(o.x) - .177, abs(o.y) - .20)); c = mix(c, vec3(.95, .90, .84), dekk(nn)); // bokstavene står rett når nord peker opp
    o = vec2(-q.y, q.x + .50); vec2 h = o - vec2(0., .092), b = o + vec2(0., .092); float ss = min(max(abs(length(h) - .104) - .036, min(h.x, -h.y)), max(abs(length(b) - .104) - .036, min(-b.x, b.y))); c = mix(c, vec3(.05, .055, .06), dekk(ss)); c = c * k + glo * .16;
  } else if (uSlag == ${EGG}) { // et eggeskall er ikke gjennomsiktig, så her får du ingen farger
    vec2 q = p / uA.x, w = vec2(uPos.z * q.x - uPos.w * q.y, uPos.w * q.x + uPos.z * q.y); float z = sqrt(max(.04, 1. - dot(q * vec2(1.28, 1.), q * vec2(1.28, 1.)))), ly = dot(normalize(vec3(w * vec2(1.28, 1.), z)), normalize(vec3(-.42, .62, .66))), n = texture(uStoy, p * uMal.x * 3.).b; c = vec3(.86, .60, .38) * (.16 + .78 * max(ly, 0.)) + vec3(1., .94, .86) * .22 * pow(max(ly, 0.), 9.); c *= 1. - .16 * ned(.02, .09, n); c = c * mix(.92, 1.15, L) + glo * .1;
  } else if (uSlag == ${LEKE}) { // malt tre
    float n = texture(uStoy, p * uMal.x * .8).g - .5; c = uA.yzw * (.50 + .10 * n) * mix(1., 1.35, L) * (.8 + .25 * k) + glo * .08;
  } else if (uSlag == ${BALLONG}) { // tynt, farget gummi med lyset bak
    vec2 q = p / uA.x, w = vec2(uPos.z * q.x - uPos.w * q.y, uPos.w * q.x + uPos.z * q.y); float rr = min(dot(q, q), .9999), z = sqrt(1. - rr); vec3 f = vec3(uA.y, uA.z, uA.w); float tykk = 1. / max(z, .16); vec3 gj = pow(f, vec3(.42 * tykk + .30));
    c = gj * mix(.50, .92, L) * (.72 + .28 * w.y) + f * .16 * (1. - z); c += vec3(1., .96, .9) * .62 * ned(.05, 1., length((w - vec2(-.38, .46)) * mat2(.80, -.60, .60, .80) * vec2(3.4, 6.2))); c += gj * .30 * smoothstep(.72, .98, sqrt(rr)) * max(0., dot(w, vec2(.5, -.85))); ut = ferdig(uLys.w > .5 ? mix(c, dot(c, LUM) * NA * 2.2, .25 + .65 * L) : c, mix(.74, .97, smoothstep(.55, 1., rr))); return;
  } else { float x = clamp(vP.x / uA.x, -1., 1.); float e = studio(uPos.z * x) * (1. - .5 * pow(abs(x), 6.)); c = vec3(.62, .64, .67) * (.05 + .72 * e) * k; c *= 1. - .35 * ned(0., 1.5, (vP.y - uA.y) * uPx.x / 9.); c += glo * .2; }
  if (uLys.w > .5) c = mix(c, dot(c, LUM) * NA * 2.2, .25 + .65 * L); ut = ferdig(c, 1.);
}`],

  slor: [`${HODE} out vec2 vQ; void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vQ = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`, `${HODE}
in vec2 vQ; out vec4 ut; uniform sampler2D uGlo; uniform vec2 uRet;
void main() { ut = texture(uGlo, vQ) * .2270 + (texture(uGlo, vQ + uRet * 1.3846) + texture(uGlo, vQ - uRet * 1.3846)) * .3162 + (texture(uGlo, vQ + uRet * 3.2308) + texture(uGlo, vQ - uRet * 3.2308)) * .0703; }`],

  merke: [`${HODE}
layout(location = 0) in vec4 aA; layout(location = 1) in vec4 aB; layout(location = 2) in vec4 aC; out vec2 vQ; flat out vec4 vA; flat out vec4 vB; flat out vec4 vC;
void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1., h = aA.zw; vQ = q * h; vA = aA; vB = aB; vC = aC; vec2 r = vec2(aB.x * vQ.x - aB.y * vQ.y, aB.y * vQ.x + aB.x * vQ.y); gl_Position = vec4((aA.xy - uSyn.xy) * uSyn.zw + r * 2. / uPx.zw, 0., 1.); }`, `${HODE}
in vec2 vQ; flat in vec4 vA; flat in vec4 vB; flat in vec4 vC; out vec4 ut; ${FELLES}
const vec3 ME = vec3(.90, .585, .205);
float dk(float d) { return clamp(.5 - d * uPx.y, 0., 1.); }
float rb(vec2 p, vec2 h, float r) { vec2 q = abs(p) - h + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
vec2 vri(vec2 p) { return vec2(vB.x * p.x - vB.y * p.y, vB.y * p.x + vB.x * p.y); }
void lag(inout vec4 u, vec3 c, float a) { u = vec4(c * a + u.rgb * (1. - a), a + u.a * (1. - a)); }
// Et skruehode av messing med spor
void skrue(inout vec4 u, vec2 p, float r, float sp) {
  float d = length(p); vec2 w = vri(p) / r; float ly = dot(w, vec2(-.555, .832)); vec3 c = ME * (.40 + .36 * ly) + vec3(1., .86, .6) * .55 * ned(.0, .55, length(w - vec2(-.34, .46))); c *= 1. - .45 * smoothstep(.72, .84, d / r) * ned(.9, 1., d / r); c += ME * .35 * max(ly, 0.) * smoothstep(.84, .95, d / r);
  float s = rb(p, vec2(r * .74, r * sp), r * .05); c = mix(c, vec3(.030, .016, .005), dk(s)); vec2 w2 = p - vec2(vB.y, vB.x) * -r * .13; c += ME * .5 * dk(rb(w2, vec2(r * .72, r * .045), 0.)) * (1. - dk(s)); lag(u, c * mix(.9, 1.05, uLys.z), dk(d - r));
}
void main() {
  int t = int(vB.z); vec4 u = vec4(0.); vec2 p = vQ; float L = uLys.z;
  if (t == 1) { float r = vA.z * .72, d = length(p); lag(u, vec3(0.), .55 * (1. - smoothstep(r * .8, r * 1.38, length(p)))); lag(u, vec3(.030, .031, .034) + vec3(.10) * ned(0., 1.6, abs(d - r)) * max(0., dot(normalize(vri(p) + 1e-5), vec2(-.555, .832))), dk(d - r)); skrue(u, p, r * .76, .105); }
  else if (t == 2) { vec2 h = vA.zw * .80; float d = rb(p, h, h.x * .16), n = texture(uStoy, p / 256. * vec2(.4, 5.) + .3).g - .5; vec2 no = vri(abs(p.x) > abs(p.y) ? vec2(sign(p.x), 0.) : vec2(0., sign(p.y))); float ly = dot(no, vec2(-.555, .832)); lag(u, vec3(0.), .5 * (1. - smoothstep(-h.x * .1, h.x * .24, d))); vec3 c = vec3(.042, .044, .048) * (1. + .5 * n + .25 * vri(p / h.x).y); c += (ly > 0. ? .16 * ly : .0) * smoothstep(-1.9, -.5, d); c *= 1. - .5 * smoothstep(-3.4, -2.4, d) * ned(-2.2, -1.4, d); lag(u, c, dk(d)); vec2 q = abs(p) - h * .60; skrue(u, q * vec2(sign(p.x), sign(p.y)), h.x * .20, .14); }
  else if (t == 3) { float r = length(p), R = vA.z, f = vB.w; lag(u, vec3(.02, .012, .004), vC.a * .42 * ned(2., R * .5, r)); for (int i = 0; i < 2; i++) { float q = fract(f + float(i) * .5), d = abs(r - R * (.20 + .72 * q)), a = pow(1. - q, .8) * smoothstep(0., .16, q) * vC.a; lag(u, vec3(.02, .012, .004), a * .55 * ned(.9, 2.7, d)); lag(u, vC.rgb, a * ned(.6, 1.5, d)); } lag(u, vC.rgb, vC.a * dk(r - 4.6)); lag(u, vec3(1., .98, .93), vC.a * dk(r - 2.5)); }
  else if (t == 4) { float s = vB.w; vec2 q = p / vA.zw; float d = max(max(-q.y - .72, q.y * .55 + abs(q.x + s * .35) * .92 - .52), abs(q.x) - .92); lag(u, vC.rgb * (1.15 - .35 * q.y), vC.a * clamp(.5 - d * min(vA.z, vA.w) * uPx.y, 0., 1.)); }
  else if (t == 5) { vec2 h = vA.zw - 5.; float d = rb(p, h, 4.5); lag(u, vec3(0.), .42 * (1. - smoothstep(-2., 5., d - 0.))); lag(u, vec3(.0085, .0082, .0078), dk(d)); lag(u, vec3(.42, .43, .45) * (.35 + .65 * smoothstep(-h.y, h.y, p.y)), dk(abs(d + .8) - .55)); }
  else if (t == 6) { float R = vA.z * .70, d = length(p); lag(u, vec3(0.), .4 * (1. - smoothstep(R * .8, R * 1.4, d))); float ly = dot(normalize(p + 1e-5), vec2(-.555, .832)), q = (d - R * .68) / (R * .32); lag(u, ME * (.36 + .5 * ly * q + .35 * max(0., 1. - q * q)) , dk(abs(d - R * .68) - R * .32)); lag(u, vec3(.01), dk(d - R * .36)); }
  else if (t == 8) { // motor: et mørkt hus med en gul pil som går rundt den veien den drar
    float R = vA.z * .80, d = length(p), dir = vB.w, th = atan(p.y * dir, p.x), a = mod(th + 6.2832, 6.2832); lag(u, vec3(0.), .55 * (1. - smoothstep(R * .85, R * 1.25, d))); vec2 w = vri(p) / R; float ly = dot(normalize(w + 1e-5), vec2(-.555, .832)); vec3 c = vec3(.050, .052, .057) * (1. + .6 * dot(w, vec2(-.3, .7))); c += vec3(.30) * max(ly, 0.) * smoothstep(-2.4, -.6, d - R); c *= 1. - .6 * step(.965, cos(6. * th)) * smoothstep(R * .86, R * .90, d); lag(u, c, dk(d - R));
    float hode = 4.75, q = clamp((hode - a) / .62, 0., 1.), br = R * (a > hode - .62 ? .24 * q : .085), i = step(.5, a) * step(a, hode); lag(u, mix(vec3(1., .445, .012), vec3(.62, .28, .0), L * .5), i * dk(abs(d - R * .70) - br)); skrue(u, p, R * .40, .13); }
  else { float d = length(p), R = vA.z; lag(u, vC.rgb, vC.a * ned(.35, 1.3, abs(d - R * .72))); lag(u, vC.rgb, vC.a * dk(d - 2.6)); lag(u, vC.rgb, vC.a * .13 * dk(d - R * .72)); }
  if (u.a < .002) discard; vec3 c = u.rgb / u.a; if (uLys.w > .5) c = mix(c, dot(c, LUM) * NA * 2., L * .8); ut = vec4(tilSrgb(c) * u.a, u.a);
}`],

  strek: [`${HODE}
layout(location = 0) in vec4 aA; layout(location = 1) in vec4 aC; layout(location = 2) in vec2 aB; out vec4 vA; out vec4 vC; flat out vec2 vB;
void main() { vA = aA; vC = aC; vB = aB; gl_Position = vec4((aA.xy - uSyn.xy) * uSyn.zw, 0., 1.); }`, `${HODE}
in vec4 vA; in vec4 vC; flat in vec2 vB; out vec4 ut; ${FELLES}
void main() {
  float v = vA.w, s = vA.z, h = vB.y; int t = int(vB.x);
  if (t == 0) { // tau: tre tvunne tråder
    float y = v * h, H = h - 1.2, x = y / H, kant = clamp((H - abs(y)) * uPx.y + .5, 0., 1.), sk = .34 * ned(H * .7, h, abs(y)); if (abs(x) > 1.) { ut = vec4(0., 0., 0., sk); return; } float per = H * 1.9, f = fract((s + asin(clamp(x, -.98, .98)) * H * .62) / per), b = sqrt(max(0., 1. - pow(2. * f - 1., 2.))), fib = texture(uStoy, vec2((s * .35 + y * .6) / 64., (y - s * .5) / 24.)).g - .5;
    vec3 c = vC.rgb * (.30 + .80 * b) * (.42 + .58 * sqrt(max(0., 1. - x * x)) - .22 * x) * (1. + .35 * fib); c *= mix(.85, 1.05, uLys.z); ut = vec4(tilSrgb(c) * kant, max(kant, sk)); return; }
  if (t == 1) { float a = exp(-v * v * 7.) * .85, k = ned(.6 / h, 1.9 / h, abs(v)); vec3 c = mix(vC.rgb, vec3(1., .97, .9), k); a = max(a * a * .8, k) * vC.a; ut = vec4(tilSrgb(c) * a, a * mix(.25, 1., uLys.z)); return; } // sprekken lyser
  if (t == 4) { float x = v * h / (h - .8), k = clamp((h - .8 - abs(v) * h) * uPx.y + .5, 0., 1.); vec3 c = vC.rgb * (.20 + .85 * sqrt(max(0., 1. - x * x))) + vec3(1., .97, .92) * .55 * vC.a * ned(.0, .42, abs(x + .36)); ut = vec4(tilSrgb(c) * k, k); return; } // fjærtråd av stål
  float a = vC.a * clamp((h - .5 - abs(v) * h) * uPx.y + .5, 0., 1.); if (t == 3) a *= step(.42, fract(s / 9.)); ut = vec4(tilSrgb(vC.rgb) * a, a);
}`],

  tekst: [`${HODE}
layout(location = 0) in vec4 aA; layout(location = 1) in vec4 aC; layout(location = 2) in vec4 aB; out vec2 vQ; out vec4 vC; flat out vec4 vB;
void main() { vQ = aA.zw; vC = aC; vB = aB; gl_Position = vec4((aA.xy - uSyn.xy) * uSyn.zw, 0., 1.); }`, `${HODE}
in vec2 vQ; in vec4 vC; flat in vec4 vB; out vec4 ut; ${FELLES} uniform sampler2D uTegn;
void main() { float m = texture(uTegn, vQ, -.5).r; if (vB.w < .5) { ut = vec4(tilSrgb(vC.rgb) * vC.a * m, vC.a * m); return; }
  float l = texture(uTegn, vQ + vB.xy, -.5).r, h = texture(uTegn, vQ - vB.xy, -.5).r, kant = clamp(l - m, 0., 1.), dyp = clamp(m - h, 0., 1.); // gravert: skygge øverst i sporet, lys på kanten under
  float a = m * .93; vec3 c = mix(vec3(.060, .030, .007), vec3(.018, .008, .002), dyp); c = c * a; float b = kant * .85; c = c * (1. - b) + vec3(1., .82, .50) * b; a = a + b * (1. - a); if (uLys.w > .5) c = mix(c, dot(c, LUM) * NA, uLys.z); ut = vec4(tilSrgb(c / max(a, .001)) * a, a); }`],
};

// ---------- former ----------
// Kantstripa: en smal fas langs randen med gjæring i hjørnene. seg = [ax, ay, a, bx, by, b] med stoffet til venstre.
function kantstripe(seg) {
  const fra = new Map(), til = new Map(), D = seg.map(s => { const dx = s[3] - s[0], dy = s[4] - s[1], l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; }); seg.forEach((s, i) => { fra.set(s[2], i); til.set(s[5], i); });
  const V = new ArrayBuffer(seg.length * 4 * 32), F = new Float32Array(V), U = new Uint32Array(V), I = new Uint32Array(seg.length * 6);
  const hj = (d1, d2) => { const q = d1[0] * d2[0] + d1[1] * d2[1], s = 1 / Math.max(.34, 1 + q); return [-(d1[1] + d2[1]) * s, (d1[0] + d2[0]) * s, q]; };
  seg.forEach((s, i) => {
    const d = D[i], p = til.has(s[2]) ? D[til.get(s[2])] : d, n = fra.has(s[5]) ? D[fra.get(s[5])] : d, a = hj(p, d), b = hj(d, n), no = (m, o) => { if (m[2] < .85) return [d[1], -d[0]]; const x = d[1] + o[1], y = -d[0] - o[0], l = Math.hypot(x, y) || 1; return [x / l, y / l]; }, na = no(a, p), nb = no(b, n);
    [[s[0], s[1], s[2], a, na, -1], [s[0], s[1], s[2], a, na, 1], [s[3], s[4], s[5], b, nb, -1], [s[3], s[4], s[5], b, nb, 1]].forEach((q, k) => { const o = (i * 4 + k) * 8; F.set([q[0], q[1], q[3][0], q[3][1], q[4][0], q[4][1], q[5]], o); U[o + 7] = q[2]; });
    I.set([0, 1, 2, 2, 1, 3].map(k => i * 4 + k), i * 6);
  }); return { V, I };
}
// Retningen formen er lengst i: årene i treverket følger den
// Halve bredden av en form i 33 høyder, så et lodd kan lyssettes som noe dreid
function profil(ring, r) { const o = new Float32Array(33); for (let i = 0; i < 33; i++) { const y = klem((i / 16 - 1) * r, -r * .998, r * .998); let m = 0; for (let j = 0, k = ring.length - 1; j < ring.length; k = j++) { const a = ring[j], b = ring[k]; if ((a[1] > y) !== (b[1] > y)) m = Math.max(m, Math.abs(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]))); } o[i] = m || r * .1; } return o; }

// Støy som kan legges inntil seg selv: jevn støy, korn, avstand til nærmeste celle, tall per celle
function stoy() {
  let f = 7; const rnd = () => ((f = Math.imul(f ^ (f >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296, n = 256, d = new Uint8Array(n * n * 4), G = [8, 16, 32, 64].map(p => [p, Float32Array.from({ length: p * p }, rnd)]), C = 22, P = Array.from({ length: C * C }, () => [rnd(), rnd(), rnd()]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let v = 0, a = .5; for (const [p, g] of G) { const u = x / n * p, w = y / n * p, i = Math.floor(u), j = Math.floor(w), s = t => t * t * (3 - 2 * t), fu = s(u - i), fw = s(w - j), i1 = (i + 1) % p, j1 = (j + 1) % p; v += a * ((g[i + j * p] * (1 - fu) + g[i1 + j * p] * fu) * (1 - fw) + (g[i + j1 * p] * (1 - fu) + g[i1 + j1 * p] * fu) * fw); a *= .5; }
    const u = x / n * C, w = y / n * C, i = Math.floor(u), j = Math.floor(w); let b = 9, id = 0; for (let q = -1; q < 2; q++) for (let r = -1; r < 2; r++) { const c = P[(i + r + C) % C + ((j + q + C) % C) * C], e = Math.hypot(i + r + c[0] - u, j + q + c[1] - w); if (e < b) { b = e; id = c[2]; } }
    const o = (x + y * n) * 4; d[o] = klem((v / .9375 - .5) * 1.7 + .5, 0, 1) * 255; d[o + 1] = rnd() * 255; d[o + 2] = Math.min(1, b) * 255; d[o + 3] = id * 255;
  } return d;
}

export class Render {
  constructor(canvas) {
    this.canvas = canvas; const gl = this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('Nettleseren mangler WebGL2, som trengs for å vise spenningene. Prøv en nyere nettleser, eller slå på maskinvareakselerasjon.');
    this.glimt = []; this.bilde = 0; this.tapt = false;
    this._tap = e => { e.preventDefault(); this.tapt = true; }; this._igjen = () => { this.tapt = false; this._bygg(); };
    canvas.addEventListener('webglcontextlost', this._tap); canvas.addEventListener('webglcontextrestored', this._igjen); this._bygg();
    this._font = () => { this._tegn = null; }; globalThis.document?.fonts?.addEventListener?.('loadingdone', this._font);
  }

  // ---------- oppsett (kjøres på nytt hvis skjermkortet mister alt) ----------
  _bygg() {
    const gl = this.gl; this.former = new WeakMap(); this.tall = new WeakMap(); this.alle = new Set(); this._tegn = this.tegnT = null; this.maal = null; this.P = {};
    const lag = {}; for (const n in PROG) { const p = gl.createProgram(), s = PROG[n].map((k, i) => { const h = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(h, k); gl.compileShader(h); gl.attachShader(p, h); return h; }); lag[n] = [p, s]; } for (const n in lag) gl.linkProgram(lag[n][0]);
    for (const n in lag) { // sjekk til slutt, så nettleseren kan bygge alle samtidig
      const [p, s] = lag[n]; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { if (gl.isContextLost()) { this.tapt = true; return; } throw new Error(`Tegneprogrammet «${n}» kunne ikke bygges: ${s.map(h => gl.getShaderInfoLog(h)).join(' ')} ${gl.getProgramInfoLog(p)}`); } s.forEach(h => gl.deleteShader(h));
      const u = {}; for (let i = 0, m = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < m; i++) { const a = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[a] = gl.getUniformLocation(p, a); } this.P[n] = { p, u }; gl.useProgram(p); const b = gl.getUniformBlockIndex(p, 'Ramme'); if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, b, 0);
      for (const [k, i] of [['uLut', 0], ['uStoy', 1], ['uS', 2], ['uU', 3], ['uGlo', 4], ['uTegn', 5]]) if (u[k]) gl.uniform1i(u[k], i);
    }
    this.ubo = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, this.ubo); gl.bufferData(gl.UNIFORM_BUFFER, 96, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, this.ubo); this.ramme = new Float32Array(24);
    this.lut = this._tex(0, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, PROVER, RADER, 0, gl.RGBA, gl.FLOAT, this._lutData ||= tabell());
    this.stoy = this._tex(1, gl.LINEAR, gl.REPEAT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, this._stoyData ||= stoy()); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    this.tom = gl.createVertexArray(); this.dyn = {};
    const dyn = (n, a, storrelse, inst) => { const vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); let o = 0; a.forEach((k, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, gl.FLOAT, false, storrelse * 4, o * 4); if (inst) gl.vertexAttribDivisor(i, 1); o += k; }); this.dyn[n] = { vao, b, s: storrelse, d: new Float32Array(1024), n: 0, cap: 0 }; };
    dyn('merke', [4, 4, 4], 12, true); dyn('strek', [4, 4, 2], 10); dyn('tekst', [4, 4, 4], 12); gl.bindVertexArray(null);
    this.firkant = this._form([[[-1, 0], [1, 0], [1, 1], [-1, 1]]]); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  }
  _tex(enhet, filter, wrap) { const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + enhet); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap || gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap || gl.CLAMP_TO_EDGE); return t; }
  _vao(V, I, attr, steg) {
    const gl = this.gl, vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(), kort = V.byteLength / steg < 65536; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, V, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, kort ? Uint16Array.from(I) : I, gl.STATIC_DRAW);
    for (const [l, n, type, o] of attr) { gl.enableVertexAttribArray(l); if (type === gl.FLOAT) gl.vertexAttribPointer(l, n, type, false, steg, o); else gl.vertexAttribIPointer(l, n, type, steg, o); } gl.bindVertexArray(null); return { vao, vb, ib, n: I.length, t: kort ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT };
  }
  _kant(seg) { const gl = this.gl, { V, I } = kantstripe(seg); return this._vao(V, I, [[0, 2, gl.FLOAT, 0], [1, 2, gl.FLOAT, 8], [2, 2, gl.FLOAT, 16], [3, 1, gl.FLOAT, 24], [4, 1, gl.UNSIGNED_INT, 28]], 32); }
  _husk(nokkel, f) { f.sist = this.bilde; f.nokkel = new WeakRef(nokkel); this.former.set(nokkel, f); this.alle.add(f); return f; }
  // Formen til en del: fire små trekanter per element. Hvert punkt vet hvilke seks tall fargen skal regnes av.
  _delform(fem) {
    const f = this.former.get(fem); if (f) { f.sist = this.bilde; return f; } const gl = this.gl, { ne, el, x, y, edges } = fem, G = glatting(fem), V = new ArrayBuffer(ne * 6 * 36), F = new Float32Array(V), H = new Uint16Array(V), I = new Uint32Array(ne * 12), MONSTER = [0, 3, 5, 3, 1, 4, 5, 4, 2, 3, 4, 5];
    for (let e = 0; e < ne; e++) { const a = el[e * 6], b = el[e * 6 + 1], c = el[e * 6 + 2]; for (let k = 0; k < 6; k++) { const v = e * 6 + k, o = v * 9, i = el[v]; F[o] = x[i]; F[o + 1] = y[i]; H.set([i, k, G.nr[a], G.nr[b], G.nr[c]], o * 2 + 4); F.set([x[b] - x[a], y[b] - y[a], x[c] - x[a], y[c] - y[a]], o + 5); } for (let k = 0; k < 12; k++) I[e * 12 + k] = e * 6 + MONSTER[k]; }
    const seg = []; let O = 0, R = 0, A = fem.area || 0; for (let i = 0; i < edges.length; i += 3) { const [a, m, b] = [edges[i], edges[i + 1], edges[i + 2]]; seg.push([x[a], y[a], a, x[m], y[m], m], [x[m], y[m], m, x[b], y[b], b]); O += Math.hypot(x[a] - x[b], y[a] - y[b]); } for (let i = 0; i < x.length; i++) R = Math.max(R, Math.hypot(x[i], y[i]));
    return this._husk(fem, { G, fyll: this._vao(V, I, [[0, 2, gl.FLOAT, 0], [1, 2, gl.UNSIGNED_SHORT, 8], [2, 3, gl.UNSIGNED_SHORT, 12], [3, 4, gl.FLOAT, 20]], 36), kant: this._kant(seg), R, tykk: 2 * A / O || R * .2, aare: lengderetning(x, y, fem.m1) });
  }
  // Formen til alt annet: [ytterring, hull …]
  _form(flate) {
    const f = this.former.get(flate); if (f) { f.sist = this.bilde; return f; } const gl = this.gl, P = flate.flat(), hull = [], seg = []; let k = 0, R = 0, O = 0, A = 0;
    flate.forEach((r, i) => { if (i) hull.push(k); r.forEach((p, j) => { const n = r[(j + 1) % r.length]; seg.push([p[0], p[1], k + j, n[0], n[1], k + (j + 1) % r.length]); O += Math.hypot(n[0] - p[0], n[1] - p[1]); A += (p[0] * n[1] - n[0] * p[1]) / 2; R = Math.max(R, Math.hypot(p[0], p[1])); }); k += r.length; });
    return this._husk(flate, { fyll: this._vao(new Float32Array(P.flat()).buffer, Uint32Array.from(earcut(P.flat(), hull)), [[0, 2, gl.FLOAT, 0]], 8), kant: this._kant(seg), R, tykk: 2 * Math.abs(A) / O });
  }
  _slett(f) { const gl = this.gl; for (const g of [f.fyll, f.kant]) if (g) { gl.deleteVertexArray(g.vao); gl.deleteBuffer(g.vb); gl.deleteBuffer(g.ib); } if (f.s) { gl.deleteTexture(f.s); gl.deleteTexture(f.u); } this.alle.delete(f); const n = f.nokkel?.deref(); if (n) (f.s ? this.tall : this.former).delete(n); }
  // Spenning og bøyning per punkt, lastet opp bare når de er nye
  _tall(t) {
    const gl = this.gl, G = this.former.get(t.fem).G, n = t.fem.n, N = G.n * 3; let q = this.tall.get(t);
    if (!q || q.n !== n || q.N !== N) { if (q) this._slett(q); q = { n, N, rev: null, s: this._tex(2, gl.NEAREST), u: this._tex(3, gl.NEAREST), nokkel: new WeakRef(t) }; gl.activeTexture(gl.TEXTURE2); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGB32F, RUTE, Math.ceil(N / RUTE)); gl.activeTexture(gl.TEXTURE3); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG32F, RUTE, Math.ceil(n / RUTE)); this.tall.set(t, q); this.alle.add(q); } q.sist = this.bilde;
    if ((q.rev !== t.rev || q.a !== t.s) && (q.rev === null || performance.now() < this._frist)) { q.rev = t.rev; q.a = t.s; for (const [e, tex, d, k, f, m] of [[2, q.s, glatt(G, t.s), 3, gl.RGB, N], [3, q.u, t.u, 2, gl.RG, n]]) { const hele = Math.floor(m / RUTE), rest = m - hele * RUTE; gl.activeTexture(gl.TEXTURE0 + e); gl.bindTexture(gl.TEXTURE_2D, tex); if (hele) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, RUTE, hele, f, gl.FLOAT, d, 0); if (rest) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, hele, rest, 1, f, gl.FLOAT, d, hele * RUTE * k); } }
    return q;
  }
  _maal(b, h) { // de små bildene til skinn og skygger
    const gl = this.gl, B = Math.max(2, Math.ceil(b / LAV)), H = Math.max(2, Math.ceil(h / LAV)); if (this.maal?.B === B && this.maal.H === H) return this.maal; if (this.maal) for (const m of this.maal.m) { gl.deleteTexture(m.t); gl.deleteFramebuffer(m.f); }
    const ny = (x, y) => { const t = this._tex(4, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, x, y, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, x, y }; }, x = Math.max(2, Math.ceil(b / LAV2)), y = Math.max(2, Math.ceil(h / LAV2)); this.maal = { B, H, m: [ny(B, H), ny(x, y), ny(x, y)] }; gl.bindFramebuffer(gl.FRAMEBUFFER, null); return this.maal;
  }
  // Alle tegn som trengs i ett bilde. Martian Mono er like bred for alle tegn, så teksten kan settes sammen her.
  _tegnsett() {
    if (this._tegn) return this._tegn; const gl = this.gl, S = 84, c = document.createElement('canvas'), x = c.getContext('2d'), font = `640 ${S}px "Martian Mono", ui-monospace, "DejaVu Sans Mono", monospace`; try { document.fonts?.load(font, '0'); } catch { /* bruker reservefonten */ } x.font = font; const adv = x.measureText('0').width, cw = Math.ceil(adv) + 12, ch = Math.ceil(S * 1.3); c.width = cw * TEGN.length; c.height = ch; x.font = font; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff'; [...TEGN].forEach((t, i) => x.fillText(t, i * cw + 6, S * 1.02));
    this.tegnT ? (gl.activeTexture(gl.TEXTURE5), gl.bindTexture(gl.TEXTURE_2D, this.tegnT)) : (this.tegnT = this._tex(5, gl.LINEAR)); const d = x.getImageData(0, 0, c.width, ch).data, a = new Uint8Array(c.width * ch); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3]; gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, c.width, ch, 0, gl.RED, gl.UNSIGNED_BYTE, a); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return this._tegn = { adv: adv / S, cw: cw / S, ch: ch / S, b: c.width, h: ch, S, n: TEGN.length };
  }

  // ---------- samling av små ting i felles buffere ----------
  _legg(n, a) { const d = this.dyn[n]; if ((d.n + 1) * d.s > d.d.length) { const q = new Float32Array(d.d.length * 2); q.set(d.d); d.d = q; } d.d.set(a, d.n++ * d.s); }
  _merke(x, y, hx, hy, a, type, fr = [1, 1, 1, 1], p = 0) { this._legg('merke', [x, y, hx, hy, Math.cos(a), Math.sin(a), type, p, fr[0], fr[1], fr[2], fr[3] ?? 1]); }
  // En strek gjennom punktene: h er halve bredden i css-piksler
  _strek(p, h, type, fr, k) {
    let L = 0, forrige = null; for (let i = 0; i < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * h / k, ny = (b[0] - a[0]) / l * h / k; if (i) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) * k; const f = typeof fr === 'function' ? fr(i / (p.length - 1)) : fr, v = s => [p[i][0] + nx * s, p[i][1] + ny * s, L, s, f[0], f[1], f[2], f[3], type, h], n = [v(-1), v(1)]; if (forrige) for (const q of [forrige[0], forrige[1], n[0], n[0], forrige[1], n[1]]) this._legg('strek', q); forrige = n; }
  }
  // En skruefjær sett fra siden: baksiden av vindingene først, så forsiden. Vindingene kommer nærmere hverandre når den klemmes
  _spiral(p, q, l, B, k, r) {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1e-9, ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L, L0 = l.lengde || L, R = Math.min(B * .017, L0 * .16), n = Math.max(4, Math.min(16, Math.round(L0 * .8 / (B * .0135)))), e = Math.min(L * .5, L0 * .1), P = (s, y) => [p[0] + ux * s - uy * y, p[1] + uy * s + ux * y], h = klem(B * .0021 * k, 1.5, 4.5), lys = [.62, .60, .56, .9], bak = [.17, .165, .155, .12], m = 6;
    this._strek([P(0, 0), P(e, 0)], h, 4, lys, k); this._strek([P(L - e, 0), P(L, 0)], h, 4, lys, k); const S = i => e + (L - 2 * e) * i / n; for (const [fra, f] of [[1, bak], [0, lys]]) for (let i = 0; i < n; i++) { const a = []; for (let j = 0; j <= m; j++) { const t = (fra + j / m) / 2, y = R * Math.cos(6.283185 * t); a.push(P(S(i + t), i === 0 && !fra && j === 0 ? 0 : i === n - 1 && fra && j === m ? 0 : y)); } this._strek(a, h, 4, f, k); }
    const v = Math.atan2(uy, ux); for (const e of [p, q]) this._merke(e[0], e[1], r * .92, r * .92, v, 6);
  }
  // Tekst midt på (x, y), høyde h i meter, vridd a. gravert: ellers trykt med fargen fr.
  _skriv(tekst, x, y, h, a, fr) {
    const T = this._tegnsett(), c = Math.cos(a), s = Math.sin(a), n = [...tekst], B = n.length * T.adv * h, e = 1.6 / T.S; let q = -B / 2 + T.adv * h / 2; // e: hvor dypt sporet ser ut, i tegnhøyder
    const ox = (.555 * c - .832 * s) * -1, oy = (.555 * s + .832 * c); for (const t of n) { const i = TEGN.indexOf(t); if (i >= 0) { const hw = T.cw * h / 2, y0 = -.36 * h - (T.ch - 1.02) * h, y1 = y0 + T.ch * h, v = (px, py, u, w) => [x + c * px - s * py, y + s * px + c * py, u, w, ...(fr || [0, 0, 0, 1]), ox * e * T.S / T.b, oy * e * T.S / T.h, 0, fr ? 0 : 1], u0 = i / T.n, u1 = (i + 1) / T.n, k = [v(q - hw, y0, u0, 1), v(q + hw, y0, u1, 1), v(q - hw, y1, u0, 0), v(q + hw, y1, u1, 0)]; for (const j of [0, 1, 2, 2, 1, 3]) this._legg('tekst', k[j]); } q += T.adv * h; }
    return B;
  }
  _send(n) { const gl = this.gl, d = this.dyn[n]; if (!d.n) return; gl.bindBuffer(gl.ARRAY_BUFFER, d.b); if (d.cap < d.d.length) { gl.bufferData(gl.ARRAY_BUFFER, d.d, gl.DYNAMIC_DRAW); d.cap = d.d.length; } else { gl.bufferData(gl.ARRAY_BUFFER, d.cap * 4, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d.d, 0, d.n * d.s); } }
  _tegnDyn(n, type, fra = 0, til = this.dyn[n].n) { if (til <= fra) return; const gl = this.gl, d = this.dyn[n]; gl.useProgram(this.P[n].p); gl.bindVertexArray(d.vao); if (type === 'inst') gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, til); else gl.drawArrays(gl.TRIANGLES, fra, til - fra); }

  // ---------- bruddet ----------
  flash({ x, y, sti, mat = {}, tid }) {
    const p = sti?.length > 1 ? sti : [[x - .01, y], [x + .01, y]], n = Math.round(klem(80 + 90 * (mat.sprutt ?? .5), 60, 280)), korn = [], klar = mat.klar ?? 1, egen = hexLin(mat.farge || '#e9f3f7');
    for (let i = 0; i < n; i++) { const j = Math.min(p.length - 2, Math.floor(Math.random() * (p.length - 1))), t = Math.random(), a = p[j], b = p[j + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, s = Math.random() < .5 ? -1 : 1, f = .12 + .95 * Math.random() ** 2.2, r = (Math.random() - .5) * 1.5, nx = -(b[1] - a[1]) / l * s, ny = (b[0] - a[0]) / l * s, S = farge(.55 + 2.6 * Math.random(), 0); korn.push({ x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, vx: (nx * Math.cos(r) - ny * Math.sin(r)) * f, vy: (nx * Math.sin(r) + ny * Math.cos(r)) * f + .12 * Math.random(), a: Math.random() * 6.3, w: (Math.random() - .5) * 26, s: 1 + 3.4 * Math.random() ** 2.4, liv: .3 + .3 * Math.random(), f: S.map((v, k) => v * klar + egen[k] * (1 - klar)), fr: Math.random() * 2 - 1 }); }
    this.glimt.push({ x, y, sti: p, tid, korn }); if (this.glimt.length > 6) this.glimt.shift();
  }

  // ---------- ett bilde ----------
  draw(w, view, o = {}) {
    const gl = this.gl, { cx, cy, k, w: B, h: H } = view, dpr = view.dpr || 1; if (this.tapt || gl.isContextLost() || !(B > 0) || !(H > 0) || !(k > 0)) return; const c = this.canvas, cw = Math.max(1, Math.round(B * dpr)), ch = Math.max(1, Math.round(H * dpr)); if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; } this.bilde++;
    const filter = klem(o.filter ?? (o.tema === 'lys' ? 1 : 0), 0, 1), b2 = filter * Math.PI, vis = o.visning === 'strekk' ? 1 : o.visning === 'bruk' ? 2 : 0, bredde = w.bredde || 1.2, tid = o.tid || 0, L = slipper(filter), lys = L > .3, lt = Math.log10(k / 4.6), nt = Math.floor(lt), F = this.ramme;
    F.set([cx, cy, 2 * k / B, 2 * k / H, k, dpr, B, H, Math.cos(b2), Math.sin(b2), L, vis === 0 && o.natrium ? 1 : 0, tid % 1000, vis, o.ro ? 1 : 0, 1, 1.2 / bredde, 10 ** -nt, o.utenruter ? -1 : lt - nt, o.styrke ?? 1, o.kraftlinjer ? 1 : 0, bredde, o.byggelys ?? 0, 0]);
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.ubo); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, F); for (const n in this.dyn) this.dyn[n].n = 0; this._tegnsett();

    // Finn det som synes, last opp nye tall, og legg klar tekst
    const synes = (x, y, R) => Math.abs(x - cx) < B / 2 / k + R + 30 / k && Math.abs(y - cy) < H / 2 / k + R + 30 / k, liste = [], varsel = [];
    for (const t of w.ting) {
      if (t.gjemt) continue; /* figuren i en øving viser lasten som ei pil */ const v = t.vis, x = t.x + (v?.x || 0), y = t.y + (v?.y || 0), a = t.a + (v?.a || 0), del = t.type === 'del' && !t.mat.skjult; if (del && !(t.fem && t.s)) continue; const f = del ? this._delform(t.fem) : this._form(t.flate); if (!synes(x, y, f.R * 1.1) && t.type !== 'presse') continue; const q = { t, f, x, y, a, c: Math.cos(a), s: Math.sin(a), T0: this.dyn.tekst.n };
      if (del) { if (t.bruk > .85 && !w.uknuselig) varsel.push(q); }
      else if (t.type === 'lodd') { const r = t.str || f.R / 1.2, s = t.paa ?? vekt(t.kg), h = Math.min(r * .50, r * 1.42 / (Math.max(1, s.length) * this._tegn.adv)); if (s) this._skriv(s, x + .40 * r * q.s, y - .40 * r * q.c, h, a); q.r = r; f.prof ||= profil(t.flate[0], r); }
      else if (t.mag || t.loft) q.r = t.str;
      else if (t.type === 'kule') { q.r = t.str || f.R; const s = vekt(t.kg); this._skriv(s, x, y, Math.min(q.r * .46, q.r * 1.25 / (s.length * this._tegn.adv)), a); }
      else if (t.type === 'kasse') { const l = q.r = t.str || (Math.max(...t.flate[0].map(p => p[0])) - Math.min(...t.flate[0].map(p => p[0]))), s = vekt(t.bilkg || t.kg), px = 0, py = -.006 * l; this._skriv(s, x + q.c * px - q.s * py, y + q.s * px + q.c * py, Math.min(.085 * l, .235 * l / (s.length * this._tegn.adv)), a, [1, .45, .03, 1]); }
      else if (t.type === 'hjul') q.r = t.str || f.R;
      q.T1 = this.dyn.tekst.n; liste.push(q);
    }
    // Nye tall for delene, høyst 4 ms per bilde. Er det for mange, får resten sine i neste bilde.
    this._frist = performance.now() + 4; for (let i = 0, d = liste.filter(q => q.t.type === 'del' && !q.t.mat.skjult), n = d.length; i < n; i++) { const q = d[(i + this.bilde * 17) % n]; q.tall = this._tall(q.t); }
    this._smaating(w, view, o, varsel, { lys, L, tid, bredde }); const T2 = this.T2; for (const n in this.dyn) this._send(n);

    // 1 Alt i et lite bilde, gjort uskarpt to ganger: det blir skinnet og skyggene på bordet
    const m = this._maal(B, H).m; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.lut); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.stoy); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, null); gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, m[0].f); gl.viewport(0, 0, m[0].x, m[0].y); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); this._ting(liste, k, true, view);
    gl.activeTexture(gl.TEXTURE4); gl.bindVertexArray(this.tom); gl.useProgram(this.P.slor.p); const spre = 1.55; gl.viewport(0, 0, m[1].x, m[1].y); gl.bindFramebuffer(gl.FRAMEBUFFER, m[1].f); gl.bindTexture(gl.TEXTURE_2D, m[0].t); gl.uniform2f(this.P.slor.u.uRet, spre / m[1].x, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, m[2].f); gl.bindTexture(gl.TEXTURE_2D, m[1].t); gl.uniform2f(this.P.slor.u.uRet, 0, spre / m[1].y); gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 2 Bordet, så tingene, så det som sitter utenpå
    F[15] = 0; gl.bufferSubData(gl.UNIFORM_BUFFER, 0, F); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cw, ch); gl.bindTexture(gl.TEXTURE_2D, m[2].t); gl.useProgram(this.P.bord.p); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.tegnT); gl.enable(gl.BLEND);
    this._ting(liste, k, false, view); this._tegnDyn('strek'); this._tegnDyn('merke', 'inst'); this._tegnDyn('tekst', '', T2); gl.bindVertexArray(null);
    if (this.bilde % 240 === 0) for (const f of [...this.alle]) if (this.bilde - f.sist > 240 && f !== this.firkant) this._slett(f);
  }

  _ting(liste, k, lite, view) {
    const gl = this.gl, P = this.P; let na = null; const bruk = p => { if (na !== p) { gl.useProgram(p.p); na = p; } return p.u; };
    const kant = (f, q, br, type, fr, tall, sk, skorpe = 0) => { const u = bruk(P.kant), b = Math.min(br, f.tykk * (sk ? sk[0] : 1) * k * .36); gl.uniform4f(u.uPos, q.x, q.y, q.c, q.s); gl.uniform1f(u.uG, tall ? q.t.ganger ?? 1 : 0); gl.uniform4f(u.uSk, ...(sk || [1, 1, 0, 0])); gl.uniform4f(u.uKant, Math.max(1.4, b), type, skorpe, 0); gl.uniform3f(u.uKf, fr[0], fr[1], fr[2]); gl.bindVertexArray(f.kant.vao); gl.drawElements(gl.TRIANGLES, f.kant.n, f.kant.t, 0); };
    const fast = (f, q, slag, a, sk) => { const u = bruk(P.fast); gl.uniform4f(u.uPos, q.x, q.y, q.c, q.s); gl.uniform1f(u.uG, 0); gl.uniform1i(u.uSlag, slag); gl.uniform4f(u.uA, a[0], a[1] || 0, a[2] || 0, a[3] || 0); gl.uniform4f(u.uSk, ...(sk || [1, 1, 0, 0])); if (slag === LODD) gl.uniform1fv(u.uProf, f.prof); gl.bindVertexArray(f.fyll.vao); gl.drawElements(gl.TRIANGLES, f.fyll.n, f.fyll.t, 0); };
    const GR = [.30, .31, .33], ME = [.90, .60, .24], ST = [.62, .64, .67], LY = [1.15, .52, .06], hs = 2 ** Math.ceil(Math.log2(10 / k));
    for (const q of liste) {
      const { t, f } = q; if (t.type === 'del' && q.tall) {
        const m = t.mat, u = bruk(P.del), ref = m.fy || m.ft, s = this._mat(t.farge || m.farge, m.id); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, q.tall.s); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, q.tall.u);
        gl.uniform4f(u.uPos, q.x, q.y, q.c, q.s); gl.uniform1f(u.uG, t.ganger ?? 1); gl.uniform4f(u.uMat, m.orden / ref, m.klar, SLAG[m.id] ?? 0, 0); gl.uniform4f(u.uGrense, 1 / m.ft, 1 / m.fc, m.fy ? 1 / m.fy : 0, 1 / ref); gl.uniform4f(u.uRot, Math.cos(2 * q.a), Math.sin(2 * q.a), ...(t.aare || f.aare)); gl.uniform3f(u.uFarge, ...s.f); gl.bindVertexArray(f.fyll.vao); gl.drawElements(gl.TRIANGLES, f.fyll.n, f.fyll.t, 0);
        if (!lite) kant(f, q, s.br, 0, s.k, true, null, s.sk); continue;
      }
      if (t.type === 'del' && t.mat.id === 'leke') { const c = hexLin(MANNFARGE[t.merke] || t.mat.farge); fast(f, q, LEKE, [0, ...c]); if (!lite) kant(f, q, 2.2, 1, c.map(v => .10 + .85 * v)); }
      else if (t.type === 'del') { fast(f, q, EGG, [.031]); if (!lite) kant(f, q, 1.4, 1, [.75, .58, .42]); }
      else if (t.type === 'fast') { fast(f, q, FAST, [hs, klem(10 / (hs * k) * -2 + 3, 0, 1)]); if (!lite) kant(f, q, 4.2, 1, GR); }
      else if (t.type === 'lodd') { fast(f, q, LODD, [q.r]); if (!lite) kant(f, q, 2.6, 1, ME); }
      else if (t.mag) { fast(f, q, MAGNET, [q.r]); if (!lite) kant(f, q, 1.6, 1, [.5, .5, .52]); }
      else if (t.loft) { const c = hexLin(t.farge); fast(f, q, BALLONG, [q.r, ...c]); if (!lite) kant(f, q, 1.4, 1, c.map(v => .12 + .8 * v)); }
      else if (t.type === 'kule') { fast(f, q, KULE, [q.r]); if (!lite) kant(f, q, 1.6, 1, ME.map(v => v * .7)); }
      else if (t.type === 'kasse') { fast(f, q, KASSE, [q.r, t.dir || 1]); if (!lite) kant(f, q, 2.4, 1, [.5, .42, .32]); }
      else if (t.type === 'hjul') { fast(f, q, HJUL, [q.r]); if (!lite) kant(f, q, 1.6, 1, [.10, .10, .10]); }
      else if (t.type === 'presse') { // stanga går ut av bildet, motsatt vei av kraften
        const b = t.bredde || f.R, h = 2 * Math.abs(t.flate[0][0][1]) || f.R, lang = 2 * (view.w + view.h) / k, br = Math.min(b * .17, h * .30), S = [br, lang, 0, h * .5], K = [br * 1.75, h * .20, 0, h * .5]; fast(this.firkant, q, STANG, [br, h * .5], S); if (!lite) kant(this.firkant, q, 1.5, 1, ST.map(v => v * .5), false, S); fast(this.firkant, q, STANG, [K[0], h * .4], K); if (!lite) kant(this.firkant, q, 1.6, 1, ST.map(v => v * .7), false, K); fast(f, q, BLOKK, [b, h]); if (!lite) kant(f, q, 3.2, 1, ST);
      } else { fast(f, q, FAST, [hs, 0]); if (!lite) kant(f, q, 3, 1, GR); }
      if (!lite && q.T1 > q.T0) { this._tegnDyn('tekst', '', q.T0, q.T1); na = null; }
    }
  }
  _mat(fr, id) { const M = this._matLager ||= new Map(), n = fr + id; let m = M.get(n); if (!m) { const f = hexLin(fr); M.set(n, m = { f, k: { glass: [.42, .95, .72], is: [.62, .90, 1], akryl: [.86, .97, 1], gran: [.80, .52, .25], pepperkake: [.50, .24, .08], betong: [.62, .60, .56], staal: [.74, .82, .90], pla: [1, .72, .48] }[id] || f.map(v => .3 + .7 * v), br: id === 'glass' ? 4.4 : id === 'pepperkake' ? 10 : 3.6, sk: id === 'pepperkake' ? .62 : 0 }); } return m; }

  // Ledd, tau, varsler, brudd og grepet: alt som ligger utenpå
  _smaating(w, view, o, varsel, { lys, L, tid, bredde }) {
    const k = view.k, r = klem(bredde * .0115 * k * (w.bolt || 1), w.bolt < 1 ? 2.4 : 5.5, 22); this.T2 = this.dyn.tekst.n;
    for (const l of w.ledd) if (l.type === 'tau' && l.p) {
      if (l.a?.gjemt || l.b?.gjemt) continue;
      const p = forflytt(l.a, ...l.p), q = forflytt(l.b, ...l.q), d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l.k) { this._spiral(p, q, l, bredde, k, r); continue; } const slakk = Math.max(0, (l.lengde || d) - d), sag = slakk > d * 1e-3 ? Math.sqrt(.375 * slakk * (d + slakk)) : 0, n = sag ? 26 : 1, st = l.F / (l.F + (w.handkraft || 1800) * .35), P = []; for (let i = 0; i <= n; i++) { const t = i / n; P.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - 4 * sag * t * (1 - t)]); }
      const snor = l.a?.loft || l.b?.loft ? .5 : 1; this._strek(P, klem(bredde * .0036 * k * snor, 1.5, 6) * (1 - .12 * st) + 1.2, 0, [.36 + .56 * st, .30 - .02 * st, .205 - .17 * st, 1], k); const v = Math.atan2(q[1] - p[1], q[0] - p[0]), rm = r * (snor < 1 ? .66 : .92); for (const e of [p, q]) this._merke(e[0], e[1], rm, rm, v, 6);
    }
    for (const l of w.ledd) if (l.type !== 'tau') { if (l.lite || l.a?.gjemt || (l.type === 'feste' && (l.a?.mag || l.b?.mag))) continue; /* en magnet er felt inn, uten skruer */ const p = forflytt(l.a, l.x, l.y); l.type === 'feste' ? this._merke(p[0], p[1], r * 1.75, r * 1.75, l.b ? l.a.a : 0, 2) : this._merke(p[0], p[1], r * 1.4, r * 1.4, (l.a?.a || 0) + .7, 1); if (l.fart) this._merke(p[0], p[1], r * 2.5, r * 2.5, l.a?.a || 0, 8, [1, 1, 1, 1], Math.sign(l.fart)); }
    for (const t of w.ting) if (t.type === 'presse' && (t.F > 0 || t.tilstand === 'last')) { // avlesning på stanga
      const s = kraft(t.F), d = t.retning || [0, -1], h = 2 * Math.abs(t.flate[0][0][1]) || 0, hT = klem(bredde * .0135 * k, 11, 17), bT = s.length * this._tegn.adv * hT, av = h * .5 + ((Math.abs(d[0]) > .5 ? bT / 2 : hT * .8) + 16) / k, x = t.x - d[0] * av, y = t.y - d[1] * av; this._merke(x, y, bT / 2 + 14, hT * .82 + 5, 0, 5); this._skriv(s, x, y, hT / k, 0, [1, .445, .012, 1]);
    }
    for (const q of varsel) { // ring rundt punktet som er nærmest å ryke
      const { t } = q, f = t.fem; let i = t.maksPunkt; if (!(i >= 0)) { let b = -1; for (let j = 0; j < f.n; j++) { const v = utnyttelse(t.mat, t.s[3 * j], t.s[3 * j + 1], t.s[3 * j + 2]); if (v > b) { b = v; i = j; } } } const g = t.ganger ?? 1, x = f.x[i] + g * t.u[2 * i], y = f.y[i] + g * t.u[2 * i + 1], a = klem((t.bruk - .85) / .1, 0, 1); this._merke(q.x + q.c * x - q.s * y, q.y + q.s * x + q.c * y, 24, 24, 0, 3, [...(lys ? [.62, .045, .0] : [1, .50, .03]), .9 * a], o.ro ? .42 : tid * .9 % 1);
    }
    for (const g of this.glimt) {
      g.tid ??= tid; const t = tid - g.tid; if (t < 0 || t > .62) continue; const a = Math.max(0, 1 - t / .30) ** 1.5; if (a > 0) this._strek(g.sti, 10 + 9 * a, 1, [1, lys ? .30 : .46, .03, a], k); if (o.ro) continue;
      for (const p of g.korn) { const u = t / p.liv; if (u >= 1) continue; const d = (1 - Math.exp(-3.2 * t)) / 3.2 * bredde, f = lys ? p.f.map(v => v * .55) : p.f; this._merke(p.x + p.vx * d, p.y + p.vy * d - .5 * Math.min(9.81, bredde * 6) * t * t * .6, p.s, p.s * .8, p.a + p.w * t, 4, [...f, (1 - u * u) * .95], p.fr); }
    }
    if (this.glimt.length) this.glimt = this.glimt.filter(g => g.tid === undefined || (tid - g.tid < .62 && tid - g.tid > -1));
    const g = w.grip; if (g && g.px !== undefined) { const f = lys ? [.10, .085, .065, .9] : [1, .445, .012, .95]; if (Math.hypot(g.px - g.x, g.py - g.y) * k > 4) this._strek([[g.x, g.y], [g.px, g.py]], 1.3, 3, f, k); this._merke(g.x, g.y, 3.6, 3.6, 0, 7, f); this._merke(g.px, g.py, 13, 13, 0, 7, f); }
  }

  // Fargestripa: fra ingenting (venstre eller nederst) til bruddgrensen (høyre eller øverst). I «strekk» går den fra fullt trykk til fullt strekk.
  legend(mal, o = {}) {
    const c = mal.getContext ? mal : mal.canvas, x = mal.getContext ? mal.getContext('2d') : mal, B = c.width, H = c.height; if (!B || !H) return; const vann = B >= H, n = vann ? B : H, d = x.createImageData(vann ? n : 1, vann ? 1 : n), orden = o.orden || o.mat?.orden || 6;
    for (let i = 0; i < n; i++) { let v = (i + .5) / n; if (!vann) v = 1 - v; if (o.visning === 'strekk') v = v * 2 - 1; const f = skala(v, o, orden); d.data.set([f[0] * 255, f[1] * 255, f[2] * 255, 255], i * 4); }
    const q = this._stripe ||= document.createElement('canvas'); q.width = d.width; q.height = d.height; q.getContext('2d').putImageData(d, 0, 0); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(q, 0, 0, B, H); x.restore();
  }

  dispose() { const gl = this.gl; this.canvas.removeEventListener('webglcontextlost', this._tap); this.canvas.removeEventListener('webglcontextrestored', this._igjen); globalThis.document?.fonts?.removeEventListener?.('loadingdone', this._font); if (!gl.isContextLost()) { for (const f of [...this.alle]) this._slett(f); for (const n in this.P) gl.deleteProgram(this.P[n].p); for (const t of [this.lut, this.stoy, this.tegnT]) gl.deleteTexture(t); if (this.maal) for (const m of this.maal.m) { gl.deleteTexture(m.t); gl.deleteFramebuffer(m.f); } } this.tapt = true; }
}
export { NMAX, srgb };
