// Grundlagen: Zufall, Rauschen, Canvas-Texturen, Geometrie-Sammler, gemeinsame Materialien
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import { uDay, uSnow } from './tun.js';
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const R = rng(291);
export const rand = (a, b) => a + (b - a) * R();
export const pick = a => a[Math.floor(R() * a.length)];
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

// Kachelbares Wertrauschen (per = Periode in Gitterzellen)
export function makeNoise(seed) {
  const r = rng(seed), T = new Float32Array(65536);
  for (let i = 0; i < T.length; i++) T[i] = r();
  const at = (x, y) => T[((x * 73 + y * 1931) ^ (x * y * 7)) & 65535];
  const n = (x, y, per) => {
    let xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const m = v => ((v % per) + per) % per;
    const x0 = m(xi), x1 = m(xi + 1), y0 = m(yi), y1 = m(yi + 1);
    return lerp(lerp(at(x0, y0), at(x1, y0), fx), lerp(at(x0, y1), at(x1, y1), fx), fy);
  };
  return { n, fbm(u, v, per, oct = 5) { let s = 0, a = .5, k = 0; for (let i = 0; i < oct; i++) { s += a * n(u * per + i * 17, v * per + i * 31, per); k += a; a *= .5; per *= 2; } return s / k; } };
}

export function dataTex(size, fn, { mip = true } = {}) {
  const d = new Uint8Array(size * size * 4);
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i += 4) {
    const c = fn(x, y); d[i] = clamp(c[0]) * 255; d[i + 1] = clamp(c[1]) * 255; d[i + 2] = clamp(c[2]) * 255; d[i + 3] = clamp(c[3]) * 255;
  }
  const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter;
  t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = mip; t.anisotropy = 16; t.needsUpdate = true;
  return t;
}
export function canvasTex(w, h, draw, { srgb = true, repeat = false } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8; return t;
}

// ---- Betontextur (Farbe + Bump)
const N = makeNoise(5);
const conc = (x, y, s) => {
  const u = x / s, v = y / s;
  const big = N.fbm(u, v, 4, 4), fine = N.fbm(u, v, 64, 3), drip = N.fbm(u, .1, 48, 3) * smooth(.1, .9, N.n(u * 9, v * 2, 9 * 2));
  const pit = N.n(u * 90, v * 90, 90) > .86 ? .35 : 0;
  return { big, fine, drip, pit };
};
export const concreteMap = dataTex(512, (x, y) => {
  const c = conc(x, y, 512); const b = .50 + (c.big - .5) * .5 + (c.fine - .5) * .35 - c.drip * .28 - c.pit * .4;
  const moss = smooth(.55, .75, c.big) * .05; return [b - moss, b * .985 - moss * .8, b * .945 - moss, 1];
});
concreteMap.colorSpace = THREE.SRGBColorSpace;
export const concreteBump = dataTex(512, (x, y) => { const c = conc(x, y, 512); const b = .6 + (c.big - .5) * .4 + (c.fine - .5) * .6 - c.pit; return [b, b, b, 1]; });

const S = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
export const mats = {
  paint: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .38, metalness: .25, clearcoat: 1, clearcoatRoughness: .06 }),
  dark: S({ roughness: .62, metalness: .1 }),
  chrome: S({ roughness: .22, metalness: .95 }),
  zinc: S({ roughness: .40, metalness: .7, bumpMap: concreteBump, bumpScale: .25, side: THREE.DoubleSide }),
  glass: S({ roughness: .04, metalness: .3 }),
  concrete: S({ roughness: .55, metalness: 0, map: concreteMap, bumpMap: concreteBump, bumpScale: .4 }),
  matte: S({ roughness: .85, metalness: 0 }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
};

