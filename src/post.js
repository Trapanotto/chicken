import * as THREE from 'three';
import { FinalShader } from './fx.js';

// Nachbearbeitung: Szene mit Kantenglättung rendern, Leuchten über eine Pyramide aus kleinen Bildern, dann ein einziger Schlussdurchgang
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
const LEVELS = 6;

export class Post {
  constructor() {
    const o = { type: THREE.HalfFloatType, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.down = []; this.up = []; for (let i = 0; i < LEVELS; i++) { this.down.push(new THREE.WebGLRenderTarget(2, 2, o)); if (i < LEVELS - 1) this.up.push(new THREE.WebGLRenderTarget(2, 2, o)); }
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    this.d = pass(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first;
      vec3 s(float x,float y){ return min(texture2D(t,vUv+px*vec2(x,y)).rgb,vec3(24.)); }
      void main(){ vec3 c=s(0.,0.)*.125+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125+(s(-2.,0.)+s(2.,0.)+s(0.,-2.)+s(0.,2.))*.0625+(s(-2.,-2.)+s(2.,-2.)+s(-2.,2.)+s(2.,2.))*.03125;
        if(first>.5) c*=smoothstep(1.3,1.31,dot(c,vec3(.299,.587,.114))); gl_FragColor=vec4(c,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.u = pass(`varying vec2 vUv; uniform sampler2D t,b; uniform vec2 px;
      vec3 s(float x,float y){ return texture2D(t,vUv+px*vec2(x,y)).rgb; }
      void main(){ vec3 c=s(0.,0.)*.25+(s(-1.,0.)+s(1.,0.)+s(0.,-1.)+s(0.,1.))*.125+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.0625; gl_FragColor=vec4(texture2D(b,vUv).rgb+c,1.); }`, { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() } });
    this.f = pass(FinalShader.fragmentShader, THREE.UniformsUtils.clone(FinalShader.uniforms)); this.uniforms = this.f.uniforms;
  }
  size(w, h) { w = Math.round(w); h = Math.round(h); this.main.setSize(w, h); for (let i = 0; i < LEVELS; i++) { const a = Math.max(2, w >> (i + 1)), b = Math.max(2, h >> (i + 1)); this.down[i].setSize(a, b); this.up[i]?.setSize(a, b); } }
  run(r, m, to) { this.quad.material = m; r.setRenderTarget(to); r.render(this.scene, this.cam); }
  render(r, scene, cam) {
    r.setRenderTarget(this.main); r.clear(); r.render(scene, cam);
    const shadows = r.shadowMap.autoUpdate, clear = r.autoClear; r.shadowMap.autoUpdate = false; r.autoClear = false; let src = this.main;
    for (let i = 0; i < LEVELS; i++) { const u = this.d.uniforms; u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.first.value = i ? 0 : 1; this.run(r, this.d, this.down[i]); src = this.down[i]; }
    for (let i = LEVELS - 2; i >= 0; i--) { const u = this.u.uniforms; u.t.value = src.texture; u.b.value = this.down[i].texture; u.px.value.set(1 / src.width, 1 / src.height); this.run(r, this.u, this.up[i]); src = this.up[i]; }
    this.uniforms.tDiffuse.value = this.main.texture; this.uniforms.tB.value = src.texture; this.run(r, this.f, null); r.shadowMap.autoUpdate = shadows; r.autoClear = clear;
  }
}
