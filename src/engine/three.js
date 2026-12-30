export const $ = id => document.getElementById(id);

export const progress = (p, m) => {
  $('bar').firstChild.style.width = p + '%';
  $('loadmsg').textContent = m;
};

export function fail(msg) {
  $('loading').classList.remove('hide');
  $('loading').style.background = '#07101d';
  progress(100, msg);
}

addEventListener('error', e => fail('The game hit an error: ' + e.message + '. Reload the page to try again.'));
addEventListener('unhandledrejection', e => fail('The game hit an error: ' + (e.reason?.message || e.reason)));

let THREE;
for (const u of [
  'https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/three.module.min.js',
  'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js',
  'https://unpkg.com/three@0.160.0/build/three.module.min.js'
]) {
  try {
    THREE = await import(u);
    break;
  } catch (e) {
    console.warn('engine source failed', u);
  }
}

if (!THREE) {
  fail('The 3D engine could not be downloaded. Check your connection and reload.');
  throw new Error('no three');
}

export { THREE };