// Strassenschmutz und Regenperlen in Objektkoordinaten
const NG = makeNoise(63);
const grimeTex = dataTex(256, (x, y) => { const u = x / 256, v = y / 256; return [NG.fbm(u, v, 5, 5), NG.fbm(u, v, 40, 3), smooth(.80, .93, NG.n(u * 60, v * 60, 60)), NG.fbm(u, .5, 30, 3)]; });
export function grime(m, k = 1, top = 1.4) {
  m.customProgramCacheKey = () => `grime ${k} ${top}`;
  m.onBeforeCompile = s => { s.uniforms.tGr = { value: grimeTex }; s.uniforms.uDay = uDay; s.uniforms.uSnow = uSnow;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP=position; vON=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON; uniform sampler2D tGr; uniform float uDay,uSnow; float gD; vec4 gG;')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
vec2 gu=abs(vON.x)>.6?vOP.zy:(abs(vON.y)>.6?vOP.xz:vOP.xy); gG=texture2D(tGr,gu*.42); vec4 g2=texture2D(tGr,gu*1.9);
gD=clamp((1.-smoothstep(.15,${top.toFixed(2)},vOP.y))*(.35+gG.r*1.1)+smoothstep(.52,.75,gG.r)*.22+gG.a*.12,0.,1.)*${k.toFixed(2)};
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.050,.041,.031)*(.7+g2.g*.6),gD*.82); roughnessFactor=mix(roughnessFactor,.62,gD*.8)*(.85+.3*g2.g);
{ float sn=uSnow*smoothstep(.55,.85,vON.y+(gG.r-.5)*.3)*smoothstep(.25,.5,vOP.y+gG.g*.2); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.60,.64,.70),sn*.92); roughnessFactor=mix(roughnessFactor,.85,sn); }
if(vOP.x<-8.7&&vOP.x>-9.6&&vOP.y<.6){ // Betonsockel: Wasserfahnen, feuchter Fuss, Fugen
 float st=texture2D(tGr,vec2(vOP.z*.31,.3)).g*.6+texture2D(tGr,vec2(vOP.z*.9,.7)).g*.4, ft=smoothstep(.02,.24,vOP.y+(gG.r-.5)*.25);
 diffuseColor.rgb*=1.-.5*smoothstep(.50,.66,st)*.7*smoothstep(.0,.5,vOP.y); diffuseColor.rgb*=mix(vec3(.34,.37,.32),vec3(1.),ft); roughnessFactor*=mix(.55,1.,ft);
 float jo=abs(mod(vOP.z,3.)-1.5); diffuseColor.rgb*=mix(.18,1.,smoothstep(.012,.03,jo))*(1.+.18*smoothstep(.06,.03,jo)); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float b=texture2D(tGr,gu*2.7).b; vec3 q=vec3(dFdx(b),dFdy(b),0.); float f=length(fwidth(gu)); float cb=(vOP.x<-8.7&&vOP.x>-9.6&&vOP.y<.6)?1.:0.; if(cb>.5){ float b2=smoothstep(.36,.50,texture2D(tGr,gu*vec2(3.1,3.7)).r)+.35*texture2D(tGr,gu*6.3).b; q=q*.6+vec3(dFdx(b2),dFdy(b2),0.)*.9; diffuseColor.rgb*=mix(.66,1.06,smoothstep(.1,.9,b2)); } normal=normalize(normal-q*1.1*smoothstep(.012,.002,f)); }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{ vec3 l=vec3(.3,.55,.15); reflectedLight.directDiffuse/=1.+dot(reflectedLight.directDiffuse,l)*3.; reflectedLight.directSpecular/=1.+dot(reflectedLight.directSpecular,l)*6.;
#ifdef USE_CLEARCOAT
 clearcoatSpecularDirect/=1.+dot(clearcoatSpecularDirect,l)*7.;
#endif
 }`)
      .replace('#include <opaque_fragment>', `#ifdef USE_CLEARCOAT
{ vec3 V_=normalize(vViewPosition); vec3 oN=normal; { float b=gG.g; vec2 q=vec2(dFdx(b),dFdy(b)); oN=normalize(normal-vec3(q,0.)*.35); } float nv=clamp(dot(oN,V_),0.,1.), fz=pow(1.-nv,4.); vec3 rw=inverseTransformDirection(reflect(-V_,oN),viewMatrix); // Dämmerungshimmel im nassen Lack
 outgoingLight*=mix(.40,1.,smoothstep(.18,.85,vOP.y));
 vec3 sky=mix(vec3(.30,.33,.40),vec3(.09,.14,.24),smoothstep(.02,.55,rw.y))*smoothstep(-.03,.07,rw.y)+vec3(.030,.027,.024)*smoothstep(.02,-.10,rw.y); sky*=uDay;
 outgoingLight+=sky*(.040+.82*fz)*(1.-gD*.62);
 vec3 wn=inverseTransformDirection(normal,viewMatrix); outgoingLight+=uDay*(diffuseColor.rgb*.42+.010)*vec3(.12,.135,.17)*(1.-gD*.7)*(1.-abs(wn.y))*smoothstep(1.5,.1,vOP.y); } // Widerschein der nassen Strasse an den Flanken
