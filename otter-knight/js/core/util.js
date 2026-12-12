'use strict';
// Espacio de nombres global del juego. Se usan <script> clásicos (sin módulos ES)
// para que el juego arranque con doble clic en index.html, sin servidor.
window.OG = window.OG || {};

(function (OG) {
  OG.W = 480;          // resolución interna (pixel art), se escala al tamaño de la ventana
  OG.H = 270;
  OG.TILE = 16;

  OG.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  OG.lerp = (a, b, t) => a + (b - a) * t;
  OG.dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
  OG.angDiff = (a, b) => {
    let d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  };
  OG.rand = (a, b) => a + Math.random() * (b - a);
  OG.randi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  OG.pick = arr => arr[Math.floor(Math.random() * arr.length)];
  OG.chance = p => Math.random() < p;
  OG.decay = (v, k, dt) => v * Math.pow(k, dt * 60); // amortiguación independiente del framerate

  // RNG determinista (xorshift32) para la generación procedural reproducible.
  OG.RNG = function (seed) {
    let s = (seed >>> 0) || 1;
    const next = () => {
      s ^= s << 13; s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
    return {
      next,
      range: (a, b) => a + next() * (b - a),
      int: (a, b) => Math.floor(a + next() * (b - a + 1)),
      pick: arr => arr[Math.floor(next() * arr.length)],
      chance: p => next() < p,
    };
  };

  OG.hash2 = (x, y) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };

  // ---- Color ----
  OG.hexToRgb = hex => {
    let h = hex.replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  OG.rgbToHex = (r, g, b) =>
    '#' + [r, g, b].map(v => OG.clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  // amt < 0 oscurece, amt > 0 aclara
  OG.shade = (hex, amt) => {
    const [r, g, b] = OG.hexToRgb(hex);
    if (amt < 0) return OG.rgbToHex(r * (1 + amt), g * (1 + amt), b * (1 + amt));
    return OG.rgbToHex(r + (255 - r) * amt, g + (255 - g) * amt, b + (255 - b) * amt);
  };

  OG.makeCanvas = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    return [c, x];
  };

  // Persistencia local (try/catch: en modo privado puede fallar).
  OG.store = {
    load(key, def) {
      try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : def; } catch (e) { return def; }
    },
    save(key, val) {
      try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* sin almacenamiento */ }
    },
  };
})(window.OG);
