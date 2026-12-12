'use strict';
// Colisiones del mundo en vista cenital 3/4 ("falsa isometría" del original):
//  - La LÓGICA vive en un plano 2D. Cada entidad tiene una "caja de pies" pequeña
//    (hw, hh) en su posición (x, y) = punto de apoyo en el suelo.
//  - El SPRITE se dibuja más alto que la caja, hacia arriba, y la profundidad se
//    resuelve ordenando por y (y-sorting). Así un personaje puede "pasar por detrás"
//    de una caja sin que su cabeza choque con nada.
//  - Movimiento por ejes separados (X y luego Y) => deslizamiento natural contra paredes.
(function (OG) {
  const T = OG.TILE;

  OG.Entity = class {
    constructor(x, y) {
      this.x = x; this.y = y;
      this.vx = 0; this.vy = 0;
      this.kx = 0; this.ky = 0;       // empuje (knockback)
      this.hw = 4; this.hh = 3;       // caja de pies (mitades)
      this.hr = 6; this.hurtY = -8;   // hurtbox circular, desplazada hacia el torso
      this.z = 0; this.flash = 0; this.dead = false;
    }
    get hx() { return this.x; }
    get hy() { return this.y + this.hurtY; }
  };

  OG.Phys = {
    overlapsSolid(game, x, y, hw, hh, self) {
      const d = game.dungeon;
      const x0 = Math.floor((x - hw) / T), x1 = Math.floor((x + hw - 0.001) / T);
      const y0 = Math.floor((y - hh) / T), y1 = Math.floor((y + hh - 0.001) / T);
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (d.solid(tx, ty)) return true;
      for (const s of game.solids) {
        if (s === self || s.dead) continue;
        if (Math.abs(s.x - x) < s.hw + hw && Math.abs(s.y - y) < s.hh + hh) return true;
      }
      return false;
    },

    // Mueve con resolución por ejes. Devuelve qué ejes chocaron.
    move(game, e, dx, dy) {
      let hitX = false, hitY = false;
      // Si ya está solapado (p.ej. un cofre apareció encima) se le deja salir libremente.
      if (this.overlapsSolid(game, e.x, e.y, e.hw, e.hh, e)) {
        const nx = e.x + dx, ny = e.y + dy;
        if (!game.dungeon.solidPx(nx, ny)) { e.x = nx; e.y = ny; }
        return { hitX, hitY };
      }
      if (dx) {
        if (!this.overlapsSolid(game, e.x + dx, e.y, e.hw, e.hh, e)) e.x += dx;
        else {
          hitX = true;
          const s = Math.sign(dx);
          let m = 0;
          while (m + 0.25 <= Math.abs(dx) && !this.overlapsSolid(game, e.x + s * 0.25, e.y, e.hw, e.hh, e)) { e.x += s * 0.25; m += 0.25; }
        }
      }
      if (dy) {
        if (!this.overlapsSolid(game, e.x, e.y + dy, e.hw, e.hh, e)) e.y += dy;
        else {
          hitY = true;
          const s = Math.sign(dy);
          let m = 0;
          while (m + 0.25 <= Math.abs(dy) && !this.overlapsSolid(game, e.x, e.y + s * 0.25, e.hw, e.hh, e)) { e.y += s * 0.25; m += 0.25; }
        }
      }
      return { hitX, hitY };
    },

    // Separación suave entre entidades del mismo grupo (evita que se apilen)
    separate(list, strength = 0.5) {
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (a.dead || a.state === 'spawn') continue;
        for (let j = i + 1; j < list.length; j++) {
          const b = list[j];
          if (b.dead || b.state === 'spawn') continue;
          const dx = b.x - a.x, dy = b.y - a.y;
          const min = a.hr + b.hr - 2;
          const d2 = dx * dx + dy * dy;
          if (d2 > 0.01 && d2 < min * min) {
            const d = Math.sqrt(d2), push = (min - d) * strength / d;
            a.sepX = (a.sepX || 0) - dx * push; a.sepY = (a.sepY || 0) - dy * push;
            b.sepX = (b.sepX || 0) + dx * push; b.sepY = (b.sepY || 0) + dy * push;
          }
        }
      }
    },
  };
})(OG);
