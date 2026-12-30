import { THREE } from './three.js';
import { renderer } from './renderer.js';

export const tex = (w, h, draw, repeat) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  t.userData = { c, g };
  return t;
};

let seed = 7;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export const noise = (base, n, amp, rep) => tex(256, 256, (g, w, h) => {
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${rnd() < .5 ? 0 : 255},${rnd() < .5 ? 0 : 255},${rnd() < .5 ? 0 : 255},${rnd() * amp})`;
    g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3);
  }
}, rep);

export const std = (color, roughness = .8, metalness = 0, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

export const glow = (color, i = 1) =>
  std(0x111111, .5, 0, { emissive: color, emissiveIntensity: i });

export const envU = { top: { value: new THREE.Color(0x4079d9) }, bot: { value: new THREE.Color(0xd9e3f2) } };
export const envScene = new THREE.Scene();
envScene.add(new THREE.Mesh(
  new THREE.SphereGeometry(50, 24, 12),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: envU,
    vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 top,bot;varying vec3 p;void main(){float h=normalize(p).y;vec3 c=h>0.?mix(bot,top,pow(h,.6)):mix(bot*.45,vec3(.12,.11,.1),-h);c+=bot*smoothstep(.05,.0,abs(h-.12))*.6;gl_FragColor=vec4(c,1.);}'
  })
));

export const pm = new THREE.PMREMGenerator(renderer);
let envRT = pm.fromScene(envScene);
export const getEnvRT = () => envRT;
export const setEnvRT = rt => { envRT = rt; };

const envMap = envRT.texture;
export const envMats = [];

export function merge(root) { // bake static parts into one mesh per material to save draw calls
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const sets = new Map();
  const gone = [];
  const made = [];

  const walk = o => {
    if (o !== root && o.userData.keep) return;
    if (o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material)) {
      const k = o.material.uuid + o.castShadow;
      if (!sets.has(k)) sets.set(k, { m: o.material, sh: o.castShadow, list: [] });
      sets.get(k).list.push(o);
      gone.push(o);
    }
    o.children.forEach(walk);
  };
  walk(root);

  for (const { m, sh, list } of sets.values()) {
    const parts = list.map(o => {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      return g;
    });
    const out = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
      const n = parts.reduce((t, g) => t + g.attributes.position.count, 0);
      const arr = new Float32Array(n * size);
      let at = 0;
      for (const g of parts) {
        if (g.attributes[name]) arr.set(g.attributes[name].array, at);
        at += g.attributes.position.count * size;
      }
      out.setAttribute(name, new THREE.BufferAttribute(arr, size));
    }
    parts.forEach(g => g.dispose());
    const q = new THREE.Mesh(out, m);
    q.castShadow = sh;
    q.receiveShadow = true;
    root.add(q);
    made.push(out);
  }
  gone.forEach(o => o.removeFromParent());
  return made;
}

export const CYL8 = new THREE.CylinderGeometry(1, 1, 1, 8);
export const BOX = new THREE.BoxGeometry(1, 1, 1);
export const CYL = new THREE.CylinderGeometry(1, 1, 1, 16);
export const SPH = new THREE.SphereGeometry(1, 16, 12);

export const MAT = {
  white: std(0xe4e8ee, .26, .62, { envMap, envMapIntensity: 1.1 }),
  blue: std(0x0b57c4, .28, .5, { envMap }),
  sky: std(0x35a7e8, .3, .4, { envMap }),
  dark: std(0x1b2027, .6, .3),
  black: std(0x0a0c10, .4, .2),
  glass: std(0x0d1b2c, .05, .9, { envMap, envMapIntensity: 1.6 }),
  steel: std(0x9aa3ad, .3, .85, { envMap }),
  rail: std(0x8b8580, .35, .85, { envMap }),
  rust: std(0x4a3b32, .8, .3),
  concrete: std(0xb9b4aa, .9, 0, { map: noise('#d8d4cc', 2500, .12, [2, 2]) }),
  deck: std(0x9d988f, .95),
  floor: std(0xcfc8ba, .55, 0, { map: noise('#d9d2c4', 1500, .15, [4, 30]) }),
  tunnel: std(0x6a6c70, .95, 0, { map: noise('#aaa', 3000, .2, [3, 2]) }),
  tile: std(0xd8dde2, .35, .1),
  yellow: std(0xf2c300, .6),
  paint: std(0xf4f4f0, .6),
  red: std(0xc4352b, .5),
  roof: std(0x2f6fb5, .45, .5, { envMap, side: THREE.DoubleSide }),
  ground: std(0xa59a7e, 1, 0, { map: noise('#b5a98c', 5000, .18, [1, 2]) }),
  road: std(0x3b3d41, .95),
  water: std(0x2e6172, .12, .8, { envMap, envMapIntensity: 1.3 }),
  trunk: std(0x6b4a30, .9),
  leaf: std(0x3f7a35, .9),
  rubber: std(0x22242a, .9),
  skin: std(0xb57d56, .8),
  lamp: glow(0xfff2d0, .9),
  head: glow(0xffffff, 3),
  tail: glow(0xff2a1a, 2),
  interior: std(0x8d96a0, .7, 0, { emissive: 0xffdfae, emissiveIntensity: .45 }),
  wheel: std(0xc3c8cf, .25, .9, { envMap }),
  screen: new THREE.MeshStandardMaterial({ color: 0x14253a, roughness: .03, metalness: .9, transparent: true, opacity: .5, envMap, envMapIntensity: 2, side: THREE.DoubleSide }),
  winGlass: new THREE.MeshStandardMaterial({ color: 0x9cc4dd, roughness: .05, metalness: .6, transparent: true, opacity: .3, envMap, envMapIntensity: 1.6, depthWrite: false }),
  paver: std(0xb08a72, .95, 0, { map: noise('#c9ab94', 2200, .2, [2, 4]) }),
  leaf2: std(0x5c8f36, .9),
  stone: std(0xd9c6a3, .85),
  autoG: std(0x2e8b3d, .55, .2),
  lampG: glow(0x1dff6a, 1.2),
  sigR: glow(0xff1e1e, 0),
  sigY: glow(0xffb300, 0),
  sigG: glow(0x1dff6a, 0)
};

for (const k in MAT) if (MAT[k].envMap) envMats.push(MAT[k]);
export const PAINTS = [0xd33a2c, 0xf2f2f2, 0x2a5fb0, 0x555b63, 0xe3a21a].map(c => std(c, .3, .5, { envMap }));
envMats.push(...PAINTS);

export const mesh = (geo, mat, parent, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, shadow = true) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
};

export const box = (p, mat, w, h, d, x, y, z, sh) => mesh(BOX, mat, p, x, y, z, w, h, d, sh);
export const cyl = (p, mat, r, h, x, y, z, sh) => mesh(CYL, mat, p, x, y, z, r, h, r, sh);
export const plane = (p, m, w, h, x, y, z, ry) => {
  const q = mesh(new THREE.PlaneGeometry(w, h), m, p, x, y, z, 1, 1, 1, false);
  q.rotation.y = ry;
  return q;
};

/* facades: three height classes, several styles, lit windows at night */
export const ROOF = std(0x8f877b, .95);
export const facadeMats = [];

function facade(cols, floors, style, wall, trim) {
  const W = 256;
  const H = floors * 48 + 16;
  const paint = night => tex(W, H, g => {
    g.fillStyle = night ? '#000' : wall;
    g.fillRect(0, 0, W, H);
    const cw = W / cols;
    for (let f = 0; f < floors; f++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cw;
        const y = 8 + f * 48;
        const lit = rnd() < .42;
        const win = night
          ? (lit ? ['#ffd58a', '#fff0c8', '#cfe4ff'][rnd() * 3 | 0] : '#000')
          : (style === 'glass' ? ['#6f93b4', '#86a8c4', '#5d80a0'] : ['#33495f', '#425c74', '#2a3b4d'])[rnd() * 3 | 0];
        if (style === 'glass') {
          g.fillStyle = win;
          g.fillRect(x + 2, y + 3, cw - 4, 40);
          if (!night) {
            g.fillStyle = trim;
            g.fillRect(x, y + 43, cw, 5);
          }
        } else {
          g.fillStyle = win;
          g.fillRect(x + cw * .2, y + 8, cw * .6, 28);
          if (!night) {
            g.fillStyle = trim;
            g.fillRect(x + cw * .16, y + 5, cw * .68, 3);
            g.fillRect(x + cw * .49, y + 8, 2, 28);
            if (style === 'balcony' && c % 2 === 0) {
              g.fillStyle = trim;
              g.fillRect(x + cw * .08, y + 32, cw * .84, 4);
              for (let b = 0; b < 6; b++) g.fillRect(x + cw * .1 + b * cw * .15, y + 34, 2, 12);
              if (rnd() < .4) {
                g.fillStyle = ['#c0392b', '#2874a6', '#d4ac0d'][rnd() * 3 | 0];
                g.fillRect(x + cw * .2, y + 35, cw * .25, 10);
              }
            }
            if (rnd() < .18) {
              g.fillStyle = '#dcdcd6';
              g.fillRect(x + cw * .62, y + 37, cw * .24, 9);
            }
          }
        }
      }
    }
    if (!night) {
      g.fillStyle = 'rgba(60,40,20,.12)';
      for (let i = 0; i < 40; i++) g.fillRect(rnd() * W, rnd() * H, 2, 10 + rnd() * 30);
    }
  });
  const m = std(0xffffff, style === 'glass' ? .3 : .85, 0, {
    map: paint(false),
    emissive: 0xffffff,
    emissiveMap: paint(true),
    emissiveIntensity: 0
  });
  facadeMats.push(m);
  return [m, ROOF];
}

export const FAC = [
  [facade(4, 3, 'plain', '#d8c3a0', '#8a6a4a'), facade(4, 3, 'balcony', '#c7d3c0', '#64705c'), facade(4, 3, 'plain', '#c98468', '#efe3d0')],
  [facade(5, 6, 'balcony', '#e2d5bd', '#8d735a'), facade(5, 6, 'plain', '#b9785c', '#f0e2cc'), facade(5, 6, 'balcony', '#d6dbe0', '#6c7784')],
  [facade(6, 11, 'glass', '#b9ccdd', '#eef3f7'), facade(6, 11, 'balcony', '#ddc9a8', '#80684e'), facade(6, 11, 'glass', '#9dbcc4', '#dfeaec')]
];

export const SHOPS = ['કિરાણા સ્ટોર', 'ચા · CHAI', 'મેડિકલ', 'फ़ैशन हब', 'MOBILE', 'ફરસાણ', 'BANK', 'સાડી ઘર'].map((t, i) =>
  std(0xffffff, .7, 0, {
    map: tex(256, 64, g => {
      g.fillStyle = ['#b3261e', '#1b5e9e', '#1d7a46', '#7b3f98', '#c9710c', '#0f6d73', '#2b3a55', '#a02060'][i];
      g.fillRect(0, 0, 256, 64);
      g.fillStyle = '#fff';
      g.font = 'bold 30px system-ui,sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(t, 128, 34, 240);
    }),
    emissive: 0xffffff,
    emissiveIntensity: 0
  })
);
SHOPS.forEach(m => { m.emissiveMap = m.map; });

const glowTex = tex(128, 128, g => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,214,150,1)');
  r.addColorStop(1, 'rgba(255,214,150,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
});
export const POOL = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 });
export const PLANE = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
export const TREE = new THREE.IcosahedronGeometry(1, 1);
export const DOME = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
export const SPIRE = new THREE.ConeGeometry(1, 1, 8);
export const LAMPS = { r: glow(0xff2a1a, 3), y: glow(0xffb300, .1), g: glow(0x20ff70, .1) }; // street traffic signals
