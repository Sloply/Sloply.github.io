'use strict';
// Efectos visuales: partículas, tajos, ondas, imágenes residuales y números de daño.
(function (OG) {
  OG.FX = class {
    constructor(game) { this.g = game; this.clear(); }
    clear() { this.parts = []; this.texts = []; this.slashes = []; this.rings = []; this.ghosts = []; this.bolts = []; this.stars = []; }
    bolt(x1, y1, x2, y2, color) {
      const pts = [[x1, y1]], n = Math.max(3, Math.round(OG.dist(x1, y1, x2, y2) / 10));
      for (let i = 1; i < n; i++) pts.push([OG.lerp(x1, x2, i / n) + OG.rand(-5, 5), OG.lerp(y1, y2, i / n) + OG.rand(-5, 5)]);
      pts.push([x2, y2]);
      this.bolts.push({ pts, color, t: 0, dur: 0.16 });
      this.burst(x2, y2, 5, ['#ffffff', color], 60, 0.25);
    }
    corpse(e) {
      const frames = OG.Sprites[e.def.sprite];
      this.ghosts.push({ corpse: true, img: frames[0], x: e.x, y: e.y, flip: e.facing < 0, s: e.scale, t: 0, dur: 0.32 });
    }
    star(x, y, color = '#ffffff', size = 3) { this.stars.push({ x, y, color, size, t: 0, dur: 0.3 }); }

    burst(x, y, n, colors, speed = 60, life = 0.5, size = 1, grav = 0) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random() * 0.7);
        this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * (0.6 + Math.random() * 0.4), max: life, c: OG.pick(colors), s: size, grav });
      }
    }
    dust(x, y, n = 3) { this.burst(x, y - 1, n, ['#d8c8a8', '#b8a888', '#e8dcc0'], 25, 0.4); }
    slash(x, y, angle, range, arc, style, dir) {
      this.slashes.push({ x, y, angle, range, arc, style, dir, t: 0, dur: style === 'thrust' ? 0.12 : 0.17 });
      // destellos en el borde del tajo
      for (let i = 0; i < 3; i++) {
        const a = angle + OG.rand(-arc / 2, arc / 2), r = range * OG.rand(0.7, 1.05);
        this.star(x + Math.cos(a) * r, y + Math.sin(a) * r, style === 'fire' ? '#ffd23a' : '#e0f6ff', OG.randi(2, 4));
      }
    }
    ring(x, y, r, color, dur = 0.3, width = 2) { this.rings.push({ x, y, r, color, t: 0, dur, width }); }
    ghost(img, x, y, flip, color = '#7a5aff') { this.ghosts.push({ img, x, y, flip, color, t: 0, dur: 0.3 }); }

    damage(x, y, amount, color, crit) {
      this.texts.push({ x: x + OG.rand(-4, 4), y, vy: -38, text: String(amount), color, scale: crit ? 2 : 1, t: 0, dur: 0.7 });
    }
    text(x, y, str, color = '#ffffff', scale = 1, dur = 1) {
      this.texts.push({ x, y, vy: -22, text: str, color, scale, t: 0, dur });
    }

    update(dt) {
      for (let i = this.parts.length - 1; i >= 0; i--) {
        const p = this.parts[i];
        p.life -= dt;
        if (p.life <= 0) { this.parts.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= 0.92; p.vy = p.vy * 0.92 + p.grav * dt;
      }
      const age = arr => { for (let i = arr.length - 1; i >= 0; i--) { arr[i].t += dt; if (arr[i].t >= arr[i].dur) arr.splice(i, 1); } };
      for (const t of this.texts) { t.y += t.vy * dt; t.vy *= 0.9; }
      age(this.texts); age(this.slashes); age(this.rings); age(this.ghosts); age(this.bolts); age(this.stars);
    }

    drawUnder(ctx) {
      for (const g of this.ghosts) {
        if (g.corpse) { // muerte: destello blanco, se aplasta y se desvanece
          const k = g.t / g.dur, w = g.img.width * g.s, h = g.img.height * g.s;
          ctx.save(); ctx.translate(Math.round(g.x), Math.round(g.y)); if (g.flip) ctx.scale(-1, 1);
          ctx.globalAlpha = 1 - k;
          ctx.drawImage(k < 0.35 ? g.img.white : g.img, -w / 2 * (1 + k * 0.4), -h * (1 - k * 0.6), w * (1 + k * 0.4), h * (1 - k * 0.6));
          ctx.restore();
          continue;
        }
        ctx.save();
        ctx.globalAlpha = 0.5 * (1 - g.t / g.dur);
        ctx.translate(Math.round(g.x), Math.round(g.y));
        if (g.flip) ctx.scale(-1, 1);
        ctx.drawImage(g.img.white, -g.img.ax, -g.img.ay);
        ctx.restore();
      }
    }

    draw(ctx) {
      // Tajos: media luna con halo aditivo (azul acero o fuego) + núcleo blanco
      for (const s of this.slashes) {
        const k = s.t / s.dur;
        const fade = 1 - k;
        if (s.style === 'thrust') {
          const len = s.range * (0.6 + k * 0.5);
          ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.angle);
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = fade * 0.6; ctx.fillStyle = '#7ac8ff'; ctx.fillRect(4, -4, len, 8);
          ctx.globalAlpha = fade; ctx.fillStyle = '#ffffff'; ctx.fillRect(6, -1, len, 2);
          ctx.restore(); ctx.globalCompositeOperation = 'source-over';
          continue;
        }
        const sweep = s.arc * Math.min(1, k * 2.6);
        const a0 = s.dir > 0 ? s.angle - s.arc / 2 : s.angle + s.arc / 2 - sweep;
        const halo = s.style === 'fire' ? '#ff7a2a' : '#5ab8ff';
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = fade * 0.55; ctx.fillStyle = halo;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.range + 3, a0, a0 + sweep); ctx.arc(s.x, s.y, s.range * 0.45, a0 + sweep, a0, true); ctx.fill();
        ctx.globalAlpha = fade * 0.95; ctx.fillStyle = s.style === 'fire' ? '#ffe08a' : '#e8f8ff';
        ctx.beginPath(); ctx.arc(s.x, s.y, s.range, a0, a0 + sweep); ctx.arc(s.x, s.y, s.range * 0.72, a0 + sweep, a0, true); ctx.fill();
        ctx.globalAlpha = fade; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.range, a0, a0 + sweep); ctx.stroke();
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.globalCompositeOperation = 'lighter';
      for (const b of this.bolts) {
        const fade = 1 - b.t / b.dur;
        ctx.globalAlpha = fade * 0.6; ctx.strokeStyle = b.color; ctx.lineWidth = 3;
        ctx.beginPath(); b.pts.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.stroke();
        ctx.globalAlpha = fade; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1;
        ctx.beginPath(); b.pts.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.stroke();
      }
      for (const st of this.stars) { // destello en cruz
        const k = st.t / st.dur, sz = Math.round(st.size * (1 - k * 0.5));
        ctx.globalAlpha = 1 - k; ctx.fillStyle = st.color;
        ctx.fillRect(Math.round(st.x) - sz, Math.round(st.y), sz * 2 + 1, 1);
        ctx.fillRect(Math.round(st.x), Math.round(st.y) - sz, 1, sz * 2 + 1);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(st.x), Math.round(st.y), 1, 1);
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      for (const r of this.rings) {
        const k = r.t / r.dur;
        ctx.globalAlpha = 1 - k;
        ctx.strokeStyle = r.color; ctx.lineWidth = r.width;
        ctx.beginPath(); ctx.arc(r.x, r.y, Math.max(1, r.r * (0.3 + k * 0.7)), 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      for (const p of this.parts) {
        ctx.globalAlpha = Math.min(1, p.life / p.max * 1.5);
        ctx.fillStyle = p.c;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
      }
      ctx.globalAlpha = 1;
    }

    drawTexts(ctx) {
      for (const t of this.texts) {
        const k = t.t / t.dur;
        ctx.globalAlpha = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
        const pop = t.scale > 1 && k < 0.15 ? 1.4 : 1;
        OG.PFont.draw(ctx, t.text, t.x, t.y, t.color, t.scale * pop);
      }
      ctx.globalAlpha = 1;
    }
  };
})(OG);
