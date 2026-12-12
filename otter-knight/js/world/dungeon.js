'use strict';
// Generación procedural de mazmorras al estilo Soul Knight:
//  1. Una rejilla de celdas (5x5). Un "paseo aleatorio" crea el camino principal
//     inicio -> combates -> final (portal o jefe).
//  2. Salas extra (cofre de arma, combate opcional) se cuelgan como ramas.
//  3. Cada sala se centra en su celda; los pasillos son rectos (3 tiles de ancho)
//     y alineados porque todas las salas comparten el centro de su celda.
//  4. Las puertas son tiles propios que se cierran (sólidos) al activar la sala.
(function (OG) {
  const VOID = 0, FLOOR = 1, WALL = 2, DOOR = 3, DOORC = 4, PATH = 5;
  OG.Tile = { VOID, FLOOR, WALL, DOOR, DOORC, PATH };
  const CELL = 30, GRID = 5, PAD = 3;
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  // La configuración de pisos/zonas vive en js/data/zones.js (OG.FLOORS)

  class Dungeon {
    constructor(floorIdx, seed) {
      this.cfg = OG.FLOORS[floorIdx];
      this.rng = OG.RNG(seed);
      this.w = GRID * CELL + PAD * 2;
      this.h = this.w;
      this.tiles = new Uint8Array(this.w * this.h);
      this.rooms = [];
      this.grid = {};
      this.links = [];
      this.generate();
    }

    get(x, y) {
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return VOID;
      return this.tiles[y * this.w + x];
    }
    set(x, y, v) {
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
      this.tiles[y * this.w + x] = v;
    }
    solid(tx, ty) { const t = this.get(tx, ty); return t === VOID || t === WALL || t === DOORC; }
    solidPx(px, py) { return this.solid(Math.floor(px / OG.TILE), Math.floor(py / OG.TILE)); }
    walkable(t) { return t === FLOOR || t === PATH || t === DOOR; }

    // Línea de visión (para IA de tiradores)
    los(x0, y0, x1, y1) {
      const d = OG.dist(x0, y0, x1, y1), n = Math.ceil(d / 6);
      for (let i = 1; i < n; i++) {
        const t = i / n;
        if (this.solidPx(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false;
      }
      return true;
    }

    roomAt(tx, ty) {
      const gx = Math.floor((tx - PAD) / CELL), gy = Math.floor((ty - PAD) / CELL);
      const r = this.grid[gx + ',' + gy];
      if (r && tx >= r.x0 && tx <= r.x1 && ty >= r.y0 && ty <= r.y1) return r;
      return null;
    }

    generate() {
      const rng = this.rng, cfg = this.cfg;
      const N = cfg.combat + 2;
      let path = null;
      for (let attempt = 0; attempt < 300; attempt++) {
        const sx = rng.int(0, GRID - 1), sy = rng.int(0, GRID - 1);
        path = [[sx, sy]];
        const used = new Set([sx + ',' + sy]);
        while (path.length < N) {
          const [cx, cy] = path[path.length - 1];
          const opts = DIRS.map(d => [cx + d[0], cy + d[1]])
            .filter(([x, y]) => x >= 0 && y >= 0 && x < GRID && y < GRID && !used.has(x + ',' + y));
          if (!opts.length) break;
          const n = rng.pick(opts);
          used.add(n[0] + ',' + n[1]);
          path.push(n);
        }
        if (path.length === N) break;
      }
      const types = ['start'].concat(Array(cfg.combat).fill('combat'), [cfg.end]);
      path.forEach((p, i) => this.addRoom(p[0], p[1], types[i]));
      for (let i = 1; i < path.length; i++) this.link(this.rooms[i - 1], this.rooms[i]);

      const extras = ['chest'];
      for (let i = 0; i < cfg.extra; i++) extras.push('combat');
      for (const type of extras) {
        const cands = [];
        for (const r of this.rooms) {
          if (r.type === cfg.end) continue;
          if (r.type === 'start' && type === 'combat') continue;
          for (const d of DIRS) {
            const x = r.gx + d[0], y = r.gy + d[1];
            if (x >= 0 && y >= 0 && x < GRID && y < GRID && !this.grid[x + ',' + y]) cands.push([r, x, y]);
          }
        }
        if (!cands.length) continue;
        const [r, x, y] = rng.pick(cands);
        this.link(r, this.addRoom(x, y, type));
      }
      this.carve();
      for (const r of this.rooms) this.decorate(r);
      const th = OG.THEMES[this.cfg.theme] || {};
      if (th.torches) for (const r of this.rooms) {
        // antorchas en la pared norte (cara visible), evitando las puertas
        for (let x = r.x0 + 1; x <= r.x1 - 1; x += 4) if (this.get(x, r.y0 - 1) === WALL && this.get(x, r.y0) === FLOOR) r.features.push({ kind: 'torch', tx: x, ty: r.y0 - 1 });
      }
      if (th.breakable) for (const r of this.rooms) for (const f of r.features) if (f.kind === 'crate' && this.rng.chance(0.7)) f.kind = th.breakable;
    }

    addRoom(gx, gy, type) {
      const rng = this.rng;
      const odd = (a, b) => { const v = rng.int(a, b); return v % 2 ? v : v + 1; };
      let iw, ih;
      if (type === 'combat') { iw = odd(15, 19); ih = odd(13, 17); }
      else if (type === 'boss') { iw = 23; ih = 21; }
      else { iw = 11; ih = 11; }
      const cx = PAD + gx * CELL + (CELL >> 1), cy = PAD + gy * CELL + (CELL >> 1);
      const r = {
        id: this.rooms.length, gx, gy, type, cx, cy, iw, ih,
        x0: cx - (iw >> 1), y0: cy - (ih >> 1), x1: cx + (iw >> 1), y1: cy + (ih >> 1),
        links: [], doors: [], features: [],
        state: type === 'combat' || type === 'boss' ? 'idle' : 'cleared',
        visited: false, seen: false, waves: 0, waveIdx: 0, spawnDelay: 0,
      };
      this.rooms.push(r);
      this.grid[gx + ',' + gy] = r;
      return r;
    }

    link(a, b) {
      a.links.push(b); b.links.push(a);
      this.links.push([a, b]);
    }

    carve() {
      for (const r of this.rooms) {
        for (let y = r.y0 - 1; y <= r.y1 + 1; y++) for (let x = r.x0 - 1; x <= r.x1 + 1; x++) {
          const edge = x < r.x0 || x > r.x1 || y < r.y0 || y > r.y1;
          this.set(x, y, edge ? WALL : FLOOR);
        }
      }
      for (const [a, b] of this.links) {
        if (a.gy === b.gy) {
          const [l, rr] = a.gx < b.gx ? [a, b] : [b, a];
          const cy = l.cy;
          for (let x = l.x1 + 1; x <= rr.x0 - 1; x++) {
            for (let dy = -2; dy <= 2; dy++) {
              const y = cy + dy;
              if (Math.abs(dy) === 2) { if (this.get(x, y) === VOID) this.set(x, y, WALL); }
              else this.set(x, y, x === l.x1 + 1 || x === rr.x0 - 1 ? DOOR : PATH);
            }
          }
          for (let dy = -1; dy <= 1; dy++) { l.doors.push([l.x1 + 1, cy + dy]); rr.doors.push([rr.x0 - 1, cy + dy]); }
        } else {
          const [t, bb] = a.gy < b.gy ? [a, b] : [b, a];
          const cx = t.cx;
          for (let y = t.y1 + 1; y <= bb.y0 - 1; y++) {
            for (let dx = -2; dx <= 2; dx++) {
              const x = cx + dx;
              if (Math.abs(dx) === 2) { if (this.get(x, y) === VOID) this.set(x, y, WALL); }
              else this.set(x, y, y === t.y1 + 1 || y === bb.y0 - 1 ? DOOR : PATH);
            }
          }
          for (let dx = -1; dx <= 1; dx++) { t.doors.push([cx + dx, t.y1 + 1]); bb.doors.push([cx + dx, bb.y0 - 1]); }
        }
      }
    }

    // Obstáculos y objetos de cada sala. Nunca bloquean la cruz central (paso entre puertas).
    decorate(r) {
      const rng = this.rng;
      const inCross = (x, y) => Math.abs(x - r.cx) <= 2 || Math.abs(y - r.cy) <= 2;
      const taken = new Set();
      const free = (x, y) => this.get(x, y) === FLOOR && !taken.has(x + ',' + y);
      if (r.type === 'combat') {
        const blocks = rng.int(0, 3);
        for (let i = 0; i < blocks; i++) {
          for (let k = 0; k < 20; k++) {
            const bx = rng.int(r.x0 + 3, r.x1 - 4), by = rng.int(r.y0 + 3, r.y1 - 4);
            if (inCross(bx, by) || inCross(bx + 1, by + 1)) continue;
            let ok = true;
            for (let y = by - 1; y <= by + 2; y++) for (let x = bx - 1; x <= bx + 2; x++) if (!free(x, y)) ok = false;
            if (!ok) continue;
            for (let y = by; y <= by + 1; y++) for (let x = bx; x <= bx + 1; x++) this.set(x, y, WALL);
            break;
          }
        }
        const crates = rng.int(2, 6);
        for (let i = 0; i < crates; i++) {
          for (let k = 0; k < 20; k++) {
            const x = rng.int(r.x0 + 1, r.x1 - 1), y = rng.int(r.y0 + 1, r.y1 - 1);
            if (inCross(x, y) || !free(x, y)) continue;
            taken.add(x + ',' + y);
            r.features.push({ kind: rng.chance(0.65) ? 'crate' : 'pot', tx: x, ty: y });
            break;
          }
        }
        if (rng.chance(0.4)) { // trampas de pinchos en línea
          const horiz = rng.chance(0.5), n = rng.int(3, 5);
          const sx = horiz ? r.cx - (n >> 1) : r.cx + rng.pick([-4, 4]);
          const sy = horiz ? r.cy + rng.pick([-4, 4]) : r.cy - (n >> 1);
          for (let i = 0; i < n; i++) {
            const x = horiz ? sx + i : sx, y = horiz ? sy : sy + i;
            if (free(x, y)) { taken.add(x + ',' + y); r.features.push({ kind: 'spikes', tx: x, ty: y, phase: i * 0.12 }); }
          }
        }
      } else if (r.type === 'chest') {
        r.features.push({ kind: 'weaponChest', tx: r.cx, ty: r.cy });
        r.features.push({ kind: 'pot', tx: r.x0 + 1, ty: r.y0 + 1 }, { kind: 'pot', tx: r.x1 - 1, ty: r.y0 + 1 });
      } else if (r.type === 'portal') {
        r.features.push({ kind: 'portal', tx: r.cx, ty: r.cy });
      } else if (r.type === 'start') {
        r.features.push({ kind: 'crate', tx: r.x0 + 1, ty: r.y1 - 1 }, { kind: 'pot', tx: r.x1 - 1, ty: r.y1 - 1 });
      }
    }

    setDoors(room, closed) {
      for (const [x, y] of room.doors) this.set(x, y, closed ? DOORC : DOOR);
    }
  }

  OG.Dungeon = Dungeon;
  OG.Dungeon.CELL = CELL;
  OG.Dungeon.GRID = GRID;
  OG.Dungeon.PAD = PAD;
})(OG);
