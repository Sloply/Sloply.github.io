'use strict';
// Loot y objetos del mundo, imitando el comportamiento del original:
//  - Monedas / energía / EXP saltan con "pop" y luego son atraídas por el jugador (imán).
//  - Cofres: de recompensa (al limpiar sala), de arma (sala de cofre) y de jefe.
//  - Armas en el suelo: [E] para cambiar por la actual (máx. 2 armas).
//  - Cajas y jarrones rompibles, trampas de pinchos y portal de salida.
(function (OG) {
  const S = () => OG.Sprites.items;

  // ---------------- Pickups ----------------
  OG.Pickup = class {
    constructor(game, kind, x, y, val = 1) {
      this.game = game; this.kind = kind; this.val = val;
      this.x = x; this.y = y; this.z = 4;
      const a = Math.random() * Math.PI * 2, s = OG.rand(30, 80);
      this.vx = Math.cos(a) * s; this.vy = Math.sin(a) * s * 0.6;
      this.vz = OG.rand(60, 110);
      this.t = 0; this.dead = false;
      this.magnet = kind === 'exp' ? 400 : kind === 'potion' || kind === 'gem' ? 22 : 56;
    }
    update(dt) {
      const g = this.game, p = g.player;
      this.t += dt;
      if (this.z > 0 || this.vz > 0) {
        this.vz -= 400 * dt; this.z += this.vz * dt;
        if (this.z <= 0) { this.z = 0; this.vz = this.vz < -40 ? -this.vz * 0.35 : 0; }
      }
      this.vx = OG.decay(this.vx, 0.9, dt); this.vy = OG.decay(this.vy, 0.9, dt);
      const d = OG.dist(this.x, this.y, p.x, p.y);
      if (this.t > 0.45 && p.state !== 'dead' && (d < this.magnet * p.magnet || g.roomCleared(this))) {
        const a = Math.atan2(p.y - this.y, p.x - this.x), sp = 90 + this.t * 160;
        this.vx = Math.cos(a) * sp; this.vy = Math.sin(a) * sp;
      }
      const nx = this.x + this.vx * dt, ny = this.y + this.vy * dt;
      if (!g.dungeon.solidPx(nx, this.y)) this.x = nx; else this.vx *= -0.5;
      if (!g.dungeon.solidPx(this.x, ny)) this.y = ny; else this.vy *= -0.5;
      if (this.t > 0.3 && d < 8) this.collect(p);
    }
    collect(p) {
      const g = this.game;
      this.dead = true;
      switch (this.kind) {
        case 'coin': p.gold += this.val * p.goldMul; OG.Audio.play('coin'); break;
        case 'gem': p.gems += this.val; OG.Audio.play('pickup'); g.fx.text(p.x, p.y - 34, '+1 GEMA', '#4ad3ff'); break;
        case 'energy': p.mp = Math.min(p.maxMp, p.mp + this.val); OG.Audio.play('orb'); g.fx.burst(p.x, p.y - 12, 4, ['#4aa8ff', '#ffffff'], 30, 0.3); break;
        case 'exp': p.addExp(this.val); OG.Audio.play('exp'); g.fx.text(p.x + OG.rand(-6, 6), p.y - 30, 'EXP ' + this.val, '#4ae8ff'); break;
        case 'heart': p.hp = Math.min(p.maxHp, p.hp + this.val); OG.Audio.play('heal'); g.fx.text(p.x, p.y - 34, '+' + this.val, '#5aff7a'); break;
        case 'potion': p.potions++; OG.Audio.play('pickup'); g.fx.text(p.x, p.y - 34, '+1 POCION', '#ff6a7a'); break;
      }
    }
    draw(ctx) {
      const x = Math.round(this.x), y = Math.round(this.y), zy = Math.round(this.z);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x - 2, y - 1, 5, 2);
      const bob = this.z === 0 ? Math.round(Math.sin(this.t * 5) * 0.8) : 0;
      const yy = y - zy - 3 + bob;
      switch (this.kind) {
        case 'coin': ctx.drawImage(S().coin, x - 3, yy - 3); break;
        case 'gem': ctx.drawImage(S().gem, x - 3, yy - 4); break;
        case 'potion': ctx.drawImage(S().potion, x - 3, yy - 5); break;
        case 'energy':
          ctx.fillStyle = 'rgba(74,168,255,0.35)'; ctx.beginPath(); ctx.arc(x, yy, 4, 0, 7); ctx.fill();
          ctx.fillStyle = '#4aa8ff'; ctx.fillRect(x - 2, yy - 2, 4, 4);
          ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, yy - 1, 2, 2);
          break;
        case 'heart':
          ctx.fillStyle = '#5a0a14'; ctx.fillRect(x - 3, yy - 2, 7, 4); ctx.fillRect(x - 2, yy + 2, 5, 1); ctx.fillRect(x - 1, yy + 3, 3, 1);
          ctx.fillStyle = '#ff3a4a'; ctx.fillRect(x - 2, yy - 2, 2, 3); ctx.fillRect(x + 1, yy - 2, 2, 3); ctx.fillRect(x - 1, yy, 3, 2); ctx.fillRect(x, yy + 2, 1, 1);
          ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 2, yy - 2, 1, 1);
          break;
        case 'exp':
          ctx.fillStyle = '#1a8a8a'; ctx.fillRect(x - 2, yy - 1, 4, 2); ctx.fillRect(x - 1, yy - 2, 2, 4);
          ctx.fillStyle = '#7af8ff'; ctx.fillRect(x - 1, yy - 1, 2, 2);
          break;
      }
    }
  };

  // ---------------- Arma en el suelo ----------------
  OG.WeaponDrop = class {
    constructor(game, weapon, x, y) {
      this.game = game; this.weapon = typeof weapon === 'string' ? OG.makeWeapon(weapon) : weapon;
      this.x = x; this.y = y; this.t = Math.random() * 6; this.dead = false;
      this.interactive = true;
    }
    get label() { return this.weapon.name; }
    get labelColor() { return OG.RARITY[this.weapon.rarity].color; }
    update(dt) { this.t += dt; }
    interact(p) {
      const g = this.game;
      if (!p.weapons[1]) { p.weapons[1] = this.weapon; p.wi = 1; this.dead = true; }
      else {
        const old = p.weapons[p.wi];
        p.weapons[p.wi] = this.weapon;
        this.weapon = old; this.weapon.cd = 0;
        this.t = 0;
      }
      p.weapon.cd = 0.15;
      OG.Audio.play('pickup');
      g.fx.text(p.x, p.y - 36, p.weapon.name, OG.RARITY[p.weapon.rarity].color);
    }
    draw(ctx) {
      const img = OG.Sprites.weapons[this.weapon.sprite];
      const x = Math.round(this.x), y = Math.round(this.y);
      const col = OG.RARITY[this.weapon.rarity].color;
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x, y, 7, 2, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = 0.35 + Math.sin(this.t * 4) * 0.15;
      ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, 9, 3, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.save(); ctx.translate(x, y - 7 + Math.round(Math.sin(this.t * 3) * 1.5)); ctx.rotate(-0.6);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      ctx.restore();
    }
  };

  // ---------------- Cofre ----------------
  OG.Chest = class {
    constructor(game, kind, x, y) {
      this.game = game; this.kind = kind; this.x = x; this.y = y;
      this.hw = 7; this.hh = 3; this.solid = true; this.interactive = true;
      this.opened = false; this.t = 0; this.openT = 0; this.dead = false;
    }
    get label() { return this.opened ? '' : this.kind === 'weapon' ? 'COFRE DE ARMA' : this.kind === 'boss' ? 'COFRE DEL JEFE' : 'COFRE'; }
    get labelColor() { return this.kind === 'weapon' ? '#4aa8ff' : '#ffd23a'; }
    canInteract() { return !this.opened; }
    update(dt) { this.t += dt; if (this.opened) this.openT += dt; }
    interact(p) {
      if (this.opened) return;
      const g = this.game;
      this.opened = true; this.interactive = false;
      OG.Audio.play('chest');
      g.fx.burst(this.x, this.y - 8, 20, ['#ffd23a', '#ffffff', '#ffe8a0'], 80, 0.6);
      p.setEmote('success', 1);
      if (this.kind === 'weapon' || this.kind === 'boss') {
        const pool = this.kind === 'boss'
          ? OG.WEAPONS.filter(w => w.rarity === 'epic' || w.rarity === 'legendary')
          : OG.WEAPONS.filter(w => w.rarity !== 'legendary' || Math.random() < 0.3);
        g.addProp(new OG.WeaponDrop(g, OG.pick(pool).id, this.x, this.y + 14));
      }
      const coins = this.kind === 'boss' ? 25 : this.kind === 'weapon' ? 4 : OG.randi(4, 9);
      for (let i = 0; i < coins; i++) g.dropPickup('coin', this.x, this.y - 2);
      const en = this.kind === 'reward' ? OG.randi(2, 4) : 2;
      for (let i = 0; i < en; i++) g.dropPickup('energy', this.x, this.y - 2, 10);
      if (this.kind === 'boss') for (let i = 0; i < 4; i++) g.dropPickup('gem', this.x, this.y - 2);
      if (Math.random() < (this.kind === 'reward' ? 0.25 : 0.5)) g.dropPickup('potion', this.x, this.y - 2);
    }
    draw(ctx) {
      const fr = S().chest[this.kind];
      const img = this.opened ? fr[1] : fr[0];
      const x = Math.round(this.x), y = Math.round(this.y);
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x - 8, y - 1, 16, 3);
      if (!this.opened && this.kind !== 'reward') {
        ctx.globalAlpha = 0.2 + Math.sin(this.t * 3) * 0.1;
        ctx.fillStyle = this.labelColor; ctx.beginPath(); ctx.ellipse(x, y - 4, 12, 8, 0, 0, 7); ctx.fill();
        ctx.globalAlpha = 1;
      }
      const lift = this.opened ? 0 : Math.max(0, Math.sin(this.t * 2.5) * 0.6);
      ctx.drawImage(img, x - img.width / 2, y - img.height + 1 - Math.round(lift));
      if (this.opened && this.openT < 0.6) {
        ctx.globalAlpha = 1 - this.openT / 0.6;
        ctx.fillStyle = '#fff6c0';
        ctx.fillRect(x - 5, y - img.height - 10 * this.openT / 0.6 - 4, 10, 10 * this.openT / 0.6 + 4);
        ctx.globalAlpha = 1;
      }
    }
  };

  // ---------------- Caja / jarrón rompible ----------------
  OG.Breakable = class {
    constructor(game, kind, x, y) {
      this.game = game; this.kind = kind; this.x = x; this.y = y;
      this.hw = 6; this.hh = 4; this.hr = 7; this.hurtY = -6;
      this.solid = true; this.breakable = true;
      this.hp = kind === 'crate' ? 2 : 1; this.flash = 0; this.dead = false;
    }
    get hx() { return this.x; }
    get hy() { return this.y + this.hurtY; }
    update(dt) { if (this.flash > 0) this.flash -= dt; }
    hit(dmg) {
      const g = this.game;
      this.hp--; this.flash = 0.08;
      OG.Audio.play('break');
      if (this.hp > 0) { g.fx.burst(this.x, this.y - 6, 4, ['#a87040', '#c08a52'], 40, 0.3); return; }
      this.dead = true;
      const cols = this.kind === 'pot' ? ['#b86a3a', '#8a4a24', '#e09a62'] : ['#a87040', '#7a4e28', '#c08a52'];
      g.fx.burst(this.x, this.y - 6, 14, cols, 80, 0.5, 2, 120);
      const r = Math.random();
      if (r < 0.3) g.dropPickup('coin', this.x, this.y);
      else if (r < 0.5) g.dropPickup('energy', this.x, this.y, 6);
      else if (r < 0.53) g.dropPickup('potion', this.x, this.y);
    }
    draw(ctx) {
      const img = this.kind === 'crate' ? S().crate : this.kind === 'barrel' ? S().barrel : S().pot;
      const x = Math.round(this.x), y = Math.round(this.y);
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x - 6, y - 1, 13, 3);
      ctx.drawImage(this.flash > 0 ? img.white : img, x - Math.floor(img.width / 2), y - img.height + 2);
    }
  };

  // ---------------- Antorcha de pared ----------------
  OG.Torch = class {
    constructor(game, x, y) { this.game = game; this.x = x; this.y = y; this.t = Math.random() * 6; this.floor = true; this.dead = false; }
    update(dt) {
      this.t += dt;
      if (Math.random() < dt * 6) this.game.fx.burst(this.x + OG.rand(-1, 1), this.y - 6, 1, ['#ffd23a', '#ff8a2a'], 10, 0.5, 1, -30);
    }
    draw(ctx) {
      const x = Math.round(this.x), y = Math.round(this.y);
      ctx.fillStyle = '#2a1a0e'; ctx.fillRect(x - 3, y - 1, 6, 2); // soporte
      ctx.fillStyle = '#5a3a1e'; ctx.fillRect(x - 1, y - 5, 2, 6);
      ctx.fillStyle = '#8a8a96'; ctx.fillRect(x - 2, y - 6, 4, 2);
      const f = Math.floor(this.t * 10) % 3;
      ctx.fillStyle = '#c83010'; ctx.fillRect(x - 2, y - 11 + (f === 1 ? 1 : 0), 4, 5);
      ctx.fillStyle = '#ff8a2a'; ctx.fillRect(x - 1, y - 12 + f % 2, 3, 5);
      ctx.fillStyle = '#ffe08a'; ctx.fillRect(x, y - 9, 1, 3);
    }
  };

  // ---------------- Trampa de pinchos ----------------
  OG.Spikes = class {
    constructor(game, x, y, phase = 0) {
      this.game = game; this.x = x; this.y = y; this.t = phase; this.floor = true; this.dead = false;
      this.hitCd = 0;
    }
    get up() { return (this.t % 2.2) > 1.4; }
    update(dt) {
      this.t += dt; if (this.hitCd > 0) this.hitCd -= dt;
      if (!this.up) return;
      const g = this.game, p = g.player;
      if (this.hitCd <= 0 && p.state !== 'dodge' && Math.abs(p.x - this.x) < 8 && Math.abs(p.y - this.y) < 8) {
        if (p.takeDamage(4, { surprise: true })) this.hitCd = 0.5;
      }
      for (const e of g.enemies) {
        if (e.dead || e.state === 'spawn' || e.boss) continue;
        if (Math.abs(e.x - this.x) < 8 && Math.abs(e.y - this.y) < 8 && g.time - (e.spikeAt || -9) > 0.6) {
          e.spikeAt = g.time;
          e.hit(4, { knock: 0 }, false);
        }
      }
    }
    draw(ctx) {
      const x = Math.round(this.x) - 8, y = Math.round(this.y) - 8;
      ctx.fillStyle = '#3a3430'; ctx.fillRect(x + 1, y + 1, 14, 14);
      ctx.fillStyle = '#2a2420';
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) ctx.fillRect(x + 3 + i * 4, y + 3 + j * 4, 2, 2);
      const up = this.up, warn = !up && (this.t % 2.2) > 1.1;
      if (up || warn) {
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
          const sx = x + 3 + i * 4, sy = y + 4 + j * 4;
          ctx.fillStyle = '#c8ccd4'; ctx.fillRect(sx, sy - (up ? 4 : 1), 2, up ? 4 : 1);
          ctx.fillStyle = '#ffffff'; ctx.fillRect(sx, sy - (up ? 4 : 1), 1, 1);
        }
      }
    }
  };

  // ---------------- Portal ----------------
  OG.Portal = class {
    constructor(game, x, y) { this.game = game; this.x = x; this.y = y; this.t = 0; this.interactive = true; this.dead = false; }
    get label() { return 'PORTAL'; }
    get labelColor() { return '#c88aff'; }
    update(dt) {
      this.t += dt;
      if (Math.random() < 0.5) this.game.fx.burst(this.x + OG.rand(-10, 10), this.y - OG.rand(4, 20), 1, ['#c88aff', '#7a5aff', '#ffffff'], 15, 0.6, 1, -30);
    }
    interact() { this.game.enterPortal(); }
    draw(ctx) {
      const x = Math.round(this.x), y = Math.round(this.y);
      ctx.fillStyle = 'rgba(122,90,255,0.25)'; ctx.beginPath(); ctx.ellipse(x, y, 16, 5, 0, 0, 7); ctx.fill();
      for (let i = 0; i < 5; i++) {
        const r = 12 - i * 2.2, a = this.t * (2 + i * 0.6);
        ctx.strokeStyle = ['#3a1a8a', '#5a3ad8', '#7a5aff', '#c88aff', '#ffffff'][i];
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(x, y - 14, r, r * 1.3, 0, a, a + Math.PI * 1.5); ctx.stroke();
      }
      ctx.fillStyle = '#1a0a3a'; ctx.beginPath(); ctx.ellipse(x, y - 14, 3, 4, 0, 0, 7); ctx.fill();
    }
  };
})(OG);
