// Nasser Asphalt: Kornstruktur, Pfützen, Markierungen und planare Spiegelung
import * as THREE from 'three';
import { uTun, uSnow } from './tun.js';
import { dataTex, makeNoise, rng, canvasTex, clamp, smooth } from './util.js';

const N = makeNoise(11);
export const noiseTex = dataTex(512, (x, y) => { const u = x / 512, v = y / 512; return [N.fbm(u, v, 4, 6), N.fbm(u + .3, v + .7, 5, 5), N.fbm(u + .6, v + .2, 8, 5), N.fbm(u + .15, v + .45, 32, 3)]; });

function asphaltTex() {
  const S = 1024, G = 150, r = rng(3), px = new Float32Array(G * G * 3);
  for (let i = 0; i < px.length; i++) px[i] = r();
  const H = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const gx = x / S * G, gy = y / S * G, cx = Math.floor(gx), cy = Math.floor(gy); let h = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const a = ((cx + i + G) % G), b = ((cy + j + G) % G), k = (b * G + a) * 3;
      const dx = cx + i + px[k] - gx, dy = cy + j + px[k + 1] - gy, d2 = dx * dx + dy * dy, q = px[k + 2];
      if (q < .22) continue; const e = 1 - d2 / (.10 + .42 * q * q + .06), a_ = q * 61.7 % 1 * 6.283; if (e <= 0) continue; const dome = smooth(0, .42, e) * (.42 + .42 * (q * 17.3 % 1)) + (dx * Math.cos(a_) + dy * Math.sin(a_)) * .34 * smooth(0, .3, e); if (dome > h) h = dome;
    }
    H[y * S + x] = h * .82 + N.n(x / S * 420, y / S * 420, 420) * .13 + N.n(x / S * 60, y / S * 60, 60) * .10;
  }
  const at = (x, y) => H[((y + S) % S) * S + ((x + S) % S)];
  return dataTex(S, (x, y) => [.5 + (at(x - 1, y) - at(x + 1, y)) * .9, .5 + (at(x, y - 1) - at(x, y + 1)) * .9, N.n(x / S * 40, y / S * 40, 40), at(x, y)]);
}
const crackTex = () => canvasTex(1024, 1024, (g, w) => {
  const r = rng(77); g.fillStyle = '#000'; g.fillRect(0, 0, w, w); g.lineCap = 'round';
  const walk = (x, y, a, n, lw) => { for (let i = 0; i < n; i++) { const nx = x + Math.cos(a) * 7, ny = y + Math.sin(a) * 7; g.lineWidth = lw * (.5 + r()); g.strokeStyle = `rgba(255,255,255,${.5 + r() * .5})`;
    for (const ox of [-w, 0, w]) for (const oy of [-w, 0, w]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(nx + ox, ny + oy); g.stroke(); }
    x = nx; y = ny; a += (r() - .5) * .38; if (r() < .05 && n > 12) walk(x, y, a + (r() - .5) * 2.2, n * .4 | 0, lw * .5); } };
  for (let i = 0; i < 7; i++) walk(r() * w, r() * w, (r() < .5 ? 0 : Math.PI / 2) + (r() - .5) * .5, 50 + r() * 60, 1.7);
}, { srgb: false, repeat: true });

