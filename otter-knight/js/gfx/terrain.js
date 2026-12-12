'use strict';
// Terreno "horneado": al cargar cada piso se pinta UNA vez todo el escenario estático
// (hierba con manchas, caminos de tierra, setos, sombras, decoración y bosque exterior)
// en un canvas grande. En cada frame solo se copia la porción visible: más detalle
// visual (estilo Soul Knight Prequel) y menos coste que dibujar tile a tile.
(function (OG) {
  const T = OG.TILE;

  // Ruido de valor suave (para manchas de color naturales)
  function vnoise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const s = t => t * t * (3 - 2 * t);
    const a = OG.hash2(xi, yi), b = OG.hash2(xi + 1, yi), c = OG.hash2(xi, yi + 1), d = OG.hash2(xi + 1, yi + 1);
    const u = s(xf), v = s(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const rgb = h => OG.hexToRgb(h);

  OG.Terrain = {
    bake(d, themeId = 'steppes') {
      const TH = OG.THEMES[themeId] || OG.THEMES.steppes;
      this.th = TH;
      const GRASS = TH.grass.map(rgb), DIRT = TH.dirt.map(rgb), VOID = TH.void.map(rgb);
      this._stone = null;
      const W = d.w * T, H = d.h * T;
      const [c, x] = OG.makeCanvas(W, H);
      const img = x.createImageData(W, H), px = img.data;
      const { FLOOR, PATH, DOOR, DOORC, VOID: V } = OG.Tile;
      const walk = t => t === FLOOR || t === PATH || t === DOOR || t === DOORC;
      const isPath = t => t === PATH || t === DOOR || t === DOORC;

      // 1) Suelo por píxel: hierba con manchas + tierra con bordes irregulares
      for (let ty = 0; ty < d.h; ty++) for (let tx = 0; tx < d.w; tx++) {
        const t = d.get(tx, ty);
        for (let yy = 0; yy < T; yy++) for (let xx = 0; xx < T; xx++) {
          const X = tx * T + xx, Y = ty * T + yy, i = (Y * W + X) * 4;
          let col;
          if (t === V || !walk(t)) {
            col = VOID[(vnoise(X / 24, Y / 24) * 2.2 + OG.hash2(X >> 2, Y >> 2) * 0.6) | 0];
          } else {
            // tierra: caminos, con bordes "mordidos" hacia la hierba
            let dirt = isPath(t);
            if (!dirt && t === FLOOR) {
              const edge = Math.min(xx, yy, T - 1 - xx, T - 1 - yy);
              const nb = [d.get(tx - 1, ty), d.get(tx + 1, ty), d.get(tx, ty - 1), d.get(tx, ty + 1)];
              if (nb.some(isPath) && edge < 4 && OG.hash2(X, Y) < 0.5 - edge * 0.12) dirt = true;
              if (vnoise(X / 70 + 50, Y / 70) > 0.82) dirt = true; // claros de tierra
            } else if (dirt) {
              const edge = Math.min(xx, yy, T - 1 - xx, T - 1 - yy);
              const nb = [d.get(tx - 1, ty), d.get(tx + 1, ty), d.get(tx, ty - 1), d.get(tx, ty + 1)];
              if (nb.some(n => n === FLOOR) && edge < 2 && OG.hash2(X + 7, Y) < 0.4) dirt = false;
            }
            const n = vnoise(X / 48, Y / 48) * 0.65 + vnoise(X / 9, Y / 9) * 0.25 + OG.hash2(X >> 1, Y >> 1) * 0.18;
            if (TH.floorStyle === 'stone') col = this.stonePx(X, Y, n, TH);
            else if (dirt) col = DIRT[OG.clamp((n * 3.4) | 0, 0, 3)];
            else col = GRASS[OG.clamp((n * 4.6 - 0.6) | 0, 0, 4)];
          }
          px[i] = col[0]; px[i + 1] = col[1]; px[i + 2] = col[2]; px[i + 3] = 255;
        }
      }
      x.putImageData(img, 0, 0);

      // 2) Decoración del suelo (matas, flores, piedras)
      const rng = OG.RNG(d.w * 7 + d.rooms.length);
      for (let ty = 0; ty < d.h; ty++) for (let tx = 0; tx < d.w; tx++) {
        const t = d.get(tx, ty);
        if (t !== FLOOR) continue;
        const h = OG.hash2(tx * 3 + 1, ty * 5 + 2);
        const bx = tx * T, by = ty * T;
        if (TH.decor === 'water' && h > 0.93) this.puddle(x, bx + 8, by + 8, rng);
        else if (TH.decor === 'glow' && h > 0.95) this.glowShroom(x, bx + rng.int(3, 12), by + rng.int(5, 13), rng);
        else if (h < 0.22) this.tuft(x, bx + rng.int(2, 12), by + rng.int(4, 14), rng);
        else if (h < 0.28) this.flowers(x, bx + rng.int(3, 12), by + rng.int(3, 12), rng);
        else if (h < 0.31) this.pebble(x, bx + rng.int(2, 12), by + rng.int(2, 12), rng);
      }

      // 3) Sombra suave proyectada por paredes (luz desde arriba-izquierda)
      for (let ty = 0; ty < d.h; ty++) for (let tx = 0; tx < d.w; tx++) {
        const t = d.get(tx, ty);
        if (!walk(t)) continue;
        const bx = tx * T, by = ty * T;
        if (!walk(d.get(tx, ty - 1))) {
          const g = x.createLinearGradient(0, by, 0, by + 9);
          g.addColorStop(0, 'rgba(8,16,6,0.55)'); g.addColorStop(1, 'rgba(8,16,6,0)');
          x.fillStyle = g; x.fillRect(bx, by, T, 9);
        }
        if (!walk(d.get(tx - 1, ty))) {
          const g = x.createLinearGradient(bx, 0, bx + 6, 0);
          g.addColorStop(0, 'rgba(8,16,6,0.4)'); g.addColorStop(1, 'rgba(8,16,6,0)');
          x.fillStyle = g; x.fillRect(bx, by, 6, T);
        }
      }

      // 4) Bosque exterior: árboles en el vacío, solo lejos de las zonas transitables
      const trees = OG.Sprites.treesFor(themeId);
      const near = (tx, ty, r) => { for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) if (walk(d.get(tx + xx, ty + yy))) return true; return false; };
      if (TH.wallStyle !== 'stone') for (let ty = 1; ty < d.h; ty += 2) for (let tx = 1; tx < d.w; tx += 2) {
        if (d.get(tx, ty) !== V || near(tx, ty, 1) || !near(tx, ty, 5)) continue;
        if (OG.hash2(tx * 11, ty * 13) < 0.45) continue;
        const tr = trees[(OG.hash2(tx, ty * 3) * trees.length) | 0];
        x.drawImage(tr, tx * T - 12 + rng.int(-4, 4), ty * T - 36 + rng.int(-4, 4));
      }

      // 5) Setos (paredes): techo frondoso y cara frontal con profundidad
      const S = OG.Sprites.hedgeFor(themeId);
      for (let ty = 0; ty < d.h; ty++) for (let tx = 0; tx < d.w; tx++) {
        if (d.get(tx, ty) !== OG.Tile.WALL) continue;
        const bx = tx * T, by = ty * T, h = OG.hash2(tx, ty);
        if (walk(d.get(tx, ty + 1))) x.drawImage(S.hedgeFace[(h * S.hedgeFace.length) | 0], bx, by);
        else x.drawImage(S.hedgeTop[(h * S.hedgeTop.length) | 0], bx, by);
      }
      // bordes redondeados del seto sobre el suelo
      if (TH.wallStyle !== 'stone') for (let ty = 0; ty < d.h; ty++) for (let tx = 0; tx < d.w; tx++) {
        if (d.get(tx, ty) !== OG.Tile.WALL) continue;
        const bx = tx * T, by = ty * T;
        const below = d.get(tx, ty + 1);
        if (walk(d.get(tx + 1, ty)) && !walk(below)) this.bumps(x, bx + T - 2, by, 'v', rng);
        if (walk(d.get(tx - 1, ty)) && !walk(below)) this.bumps(x, bx - 1, by, 'v', rng);
        if (walk(d.get(tx, ty - 1)) && !walk(below)) this.bumps(x, bx, by - 1, 'h', rng);
      }
      return c;
    },

    // Losas de piedra 8x8 escalonadas: junta oscura, bisel claro, musgo por manchas
    stonePx(X, Y, n, TH) {
      if (!this._stone) this._stone = { s: TH.stone.map(rgb), m: TH.moss.map(rgb) };
      const row = Y >> 3, off = (row & 1) ? 4 : 0, lx = (X + off) & 7, ly = Y & 7;
      const id = OG.hash2((X + off) >> 3, row);
      if (lx === 0 || ly === 0) return [26, 32, 36];
      const S = this._stone.s;
      let col = S[OG.clamp(((id * 0.6 + n * 0.5) * S.length) | 0, 0, S.length - 1)];
      if (lx === 1 || ly === 1) col = col.map(v => Math.min(255, v + 14));
      if (lx === 7 || ly === 7) col = col.map(v => v - 10);
      if (vnoise(X / 30 + 9, Y / 30) > 0.68 && OG.hash2(X, Y) < 0.7) col = this._stone.m[(OG.hash2(X >> 1, Y >> 1) * 3) | 0];
      if (id > 0.93 && lx === ly) col = [30, 36, 40]; // grieta
      return col;
    },
    tuft(x, X, Y, rng) {
      const cols = (this.th || OG.THEMES.steppes).tuft;
      for (let i = 0; i < 4; i++) {
        const hgt = rng.int(2, 4);
        x.fillStyle = cols[i % 3];
        x.fillRect(X + i, Y - hgt + (i % 2), 1, hgt);
      }
      x.fillStyle = 'rgba(20,50,20,0.45)'; x.fillRect(X - 1, Y + 1, 6, 1);
    },
    flowers(x, X, Y, rng) {
      const pet = rng.pick((this.th || OG.THEMES.steppes).flowers);
      for (let i = 0; i < rng.int(1, 3); i++) {
        const fx = X + rng.int(-3, 3), fy = Y + rng.int(-3, 3);
        x.fillStyle = '#2f6a28'; x.fillRect(fx, fy + 1, 1, 2);
        x.fillStyle = pet;
        x.fillRect(fx - 1, fy, 1, 1); x.fillRect(fx + 1, fy, 1, 1); x.fillRect(fx, fy - 1, 1, 1);
        x.fillStyle = '#ffb030'; x.fillRect(fx, fy, 1, 1);
      }
    },
    // charco de agua de la marisma, con reflejo
    puddle(x, X, Y, rng) {
      const rx = rng.int(5, 8), ry = rng.int(3, 4);
      x.fillStyle = 'rgba(10,30,30,0.6)'; x.beginPath(); x.ellipse(X, Y + 1, rx + 1, ry + 1, 0, 0, 7); x.fill();
      x.fillStyle = '#2a5a66'; x.beginPath(); x.ellipse(X, Y, rx, ry, 0, 0, 7); x.fill();
      x.fillStyle = '#3e7a84'; x.fillRect(X - rx + 2, Y - 1, rx, 1);
      x.fillStyle = '#9ad8e0'; x.fillRect(X - 2, Y - ry + 1, 3, 1);
      x.fillStyle = '#6a8a40'; x.fillRect(X + rx - 1, Y - 3, 1, 4); x.fillRect(X + rx + 1, Y - 4, 1, 5);
    },
    // seta luminosa del bosque místico
    glowShroom(x, X, Y, rng) {
      const col = rng.pick(['#7af0ff', '#b07aff', '#ff7ad8']);
      const [cr, cg, cb] = OG.hexToRgb(col);
      const g = x.createRadialGradient(X, Y - 2, 0, X, Y - 2, 7);
      g.addColorStop(0, `rgba(${cr},${cg},${cb},0.35)`); g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
      x.fillStyle = g; x.fillRect(X - 7, Y - 9, 14, 14);
      x.fillStyle = '#d8d0c0'; x.fillRect(X, Y - 2, 1, 3);
      x.fillStyle = col; x.fillRect(X - 2, Y - 4, 5, 2); x.fillRect(X - 1, Y - 5, 3, 1);
      x.fillStyle = '#ffffff'; x.fillRect(X - 1, Y - 4, 1, 1);
    },
    pebble(x, X, Y) {
      x.fillStyle = '#3a3a32'; x.fillRect(X, Y + 1, 4, 2);
      x.fillStyle = '#8a8a7a'; x.fillRect(X, Y, 3, 2);
      x.fillStyle = '#b4b4a2'; x.fillRect(X, Y, 1, 1);
    },
    bumps(x, X, Y, dir, rng) {
      for (let i = 0; i < 16; i += 4) {
        const r = rng.int(1, 2);
        x.fillStyle = this.th.hedge.dark || '#111';
        if (dir === 'v') x.fillRect(X, Y + i, r + 1, 3);
        else x.fillRect(X + i, Y, 3, r + 1);
        x.fillStyle = this.th.hedge.faceLit;
        if (dir === 'v') x.fillRect(X, Y + i, 1, 2);
        else x.fillRect(X + i, Y, 2, 1);
      }
    },
  };
})(OG);
