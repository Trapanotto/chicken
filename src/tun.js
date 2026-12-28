import * as THREE from 'three';
// Tunnel in Weltkoordinaten: Einfahrt, Ausfahrt (von Strasse, Regen und Licht gemeinsam benutzt)
export const uTun = { value: new THREE.Vector2(1e6, 1e6) };
// Tageslicht (1 = Dämmerung wie zu Beginn) und Schneedecke, von allen Materialien gemeinsam benutzt
export const uDay = { value: 1 }, uSnow = { value: 0 };
// Schnee auf Wiese und Bäumen
export const snowy = (m, k) => { m.customProgramCacheKey = () => 'schnee' + k; m.onBeforeCompile = s => { s.uniforms.uSnow = uSnow; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSw=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSnow; varying vec3 vSw;').replace('#include <map_fragment>', `#include <map_fragment>
if(uSnow>0.){ float q=fract(sin(dot(floor(vSw.xz*${k > .8 ? '1.3' : '5.'}+vSw.y*4.),vec2(12.99,78.2)))*43758.5), l=dot(diffuseColor.rgb,vec3(.33)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.60,.64,.70)*(.86+.14*q),uSnow*${k.toFixed(2)}*${k > .8 ? '1.' : 'smoothstep(.25,.85,q*.6+l*6.)'}); }`); }; return m; };
