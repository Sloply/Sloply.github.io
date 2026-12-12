'use strict';
// Jugador (la nutria). Máquina de estados JERÁRQUICA en capas, como el original:
//   Capa de locomoción : IDLE <-> RUN -> DODGE -> (IDLE|RUN) ; DEAD
//   Capa de acción     : ataque / habilidad (temporizadores, no bloquean el movimiento)
//   Capa de reacción   : daño (HURT) / emociones (ÉXITO, SORPRESA)
// La animación final se elige por prioridad: DEAD > DODGE > HURT > ATAQUE > EMOCIÓN > RUN > IDLE.
(function (OG) {
  const DODGE_T = 0.32, DODGE_SPEED = 250, DODGE_CD = 0.55, IFRAMES = 1.0, MP_REGEN = 1.0;
  // Escudo de bloqueo (Shift): aguante que se gasta al mantenerlo y al recibir golpes
  const GUARD_MAX = 100, GUARD_DRAIN = 22, GUARD_REGEN = 34, GUARD_BREAK_CD = 3.5, PARRY_WINDOW = 0.18;

  // ---------- Disparo de armas ----------
  OG.Weapons = {
    fire(p, w, ang, g) {
      const crit = p.crit + (w.critBonus || 0);
      const dmg = p.dmg(w.dmg);
      const hx = p.x + Math.cos(ang) * 8, hy = p.y - 16 + Math.sin(ang) * 8;
      if (w.type === 'melee') {
        p.swing = { t: 0, dur: w.thrust ? 0.1 : 0.13, from: w.thrust ? 0 : p.swingDir * w.arc * 0.55, to: w.thrust ? 0 : -p.swingDir * w.arc * 0.55 };
        if (w.thrust) p.recoil = -8; // estocada: el arma avanza
        g.combat.add({ team: 'player', kind: 'arc', x: p.x, y: p.y - 16, follow: p, followY: -16, r: w.range, angle: ang, arc: w.arc, dmg, knock: w.knock, crit, ttl: 0.09, deflect: true, burn: w.burn, element: w.element, root: w.element === 'planta' ? 0.5 : 0, hitstop: true });
        g.fx.slash(p.x, p.y - 16, ang, w.range, w.arc, w.burn ? 'fire' : w.thrust ? 'thrust' : 'steel', p.swingDir);
        p.swingDir *= -1;
        OG.Audio.play('swing');
        if (w.shake) g.shake(w.shake);
      } else if (w.chain) {
        OG.Weapons.lightning(p, w, ang, g, dmg, crit, hx, hy);
      } else {
        const n = (w.count || 1) + (p.extraProj || 0);
        const spread = w.spread || (n > 1 ? 0.12 : 0);
        for (let i = 0; i < n; i++) {
          const a = ang + (n > 1 ? (i - (n - 1) / 2) * spread : (Math.random() - 0.5) * spread);
          g.spawnProjectile({ team: 'player', x: hx, y: hy, h: 16, angle: a, speed: w.speed * OG.rand(0.95, 1.05), dmg, kind: w.proj, pierce: w.pierce || 0, splash: w.splash, slow: w.slow, burn: w.burn, element: w.element, wet: w.element === 'agua', crit, life: w.life || 1.3 });
        }
        p.recoil = w.proj === 'pellet' ? 5 : 3;
        if (w.proj === 'pellet') g.shake(2);
        const col = w.type === 'magic' ? ['#ffd23a', '#ff8a2a', '#ffffff'] : ['#ffffff', '#e8d8b0'];
        g.fx.burst(hx, hy, 3, col, 40, 0.15);
        OG.Audio.play(w.type === 'magic' ? 'magic' : 'shoot');
      }
    },
    // Rayo en cadena: impacta al enemigo más cercano en el cono de apuntado y salta a otros 2
    lightning(p, w, ang, g, dmg, crit, hx, hy) {
      const hit = new Set();
      let from = { x: hx, y: hy }, target = null;
      const cand = g.enemies.filter(e => !e.dead && e.state !== 'spawn');
      target = cand.filter(e => OG.dist(hx, hy, e.hx, e.hy) < 170 && Math.abs(OG.angDiff(ang, Math.atan2(e.hy - hy, e.hx - hx))) < 0.6)
        .sort((a, b) => OG.dist(hx, hy, a.hx, a.hy) - OG.dist(hx, hy, b.hx, b.hy))[0];
      if (!target) { // sin objetivo: chispazo hacia delante
        const ex = hx + Math.cos(ang) * 90, ey = hy + Math.sin(ang) * 90;
        g.fx.bolt(hx, hy, ex, ey, '#fff080');
      }
      for (let k = 0; k < 3 && target; k++) {
        hit.add(target);
        g.fx.bolt(from.x, from.y, target.hx, target.hy, '#fff080');
        g.combat.damage(target, { dmg: Math.round(dmg * (1 - k * 0.2)), crit, knock: 40, shock: true, x: from.x, y: from.y, team: 'player' });
        from = { x: target.hx, y: target.hy };
        target = cand.filter(e => !hit.has(e) && !e.dead && OG.dist(from.x, from.y, e.hx, e.hy) < 80)
          .sort((a, b) => OG.dist(from.x, from.y, a.hx, a.hy) - OG.dist(from.x, from.y, b.hx, b.hy))[0];
      }
      OG.Audio.play('magic');
    },
  };

  // ---------- Habilidades de clase (Q y E) + definitiva (R) ----------
  OG.Skills = {
    // Caballero Q: Torbellino — 4 golpes giratorios (como el "Whirlwind Slash" del original)
    whirl(p, g) {
      for (let i = 0; i < 4; i++) g.combat.add({ team: 'player', kind: 'circle', x: p.x, y: p.y - 13, follow: p, followY: -13, r: 40, dmg: p.dmg(9), knock: i === 3 ? 260 : 60, crit: p.crit, ttl: 0.06, delay: i * 0.11, deflect: true });
      p.spinT = 0.45;
      for (let i = 0; i < 4; i++) g.later(i * 0.11, () => g.fx.slash(p.x, p.y - 13, i * Math.PI / 2, 40, Math.PI * 1.4, 'steel', 1));
      g.fx.ring(p.x, p.y - 13, 42, '#ffffff', 0.45, 3);
      g.shake(4);
    },
    // Caballero E: Escudo de roble — reduce el daño un 70% y refleja balas
    shield(p, g) {
      p.shieldT = 3;
      g.fx.ring(p.x, p.y - 14, 22, '#ffd23a', 0.4, 3);
      g.fx.text(p.x, p.y - 50, 'MURO DE ROBLE', '#ffd23a');
    },
    // Guardabosques Q: Lluvia de flechas
    volley(p, g) {
      for (let i = 0; i < 9; i++) {
        const a = p.aim + (i - 4) * 0.11;
        g.spawnProjectile({ team: 'player', x: p.x, y: p.y - 16, h: 16, angle: a, speed: 360, dmg: p.dmg(10), kind: 'arrow', pierce: 1, crit: p.crit, life: 1 });
      }
      g.shake(2);
    },
    // Guardabosques E: Disparo acrobático — rueda (invulnerable) disparando 3 flechas
    tumble(p, g) {
      const I = OG.Input;
      let mx = (I.down('KeyD') ? 1 : 0) - (I.down('KeyA') ? 1 : 0), my = (I.down('KeyS') ? 1 : 0) - (I.down('KeyW') ? 1 : 0);
      const l = Math.hypot(mx, my);
      p.dodgeDir = l ? [mx / l, my / l] : [-Math.cos(p.aim), -Math.sin(p.aim)];
      p.setState('dodge'); p.inv = Math.max(p.inv, 0.4);
      for (let i = 0; i < 3; i++) g.later(i * 0.09, () => {
        if (p.state === 'dead') return;
        g.spawnProjectile({ team: 'player', x: p.x, y: p.y - 16, h: 16, angle: p.aim + (i - 1) * 0.06, speed: 420, dmg: p.dmg(14), kind: 'arrow', pierce: 2, crit: p.crit + 0.2, life: 1 });
        OG.Audio.play('shoot');
      });
    },
    // Mago Q: Nova helada
    nova(p, g) {
      g.combat.add({ team: 'player', kind: 'circle', x: p.x, y: p.y - 13, r: 48, dmg: p.dmg(18), knock: 120, slow: 2.5, element: 'agua', crit: p.crit, ttl: 0.1 });
      for (let i = 0; i < 12; i++) g.spawnProjectile({ team: 'player', x: p.x, y: p.y - 13, h: 13, angle: i * Math.PI / 6, speed: 200, dmg: p.dmg(8), kind: 'icebolt', slow: 1.5, crit: p.crit, life: 0.6 });
      g.fx.ring(p.x, p.y - 13, 50, '#a8f0ff', 0.4, 3);
      g.fx.burst(p.x, p.y - 13, 20, ['#a8f0ff', '#ffffff'], 110, 0.4);
      g.shake(3);
    },
    // Mago E: Meteoro — cae en el cursor tras un aviso
    meteor(p, g) {
      const mx = g.mouseWorld.x, my = g.mouseWorld.y;
      g.warnings.push({ x: mx, y: my, r: 40, t: 0, dur: 0.65, color: '#ff8a2a', done: () => {
        g.combat.add({ team: 'player', kind: 'circle', x: mx, y: my - 6, r: 42, dmg: p.dmg(38), knock: 220, burn: true, element: 'fuego', crit: p.crit, ttl: 0.08 });
        g.fx.ring(mx, my - 4, 44, '#ffd23a', 0.45, 4);
        g.fx.burst(mx, my - 6, 36, ['#ff6a20', '#ffd23a', '#ffffff', '#5a2a10'], 150, 0.6);
        g.shake(7); OG.Audio.play('ult');
      } });
    },
    // Asesina Q: Paso sombrío
    shadow(p, g) {
      const m = g.mouseWorld;
      let dx = m.x - p.x, dy = m.y - p.y;
      const d = Math.hypot(dx, dy) || 1, len = Math.min(110, d);
      dx /= d; dy /= d;
      const steps = Math.ceil(len / 4);
      const img = OG.Otter.frameAt(p.look, 'run', 0);
      for (let i = 0; i < steps; i++) {
        const r = OG.Phys.move(g, p, dx * 4, dy * 4);
        if (i % 4 === 0) g.fx.ghost(img, p.x, p.y, p.facing < 0);
        g.combat.add({ team: 'player', kind: 'circle', x: p.x, y: p.y - 13, r: 12, dmg: p.dmg(20), knock: 60, crit: p.crit + 0.2, ttl: 0.05 });
        if (r.hitX && r.hitY) break;
      }
      p.inv = Math.max(p.inv, 0.35);
      g.fx.burst(p.x, p.y - 13, 12, ['#7a5aff', '#c8b0ff'], 70, 0.35);
    },
    // Asesina E: Abanico de dagas — 10 dagas en círculo que atraviesan
    knives(p, g) {
      for (let i = 0; i < 10; i++) g.spawnProjectile({ team: 'player', x: p.x, y: p.y - 14, h: 14, angle: p.aim + i * Math.PI / 5, speed: 300, dmg: p.dmg(11), kind: 'knife', pierce: 2, crit: p.crit + 0.1, life: 0.8 });
      g.fx.ring(p.x, p.y - 14, 26, '#c8b0ff', 0.3, 2);
    },
    // R: Furia Nutria (todas las clases)
    ult(p, g) {
      g.combat.add({ team: 'player', kind: 'circle', x: p.x, y: p.y - 13, r: 82, dmg: p.dmg(40), knock: 380, crit: p.crit, ttl: 0.12, deflect: true });
      for (let i = 0; i < 3; i++) g.fx.ring(p.x, p.y - 13, 85 - i * 18, i % 2 ? '#ffd23a' : '#ff8a2a', 0.45 + i * 0.1, 3);
      g.fx.burst(p.x, p.y - 13, 40, ['#ff8a2a', '#ffd23a', '#ffffff'], 160, 0.6);
      g.shake(9);
      g.flashScreen = 0.15;
      p.setEmote('success', 0.9);
    },
  };

  OG.Player = class extends OG.Entity {
    constructor(game, profile) {
      super(0, 0);
      this.game = game; this.team = 'player';
      this.hw = 5; this.hh = 3; this.hr = 9; this.hurtY = -16;
      this.cls = OG.classById(profile.classId);
      this.look = { skin: profile.skin, fur: profile.fur, glasses: profile.glasses };

      const stats = { hp: 0, mp: 0, armor: 0, crit: 0, speed: 0 };
      for (const slot of ['armor', 'helmet', 'amulet']) {
        const gear = OG.gearById(profile.equipped[slot]);
        if (gear) for (const k in gear.stats) stats[k] += gear.stats[k];
      }
      this.maxHp = this.cls.hp + stats.hp; this.hp = this.maxHp;
      this.maxMp = this.cls.mp + stats.mp; this.mp = this.maxMp;
      this.armor = this.cls.armor + stats.armor;
      this.speed = this.cls.speed + stats.speed;
      this.crit = this.cls.crit + stats.crit;

      const w1 = profile.equipped.weapon || this.cls.weapon;
      this.weapons = [OG.makeWeapon(w1), profile.equipped.weapon2 ? OG.makeWeapon(profile.equipped.weapon2) : null];
      this.wi = 0;

      this.level = 1; this.exp = 0; this.expNext = 30;
      this.gold = 0; this.gems = 0; this.potions = 3; this.kills = 0;

      this.state = 'idle'; this.stateT = 0;
      this.anim = 'idle'; this.animT = 0;
      this.aim = 0; this.facing = 1;
      this.dodgeCd = 0; this.dodgeDir = [1, 0]; this.inv = 0;
      this.attackT = 0; this.hurtT = 0; this.emote = null; this.emoteT = 0;
      this.skillCd = 0; this.ultCd = 0; this.spinT = 0; this.slowT = 0;
      this.swing = null; this.swingDir = 1; this.recoil = 0;
      this.msgCd = 0;
      // modificadores de bendiciones (poderes elegidos entre pisos)
      this.dmgMul = 1; this.rateMul = 1; this.extraProj = 0; this.lifeOnKill = 0;
      this.thorns = 0; this.dodgeBlast = false; this.magnet = 1; this.goldMul = 1;
      this.blessings = [];
      this.shieldT = 0; this.skill2Cd = 0; this.combatT = 0; this.landT = 0;
      this.guard = GUARD_MAX; this.guardMax = GUARD_MAX; this.blocking = false; this.blockT = 0; this.guardBrokenT = 0; this.guardDelay = 0;
      this.powerCd = OG.POWERS.map(() => 0); this.bubbleHp = 0; this.healT = 0; this.healPer = 0; this.castT = 0;
    }

    get weapon() { return this.weapons[this.wi]; }
    dmg(base) { return Math.max(1, Math.round(base * this.dmgMul)); }
    onKill(e) {
      // el maná se recupera al eliminar enemigos (más con élites y jefes)
      const mana = e && e.boss ? 40 : e && e.elite ? 8 : 3;
      if (this.mp < this.maxMp) { this.mp = Math.min(this.maxMp, this.mp + mana); this.game.fx.text(this.x + 10, this.y - 40, '+' + mana + ' MP', '#6ac8ff', 1, 0.7); }
      if (this.lifeOnKill && this.hp < this.maxHp) {
        this.hp = Math.min(this.maxHp, this.hp + this.lifeOnKill);
        this.game.fx.text(this.x, this.y - 44, '+' + this.lifeOnKill, '#5aff7a');
      }
    }
    setState(s) { if (this.state !== s) { this.state = s; this.stateT = 0; } }
    setEmote(e, t) { this.emote = e; this.emoteT = t; }

    update(dt) {
      const I = OG.Input, g = this.game;
      this.stateT += dt; this.animT += dt;
      for (const k of ['dodgeCd', 'inv', 'attackT', 'hurtT', 'emoteT', 'skillCd', 'ultCd', 'flash', 'spinT', 'slowT', 'msgCd', 'combatT', 'landT', 'shieldT', 'skill2Cd', 'castT', 'guardBrokenT', 'guardDelay'])
        if (this[k] > 0) this[k] = Math.max(0, this[k] - dt);
      for (const w of this.weapons) if (w && w.cd > 0) w.cd -= dt;
      for (let i = 0; i < this.powerCd.length; i++) if (this.powerCd[i] > 0) this.powerCd[i] -= dt;
      if (this.healT > 0) {
        this.healT -= dt;
        this.hp = Math.min(this.maxHp, this.hp + this.healPer * dt);
        if (Math.random() < 0.4) g.fx.burst(this.x + OG.rand(-8, 8), this.y - OG.rand(4, 30), 1, ['#5aff9a', '#ffffff'], 10, 0.6, 1, -40);
      }
      if (this.swing) { this.swing.t += dt; if (this.swing.t >= this.swing.dur + 0.08) this.swing = null; }
      this.recoil = OG.decay(this.recoil, 0.7, dt);

      // Apuntado con ratón: ángulo desde la mano/torso hasta el cursor en coordenadas de mundo
      const m = g.mouseWorld;
      this.aim = Math.atan2(m.y - (this.y - 16), m.x - this.x);

      if (this.state === 'dead') {
        this.vx = OG.decay(this.vx, 0.85, dt); this.vy = OG.decay(this.vy, 0.85, dt);
        OG.Phys.move(g, this, this.vx * dt, this.vy * dt);
        this.pickAnim();
        return;
      }

      let mx = (I.down('KeyD') || I.down('ArrowRight') ? 1 : 0) - (I.down('KeyA') || I.down('ArrowLeft') ? 1 : 0);
      let my = (I.down('KeyS') || I.down('ArrowDown') ? 1 : 0) - (I.down('KeyW') || I.down('ArrowUp') ? 1 : 0);
      const len = Math.hypot(mx, my);
      if (len) { mx /= len; my /= len; }

      if (this.state === 'dodge') {
        const t = this.stateT / DODGE_T;
        const sp = DODGE_SPEED * (1 - t * 0.55);
        this.vx = this.dodgeDir[0] * sp; this.vy = this.dodgeDir[1] * sp;
        this.z = Math.sin(Math.min(1, t) * Math.PI) * 7;
        if (this.stateT >= DODGE_T) {
          this.z = 0;
          this.landT = 0.1; // aplastamiento al aterrizar
          if (this.dodgeBlast) {
            g.combat.add({ team: 'player', kind: 'circle', x: this.x, y: this.y - 8, r: 26, dmg: this.dmg(14), knock: 150, burn: true, crit: this.crit, ttl: 0.06 });
            g.fx.ring(this.x, this.y - 6, 26, '#ff8a2a', 0.3, 2);
            g.fx.burst(this.x, this.y - 6, 10, ['#ff8a2a', '#ffd23a'], 70, 0.35);
          }
          this.setState(len ? 'run' : 'idle');
          g.fx.dust(this.x, this.y, 5);
        }
      } else {
        const wantBlock = (I.down('ShiftLeft') || I.down('ShiftRight')) && this.guardBrokenT <= 0 && this.hurtT <= 0.1;
        if (wantBlock && !this.blocking) { this.blocking = true; this.blockT = 0; OG.Audio.play('select'); }
        if (!wantBlock) this.blocking = false;
        if (this.blocking) {
          this.blockT += dt;
          this.guard -= GUARD_DRAIN * dt;
          this.guardDelay = 0.8;
          this.combatT = Math.max(this.combatT, 0.3);
          if (this.guard <= 0) this.breakGuard();
        } else if (this.guardBrokenT <= 0 && this.guardDelay <= 0) this.guard = Math.min(this.guardMax, this.guard + GUARD_REGEN * dt);
        const sp = this.speed * (this.attackT > 0 && this.weapon.type === 'melee' ? 0.85 : 1) * (this.slowT > 0 ? 0.6 : 1) * (this.blocking ? 0.45 : 1);
        const acc = 1 - Math.pow(0.65, dt * 60); // aceleración rápida, control "ágil"
        this.vx += (mx * sp - this.vx) * acc;
        this.vy += (my * sp - this.vy) * acc;
        this.setState(len ? 'run' : 'idle');

        if (I.hit('Space') && this.dodgeCd <= 0) {
          this.dodgeDir = len ? [mx, my] : [Math.cos(this.aim), Math.sin(this.aim)];
          this.setState('dodge');
          this.dodgeCd = DODGE_CD;
          this.inv = Math.max(this.inv, DODGE_T);
          OG.Audio.play('dodge');
          g.fx.dust(this.x, this.y, 4);
        }

        if (I.mouse.down[0] && !this.blocking) this.tryAttack();
        if (I.hit('KeyQ') || I.mouse.pressed[2]) this.trySkill();
        if (I.hit('KeyE')) this.trySkill2();
        if (I.hit('KeyR')) this.tryUlt();
        if (I.hit('KeyC')) this.usePotion();
        for (let i = 0; i < OG.POWERS.length; i++) if (I.hit('Digit' + (i + 1))) this.tryPower(i);
      }
      if (I.mouse.wheel || I.hit('KeyX')) {
        const target = 1 - this.wi;
        if (target !== this.wi && this.weapons[target]) { this.wi = target; OG.Audio.play('select'); }
      }
      if (I.hit('KeyF')) g.interact();

      this.mp = Math.min(this.maxMp, this.mp + MP_REGEN * dt);

      const r = OG.Phys.move(g, this, (this.vx + this.kx) * dt, (this.vy + this.ky) * dt);
      if (r.hitX) this.kx = 0;
      if (r.hitY) this.ky = 0;
      this.kx = OG.decay(this.kx, 0.8, dt); this.ky = OG.decay(this.ky, 0.8, dt);

      // ORIENTACIÓN (como el original): explorando mira hacia donde se mueve;
      // en combate (atacando o con enemigos en la sala) mira hacia el apuntado.
      if (I.mouse.down[0]) this.combatT = Math.max(this.combatT, 0.45);
      const enemiesNear = g.enemies.some(e => !e.dead && e.state !== 'spawn');
      this.inCombat = this.combatT > 0 || enemiesNear;
      if (this.inCombat) this.facing = Math.cos(this.aim) >= 0 ? 1 : -1;
      else if (this.state === 'dodge') { if (Math.abs(this.dodgeDir[0]) > 0.1) this.facing = Math.sign(this.dodgeDir[0]); }
      else if (Math.abs(mx) > 0.1) this.facing = Math.sign(mx);

      // polvo en cada pisada del ciclo de carrera
      if (this.state === 'run') {
        const step = Math.floor(this.animT * 11);
        if (step !== this.lastStep && step % 2 === 1) g.fx.dust(this.x - this.facing * 5, this.y, 2);
        this.lastStep = step;
      }
      this.pickAnim();
    }

    pickAnim() {
      let a;
      if (this.state === 'dead') a = 'hurt';
      else if (this.state === 'dodge') a = this.stateT < DODGE_T * 0.5 ? 'jump' : 'fall';
      else if (this.hurtT > 0) a = 'hurt';
      else if (this.attackT > 0) a = 'attack';
      else if (this.castT > 0) a = 'success';
      else if (this.emoteT > 0 && this.state === 'idle') a = this.emote;
      else a = this.state === 'run' ? 'run' : 'idle';
      if (a !== this.anim) { this.anim = a; this.animT = 0; }
    }

    say(text, color) {
      if (this.msgCd > 0) return;
      this.msgCd = 0.8;
      this.game.fx.text(this.x, this.y - 36, text, color);
    }

    tryAttack() {
      const w = this.weapon;
      if (w.cd > 0) return;
      if (w.mana && this.mp < w.mana) { this.say('SIN MANA', '#6ac8ff'); OG.Audio.play('deny'); w.cd = 0.3; return; }
      this.mp -= w.mana || 0;
      w.cd = w.rate * this.rateMul;
      this.attackT = 0.16;
      this.combatT = 0.8;
      OG.Weapons.fire(this, w, this.aim, this.game);
    }

    trySkill() {
      const s = this.cls.skill;
      if (this.skillCd > 0) return;
      if (this.mp < s.mana) { this.say('SIN MANA', '#6ac8ff'); OG.Audio.play('deny'); return; }
      this.mp -= s.mana;
      this.skillCd = s.cd;
      this.attackT = 0.2;
      this.combatT = 0.8;
      OG.Skills[s.id](this, this.game);
      OG.Audio.play('skill');
    }

    breakGuard() {
      const g = this.game;
      this.guard = 0; this.blocking = false; this.guardBrokenT = GUARD_BREAK_CD;
      this.hurtT = 0.45; this.setEmote('surprise', 0.9);
      g.fx.text(this.x, this.y - 50, '¡ESCUDO ROTO!', '#ff8a5a', 1, 1.2);
      g.fx.burst(this.x + Math.cos(this.aim) * 10, this.y - 16, 12, ['#a06a34', '#c8ccd4', '#5a3418'], 70, 0.5, 2, 120);
      g.shake(4); OG.Audio.play('break');
    }

    // ¿Viene el golpe de frente (dentro del arco que cubre el escudo)?
    blockCovers(src) {
      let from;
      if (src instanceof OG.Projectile) from = Math.atan2(-src.vy, -src.vx);
      else if (src.x != null) from = Math.atan2(src.y - this.y, src.x - this.x);
      else return false;
      return Math.abs(OG.angDiff(this.aim, from)) < 1.35;
    }

    // Poderes elementales (1-5)
    tryPower(i) {
      const pw = OG.POWERS[i];
      if (this.powerCd[i] > 0) return;
      if (this.mp < pw.mana) { this.say('SIN MANA', '#6ac8ff'); OG.Audio.play('deny'); return; }
      this.mp -= pw.mana;
      this.powerCd[i] = pw.cd;
      this.combatT = 0.8;
      if (pw.id !== 'jet') this.castT = 0.35; // pose de lanzar hechizo (brazo arriba)
      OG.PowerFX[pw.id](this, this.game);
    }

    trySkill2() {
      const s = this.cls.skill2;
      if (!s || this.skill2Cd > 0) return;
      if (this.mp < s.mana) { this.say('SIN MANA', '#6ac8ff'); OG.Audio.play('deny'); return; }
      this.mp -= s.mana;
      this.skill2Cd = s.cd;
      this.combatT = 0.8;
      OG.Skills[s.id](this, this.game);
      OG.Audio.play('skill');
    }

    tryUlt() {
      if (this.ultCd > 0) return;
      if (this.mp < OG.ULT.mana) { this.say('SIN MANA', '#6ac8ff'); OG.Audio.play('deny'); return; }
      this.mp -= OG.ULT.mana;
      this.ultCd = OG.ULT.cd;
      OG.Skills.ult(this, this.game);
      OG.Audio.play('ult');
    }

    usePotion() {
      if (this.potions <= 0) { this.say('SIN POCIONES', '#ff8a8a'); OG.Audio.play('deny'); return; }
      if (this.hp >= this.maxHp) { this.say('VIDA LLENA', '#ff8a8a'); return; }
      this.potions--;
      const heal = Math.round(this.maxHp * 0.4);
      this.hp = Math.min(this.maxHp, this.hp + heal);
      this.game.fx.text(this.x, this.y - 30, '+' + heal, '#5aff7a', 1.5);
      this.game.fx.burst(this.x, this.y - 12, 12, ['#5aff7a', '#ffffff'], 40, 0.6, 1, -40);
      OG.Audio.play('heal');
    }

    takeDamage(amount, src = {}) {
      if (this.inv > 0 || this.state === 'dead') return false;
      const g = this.game;
      // BLOQUEO con escudo: parada perfecta (devuelve la bala) o bloqueo normal (gasta aguante)
      if (this.blocking && this.blockCovers(src)) {
        const parry = this.blockT < PARRY_WINDOW && src instanceof OG.Projectile;
        const sx = this.x + Math.cos(this.aim) * 10, sy = this.y - 16 + Math.sin(this.aim) * 8;
        if (parry) {
          src.team = 'player'; src.vx *= -1.3; src.vy *= -1.3; src.hitSet.clear(); src.dmg = this.dmg(src.dmg * 2); src.life = 2;
          g.fx.text(this.x, this.y - 50, '¡PARADA!', '#ffe14a', 1, 0.8);
          g.fx.star(sx, sy, '#ffe14a', 5); g.fx.ring(sx, sy, 12, '#ffe14a', 0.25, 2);
          g.hitstop = Math.max(g.hitstop, 0.08);
          OG.Audio.play('crit');
          return false; // la bala sigue viva, ahora del jugador
        }
        this.guard -= amount * 5;
        this.guardDelay = 0.8;
        g.fx.burst(sx, sy, 6, ['#ffffff', '#ffd23a', '#c8ccd4'], 60, 0.25);
        g.fx.star(sx, sy, '#ffffff', 3);
        OG.Audio.play('hit');
        if (src.from && !src.from.dead) { const a = Math.atan2(src.from.y - this.y, src.from.x - this.x); src.from.kx += Math.cos(a) * 220; src.from.ky += Math.sin(a) * 220; }
        this.kx -= Math.cos(this.aim) * 40; this.ky -= Math.sin(this.aim) * 40;
        if (this.guard <= 0) this.breakGuard();
        return true; // golpe absorbido
      }
      let dmg = Math.max(1, Math.round(amount - this.armor * 0.5));
      if (this.bubbleHp > 0) { // la burbuja absorbe el golpe
        const absorbed = Math.min(this.bubbleHp, dmg);
        this.bubbleHp -= absorbed; dmg -= absorbed;
        g.fx.burst(this.x, this.y - 18, 6, ['#9ae8ff', '#ffffff'], 50, 0.3);
        if (this.bubbleHp <= 0) {
          g.combat.add({ team: 'player', kind: 'circle', x: this.x, y: this.y - 12, r: 40, dmg: this.dmg(10), knock: 300, wet: true, crit: 0, ttl: 0.06, deflect: true });
          g.fx.ring(this.x, this.y - 18, 40, '#9ae8ff', 0.35, 3); OG.Audio.play('break');
        }
        this.inv = 0.3;
        if (dmg <= 0) return true;
      }
      if (this.shieldT > 0) { dmg = Math.max(1, Math.round(dmg * 0.3)); g.fx.ring(this.x, this.y - 14, 18, '#ffd23a', 0.2, 2); }
      if (this.thorns && src.from && !src.from.dead) src.from.hit(this.thorns, { x: this.x, y: this.y, knock: 120 }, false);
      this.hp -= dmg;
      this.inv = IFRAMES; this.hurtT = 0.25; this.flash = 0.1;
      g.fx.damage(this.x, this.y - 30, dmg, '#ff4a4a');
      g.shake(4);
      g.hitstop = Math.max(g.hitstop, 0.06);
      g.flashDamage = 0.25;
      OG.Audio.play('hurt');
      if (src.surprise) this.setEmote('surprise', 0.9);
      if (src.x != null) {
        const a = Math.atan2(this.y - src.y, this.x - src.x);
        this.kx += Math.cos(a) * 110; this.ky += Math.sin(a) * 110;
      }
      if (src.slow) this.slowT = Math.max(this.slowT, src.slow);
      if (this.hp <= 0) {
        this.hp = 0;
        this.setState('dead');
        this.z = 0;
        g.onPlayerDeath();
      }
      return true;
    }

    addExp(n) {
      const g = this.game;
      this.exp += n;
      while (this.exp >= this.expNext) {
        this.exp -= this.expNext;
        this.level++;
        this.expNext = Math.round(30 + this.level * 16);
        this.maxHp += 6; this.hp = this.maxHp;
        this.maxMp += 5; this.mp = this.maxMp;
        g.fx.text(this.x, this.y - 40, 'NIVEL ' + this.level, '#ffe14a', 2, 1.6);
        g.fx.ring(this.x, this.y - 10, 30, '#ffe14a', 0.5, 2);
        g.fx.burst(this.x, this.y - 10, 18, ['#ffe14a', '#ffffff'], 70, 0.6, 1, -30);
        this.setEmote('success', 1.1);
        OG.Audio.play('level');
      }
    }

    // ----- Render -----
    // Ángulo del arma: en combate apunta al cursor; explorando descansa hacia delante.
    weaponPose() {
      let a = this.inCombat || this.attackT > 0 ? this.aim
        : (this.facing > 0 ? 0.55 : Math.PI - 0.55) + Math.sin(this.animT * (this.state === 'run' ? 11 : 2.2) * Math.PI) * 0.06;
      if (this.swing) {
        const k = Math.min(1, this.swing.t / this.swing.dur);
        const e = 1 - Math.pow(1 - k, 3);
        a += OG.lerp(this.swing.from, this.swing.to, e);
      }
      if (this.spinT > 0) a += (0.35 - this.spinT) * 40;
      return a;
    }

    draw(ctx) {
      const O = OG.Otter;
      const img = O.frameAt(this.look, this.anim, this.animT);
      const x = Math.round(this.x), y = Math.round(this.y);
      const zy = Math.round(this.z);

      // sombra (se encoge al saltar)
      const sh = 1 - this.z / 24;
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath(); ctx.ellipse(x, y, 9 * sh, 3 * sh, 0, 0, Math.PI * 2); ctx.fill();

      if (this.state === 'dead') {
        const k = Math.min(1, this.stateT / 0.35);
        ctx.save(); ctx.translate(x, y); ctx.rotate(-this.facing * Math.PI / 2 * k);
        if (this.facing < 0) ctx.scale(-1, 1);
        ctx.globalAlpha = 0.9;
        ctx.drawImage(img, -img.ax, -img.ay);
        ctx.restore(); ctx.globalAlpha = 1;
        return;
      }

      const blink = this.inv > 0 && this.state !== 'dodge' && this.hurtT <= 0 && Math.floor(this.inv * 16) % 2 === 0;
      if (blink) ctx.globalAlpha = 0.45;

      // "jugo" de animación: rebote al correr, aplastamiento al aterrizar, estocada al atacar, inclinación al recibir daño
      let sx = 1, sy = 1, ox = 0, oy = 0, rot = 0;
      if (this.state === 'run') oy = (Math.floor(this.animT * 11) % 2) ? 0 : -1;
      if (this.landT > 0) { sy = 0.86; sx = 1.12; }
      if (this.attackT > 0) ox = this.facing * Math.round(this.attackT / 0.16 * 2);
      if (this.hurtT > 0) rot = -this.facing * 0.12;
      if (this.state === 'idle' && this.emoteT <= 0) sy = 1 + Math.sin(this.animT * 2.6) * 0.015;

      const wa = this.weaponPose();
      const behind = Math.sin(wa) < -0.35; // apuntando hacia arriba: el arma va detrás del cuerpo
      const hand = img.hand;
      const hx = x + ox + this.facing * (hand[0] - img.ax) * sx, hy = y - zy + oy + (hand[1] - img.ay) * sy;
      if (behind) this.drawWeapon(ctx, hx, hy, wa);

      ctx.save();
      ctx.translate(x + ox, y - zy + oy);
      if (rot) ctx.rotate(rot);
      ctx.scale(this.facing < 0 ? -sx : sx, sy);
      ctx.drawImage(this.flash > 0 ? img.white : img, -img.ax, -img.ay);
      ctx.restore();

      if (!behind) this.drawWeapon(ctx, hx, hy, wa);
      ctx.globalAlpha = 1;
      if (this.blocking) {
        const sh = OG.Sprites.shield;
        const bx = Math.round(x + Math.cos(this.aim) * 11), by = Math.round(y - 15 - zy + Math.sin(this.aim) * 7);
        ctx.drawImage(sh, bx - (sh.width >> 1), by - (sh.height >> 1));
        if (this.blockT < PARRY_WINDOW) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6; ctx.drawImage(sh.white, bx - (sh.width >> 1), by - (sh.height >> 1)); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
      }
      if (this.guard < this.guardMax || this.guardBrokenT > 0) { // barra de aguante del escudo
        const bw = 18, gx = x - bw / 2, gy = y - 50 - zy;
        ctx.fillStyle = '#120c0a'; ctx.fillRect(gx - 1, gy - 1, bw + 2, 4);
        if (this.guardBrokenT > 0) { ctx.fillStyle = '#6a6a74'; ctx.fillRect(gx, gy, Math.round(bw * (1 - this.guardBrokenT / GUARD_BREAK_CD)), 2); }
        else { const k = this.guard / this.guardMax; ctx.fillStyle = k > 0.5 ? '#ffd23a' : k > 0.25 ? '#ff8a2a' : '#ff3a2a'; ctx.fillRect(gx, gy, Math.round(bw * k), 2); }
      }
      if (this.bubbleHp > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(120,210,255,${0.14 + Math.sin(this.game.time * 6) * 0.04})`;
        ctx.beginPath(); ctx.arc(x, y - 18 - zy, 21, 0, 7); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = 'rgba(200,240,255,0.8)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(x, y - 18 - zy, 21, 0, 7); ctx.stroke();
        ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 10, y - 32 - zy, 3, 2);
      }
      if (this.shieldT > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(255,200,80,${0.12 + Math.sin(this.game.time * 8) * 0.04})`;
        ctx.beginPath(); ctx.ellipse(x, y - 18 - zy, 15, 22, 0, 0, 7); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = 'rgba(255,220,120,0.8)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(x, y - 18 - zy, 15, 22, 0, 0, 7); ctx.stroke();
      }

      if (this.emoteT > 0 && this.emote === 'surprise') OG.PFont.draw(ctx, '!', x + this.facing * 8, y - 48 - zy, '#ffe14a', 2);
      if (this.emoteT > 0 && this.emote === 'success' && Math.random() < 0.25) this.game.fx.burst(x + this.facing * 6, y - 42, 1, ['#ffe14a', '#ffffff'], 20, 0.4);
    }

    drawWeapon(ctx, hx, hy, angle) {
      const w = this.weapon;
      const img = OG.Sprites.weapons[w.sprite];
      if (!img) return;
      ctx.save();
      ctx.translate(Math.round(hx), Math.round(hy));
      ctx.rotate(angle);
      if (Math.cos(angle) < 0) ctx.scale(1, -1);
      ctx.drawImage(img, -img.pivot[0] - Math.round(this.recoil), -img.pivot[1]);
      ctx.restore();
    }
  };
})(OG);