export class Road {
  constructor(scene) {
    this.rt = new THREE.WebGLRenderTarget(960, 540, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.cam = new THREE.PerspectiveCamera();
    const U = this.uniforms = { tAsphalt: { value: asphaltTex() }, tNoise: { value: noiseTex }, tCrack: { value: crackTex() }, tRefl: { value: this.rt.texture }, uReflMat: { value: new THREE.Matrix4() }, uReflH: { value: 540 }, uTime: { value: 0 }, uDn: { value: new THREE.Vector3(0, -1, 1.78) }, uTun, uSnow, uLamp: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) } };
    const m = this.mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .5, metalness: 0 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vW; uniform sampler2D tAsphalt,tNoise,tCrack,tRefl; uniform mat4 uReflMat; uniform float uTime,uReflH; uniform vec4 uLamp[8]; uniform vec3 uDn; uniform vec2 uTun; uniform float uSnow; float gTun,gSn;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float line(float d,float w,float aa){return 1.-smoothstep(w-aa,w+aa,abs(d));}
vec2 rings(vec2 p,float t){vec2 o=vec2(0.);for(int k=0;k<2;k++){vec2 q=p*(k==0?3.1:4.7)+float(k)*7.3;vec2 c=floor(q);float h=h21(c+floor(t+h21(c)));float f=fract(t+h21(c));
 vec2 d=fract(q)-.5-(vec2(h,fract(h*57.))-.5)*.4;float r=length(d);float w=sin((r-f*.45)*70.)*smoothstep(.06,0.,abs(r-f*.45))*(1.-f);o+=d/max(r,.001)*w;}return o;}
float gPud;float gNdv;vec3 gN; vec4 stones(vec2 p){ vec2 i=floor(p), f=fract(p); float d1=9., d2=9., id=0.; vec2 c=vec2(0.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 o=vec2(float(x),float(y)), h=fract(sin(vec2(dot(i+o,vec2(127.1,311.7)),dot(i+o,vec2(269.5,183.3))))*43758.5453), r=o+h*.86+.07-f; float d=dot(r,r); if(d<d1){ d2=d1; d1=d; c=r; id=h.x; } else if(d<d2) d2=d; } return vec4(c,sqrt(d2)-sqrt(d1),id); } float fan(vec3 p,vec3 e,vec3 up){ vec3 a=p-up*dot(p,up), b=e-up*dot(e,up); float la=length(a), lb=length(b); if(p.z>-1.||la>80.)return 0.; float s=length(cross(a,b))/(la*lb); return (.62*exp(-s*s*90.)+.60*exp(-s*s*7.5))*smoothstep(la,la*.75,lb)*smoothstep(-.10,.42,lb/la+.12)*smoothstep(80.,40.,la)*step(0.,dot(a,b)); }`)
        .replace('#include <map_fragment>', `
gTun=smoothstep(uTun.x+1.,uTun.x-7.,vW.z)*smoothstep(uTun.y-1.,uTun.y+7.,vW.z); vec2 wp=vW.xz; vec3 Vv=cameraPosition-vW; float dist=length(Vv); Vv/=dist;
vec4 a1=texture2D(tAsphalt,wp/1.12), a2=texture2D(tAsphalt,wp.yx/1.93+.37);
vec4 n1=texture2D(tNoise,wp/vec2(7.,52.)), n2=texture2D(tNoise,wp/2.7), n3=texture2D(tNoise,wp/vec2(47.,130.)+.2);
vec4 a3=texture2D(tAsphalt,wp/5.9+.11), a4=texture2D(tAsphalt,wp.yx/.53+.71); float hgt=mix(mix(mix(a1.a,a2.a,.4),a3.a,.12),a4.a,.62*smoothstep(7.,1.4,dist));
float sF=smoothstep(4.6,1.2,dist), sE=0.; vec4 sT=vec4(0.); if(sF>.0){ sT=stones(mod(wp,64.)*88.+(a4.xy-.5)*1.5+(a1.xy-.5)*1.1); float rd=length(sT.xy); sE=smoothstep(.62,.16,rd+(a4.b-.5)*.35)*smoothstep(.22,.60,sT.w+(a1.b-.5)*.5); hgt=mix(hgt,hgt*.62+sE*(.22+.55*sT.w),sF*.80); }
float cx=wp.x>7.?wp.x-13.7:wp.x;
float lx=mod(cx+5.55,3.7)-1.85; float rut=exp(-pow((abs(lx)-.82)/.36,2.))*step(wp.x<0.?-9.:-5.55,cx)*step(cx,5.55);
float pud=smoothstep(.476,.532,n1.r*.36+n3.g*.57+n2.b*.04+(n3.a-.5)*.05+(n3.r-.5)*.22+rut*.075+smoothstep(4.9,6.4,cx)*.05-hgt*.035);
float damp_=smoothstep(.24,.46,n1.g*.6+n3.r*.4);
float c0=texture2D(tCrack,wp/9.3).r, crk=c0*smoothstep(.44,.54,n3.b); 
float seam=line(wp.x-1.98-.03*sin(wp.y*.7),.018,.012+fwidth(wp.x))*.7+line(mod(wp.y,46.)-23.-.22*(n2.r-.5)-.05*sin(wp.x*9.),.007,.008+fwidth(wp.y)*.6)*.75*smoothstep(.36,.5,n2.b);
vec3 alb=mix(vec3(.057,.0540,.0505),vec3(.036,.0346,.0330),damp_)*(.46+hgt*.90)*(.82+.36*a1.b)*mix(.9,1.18,smoothstep(.62,.95,a1.a*a1.b*1.7))*(.88+.24*n2.r); alb*=mix(1.,.34,pud); alb*=1.-.6*smoothstep(.05,.25,pud)*(1.-smoothstep(.5,1.,pud));
float tar=line(cx+3.1+.12*sin(wp.y*.31),.055,.01+fwidth(cx))*smoothstep(.45,.5,n3.r); alb*=1.-.7*tar;
alb*=1.-.3*rut; alb*=1.-.85*clamp(crk+seam,0.,1.);
float ax=fwidth(cx)*.8+.004, az=fwidth(wp.y)*.8+.01;
float dash=smoothstep(-az,az,3.-abs(mod(wp.y,18.)-9.));
float mk=max(line(abs(cx)-5.55,.078,ax)*(wp.x<-4.?dash:1.),line(abs(cx)-1.85,.066,ax)*dash);
float hz=mod(wp.y,96.)-48., gx=wp.x+7.9; // schraffiertes Feld in der linken Spur
mk=max(mk,step(abs(gx),.48)*step(abs(hz),1.0)*max(line(mod(hz,.42)-.21,.11,az),step(.42,abs(gx))));
float wear=smoothstep(.30,.52,n2.a*.5+n1.b*.35+hgt*.28);
mk*=mix(.25,1.,wear);
alb=mix(alb,vec3(.37,.365,.35)*(.60+.55*hgt),mk);
gSn=0.; if(uSnow>0.){ float ln=lx*sign(cx), sc_=(n2.r-.5)*1.1+(n3.g-.5)*.9+(texture2D(tNoise,wp/.83+.37).r-.5)*.55+(texture2D(tNoise,wp.yx/.21).g-.5)*.40*smoothstep(12.,3.,dist); gSn=uSnow*(1.-gTun)*smoothstep(.05,.42,sc_+(1.-rut)*.34+smoothstep(4.9,6.2,abs(cx))*.75*step(wp.x,7.)+smoothstep(-8.3,-9.,wp.x)*.6-.30+.42*(uSnow-1.)+smoothstep(10.,60.,dist)*.05); alb=mix(alb,vec3(.50,.54,.60)*(.72+.30*hgt),gSn); pud*=1.-gSn; mk*=1.-gSn; } diffuseColor.rgb=alb; gPud=pud;
float gs=mix(1.,.45,mk)*mix(1.,.04,pud);
vec2 g=((a1.xy-.5)*.31*(.55+.9*n2.b)+(a2.yx-.5)*.14+(a3.xy-.5)*.03+(a4.yx-.5)*.36*smoothstep(7.,1.,dist))*mix(1.15,.85,damp_)*gs*mix(.2,1.,smoothstep(16.,1.5,dist)); g+=(n2.rg-.5)*.05*(1.-pud);
g-=sT.xy*sE*.80*sF*gs*(.4+sT.w);
{ float kg=smoothstep(.44,.54,n3.b)*smoothstep(14.,5.,dist)*(1.-pud); g+=vec2(texture2D(tCrack,(wp+vec2(.014,0.))/9.3).r-c0,texture2D(tCrack,(wp+vec2(0.,.014))/9.3).r-c0)*kg*.30; }
if(dist<11.)g+=(1.-gTun)*rings(wp,uTime*1.1)*mix(.03,.060,pud)*smoothstep(11.,4.,dist);
g+=pud*(texture2D(tNoise,wp/1.3+uTime*.03).rg-.5)*.012;
gN=normalize(vec3(g.x*.66,1.,g.y*1.30));`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(mix(.40,.27,damp_),.09,pud),.88,gSn);')
        .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz); {vec3 dx=dFdx(gN),dy=dFdy(gN); roughnessFactor=sqrt(roughnessFactor*roughnessFactor+min(.24,3.2*(dot(dx,dx)+dot(dy,dy))));}')
        .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nradiance*=0.;\nfor(int i=0;i<8;i++){ vec4 q=uLamp[i]; if(q.w<=0.)continue; vec3 L_=q.xyz-vW; float d_=length(L_); if(d_>75.)continue; L_/=d_; float cn=smoothstep(.606,1.,dot(-L_,vec3(0.,-.036,.9994))); if(cn<=0.)continue; directLight.color=vec3(1.,.775,.503)*q.w*cn*getDistanceAttenuation(d_,75.,1.35); directLight.direction=(viewMatrix*vec4(L_,0.)).xyz; RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight); }\nreflectedLight.directDiffuse*=1.35; reflectedLight.directSpecular*=mix(mix(.12,.50,smoothstep(.22,.80,damp_*.5+n2.g*.95-.16)),.20,gPud); reflectedLight.directSpecular=reflectedLight.directSpecular/(1.+dot(reflectedLight.directSpecular,vec3(.33))*1.7);')
        .replace('#include <opaque_fragment>', `
{ vec2 vh=normalize(Vv.xz+1e-5); float al=dot(gN.xz,vh), la=dot(gN.xz,vec2(vh.y,-vh.x)); float ndv=clamp(Vv.y,.0,1.);
 float sig=mix(mix(.125,.088,damp_),.005,pud);
 vec4 rc=uReflMat*vec4(vW,1.); vec2 ruv=rc.xy/rc.w;
 vec2 dn=vec2(uDn.x/uDn.z,uDn.y), sd=vec2(-uDn.y,uDn.x*uDn.z); ruv+=sd*la*1.4*ndv*1.5+dn*(al>0.?al:al*.25)*.75;
 float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+uTime*3.));
 float spread=sig*7.2; float lod=clamp(log2(max(1.,spread/10.*uReflH))+.3,0.,5.);
 vec3 acc=vec3(0.);float wt=0.;
 for(int i=0;i<10;i++){float t=(float(i)+j)/10.;float w=exp(-2.4*t);acc+=min(textureLod(tRefl,ruv+sd*(fract(j*7.+float(i)*.618)-.5)*sig*ndv*1.5+dn*t*spread,lod).rgb,vec3(5.))*w;wt+=w;}
 acc/=wt; float al_=max(acc.r,max(acc.g,acc.b)); acc*=mix(mix(.60,1.,smoothstep(.22,.80,al_)),1.18,pud); acc*=mix(vec3(1.),vec3(1.10,.92,.68),smoothstep(.35,1.6,al_)*(1.-pud*.5)); acc*=1./(1.+al_*.22); { float gr=mix(a1.a,a4.a,.5), br=smoothstep(.22,1.1,al_)*(1.-pud); acc*=mix(1.,(.52+1.25*gr)*1.22,br*smoothstep(60.,14.,dist)*smoothstep(1.5,5.,dist)); } float sh=1.;
