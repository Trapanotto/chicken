// Güggelitunnel: zwei Röhren, Portal, bewaldeter Hügel
import * as THREE from 'three';
import { Builder, canvasTex, clamp, smooth, lerp, FONT } from './util.js';
import { noiseTex } from './road.js';

export const T0 = 234, T1 = 392; // Meter im Abschnitt
export const LAMP = 8, CX = -1.12;
const TUBES = [[-9.55, 7.3], [7.75, 23.5]];
const prof = ([a, b], n = 28) => { const c = (a + b) / 2, r = (b - a) / 2, p = [[a, 0], [a, 1.4], [a, 2.9], [a, 4.2]]; for (let i = 1; i < n; i++) { const t = Math.PI * (1 - i / n); p.push([c + Math.cos(t) * r, 4.2 + Math.sin(t) * 2.5]); } p.push([b, 4.2], [b, 2.9], [b, 1.4], [b, 0]); return p; };
// Hügelhöhe über der Fahrbahn, d = Meter hinter dem Portal
export const hillY = (x, d) => { const u = Math.abs(x - 6.9), out = smooth(17, 36, u), side = 1 - smooth(22, 62, u); return side * (8.1 * lerp(1, smooth(-2, 26, d), out) + 6.5 * smooth(0, 34, d)); };

