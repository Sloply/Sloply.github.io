'use strict';
// PODERES DE LA NUTRIA (teclas 1-5). Todos gastan maná; el maná se regenera despacio con
// el tiempo y más rápido al eliminar enemigos. Son poderes de AGUA, con sinergias elementales:
//   MOJADO + rayo  -> daño x2 (electrocutar)
//   MOJADO + hielo -> CONGELADO (el enemigo se queda quieto)
//   MOJADO + fuego -> vapor (apaga la quemadura)
(function (OG) {
  OG.POWERS = [
    { id: 'jet', key: '1', element: 'agua', name: 'Chorro de agua', mana: 6, cd: 0.55, desc: 'Disparo de AGUA que atraviesa y moja. Fuerte contra FUEGO.' },
    { id: 'flame', key: '2', element: 'fuego', name: 'Llamarada', mana: 12, cd: 2.5, desc: 'Abanico de FUEGO que quema. Fuerte contra PLANTA.' },
    { id: 'thorns', key: '3', element: 'planta', name: 'Espinas', mana: 16, cd: 5, desc: 'Línea de espinas de PLANTA que enraíza. Fuerte contra AGUA.' },
    { id: 'wave', key: '4', element: 'agua', name: 'Ola gigante', mana: 30, cd: 10, desc: 'Ola de AGUA que arrasa enemigos y balas.' },
    { id: 'spring', key: '5', element: 'planta', name: 'Brote vital', mana: 35, cd: 18, desc: 'Brote de PLANTA que cura un 30% de la vida en 2,5 s.' },
  ];

  OG.PowerFX = {
    jet(p, g) {
      const a = p.aim;
      g.spawnProjectile({ team: 'player', x: p.x + Math.cos(a) * 8, y: p.y - 16 + Math.sin(a) * 8, h: 16, angle: a, speed: 330, dmg: p.dmg(12), kind: 'water', pierce: 2, wet: true, crit: p.crit, life: 0.9 });
      g.fx.burst(p.x + Math.cos(a) * 10, p.y - 16 + Math.sin(a) * 10, 5, ['#7ad8ff', '#ffffff'], 50, 0.25);
      OG.Audio.play('magic');
    },
    flame(p, g) {
      for (let i = 0; i < 6; i++) {
        const a = p.aim + (i - 2.5) * 0.12 + OG.rand(-0.04, 0.04);
        g.spawnProjectile({ team: 'player', x: p.x + Math.cos(p.aim) * 10, y: p.y - 16 + Math.sin(p.aim) * 10, h: 16, angle: a, speed: OG.rand(220, 260), dmg: p.dmg(9), kind: 'flame', burn: true, element: 'fuego', pierce: 1, crit: p.crit, life: 0.42 });
      }
      g.shake(2);
      OG.Audio.play('magic');
    },
    thorns(p, g) {
      const m = g.mouseWorld;
      const a = Math.atan2(m.y - p.y, m.x - p.x);
      for (let i = 1; i <= 7; i++) {
        const x = p.x + Math.cos(a) * i * 17, y = p.y + Math.sin(a) * i * 17;
        if (g.dungeon.solidPx(x, y)) break;
        g.later(i * 0.05, () => {
          g.combat.add({ team: 'player', kind: 'circle', x, y: y - 6, r: 13, dmg: p.dmg(14), knock: 40, root: 1.3, element: 'planta', crit: p.crit, ttl: 0.06 });
          g.zones.push({ kind: 'thorn', x, y, t: 0, dur: 0.55 });
          g.fx.burst(x, y - 4, 4, ['#6ad84a', '#2a6a1e', '#c8f0a0'], 40, 0.35);
        });
      }
      OG.Audio.play('skill');
    },
    vortex(p, g) {
      const m = g.mouseWorld;
      let dx = m.x - p.x, dy = m.y - p.y;
      const d = Math.hypot(dx, dy) || 1, len = Math.min(130, d);
      const x = p.x + dx / d * len, y = p.y + dy / d * len;
      g.zones.push({ kind: 'vortex', x, y, r: 42, t: 0, dur: 3, tick: 0 });
      OG.Audio.play('skill');
    },
    bubble(p, g) {
      p.bubbleHp = 35;
      g.fx.ring(p.x, p.y - 18, 24, '#9ae8ff', 0.4, 3);
      OG.Audio.play('heal');
    },
    wave(p, g) {
      g.zones.push({ kind: 'wave', x: p.x, y: p.y - 8, a: p.aim, t: 0, dur: 0.7, hit: new Set() });
      g.shake(5);
      OG.Audio.play('ult');
    },
    spring(p, g) {
      p.healT = 2.5; p.healPer = p.maxHp * 0.3 / 2.5;
      g.fx.ring(p.x, p.y - 4, 26, '#5aff9a', 0.6, 3);
      g.zones.push({ kind: 'sprout', x: p.x, y: p.y, t: 0, dur: 2.5 });
      OG.Audio.play('heal');
    },
  };

  // Zonas persistentes de los poderes (remolino y ola)
  OG.updateZones = (g, dt) => {
    for (let i = g.zones.length - 1; i >= 0; i--) {
      const z = g.zones[i];
      z.t += dt;
      if (z.kind === 'vortex') {
        z.tick -= dt;
        for (const e of g.enemies) {
          if (e.dead || e.state === 'spawn' || e.def.static) continue;
          const dx = z.x - e.x, dy = z.y - e.y, d = Math.hypot(dx, dy);
          if (d < z.r * 1.6 && d > 3) { const pull = (e.boss ? 20 : 90) * dt; e.x += 0; e.kx += dx / d * pull * 6; e.ky += dy / d * pull * 6; }
        }
        if (z.tick <= 0) {
          z.tick = 0.3;
          g.combat.add({ team: 'player', kind: 'circle', x: z.x, y: z.y - 6, r: z.r, dmg: g.player.dmg(4), knock: 0, wet: true, crit: 0, ttl: 0.05 });
        }
        if (Math.random() < 0.8) {
          const a = z.t * 8 + Math.random() * 6, rr = OG.rand(6, z.r);
          g.fx.parts.push({ x: z.x + Math.cos(a) * rr, y: z.y + Math.sin(a) * rr * 0.5, vx: -Math.sin(a) * 60, vy: Math.cos(a) * 30, life: 0.4, max: 0.4, c: OG.pick(['#5ac8ff', '#9ae8ff', '#ffffff']), s: 1, grav: 0 });
        }
      } else if (z.kind === 'wave') {
        const k = z.t / z.dur, dist = 20 + k * 170;
        const cx = z.x + Math.cos(z.a) * dist, cy = z.y + Math.sin(z.a) * dist;
        z.cx = cx; z.cy = cy;
        const nx = -Math.sin(z.a), ny = Math.cos(z.a);
        for (const e of g.enemies) {
          if (e.dead || e.state === 'spawn' || z.hit.has(e)) continue;
          const rx = e.hx - cx, ry = e.hy - cy;
          const along = rx * Math.cos(z.a) + ry * Math.sin(z.a), side = rx * nx + ry * ny;
          if (Math.abs(along) < 12 + e.hr && Math.abs(side) < 40) {
            z.hit.add(e);
            g.combat.damage(e, { dmg: g.player.dmg(25), knock: 320, wet: true, element: 'agua', x: cx - Math.cos(z.a) * 20, y: cy - Math.sin(z.a) * 20, crit: g.player.crit, team: 'player' });
          }
        }
        for (const pr of g.projectiles) if (pr.team === 'enemy' && Math.hypot(pr.x - cx, pr.y - cy) < 40) { pr.dead = true; g.fx.burst(pr.x, pr.y, 3, ['#9ae8ff'], 30, 0.2); }
        for (let j = 0; j < 4; j++) {
          const s = OG.rand(-40, 40);
          g.fx.parts.push({ x: cx + nx * s, y: cy + ny * s, vx: Math.cos(z.a) * 80, vy: Math.sin(z.a) * 80 - 20, life: 0.35, max: 0.35, c: OG.pick(['#5ac8ff', '#9ae8ff', '#ffffff', '#3a8ad8']), s: 2, grav: 120 });
        }
      }
      if (z.t >= z.dur) g.zones.splice(i, 1);
    }
  };

  OG.drawZones = (g, ctx) => {
    for (const z of g.zones) {
      if (z.kind === 'thorn') { // espinas que brotan del suelo
        const k = z.t / z.dur, up = k < 0.25 ? k / 0.25 : 1 - (k - 0.25) / 0.75;
        for (let i = -1; i <= 1; i++) {
          const hgt = Math.round((9 - Math.abs(i) * 3) * up);
          ctx.fillStyle = '#1e4a16'; ctx.fillRect(z.x + i * 4 - 1, z.y - hgt, 3, hgt);
          ctx.fillStyle = '#6ad84a'; ctx.fillRect(z.x + i * 4, z.y - hgt, 1, hgt);
          ctx.fillStyle = '#e0f8c0'; ctx.fillRect(z.x + i * 4, z.y - hgt, 1, 1);
        }
        continue;
      }
      if (z.kind === 'sprout') { // brote vital a los pies
        const pl = g.player, k = Math.min(1, z.t * 3);
        ctx.fillStyle = '#2a6a1e'; ctx.fillRect(pl.x - 1, pl.y - 6 * k, 2, 6 * k);
        ctx.fillStyle = '#6ad84a'; ctx.fillRect(pl.x - 5, pl.y - 7 * k, 4, 2); ctx.fillRect(pl.x + 1, pl.y - 8 * k, 4, 2);
        continue;
      }
      if (z.kind === 'vortex') {
        const fade = Math.min(1, (z.dur - z.t) * 3, z.t * 5);
        ctx.globalAlpha = fade * 0.45;
        ctx.fillStyle = '#1a5a8a'; ctx.beginPath(); ctx.ellipse(z.x, z.y, z.r, z.r * 0.5, 0, 0, 7); ctx.fill();
        ctx.globalAlpha = fade;
        ctx.strokeStyle = '#9ae8ff'; ctx.lineWidth = 1.5;
        for (let k = 0; k < 3; k++) {
          const a0 = z.t * 6 + k * 2.1;
          ctx.beginPath(); ctx.ellipse(z.x, z.y, z.r * (0.4 + k * 0.25), z.r * (0.2 + k * 0.125), 0, a0, a0 + 2.2); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      } else if (z.kind === 'wave' && z.cx != null) {
        const nx = -Math.sin(z.a), ny = Math.cos(z.a), fade = 1 - z.t / z.dur;
        ctx.globalAlpha = 0.85 * fade + 0.15;
        ctx.strokeStyle = '#3a8ad8'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(z.cx + nx * 40, z.cy + ny * 40); ctx.quadraticCurveTo(z.cx + Math.cos(z.a) * 10, z.cy + Math.sin(z.a) * 10, z.cx - nx * 40, z.cy - ny * 40); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(z.cx + nx * 38 + Math.cos(z.a) * 3, z.cy + ny * 38 + Math.sin(z.a) * 3); ctx.quadraticCurveTo(z.cx + Math.cos(z.a) * 13, z.cy + Math.sin(z.a) * 13, z.cx - nx * 38 + Math.cos(z.a) * 3, z.cy - ny * 38 + Math.sin(z.a) * 3); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
  };
})(OG);