#if NUM_SPOT_LIGHT_SHADOWS > 0
 sh=getShadow(spotShadowMap[0],spotLightShadows[0].shadowMapSize,1.,spotLightShadows[0].shadowBias,spotLightShadows[0].shadowRadius,vSpotLightCoord[0]);
#endif
 float nv=clamp(dot(gN,Vv),0.,1.); float fr=.02+.98*pow(1.-nv,5.);
 { vec3 up_=(viewMatrix*vec4(0.,1.,0.,0.)).xyz, e_=-vViewPosition; float fa=0.;
#if NUM_SPOT_LIGHTS > 0
 for(int i=0;i<NUM_SPOT_LIGHTS;i++) if(spotLights[i].color.r>.01) fa+=fan(spotLights[i].position,e_,up_);
#endif
 for(int i=0;i<8;i++) if(uLamp[i].w>0.) fa+=fan((viewMatrix*vec4(uLamp[i].xyz,1.)).xyz,e_,up_); fa=fa/(1.+fa*.35); float gk_=mix(a1.a,a4.a,.5); outgoingLight+=vec3(1.,.80,.55)*fa*.105*mix(.12+3.6*gk_*gk_,(.40+1.4*gk_)*clamp(.36-gN.z*3.6,.06,2.8),smoothstep(9.,2.5,dist)*(1.-pud))*(1.-pud*.50)*mix(.10,1.,sh)*(1.-.5*mk)*(1.-.55*gSn); }
 outgoingLight+=acc*fr*(1.-.90*gSn)*mix(mix(.46,.86,damp_)*mix(.80,1.,sh),mix(.85,1.,sh),pud)*mix(1.,.6,mk)*(1.-.5*clamp(crk+seam,0.,1.)); outgoingLight*=mix(.52,1.,sh);
 if(gTun>0.){ vec3 L=vec3(0.); float zc=(floor(vW.z/8.)+.5)*8., tx=vW.x<7.5?-1.12:15.6; for(int i=-1;i<=1;i++)for(int k=0;k<2;k++){ vec3 l=vec3(tx+(k==0?-3.6:3.6),6.05,zc+float(i)*8.)-vW; float d=length(l); L+=vec3(1.,.70,.38)*max(0.,dot(gN,l/d))/(1.+d*d*.09); } outgoingLight=mix(outgoingLight,outgoingLight*.72+alb*L*2.6*mix(.75,1.,sh),gTun); } }
