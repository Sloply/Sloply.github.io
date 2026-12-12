'use strict';
// Enemigos. Cada uno: estado 'spawn' (telegrafía de aparición, como el círculo del original)
// -> 'active' con una IA propia basada en sub-modos (máquinas de estados pequeñas).
(function (OG) {
  OG.ENEMIES = {
    boar: { name: 'Jabalí', hp: 30, speed: 36, contact: 7, exp: 5, gold: [1, 2], hr: 9, hurtY: -9, hw: 8, hh: 3, ai: 'charger', sprite: 'boar' },
    goblin: { name: 'Goblin arquero', hp: 20, speed: 40, contact: 4, exp: 5, gold: [1, 2], hr: 8, hurtY: -12, hw: 5, hh: 3, ai: 'shooter', sprite: 'goblin' },
    shroom: { element: 'planta', name: 'Seta tóxica', hp: 26, speed: 24, contact: 6, exp: 4, gold: [0, 2], hr: 8, hurtY: -9, hw: 6, hh: 3, ai: 'ringer', sprite: 'shroom' },
    // Zona 2 — Marismas
    toad: { element: 'agua', name: 'Sapo saltarín', hp: 28, speed: 0, contact: 6, exp: 5, gold: [1, 2], hr: 8, hurtY: -7, hw: 7, hh: 3, ai: 'hopper', sprite: 'toad' },
    crab: { element: 'agua', name: 'Cangrejo acorazado', hp: 46, speed: 22, contact: 7, exp: 6, gold: [1, 3], hr: 9, hurtY: -7, hw: 9, hh: 3, ai: 'burster', sprite: 'crab', armor: 0.3 },
    // Zona 3 — Bosque de la Tranquilidad
    voidbeast: { name: 'Bestia del vacío', hp: 30, speed: 56, contact: 8, exp: 6, gold: [1, 2], hr: 8, hurtY: -7, hw: 7, hh: 3, ai: 'charger', sprite: 'voidbeast', chargeSpeed: 290, chargeT: 0.35, windupT: 0.35, range: 110 },
    shaman: { element: 'fuego', name: 'Chamán goblin', hp: 26, speed: 36, contact: 4, exp: 6, gold: [1, 3], hr: 8, hurtY: -12, hw: 5, hh: 3, ai: 'caster', sprite: 'shaman' },
    vine: { element: 'planta', name: 'Tentáculo de enredadera', hp: 36, speed: 0, contact: 6, exp: 4, gold: [0, 1], hr: 8, hurtY: -14, hw: 5, hh: 3, ai: 'turret', sprite: 'vine', static: true },
    // Jefes
    conch: { element: 'agua', name: 'Caracola Gigante', hp: 850, speed: 16, contact: 14, exp: 110, gold: [35, 45], hr: 20, hurtY: -18, hw: 16, hh: 6, ai: 'conchAI', sprite: 'conch', scale: 1.5, boss: true },
    priest: { element: 'planta', name: 'Sumo Sacerdote Goblin', hp: 620, speed: 32, contact: 10, exp: 130, gold: [40, 50], hr: 14, hurtY: -24, hw: 10, hh: 5, ai: 'priestAI', sprite: 'priest', scale: 1.5, boss: true, shieldByVines: true },
    boss: { element: 'fuego', name: 'Rey Jabalí', hp: 600, speed: 44, contact: 12, exp: 90, gold: [30, 40], hr: 18, hurtY: -18, hw: 14, hh: 6, ai: 'bossAI', sprite: 'boarBoss', scale: 2, boss: true },
  };
  const SPAWN_T = 0.75;

  OG.Enemy = class extends OG.Entity {
    constructor(game, type, x, y, opts = {}) {
      super(x, y);
      const d = this.def = OG.ENEMIES[type];
      this.game = game; this.type = type; this.team = 'enemy';
      this.room = opts.room || null;
      this.elite = !!opts.elite;
      const floorMul = 1 + game.floorIdx * (d.boss ? 0.1 : 0.16);
      this.scale = (d.scale || 1) * (this.elite ? 1.3 : 1);
      this.maxHp = Math.round(d.hp * floorMul * (this.elite ? 2.2 : 1));
      this.hp = this.maxHp;
      this.hw = d.hw * (this.elite ? 1.3 : 1); this.hh = d.hh; this.hr = d.hr * (this.elite ? 1.3 : 1); this.hurtY = d.hurtY * (this.elite ? 1.3 : 1);
      this.state = opts.instant ? 'active' : 'spawn';
      this.spawnT = SPAWN_T;
      this.t = Math.random() * 10;
      this.facing = 1;
      this.mode = 'walk'; this.modeT = 0;
      this.cool = OG.rand(0.8, 1.8);
      this.windup = 0; this.slowT = 0; this.burnT = 0; this.burnTick = 0;
      this.strafe = Math.random() < 0.5 ? 1 : -1; this.strafeT = 0;
      this.wander = Math.random() * Math.PI * 2;
      this.contactCd = 0;
      // jefe
      this.phase = 0; this.phaseIdx = -1; this.count = 0; this.ringRot = 0;
    }

    get boss() { return !!this.def.boss; }

    hit(dmg, src, crit) {
      const g = this.game;
      if (this.dead) return;
      if (this.def.armor) dmg = Math.max(1, Math.round(dmg * (1 - this.def.armor)));
      if (this.shielded) {
        dmg = Math.max(1, Math.round(dmg * 0.35));
        if (!this.shieldMsgT || g.time - this.shieldMsgT > 1.5) { this.shieldMsgT = g.time; g.fx.text(this.x, this.y + this.hurtY - this.hr - 18, 'ESCUDO: DESTRUYE LOS TENTACULOS', '#c8a0ff'); }
      }
      if (src.shock && this.wetT > 0) { dmg *= 2; g.fx.text(this.x, this.y + this.hurtY - this.hr - 16, '¡ELECTROCUTADO!', '#fff080'); }
      if (src.slow && this.wetT > 0 && !this.boss) { this.frozenT = 1.6; this.wetT = 0; g.fx.text(this.x, this.y + this.hurtY - this.hr - 16, '¡CONGELADO!', '#a8f0ff'); }
      if (src.burn && this.wetT > 0) { src = Object.assign({}, src, { burn: false }); this.wetT = 0; g.fx.burst(this.hx, this.hy, 8, ['#e0e8f0', '#ffffff'], 30, 0.6, 2, -40); }
      if (src.wet) this.wetT = 4;
      if (src.root && !this.boss) this.rootT = Math.max(this.rootT || 0, src.root);
      this.hp -= dmg;
      this.flash = 0.08;
      const a = Math.atan2(this.y - (src.y != null ? src.y : this.y), this.x - (src.x != null ? src.x : this.x));
      const kb = (src.knock != null ? src.knock : 60) * (this.def.static ? 0 : this.boss ? 0.15 : this.elite ? 0.5 : 1);
      this.kx += Math.cos(a) * kb; this.ky += Math.sin(a) * kb;
      if (src.slow) this.slowT = Math.max(this.slowT, src.slow);
      if (src.burn) this.burnT = 2.5;
      g.fx.damage(this.x, this.y + this.hurtY - this.hr - 6, '-' + dmg, crit ? '#ffd23a' : '#ff5a4a', crit);
      g.fx.burst(this.hx, this.hy, crit ? 6 : 3, ['#ffffff', '#ffd0a0'], 50, 0.2);
      OG.Audio.play(crit ? 'crit' : 'hit');
      if (this.hp <= 0) this.die();
    }

    die() {
      const g = this.game, d = this.def;
      this.dead = true;
      g.fx.corpse(this);
      g.player.kills++;
      if (g.player.onKill) g.player.onKill(this);
      g.fx.burst(this.x, this.y - 6, this.boss ? 60 : 14, ['#ffffff', '#d8c8a8', '#7a5236', '#ff6a4a'], this.boss ? 140 : 80, 0.6);
      g.fx.ring(this.x, this.y - 6, this.boss ? 60 : 14, '#ffffff', 0.3);
      OG.Audio.play('die');
      const mul = this.elite ? 2.5 : 1;
      const gold = Math.round(OG.randi(d.gold[0], d.gold[1]) * mul);
      for (let i = 0; i < gold; i++) g.dropPickup('coin', this.x, this.y);
      const exps = Math.round(d.exp * mul);
      for (let i = 0; i < Math.ceil(exps / 3); i++) g.dropPickup('exp', this.x, this.y, Math.min(3, exps - i * 3));
      if (Math.random() < (this.elite ? 1 : 0.35)) g.dropPickup('energy', this.x, this.y, 8);
      if (Math.random() < (this.elite ? 0.3 : 0.03)) g.dropPickup('potion', this.x, this.y);
      if (Math.random() < (this.elite ? 0.5 : 0.09)) g.dropPickup('heart', this.x, this.y, 6);
      if (this.boss) {
        for (let i = 0; i < 5; i++) g.dropPickup('gem', this.x, this.y);
        g.shake(10);
      } else if (Math.random() < 0.04) g.dropPickup('gem', this.x, this.y);
    }

    update(dt) {
      const g = this.game, p = g.player;
      this.t += dt;
      for (const k of ['flash', 'slowT', 'contactCd', 'wetT', 'frozenT', 'rootT']) if (this[k] > 0) this[k] = Math.max(0, this[k] - dt);
      if (this.wetT > 0 && Math.random() < dt * 4) g.fx.burst(this.x + OG.rand(-5, 5), this.y + this.hurtY, 1, ['#5ac8ff'], 4, 0.4, 1, 60);
      if (this.state === 'spawn') {
        this.spawnT -= dt;
        if (this.spawnT <= 0) { this.state = 'active'; g.fx.burst(this.x, this.y - 4, 8, ['#ffffff', '#ffe8c0'], 50, 0.3); }
        return;
      }
      if (this.burnT > 0) {
        this.burnT -= dt; this.burnTick -= dt;
        if (this.burnTick <= 0) { this.burnTick = 0.5; this.hit(3, { knock: 0 }, false); if (this.dead) return; }
        if (Math.random() < 0.3) g.fx.burst(this.hx, this.hy, 1, ['#ff8a2a', '#ffd23a'], 20, 0.3);
      }

      this.vx = 0; this.vy = 0;
      const pdx = p.x - this.x, pdy = p.y - this.y, pd = Math.hypot(pdx, pdy) || 1;
      const pa = Math.atan2(pdy, pdx);
      const alive = p.state !== 'dead';
      if (this.frozenT > 0) { this.windup = 0; if (this.mode === 'charge') this.mode = 'walk'; }
      else this[this.def.ai](dt, p, pd, pa, alive);

      const slow = this.rootT > 0 ? 0 : this.slowT > 0 ? 0.5 : 1;
      const r = OG.Phys.move(g, this,
        (this.vx * slow + this.kx + (this.sepX || 0)) * dt,
        (this.vy * slow + this.ky + (this.sepY || 0)) * dt);
      this.sepX = this.sepY = 0;
      this.kx = OG.decay(this.kx, 0.82, dt); this.ky = OG.decay(this.ky, 0.82, dt);
      this.lastHit = r;
      // Evasión simple de obstáculos: si choca caminando, rodea en perpendicular un momento
      if (this.detourT > 0) this.detourT -= dt;
      const walking = Math.abs(this.vx) + Math.abs(this.vy) > 1 && this.mode !== 'charge' && this.sub !== 'run';
      if (walking && (r.hitX || r.hitY) && !(this.detourT > 0)) {
        this.detourT = OG.rand(0.5, 0.9);
        this.detourDir = (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2;
      }
      if (Math.abs(this.vx) > 1) this.facing = Math.sign(this.vx);
      else if (alive) this.facing = Math.sign(pdx) || 1;

      // daño por contacto
      if (alive && this.contactCd <= 0 && OG.dist(this.hx, this.hy, p.hx, p.hy) < this.hr + p.hr - 2) {
        const dmg = this.mode === 'charge' ? Math.round(this.def.contact * 1.6) : this.def.contact;
        if (p.takeDamage(dmg, { x: this.x, y: this.y, from: this })) this.contactCd = 0.6;
      }
    }

    moveToward(a, speed) {
      if (this.detourT > 0 && this.mode !== 'charge' && this.sub !== 'run') a += this.detourDir;
      this.vx = Math.cos(a) * speed; this.vy = Math.sin(a) * speed;
    }

    shoot(angle, speed, opts = {}) {
      this.game.spawnProjectile(Object.assign({
        team: 'enemy', x: this.hx, y: this.hy, h: -this.hurtY, angle, speed,
        dmg: Math.round(5 * (1 + this.game.floorIdx * 0.15)), kind: 'bullet', life: 3,
      }, opts));
    }

    // ---- IA: Jabalí — camina, telegrafía y embiste en línea recta; se aturde al chocar ----
    charger(dt, p, pd, pa, alive) {
      this.cool -= dt;
      const d = this.def;
      switch (this.mode) {
        case 'walk':
          if (!alive) { this.wander += OG.rand(-2, 2) * dt; this.moveToward(this.wander, d.speed * 0.5); break; }
          this.moveToward(pa + Math.sin(this.t * 2) * 0.5, d.speed);
          if (this.cool <= 0 && pd < (d.range || 140) && this.game.dungeon.los(this.x, this.y - 4, p.x, p.y - 4)) {
            this.mode = 'windup'; this.modeT = (d.windupT || 0.55) * (this.elite ? 0.75 : 1); this.chargeA = pa;
          }
          break;
        case 'windup':
          this.modeT -= dt;
          this.facing = Math.cos(this.chargeA) >= 0 ? 1 : -1;
          if (this.modeT <= 0) { this.mode = 'charge'; this.modeT = d.chargeT || 0.65; }
          break;
        case 'charge': {
          this.modeT -= dt;
          this.moveToward(this.chargeA, (d.chargeSpeed || 220) * (this.elite ? 1.15 : 1));
          if (Math.random() < 0.5) this.game.fx.dust(this.x, this.y, 1);
          const hitWall = this.lastHit && (this.lastHit.hitX || this.lastHit.hitY) && this.modeT < (d.chargeT || 0.65) - 0.05;
          if (hitWall || this.modeT <= 0) {
            this.mode = 'stun'; this.modeT = hitWall ? 0.9 : 0.35; this.cool = OG.rand(1.6, 2.6);
            if (hitWall) { this.game.shake(2); this.game.fx.burst(this.x, this.y - 8, 6, ['#ffffff', '#ffe14a'], 40, 0.4); }
          }
          break;
        }
        case 'stun':
          this.modeT -= dt;
          if (this.modeT <= 0) this.mode = 'walk';
          break;
      }
    }

    // ---- IA: Goblin arquero — mantiene distancia, rodea y dispara con preaviso ----
    shooter(dt, p, pd, pa, alive) {
      const d = this.def;
      this.cool -= dt; this.strafeT -= dt;
      if (this.strafeT <= 0) { this.strafe *= -1; this.strafeT = OG.rand(1, 2); }
      if (!alive) { this.wander += OG.rand(-2, 2) * dt; this.moveToward(this.wander, d.speed * 0.4); return; }
      const sp = this.windup > 0 ? d.speed * 0.2 : d.speed;
      if (pd > 120) this.moveToward(pa, sp);
      else if (pd < 65) this.moveToward(pa + Math.PI, sp);
      else this.moveToward(pa + this.strafe * Math.PI / 2, sp * 0.7);
      const los = this.game.dungeon.los(this.hx, this.hy, p.hx, p.hy);
      if (this.windup > 0) {
        this.windup -= dt;
        if (this.windup <= 0) {
          const n = this.elite ? 3 : 1;
          for (let i = 0; i < n; i++) this.shoot(pa + (i - (n - 1) / 2) * 0.2 + OG.rand(-0.05, 0.05), 125);
          OG.Audio.play('enemyShoot');
        }
      } else if (this.cool <= 0 && los && pd < 200) {
        this.windup = 0.4; this.cool = OG.rand(1.5, 2.1);
      }
      this.aimA = pa;
    }

    // ---- IA: Seta tóxica — avanza lenta y suelta anillos de esporas ----
    ringer(dt, p, pd, pa, alive) {
      const d = this.def;
      this.cool -= dt;
      if (this.windup > 0) {
        this.windup -= dt;
        if (this.windup <= 0) {
          const n = this.elite ? 10 : 6;
          for (let i = 0; i < n; i++) this.shoot(this.ringRot + i * Math.PI * 2 / n, 85, { color: '#b05aff' });
          this.ringRot += 0.3;
          OG.Audio.play('enemyShoot');
        }
        return;
      }
      if (alive) this.moveToward(pa + Math.sin(this.t) * 0.6, d.speed);
      if (this.cool <= 0 && pd < 170) { this.windup = 0.45; this.cool = OG.rand(2.4, 3.2); }
    }

    // ---- IA: Rey Jabalí — ciclo de fases: embestidas, anillos, invocación, ráfagas ----
    bossAI(dt, p, pd, pa, alive) {
      const d = this.def, g = this.game;
      const rage = this.hp < this.maxHp * 0.5;
      const spd = rage ? 1.3 : 1;
      if (!alive) { this.moveToward(this.wander, 10); return; }
      const PH = ['charge', 'rings', 'summon', 'spray'];
      if (this.mode === 'walk') {
        this.moveToward(pa, d.speed * spd);
        this.modeT -= dt;
        if (this.modeT <= 0) {
          this.phaseIdx = (this.phaseIdx + 1) % PH.length;
          this.mode = PH[this.phaseIdx]; this.count = 0; this.modeT = 0; this.sub = 'windup';
          if (this.mode === 'summon') OG.Audio.play('roar');
        }
        return;
      }
      const toWalk = () => { this.mode = 'walk'; this.modeT = rage ? 0.8 : 1.3; };
      this.modeT -= dt;
      switch (this.mode) {
        case 'charge':
          if (this.sub === 'windup') {
            if (this.modeT <= 0 && this.count === 0) this.modeT = 0.6 / spd;
            this.chargeA = pa; this.sub = 'windup2';
          } else if (this.sub === 'windup2') {
            this.chargeA = OG.lerp(this.chargeA, pa, 0.05);
            if (this.modeT <= 0) { this.sub = 'run'; this.modeT = 0.75; }
          } else if (this.sub === 'run') {
            this.moveToward(this.chargeA, 240 * spd);
            if (Math.random() < 0.8) g.fx.dust(this.x + OG.rand(-8, 8), this.y, 1);
            const hitWall = this.lastHit && (this.lastHit.hitX || this.lastHit.hitY) && this.modeT < 0.7;
            if (hitWall || this.modeT <= 0) {
              if (hitWall) {
                g.shake(6);
                for (let i = 0; i < 10; i++) this.shoot(i * Math.PI / 5, 90, { kind: 'bulletBig', r: 4 });
              }
              this.count++;
              if (this.count >= 3) toWalk(); else { this.sub = 'windup2'; this.modeT = 0.45 / spd; }
            }
          }
          break;
        case 'rings':
          if (this.modeT <= 0) {
            const n = rage ? 18 : 14;
            for (let i = 0; i < n; i++) this.shoot(this.ringRot + i * Math.PI * 2 / n, 95);
            this.ringRot += 0.17;
            OG.Audio.play('enemyShoot');
            this.count++;
            this.modeT = 0.45;
            if (this.count >= (rage ? 5 : 3)) toWalk();
          }
          break;
        case 'summon':
          if (this.modeT <= 0) {
            const minions = g.enemies.filter(e => !e.dead && !e.boss).length;
            const n = minions < 5 ? (rage ? 3 : 2) : 0;
            for (let i = 0; i < n; i++) {
              const pos = g.findSpawn(this.room, 40);
              if (pos) g.enemies.push(new OG.Enemy(g, OG.pick(['boar', 'shroom', 'goblin']), pos.x, pos.y, { room: this.room }));
            }
            g.shake(4);
            toWalk();
          }
          break;
        case 'spray':
          if (this.modeT <= 0) {
            for (let i = -2; i <= 2; i++) this.shoot(pa + i * 0.16 + Math.sin(this.count * 0.6) * 0.3, 140, { color: '#ffb030' });
            OG.Audio.play('enemyShoot');
            this.count++;
            this.modeT = 0.22;
            if (this.count >= (rage ? 9 : 6)) toWalk();
          }
          break;
      }
    }


    // ---- IA: Sapo — salta hacia el jugador y escupe un abanico al aterrizar ----
    hopper(dt, p, pd, pa, alive) {
      this.cool -= dt;
      if (this.mode === 'hop') {
        this.modeT -= dt;
        const k = 1 - this.modeT / 0.45;
        this.z = Math.sin(OG.clamp(k, 0, 1) * Math.PI) * 10;
        this.moveToward(this.hopA, 105);
        if (this.modeT <= 0) {
          this.z = 0; this.mode = 'walk';
          this.game.fx.dust(this.x, this.y, 3);
          if (alive && Math.random() < 0.65) {
            const n = this.elite ? 5 : 3;
            for (let i = 0; i < n; i++) this.shoot(pa + (i - (n - 1) / 2) * 0.24, 110, { color: '#7ad85a' });
            OG.Audio.play('enemyShoot');
          }
        }
        return;
      }
      if (this.cool <= 0 && alive) {
        this.mode = 'hop'; this.modeT = 0.45;
        this.hopA = pd > 55 ? pa + OG.rand(-0.5, 0.5) : pa + (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2;
        this.cool = OG.rand(0.9, 1.6);
      }
    }

    // ---- IA: Cangrejo — se desplaza de lado y dispara ráfagas en serie ----
    burster(dt, p, pd, pa, alive) {
      const d = this.def;
      this.cool -= dt; this.strafeT -= dt;
      if (this.strafeT <= 0) { this.strafe *= -1; this.strafeT = OG.rand(1.2, 2.2); }
      if (!alive) return;
      if (this.burst > 0) {
        this.burstT -= dt;
        if (this.burstT <= 0) {
          this.shoot(pa + OG.rand(-0.08, 0.08), 135, { color: '#ff8a5a' });
          OG.Audio.play('enemyShoot');
          this.burst--; this.burstT = 0.12;
        }
        return;
      }
      this.moveToward(pa + this.strafe * Math.PI / 2 + (pd > 110 ? -this.strafe * 0.6 : 0), d.speed);
      if (this.cool <= 0 && pd < 200) { this.burst = this.elite ? 8 : 5; this.burstT = 0.35; this.windup = 0.35; this.cool = OG.rand(2.4, 3); }
      if (this.windup > 0) this.windup -= dt;
    }

    // ---- IA: Chamán — mantiene distancia y lanza orbes teledirigidos ----
    caster(dt, p, pd, pa, alive) {
      const d = this.def;
      this.cool -= dt; this.strafeT -= dt;
      if (this.strafeT <= 0) { this.strafe *= -1; this.strafeT = OG.rand(1, 2); }
      if (!alive) return;
      const sp = this.windup > 0 ? d.speed * 0.15 : d.speed;
      if (pd > 140) this.moveToward(pa, sp);
      else if (pd < 80) this.moveToward(pa + Math.PI, sp);
      else this.moveToward(pa + this.strafe * Math.PI / 2, sp * 0.7);
      if (this.windup > 0) {
        this.windup -= dt;
        if (Math.random() < 0.5) this.game.fx.burst(this.hx, this.hy - 8, 1, ['#b07aff', '#ffffff'], 20, 0.3);
        if (this.windup <= 0) {
          const n = this.elite ? 3 : 2;
          for (let i = 0; i < n; i++) this.shoot(pa + (i - (n - 1) / 2) * 0.5, 72, { kind: 'bulletBig', r: 4, color: '#b07aff', homing: 1.5, life: 4.5 });
          OG.Audio.play('magic');
        }
      } else if (this.cool <= 0 && pd < 220) { this.windup = 0.55; this.cool = OG.rand(2, 2.6); }
    }

    // ---- IA: Tentáculo — torreta fija: anillos y abanicos alternos ----
    turret(dt, p, pd, pa, alive) {
      this.cool -= dt;
      if (!alive) return;
      if (this.windup > 0) {
        this.windup -= dt;
        if (this.windup <= 0) {
          if (this.count++ % 2 === 0) for (let i = 0; i < 8; i++) this.shoot(this.ringRot + i * Math.PI / 4, 85, { color: '#9ae05a' });
          else for (let i = -1; i <= 1; i++) this.shoot(pa + i * 0.2, 120, { color: '#9ae05a' });
          this.ringRot += 0.4;
          OG.Audio.play('enemyShoot');
        }
      } else if (this.cool <= 0 && pd < 230) { this.windup = 0.45; this.cool = OG.rand(1.8, 2.4); }
    }

    // ---- JEFE: Caracola Gigante del Pantano ----
    conchAI(dt, p, pd, pa, alive) {
      const d = this.def, g = this.game;
      const rage = this.hp < this.maxHp * 0.5, spd = rage ? 1.25 : 1;
      if (!alive) return;
      const PH = ['stream', 'spiral', 'summon', 'slam'];
      if (this.mode === 'walk') {
        this.moveToward(pa, d.speed * spd);
        this.modeT -= dt;
        if (this.modeT <= 0) {
          this.phaseIdx = (this.phaseIdx + 1) % PH.length;
          this.mode = PH[this.phaseIdx]; this.count = 0; this.sub = 'windup'; this.modeT = 0.6;
          this.sweepA = pa - 1; this.ringRot = Math.random() * 6;
        }
        return;
      }
      const toWalk = () => { this.mode = 'walk'; this.sub = null; this.modeT = rage ? 0.9 : 1.4; };
      this.modeT -= dt;
      if (this.sub === 'windup') {
        if (this.modeT <= 0) { this.sub = 'go'; this.modeT = 0; this.phaseT = 0; }
        return;
      }
      this.phaseT += dt;
      switch (this.mode) {
        case 'stream': // chorro de agua que barre la sala
          if (this.modeT <= 0) {
            this.sweepA += 0.045 * spd;
            this.shoot(this.sweepA, 175, { color: '#5ac8ff', r: 3 });
            this.modeT = 0.045;
          }
          if (this.phaseT > 2.6) toWalk();
          break;
        case 'spiral':
          if (this.modeT <= 0) {
            for (let k = 0; k < 2; k++) this.shoot(this.ringRot + k * Math.PI, 90, { color: '#8ad8ff' });
            this.ringRot += 0.33; this.modeT = 0.09;
            if (this.count++ % 3 === 0) OG.Audio.play('enemyShoot');
          }
          if (this.phaseT > 2.4) toWalk();
          break;
        case 'summon': {
          const n = g.enemies.filter(e => !e.dead && !e.boss).length < 5 ? (rage ? 3 : 2) : 0;
          for (let i = 0; i < n; i++) { const pos = g.findSpawn(this.room, 40); if (pos) g.enemies.push(new OG.Enemy(g, OG.pick(['toad', 'crab']), pos.x, pos.y, { room: this.room })); }
          OG.Audio.play('roar'); g.shake(3);
          toWalk();
          break;
        }
        case 'slam':
          if (this.count === 0) {
            for (let i = 0; i < 24; i++) this.shoot(i * Math.PI / 12, 100, { kind: 'bulletBig', r: 4, color: '#5ac8ff' });
            g.shake(8); g.fx.ring(this.x, this.y - 6, 70, '#8ad8ff', 0.5, 3); this.count = 1; this.modeT = 0.35;
          } else if (this.count === 1 && this.modeT <= 0) {
            for (let i = 0; i < 12; i++) this.shoot(i * Math.PI / 6 + 0.26, 70, { color: '#ffffff' });
            this.count = 2; toWalk();
          }
          break;
      }
    }

    // ---- JEFE: Sumo Sacerdote Goblin — escudo mientras vivan sus tentáculos ----
    priestAI(dt, p, pd, pa, alive) {
      const d = this.def, g = this.game;
      const rage = this.hp < this.maxHp * 0.5;
      if (!alive) return;
      const PH = ['orbs', 'vines', 'teleport', 'beasts'];
      if (this.alpha == null) this.alpha = 1;
      if (this.mode === 'walk') {
        this.alpha = Math.min(1, this.alpha + dt * 3);
        this.strafeT -= dt;
        if (this.strafeT <= 0) { this.strafe *= -1; this.strafeT = 1.5; }
        if (pd > 150) this.moveToward(pa, d.speed); else if (pd < 90) this.moveToward(pa + Math.PI, d.speed); else this.moveToward(pa + this.strafe * Math.PI / 2, d.speed);
        this.modeT -= dt;
        if (this.modeT <= 0) {
          this.phaseIdx = (this.phaseIdx + 1) % PH.length;
          this.mode = PH[this.phaseIdx]; this.count = 0; this.modeT = 0.5;
          if (this.mode === 'vines' || this.mode === 'beasts') OG.Audio.play('roar');
        }
        return;
      }
      const toWalk = () => { this.mode = 'walk'; this.modeT = rage ? 1 : 1.6; };
      this.modeT -= dt;
      switch (this.mode) {
        case 'orbs':
          if (this.modeT <= 0) {
            const n = rage ? 7 : 5;
            for (let i = 0; i < n; i++) this.shoot(pa + (i - (n - 1) / 2) * 0.32, 80, { kind: 'bulletBig', r: 4, color: '#c87aff', homing: 1.1, life: 5 });
            OG.Audio.play('magic');
            this.modeT = 0.75;
            if (++this.count >= 3) toWalk();
          }
          break;
        case 'vines':
          if (this.modeT <= 0) {
            const vines = g.enemies.filter(e => !e.dead && e.type === 'vine').length;
            for (let i = 0; i < (vines ? 0 : rage ? 3 : 2); i++) {
              const pos = g.findSpawn(this.room, 50);
              if (pos) g.enemies.push(new OG.Enemy(g, 'vine', pos.x, pos.y, { room: this.room }));
            }
            toWalk();
          }
          break;
        case 'teleport':
          if (this.count === 0) {
            this.alpha = Math.max(0, this.alpha - dt * 3);
            if (this.alpha <= 0) {
              const pos = g.findSpawn(this.room, 110);
              if (pos) { this.x = pos.x; this.y = pos.y; }
              this.count = 1; this.modeT = 0.3;
            }
          } else {
            this.alpha = Math.min(1, this.alpha + dt * 4);
            if (this.count === 1 && this.modeT <= 0) {
              for (let i = 0; i < 16; i++) this.shoot(i * Math.PI / 8, 95, { color: '#c87aff' });
              g.fx.ring(this.x, this.y - 10, 40, '#c87aff', 0.4, 3);
              OG.Audio.play('magic');
              this.count = 2; toWalk();
            }
          }
          break;
        case 'beasts':
          if (this.modeT <= 0) {
            if (g.enemies.filter(e => !e.dead && !e.boss).length < 7)
              for (let i = 0; i < (rage ? 3 : 2); i++) { const pos = g.findSpawn(this.room, 60); if (pos) g.enemies.push(new OG.Enemy(g, 'voidbeast', pos.x, pos.y, { room: this.room })); }
            toWalk();
          }
          break;
      }
    }

    get shielded() {
      return this.def.shieldByVines && this.game.enemies.some(e => !e.dead && e.type === 'vine' && e.state !== 'spawn');
    }

    draw(ctx) {
      const g = this.game, s = this.scale;
      const frames = OG.Sprites[this.def.sprite];
      const moving = Math.abs(this.vx) + Math.abs(this.vy) > 1;
      const animated = moving || this.def.static || this.def.boss;
      let fi = animated ? Math.floor(this.t * (this.mode === 'charge' || this.sub === 'run' ? 14 : 5)) % frames.length : 0;
      if (this.def.ai === 'hopper') fi = this.z > 0 ? 1 : 0;
      const img = frames[fi];
      const zy = Math.round(this.z || 0);
      const w = img.width * s, h = img.height * s;
      const x = Math.round(this.x), y = Math.round(this.y);

      if (this.state === 'spawn') {
        const k = 1 - this.spawnT / SPAWN_T;
        ctx.strokeStyle = '#ff4a3a'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(x, y, (12 - k * 6) * s, (5 - k * 2) * s, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(255,74,58,0.25)';
        ctx.beginPath(); ctx.ellipse(x, y, 6 * s * k + 1, 2.5 * s * k + 1, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = k * 0.8;
        ctx.save(); ctx.translate(x, y); if (this.facing < 0) ctx.scale(-1, 1);
        ctx.drawImage(img.white, -w / 2, -h + 1, w, h);
        ctx.restore(); ctx.globalAlpha = 1;
        return;
      }

      const alpha = this.alpha == null ? 1 : this.alpha;
      ctx.fillStyle = this.elite ? 'rgba(255,40,40,0.35)' : 'rgba(0,0,0,0.3)';
      ctx.globalAlpha = alpha;
      ctx.beginPath(); ctx.ellipse(x, y, (img.width / 2.4) * s * (1 - zy / 30), 2.5 * s, 0, 0, Math.PI * 2); ctx.fill();

      let ox = 0, oy = 0, sy = 1;
      if (this.mode === 'windup' || this.sub === 'windup2') ox = Math.round(OG.rand(-1, 1));
      if (this.def.ai === 'ringer') { sy = this.windup > 0 ? 0.8 + this.windup * 0.4 : 1 + Math.sin(this.t * 6) * 0.05; }
      if (this.def.ai === 'shooter' && moving) oy = -Math.abs(Math.round(Math.sin(this.t * 10)));

      ctx.save();
      ctx.translate(x + ox, y + oy - zy);
      if (this.facing < 0 && !this.def.static) ctx.scale(-1, 1);
      ctx.drawImage(this.flash > 0 ? img.white : img, -w / 2, -h * sy + 1, w, h * sy);
      if (this.type === 'boss') ctx.drawImage(OG.Sprites.crown, 10, -h + 2, 18, 10);
      if (this.windup > 0 && (this.def.ai === 'turret' || this.def.ai === 'caster' || this.def.ai === 'burster')) {
        ctx.globalAlpha = 0.5; ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(img.white, -w / 2, -h * sy + 1, w, h * sy);
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = alpha;
      }
      if (this.elite && Math.floor(this.t * 4) % 2 === 0) {
        ctx.globalAlpha = 0.25; ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(img.white, -w / 2, -h * sy + 1, w, h * sy);
      }
      ctx.restore();
      ctx.globalAlpha = 1;
      if (this.shielded) {
        const pr = Math.max(w, h) * 0.6;
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(160,110,255,${0.16 + Math.sin(this.t * 5) * 0.05})`;
        ctx.beginPath(); ctx.ellipse(x, y - h / 2, pr * 0.8, pr, 0, 0, 7); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = 'rgba(200,170,255,0.7)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(x, y - h / 2, pr * 0.8, pr, 0, 0, 7); ctx.stroke();
      }

      if (this.def.ai === 'shooter') {
        const bow = OG.Sprites.weapons.goblin_bow, a = this.aimA || 0;
        ctx.save(); ctx.translate(x + Math.cos(a) * 6, y - 11 + Math.sin(a) * 3); ctx.rotate(a);
        ctx.drawImage(bow, -bow.pivot[0] + (this.windup > 0 ? -2 : 0), -bow.pivot[1]);
        ctx.restore();
      }

      const warn = this.mode === 'windup' || this.sub === 'windup2' || (this.windup > 0 && !this.boss);
      if (warn) OG.PFont.draw(ctx, '!', x, y - h - 6, '#ff4a3a', 1);
      if (this.mode === 'stun') OG.PFont.draw(ctx, '?', x + 4, y - h - 4 + Math.sin(this.t * 8), '#ffe14a', 1);
      if (this.frozenT > 0) {
        ctx.fillStyle = 'rgba(170,230,255,0.55)'; ctx.fillRect(x - w / 2 - 1, y - h - 1, w + 2, h + 2);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.strokeRect(x - w / 2 - 0.5, y - h - 0.5, w + 1, h + 1);
      } else if (this.slowT > 0) { ctx.fillStyle = 'rgba(140,220,255,0.3)'; ctx.fillRect(x - w / 2, y - h, w, h); }
      if (this.wetT > 0) OG.PFont.draw(ctx, '~', x - w / 2 - 3, y - h, '#5ac8ff', 1);

      if (this.rootT > 0) {
        ctx.fillStyle = '#2a6a1e';
        for (let i = -2; i <= 2; i++) ctx.fillRect(x + i * 3, y - 4 - Math.abs(i % 2) * 2, 1, 5);
        ctx.fillStyle = '#6ad84a'; ctx.fillRect(x - 7, y - 1, 15, 1);
      }
      if (this.def.element) {
        const ic = OG.elemIcon(this.def.element);
        if (!this.boss) ctx.drawImage(ic, x - 7 - ic.width - 1, y - h - 5);
      }
      if (!this.boss && this.hp < this.maxHp) {
        const bw = 14, pct = Math.max(0, this.hp / this.maxHp);
        ctx.fillStyle = '#1a0a0a'; ctx.fillRect(x - bw / 2 - 1, y - h - 3, bw + 2, 3);
        ctx.fillStyle = this.elite ? '#ff8a2a' : '#e83a3a'; ctx.fillRect(x - bw / 2, y - h - 2, Math.round(bw * pct), 1);
      }
    }
  };
})(OG);
