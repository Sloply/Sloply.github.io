'use strict';
// Sistema de combate: HITBOXES (lo que golpea) vs HURTBOXES (lo que recibe).
//  - Hitbox "arc": sector circular (tajos de espada). Comprueba distancia + ángulo,
//    ensanchando el ángulo según el radio del objetivo para que rozar cuente.
//  - Hitbox "circle": área (habilidades, explosiones).
//  - Cada hitbox registra a quién ya golpeó (un golpe por objetivo por ataque).
//  - Las hitboxes con `deflect` destruyen balas enemigas (como la espada del original).
(function (OG) {
  OG.Combat = class {
    constructor(game) { this.g = game; this.hitboxes = []; }
    clear() { this.hitboxes.length = 0; }

    add(h) {
      h.hit = new Set(); h.t = 0;
      if (h.ttl == null) h.ttl = 0.08;
      this.hitboxes.push(h);
      return h;
    }

    targets(team) {
      const g = this.g;
      return team === 'player' ? g.enemies.concat(g.breakables) : [g.player];
    }

    overlaps(h, t) {
      const dx = t.hx - h.x, dy = t.hy - h.y;
      const d = Math.hypot(dx, dy);
      if (h.kind === 'circle') return d <= h.r + t.hr;
      if (d > h.r + t.hr) return false;
      if (d < t.hr) return true;
      const widen = Math.asin(Math.min(1, t.hr / d));
      return Math.abs(OG.angDiff(h.angle, Math.atan2(dy, dx))) <= h.arc / 2 + widen;
    }

    pointIn(h, x, y) {
      const dx = x - h.x, dy = y - h.y, d = Math.hypot(dx, dy);
      if (d > h.r + 3) return false;
      if (h.kind === 'circle') return true;
      return Math.abs(OG.angDiff(h.angle, Math.atan2(dy, dx))) <= h.arc / 2;
    }

    update(dt) {
      const g = this.g;
      for (let i = this.hitboxes.length - 1; i >= 0; i--) {
        const h = this.hitboxes[i];
        if (h.follow) { h.x = h.follow.x; h.y = h.follow.y + (h.followY || 0); }
        if (h.delay > 0) { h.delay -= dt; continue; }
        for (const t of this.targets(h.team)) {
          if (t.dead || t.state === 'spawn' || h.hit.has(t)) continue;
          if (this.overlaps(h, t)) { h.hit.add(t); this.damage(t, h); }
        }
        if (h.deflect) {
          for (const p of g.projectiles) {
            if (p.dead || p.team === h.team) continue;
            if (this.pointIn(h, p.x, p.y)) { p.dead = true; g.fx.burst(p.x, p.y, 5, ['#ffffff', '#ffd23a'], 50, 0.25); }
          }
        }
        h.t += dt;
        if (h.t >= h.ttl) this.hitboxes.splice(i, 1);
      }
    }

    // src: { dmg, crit, knock, x, y, slow, burn, team }
    damage(t, src) {
      if (t.team === 'player') return t.takeDamage(src.dmg, src);
      let dmg = src.dmg * OG.rand(0.9, 1.1);
      const em = OG.elemMul(src.element, t.def && t.def.element);
      if (em !== 1) {
        dmg *= em;
        const now = this.g.time;
        if (!t.elemMsgT || now - t.elemMsgT > 0.8) {
          t.elemMsgT = now;
          this.g.fx.text(t.x, t.y + (t.hurtY || 0) - (t.hr || 8) - 18, em > 1 ? '¡EFICAZ!' : 'RESISTE', em > 1 ? OG.ELEMENTS[src.element].color : '#a0a0a8');
        }
      }
      const crit = Math.random() < (src.crit || 0);
      if (crit) dmg *= 2;
      dmg = Math.max(1, Math.round(dmg));
      t.hit(dmg, src, crit);
      if (src.hitstop && this.g.player) this.g.hitstop = Math.max(this.g.hitstop, 0.03);
      return true;
    }
  };
})(OG);
