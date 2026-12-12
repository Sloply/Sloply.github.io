'use strict';
// Proyectiles. Viajan a "altura de pecho": se dibujan en (x, y) pero colisionan con
// el suelo/paredes en (x, y + h). Así una flecha disparada desde la mano choca con
// la pared cuando su sombra llega a ella, como en una vista 3/4.
(function (OG) {
  const KINDS = {
    arrow: { r: 2 }, bolt: { r: 2 }, knife: { r: 2 }, pellet: { r: 2 }, water: { r: 4 }, flame: { r: 3 }, fireball: { r: 4 }, icebolt: { r: 3 }, spark: { r: 2 },
    bullet: { r: 3 }, bulletBig: { r: 5 },
  };

  OG.Projectile = class {
    constructor(o) {
      Object.assign(this, { pierce: 0, life: 2, h: 10, dead: false, t: 0 }, o);
      if (this.kind === 'water') { this.wet = true; this.element = this.element || 'agua'; }
      if (this.kind === 'fireball' || this.kind === 'flame') this.element = this.element || 'fuego';
      this.r = o.r || (KINDS[o.kind] || {}).r || 3;
      this.vx = Math.cos(o.angle) * o.speed;
      this.vy = Math.sin(o.angle) * o.speed;
      this.hitSet = new Set();
    }

    update(dt, g) {
      this.t += dt; this.life -= dt;
      if (this.life <= 0) { this.die(g, false); return; }
      if (this.homing && g.player.state !== 'dead') {
        const pl = g.player, want = Math.atan2(pl.hy - this.y, pl.hx - this.x);
        let a = Math.atan2(this.vy, this.vx);
        a += OG.clamp(OG.angDiff(a, want), -this.homing * dt, this.homing * dt);
        const sp = Math.hypot(this.vx, this.vy);
        this.vx = Math.cos(a) * sp; this.vy = Math.sin(a) * sp;
        if (Math.random() < 0.3) g.fx.burst(this.x, this.y, 1, [this.color || '#c87aff'], 8, 0.3);
      }
      this.x += this.vx * dt; this.y += this.vy * dt;
      if (this.kind === 'fireball' && Math.random() < 0.6) g.fx.burst(this.x, this.y, 1, ['#ff8a2a', '#ffd23a'], 12, 0.25);
      if (this.kind === 'spark' && Math.random() < 0.4) g.fx.burst(this.x, this.y, 1, ['#fff080', '#c8a0ff'], 10, 0.2);

      const gy = this.y + this.h;
      if (g.dungeon.solidPx(this.x, gy)) { this.die(g, true); return; }
      for (const s of g.solids) {
        if (s.dead || Math.abs(s.x - this.x) > s.hw + 1 || Math.abs(s.y - gy) > s.hh + 4) continue;
        if (this.team === 'player' && s.breakable) g.combat.damage(s, this);
        this.die(g, true);
        return;
      }
      for (const t of g.combat.targets(this.team)) {
        if (t.dead || t.state === 'spawn' || this.hitSet.has(t) || t.solid) continue;
        if (OG.dist(this.x, this.y, t.hx, t.hy) <= this.r + t.hr) {
          this.hitSet.add(t);
          const landed = g.combat.damage(t, this);
          if (!landed) continue;           // jugador esquivando: la bala lo atraviesa
          if (this.pierce-- <= 0) { this.die(g, true); return; }
        }
      }
    }

    die(g, impact) {
      if (this.dead) return;
      this.dead = true;
      if (this.splash) {
        g.combat.add({ team: this.team, kind: 'circle', x: this.x, y: this.y, r: this.splash, dmg: Math.round(this.dmg * 0.6), crit: this.crit, knock: 80, ttl: 0.05 });
        g.fx.ring(this.x, this.y, this.splash, '#ff8a2a', 0.25);
        g.fx.burst(this.x, this.y, 10, ['#ff6a20', '#ffd23a', '#ffffff'], 70, 0.35);
      } else if (impact) {
        const cols = this.team === 'player' ? ['#ffffff', '#ffe8a0'] : ['#ff8a6a', '#ffd0a0'];
        g.fx.burst(this.x, this.y, 4, this.kind === 'icebolt' ? ['#a8f0ff', '#ffffff'] : cols, 45, 0.25);
      }
    }

    draw(ctx) {
      const x = Math.round(this.x), y = Math.round(this.y);
      const a = Math.atan2(this.vy, this.vx);
      // sombra en el suelo
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(x - 1, Math.round(this.y + this.h) - 1, 3, 2);
      // resplandor aditivo
      const glow = { fireball: 'rgba(255,140,40,0.35)', icebolt: 'rgba(120,220,255,0.3)', spark: 'rgba(200,140,255,0.35)', pellet: 'rgba(255,220,100,0.25)', water: 'rgba(90,200,255,0.3)', flame: 'rgba(255,140,40,0.4)', arrow: null, bolt: null, knife: null }[this.kind];
      let gcol = glow;
      if (glow === undefined) { const [cr, cg, cb] = OG.hexToRgb(this.color || '#ff5a3a'); gcol = `rgba(${cr},${cg},${cb},0.3)`; }
      if (gcol) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = gcol;
        ctx.beginPath(); ctx.arc(x, y, this.r + 4, 0, 7); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
      switch (this.kind) {
        case 'arrow':
        case 'bolt': {
          const len = this.kind === 'bolt' ? 9 : 7;
          ctx.save(); ctx.translate(x, y); ctx.rotate(a);
          ctx.fillStyle = '#3a2414'; ctx.fillRect(-len, -1, len + 1, 3);
          ctx.fillStyle = this.kind === 'bolt' ? '#d8dce8' : '#e8d8b0'; ctx.fillRect(-len, 0, len, 1);
          ctx.fillStyle = '#ffffff'; ctx.fillRect(0, -1, 2, 3);
          ctx.fillStyle = '#e04040'; ctx.fillRect(-len, -1, 2, 1); ctx.fillRect(-len, 1, 2, 1);
          ctx.restore();
          break;
        }
        case 'flame': {
          const k = this.t / 0.42;
          ctx.fillStyle = k < 0.5 ? '#ffe08a' : '#ff8a2a';
          ctx.beginPath(); ctx.arc(x, y, 3 + k * 2, 0, 7); ctx.fill();
          ctx.fillStyle = '#c83010'; ctx.fillRect(x - 1, y + 1, 2, 2);
          if (Math.random() < 0.5 && OG.game) OG.game.fx.burst(this.x, this.y, 1, ['#ff8a2a', '#ffd23a'], 20, 0.25, 1, -40);
          break;
        }
        case 'water': {
          ctx.save(); ctx.translate(x, y); ctx.rotate(a);
          ctx.fillStyle = '#1a5a9a'; ctx.beginPath(); ctx.ellipse(-2, 0, 7, 4, 0, 0, 7); ctx.fill();
          ctx.fillStyle = '#5ac8ff'; ctx.beginPath(); ctx.ellipse(-1, 0, 6, 3, 0, 0, 7); ctx.fill();
          ctx.fillStyle = '#e0f8ff'; ctx.fillRect(1, -2, 3, 2);
          ctx.restore();
          if (Math.random() < 0.6) OG.game && OG.game.fx.burst(this.x, this.y, 1, ['#9ae8ff', '#5ac8ff'], 15, 0.3, 1, 60);
          break;
        }
        case 'knife': {
          ctx.save(); ctx.translate(x, y); ctx.rotate(this.t * 25);
          ctx.fillStyle = '#2a2030'; ctx.fillRect(-4, -1, 8, 3);
          ctx.fillStyle = '#e0e4f0'; ctx.fillRect(-1, -1, 5, 2);
          ctx.fillStyle = '#5a3a6a'; ctx.fillRect(-4, -1, 3, 2);
          ctx.restore();
          break;
        }
        case 'pellet':
          ctx.fillStyle = '#3a2a10'; ctx.fillRect(x - 2, y - 2, 4, 4);
          ctx.fillStyle = '#ffd860'; ctx.fillRect(x - 1, y - 1, 2, 2);
          break;
        case 'fireball':
          ctx.fillStyle = '#c83010'; ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
          ctx.fillStyle = '#ff8a2a'; ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill();
          ctx.fillStyle = '#ffe080'; ctx.fillRect(x - 1, y - 1, 2, 2);
          break;
        case 'icebolt':
          ctx.save(); ctx.translate(x, y); ctx.rotate(a);
          ctx.fillStyle = '#1a5aa8'; ctx.fillRect(-5, -2, 8, 4);
          ctx.fillStyle = '#a8f0ff'; ctx.fillRect(-4, -1, 7, 2);
          ctx.fillStyle = '#ffffff'; ctx.fillRect(1, -1, 2, 2);
          ctx.restore();
          break;
        case 'spark':
          ctx.fillStyle = '#7a3ad8'; ctx.fillRect(x - 2, y - 2, 4, 4);
          ctx.fillStyle = '#fff080'; ctx.fillRect(x - 1, y - 1, 2, 2);
          break;
        default: { // balas enemigas estilo Soul Knight: núcleo blanco + halo de color
          const r = this.r;
          ctx.fillStyle = OG.shade(this.color || '#ff5a3a', -0.72); ctx.beginPath(); ctx.arc(x, y, r + 1, 0, 7); ctx.fill();
          ctx.fillStyle = this.color || '#ff5a3a'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
          ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x - 0.5, y - 0.5, Math.max(1, r - 2), 0, 7); ctx.fill();
        }
      }
    }
  };
})(OG);
