'use strict';
// Generación de todo el pixel art en tiempo de carga (sin hojas de sprites externas).
// - Los sprites se definen como filas de caracteres -> paleta.
// - El contorno oscuro se añade automáticamente (pase de "outline").
// - La nutria se COMPONE por partes, lo que permite animarla, recolorearla y vestirla.
(function (OG) {
  const mk = OG.makeCanvas;

  function paint(ctx, rows, pal, ox, oy) {
    for (let y = 0; y < rows.length; y++) {
      const r = rows[y];
      for (let x = 0; x < r.length; x++) {
        const col = pal[r[x]];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }
  }

  function outline(c, color) {
    const x = c.getContext('2d');
    const w = c.width, h = c.height;
    const img = x.getImageData(0, 0, w, h), d = img.data;
    const [r, g, b] = OG.hexToRgb(color);
    const solid = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) solid[i] = d[i * 4 + 3] > 0 ? 1 : 0;
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      const i = yy * w + xx;
      if (solid[i]) continue;
      if ((xx > 0 && solid[i - 1]) || (xx < w - 1 && solid[i + 1]) || (yy > 0 && solid[i - w]) || (yy < h - 1 && solid[i + w])) {
        d[i * 4] = r; d[i * 4 + 1] = g; d[i * 4 + 2] = b; d[i * 4 + 3] = 255;
      }
    }
    x.putImageData(img, 0, 0);
    return c;
  }

  function white(c) {
    const [w, x] = mk(c.width, c.height);
    x.drawImage(c, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = '#ffffff';
    x.fillRect(0, 0, c.width, c.height);
    return w;
  }

  function fromRows(rows, pal, outlineColor) {
    const w = Math.max(...rows.map(r => r.length)), h = rows.length, p = outlineColor ? 1 : 0;
    const [c, x] = mk(w + p * 2, h + p * 2);
    paint(x, rows, pal, p, p);
    if (outlineColor) outline(c, outlineColor);
    c.white = white(c);
    return c;
  }

  function disc(x, cx, cy, r, col) {
    x.fillStyle = col;
    for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++)
      if (xx * xx + yy * yy <= r * r + r * 0.6) x.fillRect(cx + xx, cy + yy, 1, 1);
  }

  // =====================================================================
  //  NUTRIA (protagonista) — fotogramas extraídos de la hoja de animaciones del usuario
  //  (js/data/otter_frames.js, generado por tools/extraer_nutria.py). Están indexados por
  //  paleta, así que el pelaje y las gafas se recolorean sin redibujar.
  // =====================================================================
  const ANIMS = {
    idle: { fps: 2.2, loop: true, frames: ['idle', 'idleB'] },
    run: { fps: 11, loop: true, frames: ['run0', 'run1', 'run2', 'run3'] },
    attack: { fps: 10, loop: false, frames: ['attack'] },
    hurt: { fps: 8, loop: false, frames: ['hurt'] },
    jump: { fps: 8, loop: false, frames: ['jump'] },
    fall: { fps: 8, loop: false, frames: ['fall'] },
    success: { fps: 4, loop: true, frames: ['success', 'successB'] },
    surprise: { fps: 6, loop: true, frames: ['surprise', 'surpriseB'] },
  };

  // Fotograma de "respiración": baja 1 px todo lo que está por encima de la cintura.
  function breathe(f) {
    const rows = f.rows.slice(), cut = Math.floor(rows.length * 0.55);
    rows.splice(cut, 1);
    rows.unshift('.'.repeat(rows[0].length));
    return { rows, glasses: [f.glasses[0], f.glasses[1] + 1, f.glasses[2], f.glasses[3] + 1] };
  }
  function frameData(name) {
    const F = OG.OTTER_FRAMES;
    if (name === 'idleB') return F._idleB || (F._idleB = breathe(F.idle));
    if (name === 'successB') return F._successB || (F._successB = breathe(F.success));
    if (name === 'surpriseB') return F._surpriseB || (F._surpriseB = breathe(F.surprise));
    return F[name];
  }

  function otterPalette(look) {
    const skin = OG.skinById ? OG.skinById(look.skin) : {};
    const fur = skin.fur || look.fur || '#c8642a';
    const cream = skin.cream || '#f0cc9a';
    const gl = look.glasses || '#e0281e';
    return {
      o: OG.shade(fur, -0.78), d: OG.shade(fur, -0.4), b: fur, l: OG.shade(fur, 0.22),
      c: cream, s: OG.shade(cream, -0.24), g: gl, r: OG.shade(gl, -0.45),
      k: '#140c0c', w: '#ffffff', outline: OG.shade(fur, -0.82),
    };
  }

  const PAD = 8; // margen para sombreros/capas que sobresalen del fotograma
  function handOf(f, belly, w, h) {
    if (f.hand) return f.hand;
    const g = f.glasses, has = g[2] - g[0] > 3;
    const y0 = has ? g[3] + 5 : Math.round(h * 0.35), y1 = Math.min(h - 6, y0 + 12);
    let best = null;
    for (let y = y0; y <= y1; y++) {
      const r = f.rows[y] || '';
      for (let x = r.length - 1; x > belly; x--) {
        if (r[x] !== '.') { if (!best || x > best[0]) best = [x, y]; break; }
      }
    }
    f.hand = best ? [best[0] - 1, best[1]] : [Math.round(belly + 6), Math.round(h * 0.5)];
    return f.hand;
  }
  const otterCache = new Map();
  function composeOtter(look, frameName) {
    const f = frameData(frameName);
    const pal = otterPalette(look);
    const skin = OG.skinById(look.skin);
    const w = f.rows[0].length, h = f.rows.length;
    const [c, x] = mk(w + PAD * 2, h + PAD * 2);
    // anclas: gafas (cabeza) y torso (justo debajo de la cabeza)
    const gx = PAD + f.glasses[0], gy = PAD + f.glasses[1];
    const anchor = ov => ov.on === 'head' ? [gx + ov.at[0] - 5, gy + ov.at[1] - 5] : [gx + ov.at[0] - 4, gy + ov.at[1] + 8];
    const drawOv = layer => {
      for (const ov of skin.overlays || []) {
        if ((ov.layer || 'front') !== layer) continue;
        const [ax, ay] = anchor(ov);
        paint(x, ov.rows, Object.assign({}, pal, ov.pal), ax, ay);
      }
    };
    drawOv('back');
    paint(x, f.rows, pal, PAD, PAD);
    drawOv('torso');
    drawOv('front');
    outline(c, pal.outline);
    // Ancla = pies, centrada en la barriga (crema): estable aunque la cola cambie de lado
    let sx = 0, n = 0;
    f.rows.forEach(r => { for (let i = 0; i < r.length; i++) if (r[i] === 'c' || r[i] === 's') { sx += i; n++; } });
    const belly = n ? sx / n : w * 0.5;
    c.ax = Math.round(PAD + belly);
    c.ay = PAD + h;
    // Mano = pata delantera real: el píxel más adelantado en la franja bajo la cabeza
    c.hand = (frameName === 'hurt' ? [Math.round(belly + 4), Math.round(h * 0.52)] : handOf(f, belly, w, h)).map(v => v + PAD);
    c.white = white(c);
    return c;
  }

  OG.Otter = {
    ANIMS, AX: 14, AY: 34,
    palette: otterPalette,
    frame(look, anim, fi) {
      const a = ANIMS[anim] || ANIMS.idle;
      const name = a.frames[fi % a.frames.length];
      const key = look.skin + '|' + look.fur + '|' + look.glasses + '|' + name;
      let c = otterCache.get(key);
      if (!c) {
        if (otterCache.size > 400) otterCache.clear();
        c = composeOtter(look, name);
        otterCache.set(key, c);
      }
      return c;
    },
    frameAt(look, anim, t) {
      const a = ANIMS[anim] || ANIMS.idle;
      let i = Math.floor(t * a.fps);
      i = a.loop ? i % a.frames.length : Math.min(i, a.frames.length - 1);
      return this.frame(look, anim, i);
    },
    // Dibuja un fotograma con los pies en (x, y); flip = mirar a la izquierda
    draw(ctx, img, x, y, flip, scale = 1, white = false) {
      ctx.save();
      ctx.translate(x, y);
      if (flip) ctx.scale(-1, 1);
      ctx.drawImage(white ? img.white : img, -img.ax * scale, -img.ay * scale, img.width * scale, img.height * scale);
      ctx.restore();
    },
    // Retrato (cabeza) para el HUD: recorte centrado en las gafas
    portrait(look) {
      const f = this.frame(look, 'idle', 0), d = frameData('idle');
      const [c, x] = mk(18, 18);
      const gx = PAD + d.glasses[0], gy = PAD + d.glasses[1];
      x.drawImage(f, gx - 7, gy - 7, 18, 18, 0, 0, 18, 18);
      return c;
    },
    clearCache() { otterCache.clear(); },
  };

  // =====================================================================
  //  ENEMIGOS
  // =====================================================================
  // (los enemigos se generan con sombreado por bandas: ver makeBoar / makeGoblin / makeShroom)

  // =====================================================================
  //  ARMAS (apuntan a la derecha; pivot = punto de agarre)
  // =====================================================================
  const SWORD = ['...g...........', 'hhhgbbbbbbbbbb.', 'hhhgllllllllllb', '...g...........'];
  const DAGGER = ['..g.......', 'hhgbbbbb..', 'hhglllllb.', '..g.......'];
  const HAMMER = ['..........mmm.', '..........mmmm', 'hhhhhhhhhhmlmm', '..........mmmm', '..........mmm.'];
  const BOW = ['bb....', 's.bb..', 's...b.', 's...b.', 's...bb', 's...hb', 's...hb', 's...hb', 's...bb', 's...b.', 's...b.', 's.bb..', 'bb....'];
  const XBOW = ['........bb.', '.........b.', 'hhhhhhmmmmw', 'hh.......b.', '........bb.'];
  const STAFF = ['..........rrr.', 'hhhhhhhhhgryyr', 'hhhhhhhhhgryyr', '..........rrr.'];
  const LANCE = ['................ll..', 'hhhhhhhhhhhhhhhgbbbl', '................ll..'];
  const GREAT = ['....g.............', 'hh..gbbbbbbbbbbbb.', 'hhhhgllllllllllllb', 'hh..gbbbbbbbbbbbb.', '....g.............'];
  const KNIVES = ['......bb.', 'hh.bbbb..', 'hhbbbbbbl', 'hh.bbbb..', '......bb.'];
  const GUN = ['..........mmmm', 'hhhhhhwwwwwmm.', 'hhhhhhwwwwwmm.', '.hh.......mmmm', '.hh...........'];
  const TOME = ['bbbbbbb.', 'bpppppbb', 'bpyyppbb', 'bppyppbb', 'bpppppbb', 'bbbbbbbb', '.wwwwwww'];
  const WEAPON_ART = {
    lance: { rows: LANCE, pal: { h: '#7a5230', g: '#d4a630', b: '#c8d4e0', l: '#ffffff' }, pivot: [5, 2] },
    greatsword: { rows: GREAT, pal: { h: '#4a2a14', g: '#8a6a3a', b: '#6aa04a', l: '#c8f0a0' }, pivot: [2, 3] },
    knives: { rows: KNIVES, pal: { h: '#3a2a3a', b: '#c8ccd8', l: '#ffffff' }, pivot: [2, 3] },
    blunderbuss: { rows: GUN, pal: { h: '#6a4220', w: '#3a3a44', m: '#d4a630' }, pivot: [3, 3] },
    bow_long: { rows: BOW, pal: { b: '#3a8a4a', h: '#d4a630', s: '#f0f0d0' }, pivot: [5, 7] },
    staff_thunder: { rows: STAFF, pal: { h: '#4a4a6a', g: '#d4a630', r: '#2a6ad8', y: '#fff080' }, pivot: [4, 2] },
    tome_fire: { rows: TOME, pal: { b: '#7a1e14', p: '#e8d8b0', y: '#ff7a2a', w: '#f4ead0' }, pivot: [4, 4] },
    sword_wood: { rows: SWORD, pal: { h: '#5a3418', g: '#7a4a22', b: '#b88044', l: '#e0b070' }, pivot: [2, 2] },
    sword_iron: { rows: SWORD, pal: { h: '#5a3418', g: '#d4a630', b: '#a8b4c0', l: '#f0f6fa' }, pivot: [2, 2] },
    sword_flame: { rows: SWORD, pal: { h: '#3a1a10', g: '#ffd23a', b: '#ff6a20', l: '#ffe08a' }, pivot: [2, 2] },
    daggers: { rows: DAGGER, pal: { h: '#3a2a3a', g: '#9a9aa8', b: '#c8ccd8', l: '#ffffff' }, pivot: [2, 2] },
    hammer: { rows: HAMMER, pal: { h: '#6a4220', m: '#8a8a96', l: '#c8c8d4' }, pivot: [3, 3] },
    bow: { rows: BOW, pal: { b: '#a86a32', h: '#5a3418', s: '#f0e8d0' }, pivot: [5, 7] },
    bow_epic: { rows: BOW, pal: { b: '#9a4ad8', h: '#3a1a5a', s: '#f0e8ff' }, pivot: [5, 7] },
    crossbow: { rows: XBOW, pal: { h: '#6a4220', b: '#8a8a96', m: '#4a3018', w: '#d8dce8' }, pivot: [3, 3] },
    staff_fire: { rows: STAFF, pal: { h: '#6a4220', g: '#d4a630', r: '#c83010', y: '#ffd040' }, pivot: [4, 2] },
    staff_ice: { rows: STAFF, pal: { h: '#5a5a7a', g: '#c8d4e8', r: '#2a7ad8', y: '#a8f0ff' }, pivot: [4, 2] },
    staff_storm: { rows: STAFF, pal: { h: '#3a2a5a', g: '#ffd23a', r: '#7a3ad8', y: '#fff080' }, pivot: [4, 2] },
    goblin_bow: { rows: BOW, pal: { b: '#6a4a2a', h: '#3a2414', s: '#d8d0b8' }, pivot: [5, 7] },
  };

  // =====================================================================
  //  TILES (bosque) — procedurales y deterministas
  // =====================================================================
  function makeTiles() {
    const r = OG.RNG(7), T = 16, tiles = {};
    const speck = (x, n, cols, w = 1, h = 1) => {
      for (let i = 0; i < n; i++) { x.fillStyle = r.pick(cols); x.fillRect(r.int(0, T - 1), r.int(0, T - 1), w, h); }
    };
    tiles.grass = [];
    for (let v = 0; v < 6; v++) {
      const [c, x] = mk(T, T);
      x.fillStyle = '#4f8a3b'; x.fillRect(0, 0, T, T);
      speck(x, 24, ['#5c9a45', '#457c34', '#66a64d']);
      speck(x, 5, ['#3e7030'], 1, 2);
      if (v === 3) { // flores
        for (let i = 0; i < 3; i++) {
          const fx = r.int(2, 13), fy = r.int(2, 13);
          x.fillStyle = r.pick(['#f4f0d8', '#ffd84a', '#ff8ab0']);
          x.fillRect(fx, fy, 1, 1); x.fillRect(fx - 1, fy, 1, 1); x.fillRect(fx + 1, fy, 1, 1); x.fillRect(fx, fy - 1, 1, 1);
          x.fillStyle = '#ffb030'; x.fillRect(fx, fy, 1, 1);
        }
      }
      if (v === 4) { // matojo de hierba
        const gx = r.int(3, 10), gy = r.int(6, 12);
        x.fillStyle = '#7cbc58';
        for (let i = 0; i < 4; i++) x.fillRect(gx + i, gy - (i % 2 ? 3 : 2), 1, i % 2 ? 3 : 2);
        x.fillStyle = '#3e7030'; x.fillRect(gx, gy, 4, 1);
      }
      if (v === 5) { // piedrecitas
        x.fillStyle = '#8a8a7a'; x.fillRect(r.int(2, 12), r.int(2, 12), 2, 1);
        x.fillStyle = '#a8a898'; x.fillRect(r.int(2, 12), r.int(2, 12), 1, 1);
      }
      tiles.grass.push(c);
    }
    tiles.path = [];
    for (let v = 0; v < 3; v++) {
      const [c, x] = mk(T, T);
      x.fillStyle = '#8b6b45'; x.fillRect(0, 0, T, T);
      speck(x, 26, ['#9c7b52', '#7a5c3a', '#866642']);
      speck(x, 3, ['#a89070', '#6a5034'], 2, 1);
      tiles.path.push(c);
    }
    tiles.wallTop = [];
    for (let v = 0; v < 3; v++) {
      const [c, x] = mk(T, T);
      x.fillStyle = '#264624'; x.fillRect(0, 0, T, T);
      for (let i = 0; i < 9; i++) disc(x, r.int(1, 14), r.int(1, 14), r.int(1, 2), r.pick(['#2f5a2c', '#1f3c1e', '#2a5028']));
      speck(x, 8, ['#3d6c35', '#467a3c']);
      tiles.wallTop.push(c);
    }
    tiles.wallFace = [];
    for (let v = 0; v < 3; v++) {
      const [c, x] = mk(T, T);
      x.fillStyle = '#5e5650'; x.fillRect(0, 0, T, T);
      x.fillStyle = '#48413a';
      [5, 10, 15].forEach((y, i) => {
        x.fillRect(0, y, T, 1);
        const off = (i + v) % 2 ? 4 : 0;
        for (let bx = off; bx < T; bx += 8) x.fillRect(bx, y - 4, 1, 4);
      });
      x.fillStyle = '#756d64';
      [1, 6, 11].forEach(y => { for (let bx = 1; bx < T; bx += 8) x.fillRect(bx + (y === 6 ? 3 : 0), y, 3, 1); });
      x.fillStyle = '#3d6c35'; x.fillRect(0, 0, T, 2);
      x.fillStyle = '#467a3c';
      for (let i = 0; i < 5; i++) x.fillRect(r.int(0, 15), 2, 1, r.int(1, 3));
      x.fillStyle = '#2b2722'; x.fillRect(0, 15, T, 1);
      tiles.wallFace.push(c);
    }
    tiles.void = [];
    for (let v = 0; v < 4; v++) {
      const [c, x] = mk(T, T);
      x.fillStyle = '#0f1a12'; x.fillRect(0, 0, T, T);
      for (let i = 0; i < 4; i++) disc(x, r.int(0, 15), r.int(0, 15), r.int(2, 4), r.pick(['#132216', '#16281a', '#112014']));
      tiles.void.push(c);
    }
    { // puerta cerrada: empalizada de estacas con puntas de metal (se dibuja 8px más alta)
      const [c, x] = mk(16, 24);
      for (let i = 0; i < 3; i++) {
        const sx = 1 + i * 5;
        x.fillStyle = '#3a2414'; x.fillRect(sx, 4, 4, 20);
        x.fillStyle = '#8a5a2c'; x.fillRect(sx + 1, 5, 2, 18);
        x.fillStyle = '#b07a40'; x.fillRect(sx + 1, 5, 1, 18);
        x.fillStyle = '#c8ccd4'; x.fillRect(sx + 1, 1, 2, 4);
        x.fillStyle = '#ffffff'; x.fillRect(sx + 1, 1, 1, 1);
      }
      x.fillStyle = '#3a2414'; x.fillRect(0, 10, 16, 3);
      x.fillStyle = '#6a4220'; x.fillRect(0, 11, 16, 1);
      tiles.doorClosed = c;
    }
    return tiles;
  }

  // =====================================================================
  //  OBJETOS / LOOT
  // =====================================================================
  function makeItems() {
    const S = {};
    S.coin = fromRows(['.yyy.', 'yylyy', 'ylyyd', 'yyydd', '.ydd.'], { y: '#ffd23a', l: '#fff6b0', d: '#c48a12' }, '#5a3a08');
    S.gem = fromRows(['.eee.', 'ewwee', 'eweed', '.eed.', '..d..'], { e: '#4ad3ff', w: '#e0f8ff', d: '#1a8ac8' }, '#0a2a4a');
    S.potion = fromRows(['.hh.', '.gg.', 'grrg', 'rrlr', 'rrrr', '.rr.'], { h: '#8a5a2a', g: '#d8e8f0', r: '#e0283a', l: '#ff9aa8' }, '#2a0a10');
    const chestRows = [
      '.bbbbbbbbbbbb.', 'bwlllllllllllb', 'bwwwwwwwwwwwwb', 'bbbbbbyybbbbbb',
      'bwwwwwyywwwwwb', 'bwwwwwwwwwwwwb', 'bwwwwwwwwwwwwb', 'bddddddddddddb', 'bbbbbbbbbbbbbb',
    ];
    const chestOpen = [
      '.bbbbbbbbbbbb.', 'bwlllllllllllb', 'bkkkkkkkkkkkkb', 'bbbbbbbbbbbbbb',
      'bwwwwwwwwwwwwb', 'bwwwwwwwwwwwwb', 'bwwwwwwwwwwwwb', 'bddddddddddddb', 'bbbbbbbbbbbbbb',
    ];
    const chestPal = band => ({ w: '#a86a32', l: '#d09050', d: '#6a3e1a', b: band, y: '#ffd23a', k: '#1a0e08' });
    S.chest = {
      reward: [fromRows(chestRows, chestPal('#5a3a1e'), '#1a0e08'), fromRows(chestOpen, chestPal('#5a3a1e'), '#1a0e08')],
      weapon: [fromRows(chestRows, chestPal('#3a6ad0'), '#0a1430'), fromRows(chestOpen, chestPal('#3a6ad0'), '#0a1430')],
      boss: [fromRows(chestRows, chestPal('#e0a020'), '#3a2008'), fromRows(chestOpen, chestPal('#e0a020'), '#3a2008')],
    };
    { // caja de madera rompible
      const [c, x] = mk(14, 14);
      x.fillStyle = '#3a2410'; x.fillRect(0, 0, 14, 14);
      x.fillStyle = '#a87040'; x.fillRect(1, 1, 12, 12);
      x.fillStyle = '#c08a52'; x.fillRect(1, 1, 12, 1);
      x.fillStyle = '#7a4e28'; x.fillRect(1, 5, 12, 1); x.fillRect(1, 9, 12, 1);
      x.fillStyle = '#5a3a1c'; x.fillRect(1, 1, 1, 12); x.fillRect(12, 1, 1, 12);
      x.fillStyle = '#d8a060'; x.fillRect(2, 2, 2, 1);
      c.white = white(c); S.crate = c;
    }
    { // barril de madera con aros
      const r = OG.RNG(5);
      const [c, x] = mk(14, 16);
      shaded(x, 7, 8, 6.2, 7.5, ['#4a2a12', '#7a4a22', '#a06a34', '#c48a4a'], r);
      x.fillStyle = '#3a3a44'; x.fillRect(1, 3, 12, 2); x.fillRect(1, 11, 12, 2);
      x.fillStyle = '#8a8a96'; x.fillRect(2, 3, 10, 1); x.fillRect(2, 11, 10, 1);
      x.fillStyle = '#5a3418'; x.fillRect(4, 1, 1, 14); x.fillRect(9, 1, 1, 14);
      x.fillStyle = '#c48a4a'; x.fillRect(3, 0, 8, 1);
      outline(c, '#1a0c06'); c.white = white(c); S.barrel = c;
    }
    { // jarrón de barro
      const pal = { c: '#b86a3a', d: '#8a4a24', l: '#e09a62', k: '#3a1e10' };
      S.pot = fromRows(['..kkkk..', '..cccc..', '.cccccc.', 'cclccccd', 'cllccccd', 'clcccccd', 'cccccccd', '.ccccdd.', '..dddd..'], pal, '#2a140a');
    }
    // retrato de iconos de equipo
    S.gearIcon = (slot, color) => {
      const pal = { m: color, l: OG.shade(color, 0.45), c: '#ffd23a' };
      const rows = {
        armor: ['.mm....mm.', 'mmmm..mmmm', 'mmmmmmmmmm', '.mmmllmmm.', '.mmmllmmm.', '.mmmmmmmm.', '.mmmmmmmm.', '..mmmmmm..'],
        helmet: ['...mmmm...', '..mmmmmm..', '.mmllmmmm.', '.mmmmmmmm.', '.mm....mm.', '.mm....mm.', '..m....m..'],
        amulet: ['..c....c..', '...c..c...', '....cc....', '...mmmm...', '..mmllmm..', '..mmmmmm..', '...mmmm...'],
      }[slot];
      return fromRows(rows, pal, '#120a08');
    };
    return S;
  }

  // Setos (paredes) por tema: techo frondoso y cara frontal con luz arriba y sombra abajo
  function makeHedge(h, seed) {
    const r = OG.RNG(seed), T = 16, out = { hedgeTop: [], hedgeFace: [] };
    const speck = (x, n, cols) => { for (let i = 0; i < n; i++) { x.fillStyle = r.pick(cols); x.fillRect(r.int(0, 15), r.int(0, 15), 1, 1); } };
    const leaves = (x, n, cols, rmin, rmax) => { for (let i = 0; i < n; i++) disc(x, r.int(0, 15), r.int(0, 15), r.int(rmin, rmax), r.pick(cols)); };
    for (let v = 0; v < 4; v++) {
      const [c, x] = mk(T, T);
      x.fillStyle = h.base; x.fillRect(0, 0, T, T);
      leaves(x, 10, h.mid, 2, 3);
      leaves(x, 7, h.light, 1, 2);
      speck(x, 10, h.hi);
      speck(x, 6, [h.dark]);
      out.hedgeTop.push(c);
    }
    for (let v = 0; v < 4; v++) {
      const [c, x] = mk(T, T);
      x.fillStyle = h.face; x.fillRect(0, 0, T, T);
      for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) {
        const cx = i * 4 + r.int(0, 3) + (row % 2) * 2, cy = 3 + row * 5;
        disc(x, cx, cy + 1, 2, h.faceShadow);
        disc(x, cx, cy, 2, row === 0 ? h.faceLit : h.faceMid);
        x.fillStyle = row === 0 ? h.faceHi : h.faceLit; x.fillRect(cx - 1, cy - 2, 2, 1);
      }
      x.fillStyle = h.faceHi; x.fillRect(0, 0, T, 1);
      x.fillStyle = h.dark; x.fillRect(0, 14, T, 2);
      x.fillStyle = h.faceShadow; x.fillRect(0, 12, T, 2);
      for (let i = 0; i < 3; i++) { x.fillStyle = '#4a3420'; x.fillRect(r.int(1, 14), 13, 1, 3); }
      out.hedgeFace.push(c);
    }
    return out;
  }

  // Muros de piedra (ruinas): ladrillos con musgo y techo de piedra oscura
  function makeStoneWall(w, seed) {
    const r = OG.RNG(seed), T = 16, out = { hedgeTop: [], hedgeFace: [] };
    for (let v = 0; v < 4; v++) {
      const [c, x] = mk(T, T);
      x.fillStyle = w.top[1]; x.fillRect(0, 0, T, T);
      for (let i = 0; i < 6; i++) { x.fillStyle = r.pick(w.top); x.fillRect(r.int(0, 12), r.int(0, 12), r.int(3, 6), r.int(2, 4)); }
      x.fillStyle = w.topHi; for (let i = 0; i < 5; i++) x.fillRect(r.int(0, 15), r.int(0, 15), 1, 1);
      if (r.chance(0.5)) { x.fillStyle = r.pick(w.moss); x.fillRect(r.int(0, 10), r.int(0, 10), r.int(2, 5), r.int(1, 3)); }
      out.hedgeTop.push(c);
    }
    for (let v = 0; v < 4; v++) {
      const [c, x] = mk(T, T);
      x.fillStyle = w.mortar; x.fillRect(0, 0, T, T);
      for (let row = 0; row < 4; row++) {
        const off = (row + v) % 2 ? 4 : 0;
        for (let bx = -off; bx < T; bx += 8) {
          x.fillStyle = r.pick(w.brick); x.fillRect(bx + 1, row * 4 + 1, 7, 3);
          x.fillStyle = w.hi; x.fillRect(bx + 1, row * 4 + 1, 6, 1);
        }
      }
      // musgo colgando desde arriba y base oscura
      for (let i = 0; i < 6; i++) { x.fillStyle = r.pick(w.moss); x.fillRect(r.int(0, 15), 0, r.int(1, 3), r.int(1, 5)); }
      x.fillStyle = w.moss[2]; x.fillRect(0, 0, T, 1);
      x.fillStyle = w.base; x.fillRect(0, 14, T, 2);
      if (r.chance(0.4)) { x.fillStyle = 'rgba(40,80,90,0.5)'; x.fillRect(r.int(2, 13), 4, 1, r.int(4, 9)); } // humedad
      out.hedgeFace.push(c);
    }
    return out;
  }

  // Árbol decorativo (menú y bordes)
  function makeTree(seed, pal = ['#173a1c', '#1f4a24', '#2e6a30', '#3f8a3a']) {
    const r = OG.RNG(seed);
    const [c, x] = mk(40, 50);
    x.fillStyle = '#3a2412'; x.fillRect(17, 30, 7, 20);
    x.fillStyle = '#5a3a1e'; x.fillRect(18, 30, 4, 20);
    x.fillStyle = '#7a5230'; x.fillRect(18, 32, 1, 16);
    disc(x, 20, 20, 16, pal[0]);
    for (let i = 0; i < 6; i++) disc(x, r.int(9, 31), r.int(9, 29), r.int(6, 9), pal[1]);
    for (let i = 0; i < 6; i++) disc(x, r.int(9, 27), r.int(7, 22), r.int(4, 6), pal[2]);
    for (let i = 0; i < 5; i++) disc(x, r.int(10, 22), r.int(6, 15), r.int(2, 3), pal[3]);
    outline(c, OG.shade(pal[0], -0.6));
    return c;
  }

  // Iconos de habilidades para la barra rápida (22x22, trazos gruesos)
  function makeIcon(name) {
    const [c, x] = mk(22, 22);
    x.lineCap = 'round'; x.lineJoin = 'round';
    const line = (col, w, pts) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1]); x.stroke(); };
    switch (name) {
      case 'whirl':
        x.strokeStyle = '#ffffff'; x.lineWidth = 2.5; x.beginPath(); x.arc(11, 11, 7, 0.4, Math.PI * 1.75); x.stroke();
        line('#ffffff', 2.5, [16, 4, 17, 8, 13, 8]);
        line('#c8d4e0', 3, [7, 15, 15, 7]); line('#d4a630', 3, [6, 16, 8, 14]);
        break;
      case 'volley':
        for (let i = 0; i < 3; i++) { const o = i * 5 - 5; line('#f0e8d0', 2, [3, 17 + o, 16, 4 + o]); line('#ffd23a', 2, [16, 4 + o, 12, 4 + o]); line('#ffd23a', 2, [16, 4 + o, 16, 8 + o]); }
        break;
      case 'nova':
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; line('#a8f0ff', 2, [11 + Math.cos(a) * 3, 11 + Math.sin(a) * 3, 11 + Math.cos(a) * 9, 11 + Math.sin(a) * 9]); }
        x.fillStyle = '#ffffff'; x.beginPath(); x.arc(11, 11, 3, 0, 7); x.fill();
        break;
      case 'shadow':
        line('#7a5aff', 2, [2, 7, 10, 7]); line('#7a5aff', 2, [1, 12, 9, 12]); line('#7a5aff', 2, [3, 17, 11, 17]);
        line('#e0e4f0', 3, [10, 16, 19, 5]); line('#5a3a6a', 3, [8, 18, 11, 15]);
        break;
      case 'ult':
        x.fillStyle = '#ff8a2a'; x.beginPath();
        for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, rr = i % 2 ? 4 : 10; x.lineTo(11 + Math.cos(a) * rr, 11 + Math.sin(a) * rr); }
        x.fill(); x.fillStyle = '#ffe14a'; x.beginPath(); x.arc(11, 11, 4, 0, 7); x.fill();
        break;
      case 'dodge':
        x.strokeStyle = '#e8f4ff'; x.lineWidth = 2.5; x.beginPath(); x.arc(11, 13, 7, Math.PI, Math.PI * 2); x.stroke();
        line('#e8f4ff', 2.5, [18, 13, 15, 10]); line('#e8f4ff', 2.5, [18, 13, 20, 9]);
        line('#9ad0ff', 2, [3, 18, 9, 18]);
        break;
      case 'shield':
        x.fillStyle = '#d4a630'; x.beginPath(); x.moveTo(11, 2); x.lineTo(19, 5); x.lineTo(18, 13); x.lineTo(11, 20); x.lineTo(4, 13); x.lineTo(3, 5); x.closePath(); x.fill();
        x.fillStyle = '#8a5a2a'; x.beginPath(); x.moveTo(11, 5); x.lineTo(16, 7); x.lineTo(15, 13); x.lineTo(11, 17); x.lineTo(7, 13); x.lineTo(6, 7); x.closePath(); x.fill();
        x.fillStyle = '#ffe08a'; x.fillRect(10, 6, 2, 10);
        break;
      case 'tumble':
        x.strokeStyle = '#8ad06a'; x.lineWidth = 2.5; x.beginPath(); x.arc(9, 12, 6, 0.5, Math.PI * 1.8); x.stroke();
        line('#f0e8d0', 2, [10, 11, 20, 5]); line('#ffd23a', 2, [20, 5, 16, 5]); line('#ffd23a', 2, [20, 5, 19, 9]);
        break;
      case 'meteor':
        line('#ff8a2a', 3, [4, 3, 13, 12]); line('#ffd23a', 2, [7, 3, 14, 10]);
        x.fillStyle = '#c83010'; x.beginPath(); x.arc(14, 14, 5, 0, 7); x.fill();
        x.fillStyle = '#ffd23a'; x.beginPath(); x.arc(13, 13, 2.5, 0, 7); x.fill();
        break;
      case 'knives':
        for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; line('#e0e4f0', 2, [11 + Math.cos(a) * 3, 11 + Math.sin(a) * 3, 11 + Math.cos(a) * 9, 11 + Math.sin(a) * 9]); }
        x.fillStyle = '#b07aff'; x.beginPath(); x.arc(11, 11, 2.5, 0, 7); x.fill();
        break;
      case 'jet':
        x.fillStyle = '#1a5a9a'; x.beginPath(); x.ellipse(13, 11, 6, 4, 0, 0, 7); x.fill();
        x.fillStyle = '#5ac8ff'; x.beginPath(); x.ellipse(13, 11, 5, 3, 0, 0, 7); x.fill();
        x.fillStyle = '#e0f8ff'; x.fillRect(14, 9, 3, 2);
        line('#9ae8ff', 2, [2, 8, 7, 10]); line('#9ae8ff', 2, [3, 14, 8, 12]);
        break;
      case 'flame':
        x.fillStyle = '#c83010'; x.beginPath(); x.moveTo(11, 2); x.quadraticCurveTo(20, 12, 15, 19); x.lineTo(7, 19); x.quadraticCurveTo(2, 12, 11, 2); x.fill();
        x.fillStyle = '#ff8a2a'; x.beginPath(); x.moveTo(11, 7); x.quadraticCurveTo(17, 13, 14, 18); x.lineTo(8, 18); x.quadraticCurveTo(5, 13, 11, 7); x.fill();
        x.fillStyle = '#ffe08a'; x.fillRect(10, 13, 3, 4);
        break;
      case 'thorns':
        for (let i = 0; i < 4; i++) { const bx = 3 + i * 5, hh = 8 + (i % 2) * 5; x.fillStyle = '#1e4a16'; x.beginPath(); x.moveTo(bx - 2, 19); x.lineTo(bx + 1, 19 - hh); x.lineTo(bx + 3, 19); x.fill(); x.fillStyle = '#6ad84a'; x.fillRect(bx, 19 - hh + 3, 1, hh - 4); }
        break;
      case 'vortex':
        x.strokeStyle = '#5ac8ff'; x.lineWidth = 2;
        for (let k = 0; k < 3; k++) { x.beginPath(); x.arc(11, 11, 3 + k * 3, k * 2, k * 2 + 4); x.stroke(); }
        x.fillStyle = '#e0f8ff'; x.fillRect(10, 10, 2, 2);
        break;
      case 'bubble':
        x.fillStyle = 'rgba(120,210,255,0.5)'; x.beginPath(); x.arc(11, 11, 8, 0, 7); x.fill();
        x.strokeStyle = '#c8f0ff'; x.lineWidth = 1.5; x.beginPath(); x.arc(11, 11, 8, 0, 7); x.stroke();
        x.fillStyle = '#ffffff'; x.fillRect(7, 6, 3, 2);
        break;
      case 'wave':
        x.strokeStyle = '#3a8ad8'; x.lineWidth = 4; x.beginPath(); x.moveTo(2, 16); x.quadraticCurveTo(8, 2, 20, 8); x.stroke();
        x.strokeStyle = '#ffffff'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(4, 14); x.quadraticCurveTo(9, 4, 19, 7); x.stroke();
        line('#5ac8ff', 2, [3, 19, 19, 19]);
        break;
      case 'spring':
        x.fillStyle = '#2a9a5a'; x.beginPath(); x.ellipse(11, 16, 8, 3, 0, 0, 7); x.fill();
        line('#5aff9a', 3, [11, 4, 11, 13]); line('#5aff9a', 3, [7, 8, 15, 8]);
        x.fillStyle = '#ffffff'; x.fillRect(10, 7, 2, 2);
        break;
      case 'block':
        x.fillStyle = '#5a3418'; x.beginPath(); x.arc(11, 11, 9, 0, 7); x.fill();
        x.fillStyle = '#a06a34'; x.beginPath(); x.arc(11, 11, 7, 0, 7); x.fill();
        x.fillStyle = '#c8ccd4'; x.beginPath(); x.arc(11, 11, 3, 0, 7); x.fill();
        x.fillStyle = '#8a8a96'; x.fillRect(10, 2, 2, 18); x.fillRect(2, 10, 18, 2);
        break;
      case 'lock':
        x.fillStyle = '#8a8a96'; x.fillRect(6, 10, 10, 8);
        x.strokeStyle = '#8a8a96'; x.lineWidth = 2; x.beginPath(); x.arc(11, 10, 4, Math.PI, 0); x.stroke();
        break;
    }
    return c;
  }

  // Elipse con sombreado por bandas (luz desde arriba-izquierda), estilo del original
  function shaded(x, cx, cy, rx, ry, tones, rng) {
    for (let yy = Math.floor(-ry); yy <= Math.ceil(ry); yy++) for (let xx = Math.floor(-rx); xx <= Math.ceil(rx); xx++) {
      const nx = xx / rx, ny = yy / ry, d2 = nx * nx + ny * ny;
      if (d2 > 1.02) continue;
      const lit = -(nx * 0.55 + ny * 0.85) + (rng ? (rng.next() - 0.5) * 0.25 : 0) + (1 - d2) * 0.35;
      x.fillStyle = lit > 0.55 ? tones[3] || tones[2] : lit > 0.1 ? tones[2] : lit > -0.45 ? tones[1] : tones[0];
      x.fillRect(Math.round(cx + xx), Math.round(cy + yy), 1, 1);
    }
  }

  function makeBoar(frame, pal) {
    const r = OG.RNG(17);
    const [c, x] = mk(30, 22);
    const P = Object.assign({ fur: ['#3e2414', '#62391f', '#87532e', '#a46c3e'], snout: ['#9a5048', '#c87a70', '#eaa898'], mane: '#2a170c', leg: '#2e1a0e' }, pal);
    const lo = frame ? [0, 2, 0, 2] : [2, 0, 2, 0];
    [[7, lo[0]], [11, lo[1]], [18, lo[2]], [22, lo[3]]].forEach(([lx, l], i) => {
      x.fillStyle = i % 2 ? P.leg : OG.shade(P.leg, 0.25); x.fillRect(lx, 15 + l, 3, 5 - l);
      x.fillStyle = '#1a0e08'; x.fillRect(lx, 19, 3, 1);
    });
    shaded(x, 13, 11, 10, 6.5, P.fur, r);
    for (let i = 0; i < 9; i++) { x.fillStyle = P.mane; x.fillRect(5 + i * 1.6 | 0, 3 + (i % 2), 2, 3); }
    shaded(x, 22, 11, 5.5, 5, P.fur, r);
    x.fillStyle = P.fur[0]; x.fillRect(19, 4, 3, 3); x.fillStyle = P.fur[2]; x.fillRect(20, 5, 1, 1); // oreja
    shaded(x, 26, 13, 2.6, 2.3, P.snout, null);
    x.fillStyle = '#3a1410'; x.fillRect(26, 13, 1, 1); x.fillRect(28, 13, 1, 1);
    x.fillStyle = '#fff6e0'; x.fillRect(24, 15, 1, 2); x.fillRect(25, 14, 1, 1); x.fillRect(23, 16, 1, 1);
    x.fillStyle = '#ff3a2a'; x.fillRect(23, 9, 2, 1); x.fillStyle = '#ffe0a0'; x.fillRect(24, 9, 1, 1);
    x.fillStyle = '#1a0e08'; x.fillRect(22, 8, 3, 1);
    x.fillStyle = P.fur[0]; x.fillRect(2, 8, 2, 1); x.fillRect(1, 7, 1, 1); // cola
    outline(c, '#1a0c06');
    c.white = white(c);
    return c;
  }

  function makeGoblin(frame) {
    const r = OG.RNG(23);
    const [c, x] = mk(20, 26);
    const skin = ['#3e6a22', '#5a8f2e', '#7cbc48', '#a0dc6a'], cloth = ['#4a1c16', '#6e2a20', '#923a2a', '#b04a34'], hood = ['#3a2412', '#5a3a1e', '#7a5230', '#94683e'];
    const lo = frame ? [0, 1] : [1, 0];
    x.fillStyle = '#2a1a0e'; x.fillRect(6, 20 + lo[0], 3, 5 - lo[0]); x.fillRect(11, 20 + lo[1], 3, 5 - lo[1]);
    shaded(x, 10, 17, 5, 4.5, cloth, r);
    x.fillStyle = '#3a2410'; x.fillRect(5, 17, 10, 1); x.fillStyle = '#d4a630'; x.fillRect(9, 17, 2, 1);
    shaded(x, 11, 9, 6, 5.5, skin, r);
    x.fillStyle = skin[1]; x.fillRect(16, 7, 3, 2); x.fillRect(18, 6, 1, 1); // oreja
    shaded(x, 9, 6, 6, 4, hood, r);
    x.fillStyle = hood[0]; x.fillRect(3, 6, 2, 6);
    x.fillStyle = '#1a0e08'; x.fillRect(11, 9, 2, 2); x.fillRect(15, 9, 2, 2);
    x.fillStyle = '#ffe14a'; x.fillRect(11, 9, 1, 1); x.fillRect(15, 9, 1, 1);
    x.fillStyle = '#2a3a14'; x.fillRect(12, 12, 4, 1); x.fillStyle = '#fff6e0'; x.fillRect(13, 12, 1, 1);
    outline(c, '#120a06');
    c.white = white(c);
    return c;
  }

  function makeShroom(frame) {
    const r = OG.RNG(31);
    const [c, x] = mk(22, 21);
    const cap = ['#7a1e18', '#b8302a', '#de4a3a', '#ff7a62'], stem = ['#b49a78', '#d8c4a0', '#f0e2c4', '#fff6e0'];
    const sq = frame ? 1 : 0;
    x.fillStyle = '#8a7258'; x.fillRect(6, 18, 4, 2); x.fillRect(12, 18, 4, 2);
    shaded(x, 11, 14, 5, 4.5 - sq * 0.5, stem, r);
    x.fillStyle = '#1a0e08'; x.fillRect(9, 13, 1, 2); x.fillRect(13, 13, 1, 2);
    x.fillStyle = '#ffffff'; x.fillRect(9, 13, 1, 1); x.fillRect(13, 13, 1, 1);
    shaded(x, 11, 7 + sq, 9.5, 6, cap, r);
    x.fillStyle = cap[0]; x.fillRect(3, 10 + sq, 17, 1);
    [[7, 4], [13, 3], [16, 7], [5, 8], [10, 8]].forEach(([sx, sy]) => { x.fillStyle = '#fff3e0'; x.fillRect(sx, sy + sq, 2, 2); x.fillStyle = '#e8d4c0'; x.fillRect(sx + 1, sy + 1 + sq, 1, 1); });
    outline(c, '#1a0806');
    c.white = white(c);
    return c;
  }

  // ---------- Zona 2: Marismas ----------
  function makeToad(frame) {
    const r = OG.RNG(43);
    const [c, x] = mk(24, 18);
    const skin = ['#1e4a2a', '#2e7040', '#4a9a58', '#7ac078'], belly = ['#a89a50', '#d0c070', '#ece090'];
    const up = frame ? 2 : 0;
    x.fillStyle = '#1e4a2a'; x.fillRect(3, 13 - up, 6, 3 + up); x.fillRect(15, 13 - up, 6, 3 + up); // ancas
    shaded(x, 12, 11 - up, 8.5, 5.5, skin, r);
    shaded(x, 13, 13 - up, 5, 2.5, belly, null);
    shaded(x, 8, 5 - up, 2.6, 2.6, skin, null); shaded(x, 16, 5 - up, 2.6, 2.6, skin, null);
    x.fillStyle = '#fff6c0'; x.fillRect(7, 4 - up, 2, 2); x.fillRect(15, 4 - up, 2, 2);
    x.fillStyle = '#120a06'; x.fillRect(8, 4 - up, 1, 2); x.fillRect(16, 4 - up, 1, 2);
    x.fillStyle = '#123018'; x.fillRect(9, 10 - up, 7, 1);
    [[6, 9], [17, 10], [11, 7]].forEach(([sx, sy]) => { x.fillStyle = '#1e4a2a'; x.fillRect(sx, sy - up, 2, 1); });
    outline(c, '#08140a'); c.white = white(c); return c;
  }
  function makeCrab(frame) {
    const r = OG.RNG(47);
    const [c, x] = mk(28, 18);
    const shell = ['#5a1e1a', '#8a3226', '#b84a34', '#e07a54'];
    const lo = frame ? 1 : 0;
    x.fillStyle = '#5a1e1a';
    for (let i = 0; i < 3; i++) { x.fillRect(4 + i * 3, 12 + (i + lo) % 2, 1, 5); x.fillRect(23 - i * 3, 12 + (i + lo + 1) % 2, 1, 5); }
    shaded(x, 14, 10, 9, 5.5, shell, r);
    shaded(x, 3, 6 - lo, 3, 2.6, shell, null); shaded(x, 25, 5 + lo, 3, 2.6, shell, null); // pinzas
    x.fillStyle = '#2a0a08'; x.fillRect(2, 6 - lo, 3, 1); x.fillRect(24, 5 + lo, 3, 1);
    x.fillStyle = '#5a1e1a'; x.fillRect(11, 2, 1, 4); x.fillRect(16, 2, 1, 4);
    x.fillStyle = '#ffffff'; x.fillRect(10, 1, 3, 2); x.fillRect(15, 1, 3, 2);
    x.fillStyle = '#120a06'; x.fillRect(11, 1, 1, 1); x.fillRect(16, 1, 1, 1);
    x.fillStyle = '#f0b090'; x.fillRect(9, 8, 3, 1); x.fillRect(15, 7, 2, 1);
    outline(c, '#1a0806'); c.white = white(c); return c;
  }
  function makeConch(frame) {
    const r = OG.RNG(53);
    const [c, x] = mk(44, 36);
    const shell = ['#6a4a5a', '#9a6a7a', '#c8949a', '#f0c8c0'], body = ['#2a4a50', '#3e6a6e', '#5a8e8a', '#86b8a8'];
    const sq = frame ? 1 : 0;
    shaded(x, 22, 28 - sq, 18, 6, body, r); // pie
    shaded(x, 20, 16, 15, 13 - sq, shell, r); // caparazón
    x.strokeStyle = '#5a3a4a'; x.lineWidth = 1;
    for (let k = 0; k < 3; k++) { x.beginPath(); x.arc(20 - k, 16, 11 - k * 3.5, 0.3, Math.PI * 1.7); x.stroke(); }
    for (let i = 0; i < 6; i++) { x.fillStyle = '#f8e0d8'; x.fillRect(10 + i * 4, 8 + (i % 2) * 3, 1, 1); }
    shaded(x, 37, 20 - sq, 5, 5, body, null); // cabeza
    x.fillStyle = '#3e6a6e'; x.fillRect(36, 9 - sq, 1, 8); x.fillRect(40, 10 - sq, 1, 7);
    x.fillStyle = '#ffe14a'; x.fillRect(35, 7 - sq, 3, 3); x.fillRect(39, 8 - sq, 3, 3);
    x.fillStyle = '#120a06'; x.fillRect(36, 8 - sq, 1, 1); x.fillRect(40, 9 - sq, 1, 1);
    outline(c, '#140a10'); c.white = white(c); return c;
  }

  // ---------- Zona 3: Bosque de la Tranquilidad ----------
  function makeVoidbeast(frame) {
    const r = OG.RNG(59);
    const [c, x] = mk(26, 18);
    const fur = ['#140a24', '#2a1648', '#46287a', '#6a44b0'];
    const lo = frame ? [0, 2, 0, 2] : [2, 0, 2, 0];
    [[6, lo[0]], [9, lo[1]], [16, lo[2]], [19, lo[3]]].forEach(([lx, l]) => { x.fillStyle = '#140a24'; x.fillRect(lx, 12 + l, 2, 5 - l); });
    shaded(x, 12, 9, 9, 5, fur, r);
    shaded(x, 20, 8, 4.5, 4, fur, r);
    for (let i = 0; i < 5; i++) { x.fillStyle = '#8a5ae0'; x.fillRect(5 + i * 3, 3 + (i % 2), 1, 3); }
    x.fillStyle = '#ff4ad8'; x.fillRect(21, 7, 2, 1); x.fillRect(23, 7, 1, 1);
    x.fillStyle = '#e0e0ff'; x.fillRect(22, 11, 1, 1); x.fillRect(24, 10, 1, 1);
    x.fillStyle = '#2a1648'; x.fillRect(1, 6, 3, 1); x.fillRect(0, 5, 1, 1);
    outline(c, '#05020a'); c.white = white(c); return c;
  }
  function makeShaman(frame) {
    const r = OG.RNG(61);
    const [c, x] = mk(22, 28);
    const skin = ['#3e6a22', '#5a8f2e', '#7cbc48', '#a0dc6a'], robe = ['#1a1840', '#2a2a6a', '#3e3e94', '#5a5ab8'];
    const lo = frame ? 1 : 0;
    shaded(x, 10, 19 + lo * 0.5, 6.5, 7, robe, r);
    x.fillStyle = '#d4a630'; x.fillRect(5, 17, 11, 1);
    shaded(x, 11, 9, 5.5, 5, skin, r);
    x.fillStyle = skin[1]; x.fillRect(15, 7, 3, 2); x.fillRect(17, 6, 1, 1);
    x.fillStyle = '#f0e8d0'; x.fillRect(8, 6, 8, 5); x.fillStyle = '#c8bca0'; x.fillRect(8, 10, 8, 1); // máscara de hueso
    x.fillStyle = '#120a06'; x.fillRect(10, 8, 2, 1); x.fillRect(13, 8, 2, 1);
    x.fillStyle = '#ff5a3a'; x.fillRect(10, 8, 1, 1); x.fillRect(13, 8, 1, 1);
    for (let i = 0; i < 4; i++) { x.fillStyle = ['#e04040', '#ffd23a', '#40a0e0', '#e04040'][i]; x.fillRect(7 + i * 2, 2 + (i % 2), 1, 4); }
    outline(c, '#0a0814'); c.white = white(c); return c;
  }
  function makeVine(frame) {
    const r = OG.RNG(67);
    const [c, x] = mk(16, 30);
    const g = ['#1a3a20', '#2a5a2e', '#3e7a3e', '#5a9a50'];
    const sway = frame ? 1 : -1;
    for (let y = 29; y > 6; y--) {
      const k = (29 - y) / 23, cx = 8 + Math.sin(k * 3) * 2 * sway, w = 3.5 - k * 1.6;
      shaded(x, cx, y, w, 1.2, g, r);
    }
    shaded(x, 8 + sway, 6, 4.5, 4, ['#4a1a3a', '#7a2a5a', '#b04a80', '#e07ab0'], r); // capullo
    x.fillStyle = '#ffe0f0'; x.fillRect(7 + sway, 4, 2, 2);
    for (let i = 0; i < 4; i++) { x.fillStyle = '#c8e0a0'; x.fillRect(5 + (i % 2) * 6, 12 + i * 4, 1, 1); }
    outline(c, '#081408'); c.white = white(c); return c;
  }
  function makePriest(frame) {
    const r = OG.RNG(71);
    const [c, x] = mk(36, 46);
    const skin = ['#3e6a22', '#5a8f2e', '#7cbc48', '#a0dc6a'], robe = ['#24103a', '#3e1e62', '#5e3090', '#8a50c0'];
    const lo = frame ? 1 : 0;
    shaded(x, 17, 32 + lo * 0.5, 11, 12, robe, r);
    x.fillStyle = '#ffd23a'; for (let i = 0; i < 5; i++) x.fillRect(9 + i * 4, 26 + (i % 2), 2, 2);
    x.fillStyle = '#d4a630'; x.fillRect(7, 30, 20, 1);
    shaded(x, 18, 15, 8, 7, skin, r);
    x.fillStyle = skin[1]; x.fillRect(25, 12, 5, 2); x.fillRect(29, 11, 2, 1); x.fillRect(6, 12, 5, 2); x.fillRect(5, 11, 2, 1);
    x.fillStyle = '#5e3090'; x.fillRect(10, 4, 16, 6); x.fillStyle = '#8a50c0'; x.fillRect(11, 5, 14, 2); // tocado
    x.fillStyle = '#ffd23a'; x.fillRect(17, 1, 2, 5); x.fillRect(12, 3, 1, 3); x.fillRect(23, 3, 1, 3);
    x.fillStyle = '#7af0ff'; x.fillRect(17, 6, 2, 2);
    x.fillStyle = '#120a06'; x.fillRect(14, 14, 3, 2); x.fillRect(20, 14, 3, 2);
    x.fillStyle = '#ff4ad8'; x.fillRect(15, 14, 1, 1); x.fillRect(21, 14, 1, 1);
    x.fillStyle = '#2a3a14'; x.fillRect(15, 19, 6, 1); x.fillStyle = '#fff6e0'; x.fillRect(16, 19, 1, 1); x.fillRect(19, 19, 1, 1);
    x.fillStyle = '#5a3a1e'; x.fillRect(31, 10, 2, 34); // báculo
    shaded(x, 32, 9, 3.5, 3.5, ['#3a1a6a', '#7a4ad8', '#b48aff', '#ffffff'], null);
    outline(c, '#0a0610'); c.white = white(c); return c;
  }

  OG.Sprites = {
    paint, outline, white, fromRows, disc, shaded,
    hedgeFor(theme) {
      const k = 'h' + theme;
      const th = OG.THEMES[theme] || OG.THEMES.steppes;
      return this._themeCache[k] || (this._themeCache[k] = th.wallStyle === 'stone' ? makeStoneWall(th.wall, 41) : makeHedge(th.hedge, 41));
    },
    treesFor(theme) {
      const k = 't' + theme, pal = (OG.THEMES[theme] || OG.THEMES.steppes).tree;
      return this._themeCache[k] || (this._themeCache[k] = [makeTree(3, pal), makeTree(11, pal), makeTree(29, pal)]);
    },
    init() {
      this.tiles = makeTiles();
      this.items = makeItems();
      this.trees = [makeTree(3), makeTree(11), makeTree(29)];
      this._themeCache = {};
      this.boar = [makeBoar(0), makeBoar(1)];
      const bossPal = { fur: ['#24142e', '#3e2650', '#5e3a72', '#7e5294'], mane: '#14081c', leg: '#1e1026' };
      this.boarBoss = [makeBoar(0, bossPal), makeBoar(1, bossPal)];
      this.goblin = [makeGoblin(0), makeGoblin(1)];
      this.shroom = [makeShroom(0), makeShroom(1)];
      this.toad = [makeToad(0), makeToad(1)];
      this.crab = [makeCrab(0), makeCrab(1)];
      this.conch = [makeConch(0), makeConch(1)];
      this.voidbeast = [makeVoidbeast(0), makeVoidbeast(1)];
      this.shaman = [makeShaman(0), makeShaman(1)];
      this.vine = [makeVine(0), makeVine(1)];
      this.priest = [makePriest(0), makePriest(1)];
      this.shield = fromRows([
        '..mmmmmm..', '.mwwwwwwm.', 'mwwwmmwwwm', 'mwwwmmwwwm', 'mmmmyymmmm',
        'mmmmyymmmm', 'mwwwmmwwwm', 'mwwwmmwwwm', '.mwwwwwwm.', '..mmmmmm..',
      ], { m: '#8a8a96', w: '#a06a34', y: '#ffd23a' }, '#1a1210');
      this.crown = fromRows(['y.y.y.y', 'yyyyyyy', 'yryyyey', 'yyyyyyy'], { y: '#ffd23a', r: '#e0283a', e: '#3a8aff' }, '#3a2008');
      this.weapons = {};
      for (const k in WEAPON_ART) {
        const a = WEAPON_ART[k];
        const img = fromRows(a.rows, a.pal, '#140c0c');
        img.pivot = [a.pivot[0], a.pivot[1]];
        this.weapons[k] = img;
      }
      this.icons = {};
      ['whirl', 'volley', 'nova', 'shadow', 'ult', 'dodge', 'lock', 'shield', 'tumble', 'meteor', 'knives', 'jet', 'vortex', 'bubble', 'wave', 'spring', 'flame', 'thorns', 'block'].forEach(n => { this.icons[n] = makeIcon(n); });
    },
  };
})(OG);
