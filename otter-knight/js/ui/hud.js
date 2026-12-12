'use strict';
// HUD en DOM superpuesto al canvas (nítido a cualquier resolución de PC), con la
// distribución del original adaptada a PC:
//   arriba-izq: retrato + HP/MP + nivel · arriba-der: oro, minimapa redondo, gemas, misión
//   abajo-centro: barra Q E R | 1 2 3 | Espacio
// Solo se escribe en el DOM cuando un valor cambia (evita relayouts cada frame).
(function (OG) {
  const $ = id => document.getElementById(id);
  const setText = (el, v) => { if (el._v !== v) { el._v = v; el.textContent = v; } };
  const setStyle = (el, prop, v) => { const k = '_s' + prop; if (el[k] !== v) { el[k] = v; el.style.setProperty(prop, v); } };

  function drawFit(canvas, img, rot = 0) {
    const x = canvas.getContext('2d');
    x.imageSmoothingEnabled = false;
    x.clearRect(0, 0, canvas.width, canvas.height);
    if (!img) return;
    x.save();
    x.translate(canvas.width / 2, canvas.height / 2);
    x.rotate(rot);
    const s = Math.min(1, Math.min(canvas.width / img.width, canvas.height / img.height));
    x.drawImage(img, -img.width * s / 2, -img.height * s / 2, img.width * s, img.height * s);
    x.restore();
  }
  OG.drawFit = drawFit;

  OG.HUD = {
    init() {
      this.root = $('hud');
      this.face = $('hud-face'); this.lvl = $('hud-lvl'); this.name = $('hud-name');
      this.hp = $('hud-hp'); this.hpT = $('hud-hp-t'); this.mp = $('hud-mp'); this.mpT = $('hud-mp-t');
      this.exp = $('hud-exp');
      this.buffs = $('hud-buffs'); this.floor = $('hud-floor');
      this.bossBox = $('hud-boss'); this.bossName = $('hud-boss-name'); this.bossHp = $('hud-boss-hp');
      this.mapBox = $('hud-map'); this.map = $('hud-minimap');
      this.gold = $('hud-gold'); this.gems = $('hud-gems'); this.timeEl = $('hud-time');
      this.quest = $('hud-quest'); this.wname = $('hud-wname');
      this.skills = $('hud-skills');
      this.hint = $('hud-hint');
      const coin = OG.Sprites.items.coin.toDataURL(), gem = OG.Sprites.items.gem.toDataURL();
      $('ico-coin').src = coin; $('ico-gem').src = gem;
      document.querySelectorAll('[data-ico]').forEach(i => { i.src = i.dataset.ico === 'gem' ? gem : coin; });
      this.mapBig = false;
      this.frame = 0;
    },

    show(on) { this.root.classList.toggle('hidden', !on); },

    slot(key, icon, opts = {}) {
      const d = document.createElement('div');
      d.className = 'sk' + (opts.cls ? ' ' + opts.cls : '');
      const c = document.createElement('canvas'); c.width = 22; c.height = 22;
      drawFit(c, icon, opts.rot || 0);
      d.appendChild(c);
      const cd = document.createElement('div'); cd.className = 'cd'; d.appendChild(cd);
      const cdn = document.createElement('span'); cdn.className = 'cdn'; d.appendChild(cdn);
      const k = document.createElement('span'); k.className = 'key'; k.textContent = key; d.appendChild(k);
      let cnt = null;
      if (opts.count) { cnt = document.createElement('span'); cnt.className = 'cnt'; d.appendChild(cnt); }
      if (opts.title) d.title = opts.title;
      this.skills.appendChild(d);
      return { el: d, cd, cdn, canvas: c, cnt };
    },
    sep() { const s = document.createElement('div'); s.className = 'sk-sep'; this.skills.appendChild(s); },

    // Se llama al empezar una partida
    setup(game) {
      const p = game.player, I = OG.Sprites.icons;
      drawFit(this.face, OG.Otter.portrait(p.look));
      setText(this.name, 'Nutria ' + p.cls.name);
      this.lastW = null; this.lastBuffs = null;
      this.skills.innerHTML = '';
      this.sk = {
        skill: this.slot('Q', I[p.cls.skill.id], { cls: 'skill', title: p.cls.skill.name }),
        skill2: this.slot('E', I[p.cls.skill2.id], { cls: 'skill', title: p.cls.skill2.name }),
        ult: this.slot('R', I.ult, { cls: 'skill ult', title: OG.ULT.name }),
      };
      this.sep();
      this.sk.powers = OG.POWERS.map(pw => this.slot(pw.key, I[pw.id], { cls: 'skill power', title: pw.name + ' (' + pw.mana + ' MP): ' + pw.desc }));
      this.sep();
      this.sk.potion = this.slot('C', OG.Sprites.items.potion, { cls: 'item', count: true, title: 'Poción' });
      this.sk.w0 = this.slot('Rueda', null, { cls: 'wpn' });
      this.sk.w1 = this.slot('X', null, { cls: 'wpn' });
      this.sep();
      this.sk.block = this.slot('Shift', I.block, { cls: 'block', title: 'Escudo: mantén Shift para bloquear de frente. Púlsalo justo al recibir una bala para devolverla.' });
      this.sk.dodge = this.slot('Espacio', I.dodge, { cls: 'dodge', title: 'Esquivar' });
      this.hint.classList.remove('fade');
      clearTimeout(this.hintTimer);
      this.hintTimer = setTimeout(() => this.hint.classList.add('fade'), 15000);
    },

    toggleMap() {
      this.mapBig = !this.mapBig;
      this.mapBox.classList.toggle('big', this.mapBig);
      this.map.width = this.map.height = this.mapBig ? 300 : 120;
    },

    questText(g) {
      const d = g.dungeon;
      const combat = d.rooms.filter(r => r.type === 'combat');
      const done = combat.filter(r => r.state === 'cleared').length;
      if (g.boss && !g.boss.dead) return 'Derrota a ' + g.boss.def.name;
      if (g.activeRoom) return '¡Sobrevive a las oleadas! (' + g.activeRoom.waveIdx + '/' + g.activeRoom.waves + ')';
      const bossRoom = d.rooms.find(r => r.type === 'boss');
      if (bossRoom && bossRoom.state !== 'cleared') return done < combat.length ? 'Explora ' + g.cfg.title + ' (' + done + '/' + combat.length + ')' : 'Encuentra la guarida del jefe';
      if (g.props.some(o => o instanceof OG.Portal) && done >= combat.length) return 'Entra en el portal';
      return 'Explora ' + g.cfg.title + ' (' + done + '/' + combat.length + ')';
    },

    update(game) {
      const p = game.player;
      this.frame++;
      if (OG.Input.hit('Tab')) this.toggleMap();

      const hp = p.hp / p.maxHp, mp = p.mp / p.maxMp;
      setText(this.lvl, 'LV. ' + p.level);
      setStyle(this.hp, 'width', (hp * 100).toFixed(1) + '%');
      setStyle(this.mp, 'width', (mp * 100).toFixed(1) + '%');
      setStyle(this.exp, 'width', (p.exp / p.expNext * 100).toFixed(1) + '%');
      setText(this.hpT, Math.ceil(p.hp) + '/' + p.maxHp);
      setText(this.mpT, Math.floor(p.mp) + '/' + p.maxMp);
      this.root.classList.toggle('lowhp', hp < 0.3 && p.state !== 'dead');
      setText(this.floor, game.cfg.name + ' · ' + game.cfg.title);
      setText(this.gold, String(Math.floor(p.gold)));
      setText(this.gems, String(p.gems));
      const t = Math.floor(game.runTime);
      setText(this.timeEl, String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'));
      if (this.frame % 10 === 0) setText(this.quest, this.questText(game));

      // bendiciones activas
      const bk = p.blessings.join(',') + (p.slowT > 0 ? '|slow' : '') + (p.shieldT > 0 ? '|shield' : '') + (p.bubbleHp > 0 ? '|bubble' : '');
      if (bk !== this.lastBuffs) {
        this.lastBuffs = bk;
        this.buffs.innerHTML = '';
        const chip = (icon, color, title) => { const s = document.createElement('span'); s.className = 'buff'; s.textContent = icon; s.style.color = color; s.title = title; this.buffs.appendChild(s); };
        const counts = {};
        p.blessings.forEach(id => { counts[id] = (counts[id] || 0) + 1; });
        for (const id in counts) { const b = OG.BLESSINGS.find(x => x.id === id); chip(b.icon + (counts[id] > 1 ? counts[id] : ''), b.color, b.name + ': ' + b.desc); }
        if (p.slowT > 0) chip('❄', '#8ad8ff', 'Ralentizado');
        if (p.shieldT > 0) chip('⛨', '#ffd23a', 'Escudo');
        if (p.bubbleHp > 0) chip('◯', '#9ae8ff', 'Burbuja protectora');
      }

      const b = game.boss;
      this.bossBox.classList.toggle('hidden', !(b && !b.dead && b.state !== 'spawn'));
      if (b) { setText(this.bossName, b.def.name.toUpperCase()); setStyle(this.bossHp, 'width', Math.max(0, b.hp / b.maxHp * 100).toFixed(1) + '%'); }

      // Armas en las ranuras 1 y 2
      const wKey = p.wi + '|' + p.weapons.map(w => w && w.id).join(',');
      if (wKey !== this.lastW) {
        this.lastW = wKey;
        [0, 1].forEach(i => {
          const w = p.weapons[i], s = this.sk['w' + i];
          drawFit(s.canvas, w ? OG.Sprites.weapons[w.sprite] : null, w && w.sprite.startsWith('bow') ? 0 : -0.7);
          s.el.classList.toggle('on', i === p.wi);
          s.el.classList.toggle('empty', !w);
          s.el.style.setProperty('--rc', w ? OG.RARITY[w.rarity].color : '#5a4030');
          s.el.title = w ? w.name : 'Vacío';
        });
        const cur = p.weapon;
        this.wname.textContent = cur.name + '  ·  Daño ' + cur.dmg + (cur.mana ? '  ·  Maná ' + cur.mana : '');
        this.wname.style.color = OG.RARITY[cur.rarity].color;
      }

      // Enfriamientos (porcentaje restante en sentido horario)
      const cd = (slot, remain, total, nomana) => {
        const pct = total > 0 ? OG.clamp(remain / total * 100, 0, 100) : 0;
        setStyle(slot.cd, '--p', pct.toFixed(0));
        setText(slot.cdn, remain > 0.05 && total > 1 ? Math.ceil(remain).toString() : '');
        slot.el.classList.toggle('nomana', !!nomana);
        slot.el.classList.toggle('ready', remain <= 0 && !nomana);
      };
      const w = p.weapon;
      cd(this.sk['w' + p.wi], Math.max(0, w.cd), w.rate, w.mana && p.mp < w.mana);
      cd(this.sk.skill, p.skillCd, p.cls.skill.cd, p.mp < p.cls.skill.mana);
      cd(this.sk.skill2, p.skill2Cd, p.cls.skill2.cd, p.mp < p.cls.skill2.mana);
      cd(this.sk.ult, p.ultCd, OG.ULT.cd, p.mp < OG.ULT.mana);
      cd(this.sk.dodge, p.dodgeCd, 0.55);
      if (p.guardBrokenT > 0) cd(this.sk.block, p.guardBrokenT, 3.5, true);
      else cd(this.sk.block, 1 - p.guard / p.guardMax, 1, false);
      this.sk.block.el.classList.toggle('active', p.blocking);
      OG.POWERS.forEach((pw, i) => cd(this.sk.powers[i], Math.max(0, p.powerCd[i]), pw.cd, p.mp < pw.mana));
      cd(this.sk.potion, 0, 0, p.potions <= 0);
      setText(this.sk.potion.cnt, String(p.potions));

      if (this.frame % 4 === 0) this.drawMinimap(game);
    },

    drawMinimap(g) {
      const c = this.map, x = c.getContext('2d'), W = c.width;
      const d = g.dungeon, p = g.player;
      x.clearRect(0, 0, W, W);
      const s = this.mapBig ? W / d.w : 1.25;
      const ox = this.mapBig ? 0 : W / 2 - (p.x / 16) * s;
      const oy = this.mapBig ? 0 : W / 2 - (p.y / 16) * s;
      const R = (tx, ty, tw, th, col) => { x.fillStyle = col; x.fillRect(Math.round(ox + tx * s), Math.round(oy + ty * s), Math.max(1, Math.round(tw * s)), Math.max(1, Math.round(th * s))); };
      for (const [a, b] of d.links) {
        if (!(a.seen && b.seen) || !(a.visited || b.visited)) continue;
        if (a.gy === b.gy) R(Math.min(a.cx, b.cx), a.cy - 1, Math.abs(a.cx - b.cx), 3, '#7a6a52');
        else R(a.cx - 1, Math.min(a.cy, b.cy), 3, Math.abs(a.cy - b.cy), '#7a6a52');
      }
      const icon = { chest: '#4aa8ff', portal: '#c88aff', boss: '#ff4a3a', start: '#5aff7a' };
      for (const r of d.rooms) {
        if (!r.seen) continue;
        const cur = r === g.currentRoom;
        if (cur) R(r.x0 - 2, r.y0 - 2, r.iw + 4, r.ih + 4, '#ffffff');
        R(r.x0 - 1, r.y0 - 1, r.iw + 2, r.ih + 2, r.visited ? (r.state === 'active' ? '#c86a4a' : '#d8c8a8') : '#5a4e40');
        if (icon[r.type]) R(r.cx - 2, r.cy - 2, 5, 5, icon[r.type]);
      }
      x.fillStyle = '#ff3a2a';
      for (const e of g.enemies) if (!e.dead) x.fillRect(Math.round(ox + e.x / 16 * s) - 1, Math.round(oy + e.y / 16 * s) - 1, 2, 2);
      const px = Math.round(ox + p.x / 16 * s), py = Math.round(oy + p.y / 16 * s);
      x.fillStyle = '#120c0a'; x.fillRect(px - 2, py - 2, 5, 5);
      x.fillStyle = Math.floor(g.time * 4) % 2 ? '#ffffff' : '#ffd23a'; x.fillRect(px - 1, py - 1, 3, 3);
    },
  };
})(OG);
