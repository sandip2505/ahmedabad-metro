import { THREE, $, fail } from './three.js';

export const canvas = $('view');
export let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  fail('This browser could not start WebGL. Try a recent desktop Chrome, Edge or Firefox with hardware acceleration on.');
  throw e;
}

renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
renderer.info.autoReset = false;

canvas.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  fail('The graphics context was lost. Reload the page.');
});

export const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xbfd3e8, 180, 900);
export const camera = new THREE.PerspectiveCamera(65, 1, .15, 2500);

/* ---------- sky and light ---------- */
export const skyU = {
  top: { value: new THREE.Color() },
  bot: { value: new THREE.Color() },
  sunDir: { value: new THREE.Vector3() },
  sunCol: { value: new THREE.Color() },
  night: { value: 0 }
};

export const sky = new THREE.Mesh(
  new THREE.SphereGeometry(1800, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: skyU,
    vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 top,bot,sunDir,sunCol;uniform float night;varying vec3 p;float hs(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*43758.5);}float ns(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}void main(){vec3 d=normalize(p);vec3 c=mix(bot,top,pow(max(d.y,0.),.55));vec2 q=d.xz/(d.y+.18)*2.2;float cl=ns(q)*.55+ns(q*2.3)*.3+ns(q*5.1)*.15;c=mix(c,bot*1.15+sunCol*.12*(1.-night),smoothstep(.52,.8,cl)*smoothstep(.02,.2,d.y)*.75);vec2 sq=vec2(atan(d.z,d.x)*220.,d.y*220.);c+=vec3(step(.996,hs(floor(sq)))*smoothstep(.1,.4,d.y)*step(.9,night));float s=max(dot(d,sunDir),0.);c+=sunCol*(pow(s,900.)*3.+pow(s,12.)*.25);gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}'
  })
);
scene.add(sky);

export const hemi = new THREE.HemisphereLight(0xcfe4ff, 0x7a6a50, 1);
scene.add(hemi);

export const sun = new THREE.DirectionalLight(0xfff0d8, 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 260 });
sun.shadow.bias = -.0004;
sun.shadow.normalBias = .04;
scene.add(sun, sun.target);

/* ---------- bloom ---------- */
const rtOpt = { type: THREE.HalfFloatType, depthBuffer: false };
const rtMain = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
const rtB = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(1, 1, rtOpt));
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
const quadScene = new THREE.Scene();
quad.frustumCulled = false;
quadScene.add(quad);

const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const pass = (uniforms, fs) => new THREE.ShaderMaterial({
  uniforms,
  vertexShader: VS,
  fragmentShader: 'varying vec2 v;' + fs,
  depthTest: false,
  depthWrite: false
});

export const bright = pass(
  { t: { value: null }, th: { value: 1.3 } },
  'uniform sampler2D t;uniform float th;void main(){vec3 c=texture2D(t,v).rgb;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(min(c*max(l-th,0.)/max(l,.001),vec3(6.)),1.);}'
);
const blur = pass(
  { t: { value: null }, d: { value: new THREE.Vector2() } },
  'uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,v).rgb*.227;c+=(texture2D(t,v+d*1.385).rgb+texture2D(t,v-d*1.385).rgb)*.316;c+=(texture2D(t,v+d*3.231).rgb+texture2D(t,v-d*3.231).rgb)*.07;gl_FragColor=vec4(c,1.);}'
);
export const mix_ = pass(
  { t: { value: rtMain.texture }, a: { value: rtB[0].texture }, b: { value: rtB[2].texture }, k: { value: .4 } },
  'uniform sampler2D t,a,b;uniform float k;void main(){gl_FragColor=vec4(texture2D(t,v).rgb+(texture2D(a,v).rgb+texture2D(b,v).rgb)*k,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'
);

const run = (m, to) => {
  quad.material = m;
  renderer.setRenderTarget(to);
  renderer.render(quadScene, quadCam);
};

let useBloom = true;
export function setUseBloom(val) {
  useBloom = val;
}

export function sizeTargets() {
  const v = renderer.getDrawingBufferSize(new THREE.Vector2());
  const w = v.x | 0;
  const h = v.y | 0;
  rtMain.setSize(w, h);
  rtB.forEach((t, i) => {
    const d = i < 2 ? 4 : 8;
    t.setSize(Math.max(1, w / d | 0), Math.max(1, h / d | 0));
  });
}

export function render() {
  renderer.info.reset();
  if (!useBloom) {
    renderer.setRenderTarget(null);
    renderer.render(scene, camera);
    return;
  }
  renderer.setRenderTarget(rtMain);
  renderer.render(scene, camera);
  bright.uniforms.t.value = rtMain.texture;
  run(bright, rtB[0]);
  for (const [a, b] of [[0, 1], [2, 3]]) {
    if (a) {
      blur.uniforms.t.value = rtB[0].texture;
      blur.uniforms.d.value.set(0, 0);
      run(blur, rtB[2]);
    }
    blur.uniforms.t.value = rtB[a].texture;
    blur.uniforms.d.value.set(1 / rtB[a].width, 0);
    run(blur, rtB[b]);
    blur.uniforms.t.value = rtB[b].texture;
    blur.uniforms.d.value.set(0, 1 / rtB[a].height);
    run(blur, rtB[a]);
  }
  run(mix_, null);
}

export function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  sizeTargets();
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}

addEventListener('resize', resize);