#else
 float bz=vOP.z<-300.?vOP.z+210.:vOP.z; if(bz<-186.&&bz>-206.&&vOP.y>.2){ vec2 q=vec2(5.9,-194.8)-vec2(vOP.y,bz); // Lampenlicht unter der Brücke
  float xw=smoothstep(-16.,-9.,vOP.x)*smoothstep(30.,23.,vOP.x)*(1.-smoothstep(-191.,-186.,bz))*smoothstep(-206.,-201.,bz);
  outgoingLight+=diffuseColor.rgb*vec3(1.,.66,.36)*xw*(.12+.88*max(0.,dot(normalize(vec3(0.,q)),vON)))*2.2/(1.+dot(q,q)*.35); }
 if(vOP.x<-8.7&&vOP.x>-9.4&&vOP.y>.57&&vOP.y<1.5){ float up=smoothstep(.15,.85,vON.y), br=smoothstep(.34,.64,texture2D(tGr,vec2(vOP.z*.037,vOP.y*.21)).r); outgoingLight+=uDay*vec3(.235,.225,.215)*up*(.36+.62*br)+vec3(.9,.95,1.)*gG.b*.10*smoothstep(12.,2.,length(vViewPosition)); }
 if(vOP.x>6.1&&vOP.x<6.96&&vOP.y<1.6&&vON.x<-.05){ float st=texture2D(tGr,vec2(vOP.z*.43,.3)).g, wt=smoothstep(.38,.72,st)*.35+smoothstep(.35,.0,vOP.y)*.6; outgoingLight*=mix(1.,.52,clamp(wt,0.,1.)); vec3 V_=normalize(vViewPosition), H_=normalize(V_+normalize((viewMatrix*vec4(-.75,.55,-.38,0.)).xyz)); float s_=pow(clamp(dot(normal,H_),0.,1.),34.); outgoingLight+=(vec3(.060,.064,.070)*(.35+wt)+vec3(1.,.8,.55)*gG.b*.09)*s_*exp(-length(vViewPosition)*.05); }
 if(vOP.x<-8.7&&vON.x>.05){ vec3 V_=normalize(vViewPosition), L_=normalize((viewMatrix*vec4(.93,.28,.24,0.)).xyz); // warmes Streiflicht auf der nassen Leitmauer links
  float r_=length(vViewPosition), a_=1.25*exp(-r_*.036)*smoothstep(-10.9,-9.2,vOP.x), s_=pow(clamp(dot(normal,normalize(L_+V_)),0.,1.),26.);
  outgoingLight+=vec3(1.,.80,.60)*a_*(diffuseColor.rgb*clamp(dot(normal,L_),0.,1.)*.90+s_*.80*(.4+gG.b)); }
#endif
#include <opaque_fragment>`); };
  return m;
}
grime(mats.paint, .9); grime(mats.dark, .05); grime(mats.zinc, .5, .9); grime(mats.concrete, .75, .42); grime(mats.chrome, .35, .9);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color();
export class Builder {
  constructor() { this.parts = {}; }
  add(g, key, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], c = 0xffffff, k = 1, uv = null } = {}) {
    g = g.index ? g.toNonIndexed() : g.clone(); g.clearGroups();
    for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
    _m.compose(new THREE.Vector3(...p), _q.setFromEuler(_e.set(...r)), new THREE.Vector3(...s)); g.applyMatrix4(_m);
    const n = g.attributes.position.count, col = new Float32Array(n * 3); _c.set(c);
    for (let i = 0; i < n; i++) { col[i * 3] = _c.r * k; col[i * 3 + 1] = _c.g * k; col[i * 3 + 2] = _c.b * k; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (uv) { // Weltmass-UV: dominante Achse der Normale entscheidet
      const P = g.attributes.position, Q = g.attributes.normal, U = g.attributes.uv;
      for (let i = 0; i < n; i++) { const ax = Math.abs(Q.getX(i)), ay = Math.abs(Q.getY(i)), az = Math.abs(Q.getZ(i));
        if (ay > ax && ay > az) U.setXY(i, P.getX(i) / uv, P.getZ(i) / uv); else if (ax > az) U.setXY(i, P.getZ(i) / uv, P.getY(i) / uv); else U.setXY(i, P.getX(i) / uv, P.getY(i) / uv); }
    }
    (this.parts[key] ||= []).push(g); return this;
  }
  box(key, w, h, d, p, c, o = {}) { return this.add(new THREE.BoxGeometry(w, h, d), key, { p, c, ...o }); }
  rbox(key, w, h, d, rad, p, c, o = {}) { return this.add(new RoundedBoxGeometry(w, h, d, 3, rad), key, { p, c, ...o }); }
  cyl(key, r0, r1, h, p, c, o = {}) { return this.add(new THREE.CylinderGeometry(r0, r1, h, o.seg || 14), key, { p, c, ...o }); }
  geoms() { const o = {}; for (const k in this.parts) o[k] = mergeGeometries(this.parts[k]); return o; }
  group({ cast = true } = {}) {
    const G = new THREE.Group(), g = this.geoms();
    for (const k in g) { const m = new THREE.Mesh(g[k], mats[k]); m.castShadow = cast && k !== 'glow'; m.receiveShadow = true; G.add(m); }
    return G;
  }
}
// Profil [[x,y],...] entlang z ziehen
export function sweepZ(profile, z0, z1, uvScale = 2, seg = 1) {
  const pos = [], uv = [], idx = []; let len = 0; const n = profile.length;
  for (let i = 0; i < n; i++) { if (i) len += Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]);
    for (let k = 0; k <= seg; k++) { const z = lerp(z0, z1, k / seg); pos.push(profile[i][0], profile[i][1], z); uv.push(z / uvScale, len / uvScale); } }
  const q = seg + 1;
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = i * q + k, b = a + 1, c = a + q, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export const FONT = '"Hind","Frutiger","Segoe UI",Arial,sans-serif';