#include <opaque_fragment>`);
    };
    const mesh = this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(31.4, 1400, 1, 60).rotateX(-Math.PI / 2), m);
    mesh.position.set(6.85, 0, -500); mesh.receiveShadow = true; scene.add(mesh);
  }
  k = .5; skip = false; odd = 0;
  resize(w, h) { this.rt.setSize(Math.round(w * this.k), Math.round(h * this.k)); this.uniforms.uReflH.value = h * this.k; this.odd = 0; }
  render(renderer, scene, cam) {
    if (this.skip && this.odd++ % 2) return; // sparsame Stufe: Spiegelung nur in jedem zweiten Bild
    const v = this.cam, p = new THREE.Vector3(), t = new THREE.Vector3(0, 0, -1), u = new THREE.Vector3(0, 1, 0);
    cam.updateMatrixWorld(); p.setFromMatrixPosition(cam.matrixWorld);
    const q = cam.getWorldQuaternion(new THREE.Quaternion()); t.applyQuaternion(q); u.applyQuaternion(q);
    v.position.set(p.x, -p.y, p.z); v.up.set(u.x, -u.y, u.z); v.lookAt(p.x + t.x, -(p.y + t.y), p.z + t.z);
    v.projectionMatrix.copy(cam.projectionMatrix); v.projectionMatrixInverse.copy(cam.projectionMatrixInverse); v.updateMatrixWorld(); { const d = new THREE.Vector3(0, 1, 0).transformDirection(v.matrixWorldInverse), l = Math.hypot(d.x, d.y); if (l > .05) this.uniforms.uDn.value.set(d.x / l, d.y / l, cam.aspect); }
    this.uniforms.uReflMat.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    this.mesh.visible = false; if (this.extra) this.extra.visible = false; const sa = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, v); renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = sa; this.mesh.visible = true; if (this.extra) this.extra.visible = true;
  }
  update(z, t) { this.mesh.position.z = Math.round(z / 18) * 18 - 500; this.uniforms.uTime.value = t; }
}
