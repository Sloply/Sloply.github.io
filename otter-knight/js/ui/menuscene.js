'use strict';
// Escena animada de fondo para título y menús: claro del bosque con fogata,
// luciérnagas y la nutria (con su traje y colores actuales) descansando.
(function (OG) {
  OG.MenuScene = {
    t: 0, parts: [], flies: [], showOtter: true, anim: 'idle', animT: 0, animHold: 0,

    init() {
      const [c, x] = OG.makeCanvas(OG.W, OG.H);
      const S = OG.Sprites.tiles;
      for (let ty = 0; ty < 17; ty++) for (let tx = 0; tx < 30; tx++) {
        const h = OG.hash2(tx + 50, ty + 50);
        x.drawImage(S.grass[h < 0.7 ? (h * 3 / 0.7) | 0 : 3 + (((h - 0.7) / 0.3 * 3) | 0)], tx * 16, ty * 16);
      }
      // claro de tierra bajo la fogata
      for (let ty = 0; ty < 17; ty++) for (let tx = 0; tx < 30; tx++) {
        const dx = (tx * 16 + 8 - 330) / 110, dy = (ty * 16 + 8 - 215) / 46;
        if (dx * dx + dy * dy < 1) x.drawImage(S.path[OG.hash2(tx, ty) * 3 | 0], tx * 16, ty * 16);
      }
      // matas y flores (mismo estilo que el terreno de las mazmorras)
      const dr = OG.RNG(9);
      for (let i = 0; i < 70; i++) OG.Terrain.tuft(x, dr.int(10, 470), dr.int(40, 265), dr);
      for (let i = 0; i < 18; i++) OG.Terrain.flowers(x, dr.int(10, 470), dr.int(40, 265), dr);
      for (let i = 0; i < 8; i++) OG.Terrain.pebble(x, dr.int(10, 470), dr.int(40, 265), dr);
      const rng = OG.RNG(5);
      const trees = OG.Sprites.trees;
      const spots = [];
      for (let i = 0; i < 13; i++) spots.push([i * 40 - 10 + rng.int(-6, 6), -14 + rng.int(-6, 8)]);
      for (let i = 0; i < 4; i++) spots.push([-16 + rng.int(-4, 4), 40 + i * 52]);
      for (let i = 0; i < 4; i++) spots.push([452 + rng.int(-4, 4), 30 + i * 55]);
      spots.sort((a, b) => a[1] - b[1]);
      for (const [sx, sy] of spots) x.drawImage(trees[rng.int(0, 2)], sx, sy);
      // tronco para sentarse
      x.fillStyle = '#2a1a0c'; x.fillRect(388, 226, 44, 12);
      x.fillStyle = '#7a5230'; x.fillRect(389, 227, 42, 10);
      x.fillStyle = '#a07040'; x.fillRect(389, 227, 42, 2);
      x.fillStyle = '#c89a62'; x.fillRect(429, 228, 3, 8);
      this.bg = c;
      for (let i = 0; i < 18; i++) this.flies.push({ x: Math.random() * OG.W, y: 60 + Math.random() * 200, a: Math.random() * 6, s: 0.5 + Math.random() });
    },

    play(anim, hold = 1.2) { this.anim = anim; this.animT = 0; this.animHold = hold; },

    update(dt) {
      this.t += dt; this.animT += dt;
      if (this.animHold > 0) { this.animHold -= dt; if (this.animHold <= 0) { this.anim = 'idle'; this.animT = 0; } }
      else if (Math.random() < dt * 0.08) this.play(OG.pick(['success', 'surprise', 'attack']), 1.2);
      for (let i = 0; i < 2; i++) if (Math.random() < 0.6) {
        this.parts.push({ x: 330 + OG.rand(-6, 6), y: 214, vx: OG.rand(-6, 6), vy: OG.rand(-40, -20), life: OG.rand(0.4, 0.9), c: OG.pick(['#ffd23a', '#ff8a2a', '#ff5a1a', '#fff0a0']) });
      }
      if (Math.random() < 0.15) this.parts.push({ x: 330 + OG.rand(-4, 4), y: 196, vx: OG.rand(-4, 4), vy: -14, life: 2, c: 'rgba(120,110,100,0.5)', smoke: true });
      for (let i = this.parts.length - 1; i >= 0; i--) {
        const p = this.parts[i];
        p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.life <= 0) this.parts.splice(i, 1);
      }
      for (const f of this.flies) { f.a += dt * f.s; f.x += Math.cos(f.a) * 8 * dt; f.y += Math.sin(f.a * 1.3) * 6 * dt; }
    },

    render(ctx) {
      ctx.drawImage(this.bg, 0, 0);
      // luz de la fogata
      const fl = 0.85 + Math.sin(this.t * 12) * 0.05 + Math.random() * 0.05;
      const gr = ctx.createRadialGradient(330, 210, 4, 330, 210, 120 * fl);
      gr.addColorStop(0, 'rgba(255,180,80,0.35)'); gr.addColorStop(1, 'rgba(255,140,40,0)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, OG.W, OG.H);
      // fogata
      ctx.fillStyle = '#5a5048'; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.fillRect(Math.round(330 + Math.cos(a) * 11) - 2, Math.round(216 + Math.sin(a) * 4) - 1, 5, 3); }
      ctx.fillStyle = '#4a2a14'; ctx.fillRect(320, 212, 20, 3); ctx.fillRect(324, 209, 12, 3);
      for (const p of this.parts) {
        ctx.globalAlpha = Math.min(1, p.life * 2);
        ctx.fillStyle = p.c; ctx.fillRect(Math.round(p.x), Math.round(p.y), p.smoke ? 3 : 2, p.smoke ? 3 : 2);
      }
      ctx.globalAlpha = 1;
      // nutria x3
      if (this.showOtter && OG.profile) {
        const look = { skin: OG.profile.skin, fur: OG.profile.fur, glasses: OG.profile.glasses };
        const img = OG.Otter.frameAt(look, this.anim, this.animT);
        const s = 2, x = 410, y = 240;
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath(); ctx.ellipse(x, y, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.save(); ctx.translate(x, y); ctx.scale(-s, s);
        ctx.drawImage(img, -img.ax, -img.ay);
        ctx.restore();
      }
      for (const f of this.flies) {
        const a = 0.4 + Math.sin(this.t * 3 + f.a * 5) * 0.4;
        ctx.fillStyle = `rgba(220,255,140,${Math.max(0, a)})`;
        ctx.fillRect(Math.round(f.x) % OG.W, Math.round(f.y), 1, 1);
      }
      // viñeta
      const v = ctx.createRadialGradient(OG.W / 2, OG.H / 2, OG.H * 0.4, OG.W / 2, OG.H / 2, OG.H);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)');
      ctx.fillStyle = v; ctx.fillRect(0, 0, OG.W, OG.H);
    },
  };
})(OG);