const wall = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .42, color: 0xffffff, envMapIntensity: .15 });
wall.onBeforeCompile = s => { s.uniforms.tN = { value: noiseTex };
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform sampler2D tN; vec3 tAlb;')
    .replace('#include <map_fragment>', `vec2 q=vec2(vW.z,vW.y); vec4 n=texture2D(tN,q/vec2(21.,6.)), m=texture2D(tN,vec2(vW.z*.35,vW.y*.02)), g=texture2D(tN,vec2(vW.z,vW.y+vW.x)*.37);
float pn=1.-smoothstep(3.0,3.06,vW.y), pf=length(vViewPosition);
vec3 a=mix(vec3(.17,.165,.155)*(.62+.8*n.r),vec3(.60,.585,.53)*(.80+.3*n.g),pn);
float fz=.010+fwidth(vW.z), fy=.010+fwidth(vW.y);
a*=1.-.55*pn*(1.-smoothstep(.0,fz,abs(mod(vW.z,2.)-1.)-.004))*smoothstep(60.,20.,pf); a*=1.-.5*pn*(1.-smoothstep(0.,fy,abs(vW.y-1.5)-.004));
a*=1.-.62*smoothstep(1.5,.0,vW.y+(n.b-.5)*.9); a*=1.-.42*smoothstep(.48,.70,m.g)*(.5+.5*smoothstep(3.,.4,vW.y)); a*=1.-.35*smoothstep(.5,.7,g.r)*(1.-pn);
a=mix(a,vec3(.42,.045,.03),(1.-smoothstep(.0,fy,abs(vW.y-3.12)-.06))*.85); float sg=(1.-pn)*(1.-smoothstep(.0,fz*1.5,abs(mod(vW.z,12.)-6.)-.02)); a*=1.-.6*sg;
tAlb=a; diffuseColor.rgb=a;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.75,.30+.3*n.g,pn);')
    .replace('#include <opaque_fragment>', `{ vec3 L=vec3(0.), V_=normalize(cameraPosition-vW), N_=normalize(inverseTransformDirection(normal,viewMatrix)); float zc=(floor(vW.z/8.)+.5)*8.; float cx=vW.x<7.5?-1.12:15.6;
 for(int i=-1;i<=1;i++)for(int k=0;k<2;k++){ vec3 l=vec3(cx+(k==0?-3.6:3.6),6.05,zc+float(i)*8.)-vW; float d=length(l); l/=d; float c=abs(dot(N_,l)); L+=vec3(1.,.70,.38)*(tAlb*(c*.9+.1)*3.1+pow(max(0.,dot(reflect(-l,N_),V_)),40.)*(1.-smoothstep(2.9,3.1,vW.y))*.9)/(1.+d*d*.16); }
 outgoingLight=outgoingLight*.25+L*.62+tAlb*vec3(1.,.72,.42)*.10; }
#include <opaque_fragment>`); };

export function addTunnel(G, glows, grassMat, litPlane) {
  const L = T1 - T0, b = new Builder();
  for (const t of TUBES) { const p = prof(t), pos = [], idx = [], nz = 20; for (const [x, y] of p) for (let k = 0; k <= nz; k++) pos.push(x, y, -T0 + .75 - k / nz * (L + .75)); const q = nz + 1; for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < nz; k++) { const a = i * q + k; idx.push(a, a + 1, a + q, a + 1, a + q + 1, a + q); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); G.add(new THREE.Mesh(g, wall)); }
  // Portalwand folgt der Hügelkante
  const sh = new THREE.Shape(); sh.moveTo(-38, 0); for (let x = -38; x <= 52; x += 2) sh.lineTo(x, Math.max(.05, hillY(x, 0) + (Math.abs(x - 6.9) < 17 ? .7 : .25))); sh.lineTo(52, 0); sh.lineTo(-38, 0);
  for (const t of TUBES) { const h = new THREE.Path(); prof(t).forEach(([x, y], i) => i ? h.lineTo(x, y + .001) : h.moveTo(x, .01)); h.closePath(); sh.holes.push(h); }
  b.add(new THREE.ExtrudeGeometry(sh, { depth: 1.1, bevelEnabled: false }), 'concrete', { p: [0, 0, -T0 - .3], c: 0xcfc8b8, k: 1.9, uv: 2.4 });
  for (const t of TUBES) { const c = (t[0] + t[1]) / 2, r = (t[1] - t[0]) / 2; for (let i = 0; i <= 56; i++) { const a = Math.PI * i / 56; b.box('concrete', .62, .5, .5, [c + Math.cos(a) * (r + .22), 4.2 + Math.sin(a) * 2.72, -T0 + .95], 0xd2ccbd, { r: [0, 0, Math.atan2(2.72 * Math.cos(a), -(r + .22) * Math.sin(a))], uv: 2, k: 1.7 }); } for (const x of [t[0] - .2, t[1] + .2]) b.box('concrete', .5, 4.3, .5, [x, 2.1, -T0 + .95], 0xd2ccbd, { uv: 2 }); }
  b.box('concrete', 36, .35, 1.6, [6.9, 9.0, -T0 + .3], 0xcfc9ba, { uv: 2.2 });
  // Hügel
  const g = new THREE.PlaneGeometry(150, L + 4, 60, 44).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 6.9, d = (L + 4) / 2 - p.getZ(i); p.setXYZ(i, x, hillY(x, d) - .06, -T0 - .6 - d); } g.computeVertexNormals(); const hill = new THREE.Mesh(g, grassMat); hill.receiveShadow = true; G.add(hill);
  // Name über dem Portal
  const nt = canvasTex(1024, 128, c => { c.fillStyle = '#10151b'; c.fillRect(0, 0, 1024, 128); c.fillStyle = '#f4f1e6'; c.font = `700 92px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('GÜGGELITUNNEL  158 m', 512, 70); });
  const n = litPlane(9.6, 1.2, nt, 1.1); n.position.set(CX, 7.75, -T0 + .84); G.add(n); for (const o of [-3.4, 0, 3.4]) glows.push([CX + o, 8.6, -T0 + 1.4, .5, [2, 1.9, 1.6]]);
  // Spurlichter: grüne Pfeile
  const at = canvasTex(128, 128, c => { c.fillStyle = '#050607'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#3dff7a'; c.lineWidth = 15; c.lineCap = 'round'; c.beginPath(); c.moveTo(64, 20); c.lineTo(64, 104); c.moveTo(32, 72); c.lineTo(64, 104); c.lineTo(96, 72); c.stroke(); });
  for (const x of [-7.2, -3.7, 0, 3.7]) for (const z of [T0 + 14, T0 + 88]) { const m = litPlane(.78, .78, at, 2.2); m.position.set(x, x < -6 ? 4.95 : 5.45, -z); G.add(m); }
  // Lampen, Strahlventilatoren, Notausgang
  for (const c of [CX, 15.6]) for (const o of [-3.6, 3.6]) for (let z = Math.ceil(T0 / LAMP) * LAMP + 4; z < T1; z += LAMP) { b.box('dark', .42, .12, 2.5, [c + o, 6.20, -z], 0x24262a); b.box('glow', .30, .05, 2.3, [c + o, 6.12, -z], 0xffc27a, { k: 5.5 }); if (c < 5) glows.push([c + o, 6.05, -z, 1.15, [2.7, 1.75, .85]]); }
  for (const z of [T0 + 44, T0 + 118]) for (const o of [-.95, .95]) { b.cyl('zinc', .5, .5, 3.4, [CX + o, 5.85, -z], 0x9aa0a3, { r: [Math.PI / 2, 0, 0], seg: 24 }); b.cyl('dark', .43, .43, 3.42, [CX + o, 5.85, -z], 0x050505, { r: [Math.PI / 2, 0, 0], seg: 24 }); }
  for (let z = T0 + 28; z < T1; z += 50) { b.box('glow', .06, .42, .9, [-9.46, 2.55, -z], 0x18b455, { k: 1.8 }); b.box('glow', .065, .12, .5, [-9.45, 2.55, -z], 0xf2fff4, { k: 1.4 }); b.box('paint', .12, 2.0, 1.1, [-9.47, 1.6, -z], 0x1d6b3c); glows.push([-9.3, 2.55, -z, .7, [.3, 1.9, .7]]); b.rbox('paint', .3, .9, .7, .05, [-9.35, 1.75, -z - 6], 0xe8590c); glows.push([-9.1, 2.4, -z - 6, .45, [2.4, 1, .25]]); }
  const st = canvasTex(256, 128, c => { c.fillStyle = '#e8590c'; c.fillRect(0, 0, 256, 128); c.fillStyle = '#fff'; c.font = `700 104px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SOS', 128, 72); });
  for (let z = T0 + 34; z < T1; z += 50) { const m = litPlane(1.0, .5, st, 1.0); m.position.set(-9.12, 2.55, -z + .36); G.add(m); }
  for (let z = T0 + 6; z < T1; z += 12) for (const x of [-9.42, 7.18]) b.box('glow', .05, .09, .16, [x, .95, -z], x < 0 ? 0xffffff : 0xffc060, { k: 1.6 });
  G.add(b.group({ cast: false }));
}
