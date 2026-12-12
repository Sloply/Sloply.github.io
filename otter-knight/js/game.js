'use strict';
// Partida: contiene el mundo (mazmorra), las entidades y los sistemas.
// Orden de actualización por paso fijo:
//   entrada -> jugador -> salas/oleadas -> enemigos -> proyectiles -> combate -> loot -> fx -> cámara
(function (OG) {
  const T = OG.TILE;
  const { VOID, FLOOR, WALL, DOOR, DOORC, PATH } = OG.Tile;

  OG.Game = class {
    constructor(profile, cb) {
      this.profile = profile; this.cb = cb || {};
      this.fx = new OG.FX(this);
      this.combat = new OG.Combat(this);
      this.player = new OG.Player(this, profile);
      this.cam = { x: 0, y: 0 };
      this.mouseWorld = { x: 0, y: 0 };
      this.shakeMag = 0; this.hitstop = 0; this.flashScreen = 0; this.flashDamage = 0;
      this.time = 0; this.runTime = 0; this.attractT = 0;
      this.fade = 1; this.transition = null; this.deathT = 0; this.ended = false;
      this.loadFloor(0);
    }

    // ---------------------------------------------------------------- piso
    loadFloor(i) {
      this.floorIdx = i;
      this.cfg = OG.FLOORS[i];
      this.dungeon = new OG.Dungeon(i, (Math.random() * 1e9) | 0);
      this.terrain = OG.Terrain.bake(this.dungeon, OG.FLOORS[i].theme);
      this.enemies = []; this.projectiles = []; this.pickups = []; this.timers = []; this.warnings = []; this.zones = [];
      this.props = []; this.solids = []; this.breakables = [];
      this.combat.clear(); this.fx.clear();
      this.boss = null; this.activeRoom = null; this.currentRoom = null; this.focus = null;
      const start = this.dungeon.rooms[0];
      const p = this.player;
      p.x = start.cx * T + T / 2; p.y = start.cy * T + T / 2;
      p.vx = p.vy = p.kx = p.ky = 0;
      p.setState('idle');
      this.populate();
      this.reveal(start); start.visited = true;
      this.cam.x = p.x; this.cam.y = p.y;
      this.banner = { big: this.cfg.name, small: this.cfg.title, t: 0, dur: 3 };
      this.fx.ring(p.x, p.y - 8, 30, '#c88aff', 0.6, 3);
      this.fx.burst(p.x, p.y - 8, 20, ['#c88aff', '#ffffff'], 70, 0.6);
      if (this.cb.onFloor) this.cb.onFloor(this);
    }

    populate() {
      for (const r of this.dungeon.rooms) {
        for (const f of r.features) {
          const x = f.tx * T + T / 2, y = f.ty * T + T / 2 + 3;
          switch (f.kind) {
            case 'crate': case 'pot': case 'barrel': this.addProp(new OG.Breakable(this, f.kind, x, y)); break;
            case 'torch': this.addProp(new OG.Torch(this, x, f.ty * T + 9)); break;
            case 'spikes': this.addProp(new OG.Spikes(this, x, y - 3, f.phase)); break;
            case 'weaponChest': this.addProp(new OG.Chest(this, 'weapon', x, y)); break;
            case 'portal': this.addProp(new OG.Portal(this, x, y)); break;
          }
        }
      }
    }

    addProp(p) {
      this.props.push(p);
      if (p.solid) this.solids.push(p);
      if (p.breakable) this.breakables.push(p);
      return p;
    }

    spawnProjectile(o) { this.projectiles.push(new OG.Projectile(o)); }
    later(t, fn) { this.timers.push({ t, fn }); }
    dropPickup(kind, x, y, val) { this.pickups.push(new OG.Pickup(this, kind, x, y, val)); }
    roomCleared() { return this.attractT > 0; }
    shake(m) { if (OG.profile.options.shake) this.shakeMag = Math.max(this.shakeMag, m); }

    reveal(r) { r.seen = true; for (const l of r.links) l.seen = true; }

    // ---------------------------------------------------------------- salas
    findSpawn(r, minDist = 72) {
      const p = this.player;
      for (let k = 0; k < 60; k++) {
        const tx = OG.randi(r.x0 + 1, r.x1 - 1), ty = OG.randi(r.y0 + 1, r.y1 - 1);
        if (this.dungeon.get(tx, ty) !== FLOOR) continue;
        const x = tx * T + 8, y = ty * T + 8;
        if (OG.dist(x, y, p.x, p.y) < minDist) continue;
        if (OG.Phys.overlapsSolid(this, x, y, 8, 5, null)) continue;
        return { x, y };
      }
      return null;
    }

    activateRoom(r) {
      r.state = 'active';
      this.activeRoom = r;
      r.waves = r.type === 'boss' ? 1 : OG.randi(this.cfg.waves[0], this.cfg.waves[1]);
      r.waveIdx = 0;
      r.spawnDelay = 0.5;
      this.dungeon.setDoors(r, true);
      OG.Audio.play('door');
      this.shake(2);
    }

    spawnWave(r) {
      const cfg = this.cfg;
      const n = OG.randi(cfg.perWave[0], cfg.perWave[1]) + (r.waveIdx === r.waves - 1 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const pos = this.findSpawn(r);
        if (!pos) continue;
        const elite = Math.random() < cfg.elite;
        this.enemies.push(new OG.Enemy(this, OG.pick(cfg.pool), pos.x, pos.y, { room: r, elite }));
      }
      r.waveIdx++;
      OG.Audio.play('spawn');
    }

    spawnBoss(r) {
      const type = this.cfg.boss || 'boss';
      const b = new OG.Enemy(this, type, r.cx * T + 8, (r.cy - 3) * T + 8, { room: r });
      this.enemies.push(b);
      this.boss = b;
      r.waveIdx++;
      const tips = { boss: '¡Cuidado con sus embestidas!', conch: 'Esquiva su chorro de agua', priest: 'Destruye los tentáculos para romper su escudo' };
      this.banner = { big: OG.ENEMIES[type].name, small: tips[type] || '', t: 0, dur: 2.8, boss: true };
      OG.Audio.play('roar');
      this.shake(6);
    }

    clearRoom(r) {
      r.state = 'cleared';
      this.activeRoom = null;
      this.dungeon.setDoors(r, false);
      OG.Audio.play('door');
      this.attractT = 2.5;
      const p = this.player;
      p.setEmote('success', 1.1);
      const cx = r.cx * T + 8, cy = r.cy * T + 11;
      const spot = () => {
        if (OG.dist(cx, cy, p.x, p.y) > 24) return [cx, cy];
        return [cx + (p.x < cx ? 32 : -32), cy];
      };
      if (r.type === 'boss') {
        this.boss = null;
        const [x, y] = spot();
        this.addProp(new OG.Chest(this, 'boss', x, y));
        this.addProp(new OG.Portal(this, x, y + 40));
        this.banner = { big: '¡VICTORIA!', small: OG.ENEMIES[this.cfg.boss || 'boss'].name + ' ha caído', t: 0, dur: 3 };
      } else if (Math.random() < 0.65) {
        const [x, y] = spot();
        this.addProp(new OG.Chest(this, 'reward', x, y));
        this.fx.ring(x, y - 6, 18, '#ffd23a', 0.5);
      } else {
        for (let i = 0; i < 3; i++) this.dropPickup('energy', cx, cy, 8);
      }
    }

    updateRooms(dt) {
      const p = this.player, d = this.dungeon;
      const tx = Math.floor(p.x / T), ty = Math.floor(p.y / T);
      const r = d.roomAt(tx, ty);
      this.currentRoom = r;
      if (r && !r.visited) { r.visited = true; this.reveal(r); }
      if (r && r.state === 'idle' && p.state !== 'dead' && tx > r.x0 && tx < r.x1 && ty > r.y0 && ty < r.y1) this.activateRoom(r);
      const a = this.activeRoom;
      if (!a) return;
      if (a.spawnDelay > 0) {
        a.spawnDelay -= dt;
        if (a.spawnDelay <= 0) { if (a.type === 'boss' && a.waveIdx === 0) this.spawnBoss(a); else this.spawnWave(a); }
        return;
      }
      const alive = this.enemies.some(e => e.room === a && !e.dead);
      if (!alive) {
        if (a.waveIdx < a.waves) a.spawnDelay = 0.7;
        else this.clearRoom(a);
      }
    }

    // ---------------------------------------------------------------- interacción
    findFocus() {
      const p = this.player;
      let best = null, bd = 24;
      for (const o of this.props) {
        if (!o.interactive || o.dead || (o.canInteract && !o.canInteract(p))) continue;
        const d = OG.dist(p.x, p.y, o.x, o.y);
        if (d < bd) { bd = d; best = o; }
      }
      return best;
    }
    interact() { if (this.focus) this.focus.interact(this.player, this); }

    enterPortal() {
      if (this.transition) return;
      OG.Audio.play('portal');
      this.player.setEmote('success', 1);
      const last = this.floorIdx + 1 >= OG.FLOORS.length;
      this.transition = {
        t: 0, action: () => {
          if (last) this.finish(true);
          else if (this.cb.onBlessing) this.cb.onBlessing(this, () => this.loadFloor(this.floorIdx + 1));
          else this.loadFloor(this.floorIdx + 1);
        },
      };
    }

    onPlayerDeath() { this.deathT = 2; }

    stats() {
      const p = this.player;
      return { floor: this.cfg.name, time: this.runTime, kills: p.kills, gold: Math.floor(p.gold), gems: p.gems, level: p.level };
    }
    finish(victory) {
      if (this.ended) return;
      this.ended = true;
      if (this.cb.onEnd) this.cb.onEnd(victory, this.stats());
    }

    // ---------------------------------------------------------------- update
    update(dt) {
      const I = OG.Input, p = this.player;
      this.time += dt;
      if (p.state !== 'dead' && !this.ended) this.runTime += dt;

      // ratón (pantalla) -> mundo
      const camX = this.cam.x - OG.W / 2, camY = this.cam.y - OG.H / 2;
      this.mouseWorld.x = camX + I.mouse.x;
      this.mouseWorld.y = camY + I.mouse.y;

      if (this.transition) {
        const tr = this.transition;
        tr.t += dt;
        if (tr.t >= 0.6 && !tr.done) { tr.done = true; tr.action(); }
        if (tr.t >= 1.2) this.transition = null;
      }
      if (this.banner) { this.banner.t += dt; if (this.banner.t > this.banner.dur) this.banner = null; }
      if (this.deathT > 0) { this.deathT -= dt; if (this.deathT <= 0) this.finish(false); }

      if (!this.transition || this.transition.done) p.update(dt);
      this.updateRooms(dt);

      // "hitstop": congela brevemente enemigos y balas al conectar golpes (sensación de impacto)
      if (this.hitstop > 0) this.hitstop -= dt;
      else {
        OG.Phys.separate(this.enemies);
        for (const e of this.enemies) e.update(dt);
        for (const pr of this.projectiles) pr.update(dt, this);
      }
      for (let i = this.timers.length - 1; i >= 0; i--) {
        const tm = this.timers[i];
        tm.t -= dt;
        if (tm.t <= 0) { this.timers.splice(i, 1); tm.fn(); }
      }
      for (let i = this.warnings.length - 1; i >= 0; i--) {
        const w = this.warnings[i];
        w.t += dt;
        if (w.t >= w.dur) { this.warnings.splice(i, 1); w.done(); }
      }
      OG.updateZones(this, dt);
      this.combat.update(dt);
      for (const o of this.props) if (o.update) o.update(dt);
      for (const pk of this.pickups) pk.update(dt);
      this.fx.update(dt);
      if (this.attractT > 0) this.attractT -= dt;

      const prune = arr => { for (let i = arr.length - 1; i >= 0; i--) if (arr[i].dead) arr.splice(i, 1); };
      prune(this.enemies); prune(this.projectiles); prune(this.pickups); prune(this.props); prune(this.solids); prune(this.breakables);

      this.focus = this.findFocus();

      // cámara: sigue al jugador con ligera anticipación hacia el cursor
      const lookX = OG.clamp((this.mouseWorld.x - p.x) * 0.2, -40, 40);
      const lookY = OG.clamp((this.mouseWorld.y - p.y) * 0.2, -26, 26);
      const k = 1 - Math.pow(0.86, dt * 60);
      this.cam.x += (p.x + lookX - this.cam.x) * k;
      this.cam.y += (p.y - 10 + lookY - this.cam.y) * k;
      this.shakeMag = OG.decay(this.shakeMag, 0.85, dt);
      if (this.shakeMag < 0.2) this.shakeMag = 0;
      if (this.flashScreen > 0) this.flashScreen -= dt;
      if (this.flashDamage > 0) this.flashDamage -= dt;
    }

    // ---------------------------------------------------------------- render
    render(ctx) {
      const sx = this.shakeMag ? OG.rand(-1, 1) * this.shakeMag : 0;
      const sy = this.shakeMag ? OG.rand(-1, 1) * this.shakeMag : 0;
      const camX = Math.round(this.cam.x - OG.W / 2 + sx), camY = Math.round(this.cam.y - OG.H / 2 + sy);
      ctx.fillStyle = '#0b120d';
      ctx.fillRect(0, 0, OG.W, OG.H);
      ctx.save();
      ctx.translate(-camX, -camY);
      this.drawTiles(ctx, camX, camY);

      for (const o of this.props) if (o.floor) o.draw(ctx);
      OG.drawZones(this, ctx);
      for (const w of this.warnings) { // círculo de aviso que se llena (estilo del original)
        const k = w.t / w.dur;
        ctx.fillStyle = 'rgba(255,90,40,0.18)'; ctx.beginPath(); ctx.ellipse(w.x, w.y, w.r, w.r * 0.5, 0, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,140,60,0.35)'; ctx.beginPath(); ctx.ellipse(w.x, w.y, w.r * k, w.r * 0.5 * k, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = w.color; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(w.x, w.y, w.r, w.r * 0.5, 0, 0, 7); ctx.stroke();
      }
      this.fx.drawUnder(ctx);

      // y-sorting: todo lo que tiene "altura" se ordena por la Y de sus pies
      const list = [this.player];
      for (const e of this.enemies) list.push(e);
      for (const o of this.props) if (!o.floor) list.push(o);
      for (const pk of this.pickups) list.push(pk);
      list.sort((a, b) => a.y - b.y);
      for (const e of list) e.draw(ctx);

      for (const pr of this.projectiles) pr.draw(ctx);
      this.fx.draw(ctx);
      this.drawFocus(ctx);
      this.fx.drawTexts(ctx);
      ctx.restore();
      this.drawDarkness(ctx, camX, camY);
      this.drawLighting(ctx);

      if (this.flashDamage > 0) {
        const a = this.flashDamage / 0.25 * 0.45;
        const gr = ctx.createRadialGradient(OG.W / 2, OG.H / 2, OG.H * 0.3, OG.W / 2, OG.H / 2, OG.H * 0.85);
        gr.addColorStop(0, 'rgba(200,0,0,0)'); gr.addColorStop(1, `rgba(200,0,0,${a})`);
        ctx.fillStyle = gr; ctx.fillRect(0, 0, OG.W, OG.H);
      }
      if (this.flashScreen > 0) { ctx.fillStyle = `rgba(255,240,200,${this.flashScreen * 2})`; ctx.fillRect(0, 0, OG.W, OG.H); }

      this.drawBanner(ctx);
      this.drawCrosshair(ctx);

      let fade = 0;
      if (this.transition) { const t = this.transition.t; fade = t < 0.6 ? t / 0.6 : 1 - (t - 0.6) / 0.6; }
      if (this.time < 0.5) fade = Math.max(fade, 1 - this.time / 0.5);
      if (fade > 0) { ctx.fillStyle = `rgba(8,4,16,${fade})`; ctx.fillRect(0, 0, OG.W, OG.H); }
    }

    drawTiles(ctx, camX, camY) {
      // Escenario estático pre-pintado (ver gfx/terrain.js) + puertas dinámicas
      const sx = Math.max(0, camX), sy = Math.max(0, camY);
      const w = Math.min(OG.W, this.terrain.width - sx), h = Math.min(OG.H, this.terrain.height - sy);
      if (w > 0 && h > 0) ctx.drawImage(this.terrain, sx, sy, w, h, sx, sy, w, h);
      const d = this.dungeon, door = OG.Sprites.tiles.doorClosed;
      const x0 = Math.floor(camX / T) - 1, y0 = Math.floor(camY / T) - 1;
      const x1 = x0 + Math.ceil(OG.W / T) + 2, y1 = y0 + Math.ceil(OG.H / T) + 3;
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
        if (d.get(tx, ty) !== DOORC) continue;
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(tx * T, ty * T + 12, T, 5);
        ctx.drawImage(door, tx * T, ty * T - 8);
      }
    }

    // Oscuridad + luces dinámicas (antorchas, jugador, proyectiles mágicos, portal, cofres).
    // Se pinta una capa oscura y se "recortan" círculos de luz con destination-out.
    drawDarkness(ctx, camX, camY) {
      const th = OG.THEMES[this.cfg.theme] || {};
      if (!th.dark) return;
      if (!this.lightCanvas) [this.lightCanvas, this.lightCtx] = OG.makeCanvas(OG.W, OG.H);
      const L = this.lightCtx, t = this.time;
      L.globalCompositeOperation = 'source-over';
      L.clearRect(0, 0, OG.W, OG.H);
      L.fillStyle = `rgba(6,8,18,${th.dark})`;
      L.fillRect(0, 0, OG.W, OG.H);
      L.globalCompositeOperation = 'destination-out';
      const lights = [];
      const p = this.player;
      lights.push([p.x, p.y - 16, 88, 1]);
      for (const o of this.props) {
        if (o instanceof OG.Torch) lights.push([o.x, o.y + 2, 70 + Math.sin(t * 9 + o.x) * 4 + OG.rand(-2, 2), 1]);
        else if (o instanceof OG.Portal) lights.push([o.x, o.y - 14, 60, 0.9]);
        else if (o instanceof OG.Chest && !o.opened) lights.push([o.x, o.y - 6, 30, 0.6]);
        else if (o instanceof OG.WeaponDrop) lights.push([o.x, o.y - 6, 26, 0.6]);
      }
      for (const pr of this.projectiles) if (pr.kind === 'fireball' || pr.kind === 'spark' || pr.kind === 'icebolt' || pr.homing) lights.push([pr.x, pr.y, 26, 0.7]);
      for (const e of this.enemies) if (e.boss && !e.dead) lights.push([e.x, e.y - 20, 50, 0.6]);
      for (const [lx, ly, r, a] of lights) {
        const sx = lx - camX, sy = ly - camY;
        if (sx < -r || sy < -r || sx > OG.W + r || sy > OG.H + r) continue;
        const gr = L.createRadialGradient(sx, sy, 0, sx, sy, r);
        gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(0.55, `rgba(0,0,0,${a * 0.75})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
        L.fillStyle = gr;
        L.fillRect(sx - r, sy - r, r * 2, r * 2);
      }
      ctx.drawImage(this.lightCanvas, 0, 0);
      // halo cálido aditivo de las antorchas
      ctx.globalCompositeOperation = 'lighter';
      for (const o of this.props) {
        if (!(o instanceof OG.Torch)) continue;
        const sx = o.x - camX, sy = o.y - camY;
        if (sx < -50 || sy < -50 || sx > OG.W + 50 || sy > OG.H + 50) continue;
        const gr = ctx.createRadialGradient(sx, sy, 0, sx, sy, 46);
        gr.addColorStop(0, 'rgba(255,150,60,0.22)'); gr.addColorStop(1, 'rgba(255,120,40,0)');
        ctx.fillStyle = gr; ctx.fillRect(sx - 46, sy - 46, 92, 92);
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    // Iluminación: viñeta suave hacia los bordes (ambiente del original)
    drawLighting(ctx) {
      if (!OG.Game.vignette) {
        const [c, x] = OG.makeCanvas(OG.W, OG.H);
        const g = x.createRadialGradient(OG.W / 2, OG.H / 2, OG.H * 0.35, OG.W / 2, OG.H / 2, OG.W * 0.62);
        g.addColorStop(0, 'rgba(10,20,8,0)'); g.addColorStop(1, 'rgba(6,14,6,0.55)');
        x.fillStyle = g; x.fillRect(0, 0, OG.W, OG.H);
        OG.Game.vignette = c;
      }
      ctx.drawImage(OG.Game.vignette, 0, 0);
    }

    drawFocus(ctx) {
      const f = this.focus;
      if (!f) return;
      const x = Math.round(f.x), y = Math.round(f.y) - 26 + Math.round(Math.sin(this.time * 5));
      const label = f.label;
      ctx.fillStyle = '#120c0c'; ctx.fillRect(x - 5, y - 5, 10, 10);
      ctx.fillStyle = '#f4e8c8'; ctx.fillRect(x - 4, y - 4, 8, 8);
      OG.PFont.draw(ctx, 'F', x, y, '#3a2410', 1, 'center', null);
      if (label) OG.PFont.draw(ctx, label, x, y - 10, f.labelColor || '#ffffff');
    }

    drawBanner(ctx) {
      const b = this.banner;
      if (!b) return;
      const k = b.t / b.dur;
      ctx.globalAlpha = k < 0.15 ? k / 0.15 : k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1;
      const y = 62;
      ctx.fillStyle = 'rgba(10,6,4,0.55)';
      ctx.fillRect(0, y - 20, OG.W, 38);
      OG.PFont.draw(ctx, b.big, OG.W / 2, y - 6, b.boss ? '#ff5a4a' : '#ffe14a', 3);
      OG.PFont.draw(ctx, b.small, OG.W / 2, y + 10, '#f4e8c8', 1);
      ctx.globalAlpha = 1;
    }

    drawCrosshair(ctx) {
      const m = OG.Input.mouse, x = Math.round(m.x), y = Math.round(m.y);
      const hot = this.enemies.some(e => !e.dead && e.state !== 'spawn' && OG.dist(this.mouseWorld.x, this.mouseWorld.y, e.hx, e.hy) < e.hr + 3);
      const col = hot ? '#ff4a3a' : '#ffffff';
      const segs = [[-6, 0, 3, 1], [4, 0, 3, 1], [0, -6, 1, 3], [0, 4, 1, 3]];
      ctx.fillStyle = '#120c0c';
      for (const [dx, dy, w, h] of segs) ctx.fillRect(x + dx - 1, y + dy - 1, w + 2, h + 2);
      ctx.fillRect(x - 1, y - 1, 3, 3);
      ctx.fillStyle = col;
      for (const [dx, dy, w, h] of segs) ctx.fillRect(x + dx, y + dy, w, h);
      ctx.fillRect(x, y, 1, 1);
    }
  };
})(OG);
