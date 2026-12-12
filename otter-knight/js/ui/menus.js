'use strict';
// Pantallas de menú (DOM): título, menú principal, personalización, clases,
// inventario, árbol de habilidades, opciones, pausa y fin de partida.
(function (OG) {
  const $ = id => document.getElementById(id);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const look = () => ({ skin: OG.profile.skin, fur: OG.profile.fur, glasses: OG.profile.glasses });
  const canvasOf = (img, w, h, rot = 0) => { const c = document.createElement('canvas'); c.width = w || img.width; c.height = h || img.height; OG.drawFit(c, img, rot); return c; };
  const save = () => OG.saveProfile();

  const ANIMS = [['idle', 'Quieto'], ['run', 'Correr'], ['attack', 'Ataque'], ['success', '¡Éxito!'], ['surprise', 'Sorpresa'], ['hurt', 'Daño'], ['jump', 'Salto'], ['fall', 'Caída']];

  OG.Menus = {
    current: null, backTo: 'menu', previewAnim: 'idle', previewT: 0,

    init() {
      document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { OG.Audio.init(); OG.Audio.play('click'); this.go(b.dataset.go); }));
      document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', () => { OG.Audio.play('click'); this.back(); }));
      document.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => { OG.Audio.play('click'); this.act(b.dataset.act); }));
      $('scr-title').addEventListener('click', () => { OG.Audio.init(); OG.Audio.play('select'); this.show('menu'); });
      window.addEventListener('keydown', e => this.onKey(e));
      this.buildCustomize();
      this.buildOptions();
    },

    onKey(e) {
      if (e.code === 'Escape') {
        if (OG.scene === 'game') { OG.App.pause(); return; }
        if (this.current === 'pause') { OG.App.resume(); return; }
        if (['customize', 'classes', 'inventory', 'skills', 'options'].includes(this.current)) this.back();
      } else if (this.current === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        OG.Audio.init(); this.show('menu');
      } else if (this.current === 'menu' && e.code === 'Enter') this.go('play');
      else if (this.current === 'bless' && /^Digit[123]$/.test(e.code)) this.blessPick(+e.code.slice(5) - 1);
    },

    hideAll() { document.querySelectorAll('.screen').forEach(s => s.classList.remove('on')); this.current = null; },
    show(id) {
      this.hideAll();
      $('scr-' + id).classList.add('on');
      this.current = id;
      OG.MenuScene.showOtter = id !== 'title';
      if (id === 'menu') this.refreshMenu();
      if (id === 'customize') this.refreshCustomize();
      if (id === 'classes') this.buildClasses();
      if (id === 'inventory') this.buildInventory();
      if (id === 'skills') this.buildSkills();
      if (id === 'options') this.refreshOptions();
    },
    go(id) {
      if (id === 'play') { OG.MenuScene.play('success', 0.6); OG.App.startGame(); return; }
      if (id === 'quit') { window.close(); this.toast('Ya puedes cerrar esta ventana. ¡Hasta pronto!'); return; }
      this.backTo = 'menu';
      this.show(id);
    },
    back() { this.show(this.backTo); },
    act(a) {
      if (a === 'resume') OG.App.resume();
      else if (a === 'pause-options') { this.backTo = 'pause'; this.show('options'); }
      else if (a === 'abandon') OG.App.toMenu();
      else if (a === 'retry') OG.App.startGame();
      else if (a === 'to-menu') OG.App.toMenu();
    },
    toast(msg) {
      const t = $('toast');
      t.textContent = msg; t.classList.remove('hidden');
      clearTimeout(this._toast); this._toast = setTimeout(() => t.classList.add('hidden'), 2200);
    },

    // ------------------------------------------------ bendiciones
    showBlessings(list, onPick) {
      this.show('bless');
      const g = OG.game;
      $('bless-sub').textContent = 'Siguiente: ' + OG.FLOORS[g.floorIdx + 1].name + ' · ' + OG.FLOORS[g.floorIdx + 1].title;
      const box = $('bless-cards');
      box.innerHTML = '';
      this.blessPick = i => { if (list[i]) { OG.Audio.play('level'); onPick(list[i]); } };
      list.forEach((b, i) => {
        const card = el('button', 'bless-card');
        card.style.setProperty('--c', b.color);
        const ic = el('div', 'bless-icon'); ic.textContent = b.icon;
        const nm = el('div', 'bless-name'); nm.textContent = b.name;
        const ds = el('div', 'bless-desc'); ds.textContent = b.desc;
        const k = el('div', 'bless-key'); k.textContent = String(i + 1);
        card.append(k, ic, nm, ds);
        card.addEventListener('click', () => this.blessPick(i));
        box.appendChild(card);
      });
    },

    // ------------------------------------------------ menú principal
    refreshMenu() {
      const P = OG.profile, cls = OG.classById(P.classId), skin = OG.skinById(P.skin);
      $('menu-gold').textContent = P.gold;
      $('menu-gems').textContent = P.gems;
      $('menu-hero').innerHTML = '<span class="cls">' + cls.name + '</span> · ' + skin.name;
    },

    // ------------------------------------------------ fin de partida
    showEnd(victory, s) {
      $('end-title').textContent = victory ? '¡Mazmorra completada!' : 'Has caído';
      const t = Math.floor(s.time);
      const rows = [['Piso alcanzado', s.floor], ['Tiempo', Math.floor(t / 60) + 'm ' + (t % 60) + 's'], ['Enemigos derrotados', s.kills], ['Nivel', s.level], ['Oro obtenido', s.gold], ['Gemas obtenidas', s.gems]];
      const box = $('end-stats');
      box.innerHTML = '';
      for (const [k, v] of rows) { box.appendChild(el('span', null)).textContent = k; box.appendChild(el('b', null)).textContent = v; }
      this.show('end');
    },

    // ------------------------------------------------ personalización
    buildCustomize() {
      const anims = $('cust-anims');
      for (const [id, name] of ANIMS) {
        const b = el('button', id === 'idle' ? 'on' : '');
        b.textContent = name;
        b.addEventListener('click', () => {
          this.previewAnim = id; this.previewT = 0;
          anims.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
        });
        anims.appendChild(b);
      }
      document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => {
        document.querySelectorAll('.tab').forEach(x => x.classList.toggle('on', x === t));
        $('tab-skins').classList.toggle('hidden', t.dataset.tab !== 'skins');
        $('tab-colors').classList.toggle('hidden', t.dataset.tab !== 'colors');
      }));
      const swatches = (box, list, key) => {
        for (const p of list) {
          const s = el('button', 'swatch');
          s.style.background = p.c; s.title = p.name; s.dataset.c = p.c;
          s.addEventListener('click', () => { OG.profile[key] = p.c; save(); OG.Audio.play('select'); this.refreshCustomize(); });
          box.appendChild(s);
        }
      };
      swatches($('cust-fur'), OG.FUR_PRESETS, 'fur');
      swatches($('cust-glasses'), OG.GLASSES_PRESETS, 'glasses');
      $('cust-fur-input').addEventListener('input', e => { OG.profile.fur = e.target.value; save(); this.refreshCustomize(true); });
      $('cust-glasses-input').addEventListener('input', e => { OG.profile.glasses = e.target.value; save(); this.refreshCustomize(true); });
      $('cust-reset').addEventListener('click', () => { OG.profile.fur = '#c8642a'; OG.profile.glasses = '#e0281e'; save(); this.refreshCustomize(); });
    },

    refreshCustomize(fromPicker) {
      const P = OG.profile, grid = $('cust-skins');
      grid.innerHTML = '';
      for (const s of OG.SKINS) {
        const card = el('div', 'skin-card' + (s.id === P.skin ? ' on' : ''));
        card.appendChild(canvasOf(OG.Otter.frame({ skin: s.id, fur: P.fur, glasses: P.glasses }, 'idle', 0)));
        card.appendChild(el('span')).textContent = s.name;
        card.title = s.desc;
        card.addEventListener('click', () => { P.skin = s.id; save(); OG.Audio.play('select'); OG.MenuScene.play('success', 0.8); this.refreshCustomize(); });
        grid.appendChild(card);
      }
      const skin = OG.skinById(P.skin);
      $('cust-skin-name').textContent = skin.name + (skin.fur ? ' (pelaje propio)' : '');
      document.querySelectorAll('#cust-fur .swatch').forEach(s => s.classList.toggle('on', s.dataset.c.toLowerCase() === P.fur.toLowerCase()));
      document.querySelectorAll('#cust-glasses .swatch').forEach(s => s.classList.toggle('on', s.dataset.c.toLowerCase() === P.glasses.toLowerCase()));
      if (!fromPicker) { $('cust-fur-input').value = P.fur; $('cust-glasses-input').value = P.glasses; }
    },

    // Llamado cada paso desde main: anima la vista previa
    tick(dt) {
      if (this.current !== 'customize') return;
      this.previewT += dt;
      const c = $('cust-preview'), x = c.getContext('2d');
      const a = OG.Otter.ANIMS[this.previewAnim];
      let t = this.previewT;
      if (!a.loop) t = t % 1.2; // las animaciones de un solo uso se repiten en la vista previa
      x.clearRect(0, 0, c.width, c.height);
      const fr = OG.Otter.frameAt(look(), this.previewAnim, t);
      x.drawImage(fr, 40 - fr.ax, 60 - fr.ay);
    },

    // ------------------------------------------------ clases
    buildClasses() {
      const grid = $('class-grid'), P = OG.profile;
      grid.innerHTML = '';
      const bar = (label, v, col) => '<div class="statrow"><span>' + label + '</span><div class="statbar"><i style="width:' + Math.round(OG.clamp(v, 0, 1) * 100) + '%;background:' + col + '"></i></div></div>';
      for (const c of OG.CLASSES) {
        const card = el('div', 'class-card' + (c.id === P.classId ? ' on' : ''));
        const art = el('div', 'art');
        const [cv, cx] = OG.makeCanvas(48, 46);
        const fr = OG.Otter.frame(look(), 'idle', 0);
        const ox = 20 - fr.ax, oy = 45 - fr.ay;
        cx.drawImage(fr, ox, oy);
        const w = OG.Sprites.weapons[OG.weaponById(c.weapon).sprite];
        cx.save(); cx.translate(ox + fr.hand[0], oy + fr.hand[1]); cx.rotate(-0.6); cx.drawImage(w, -w.pivot[0], -w.pivot[1]); cx.restore();
        art.appendChild(cv);
        card.appendChild(art);
        card.insertAdjacentHTML('beforeend',
          '<div class="cname" style="color:' + c.color + '">' + c.name + '</div>' +
          '<div class="role">' + c.role + '</div>' +
          '<div>' + c.desc + '</div>' +
          bar('Vida', c.hp / 120, '#e8403a') + bar('Maná', c.mp / 140, '#3a8aff') +
          bar('Veloc.', (c.speed - 70) / 40, '#5ad87a') + bar('Crítico', c.crit / 0.3, '#ffb020') +
          '<div>Arma: <b>' + OG.weaponById(c.weapon).name + '</b></div>' +
          '<div class="skill">[Q] ' + c.skill.name + ': ' + c.skill.desc + '</div>' +
          '<div class="skill">[E] ' + c.skill2.name + ': ' + c.skill2.desc + '</div>' +
          '<span class="tag-ok">✓ Desbloqueada</span>');
        card.addEventListener('click', () => {
          P.classId = c.id;
          if (P.equipped.weapon && OG.weaponById(P.equipped.weapon).id === OG.classById(P.classId).weapon) P.equipped.weapon = null;
          save(); OG.Audio.play('select'); this.buildClasses();
        });
        grid.appendChild(card);
      }
    },

    // ------------------------------------------------ inventario
    buildInventory() {
      const P = OG.profile, E = P.equipped, cls = OG.classById(P.classId);
      const itemOf = id => OG.WEAPONS.find(w => w.id === id) || OG.gearById(id);
      const iconOf = it => {
        if (!it) return null;
        if (it.type) return canvasOf(OG.Sprites.weapons[it.sprite], 20, 20, it.sprite.startsWith('bow') ? 0 : -0.7);
        return canvasOf(OG.Sprites.items.gearIcon(it.slot, OG.GEAR_COLORS[it.rarity]), 14, 12);
      };
      const detail = it => {
        const d = $('inv-detail');
        if (!it) { d.innerHTML = '<p class="muted">Pasa el ratón sobre un objeto.</p>'; return; }
        const r = OG.RARITY[it.rarity];
        let html = '<h4 style="color:' + r.color + '">' + it.name + '</h4><div class="muted">' + r.name + ' · ' +
          (it.type ? { melee: 'Cuerpo a cuerpo', ranged: 'Distancia', magic: 'Mágica' }[it.type] : { armor: 'Armadura', helmet: 'Casco', amulet: 'Amuleto' }[it.slot]) + '</div><p>';
        if (it.type) html += 'Daño: <b>' + it.dmg + '</b><br>Cadencia: <b>' + (1 / it.rate).toFixed(1) + '/s</b>' + (it.mana ? '<br>Maná: <b>' + it.mana + '</b>' : '') + '</p><p>' + it.desc;
        else html += Object.entries(it.stats).map(([k, v]) => OG.fmtStat(k, v)).join('<br>');
        d.innerHTML = html + '</p>';
      };
      const slots = [
        ['weapon', 'Arma principal', E.weapon || cls.weapon],
        ['weapon2', 'Arma secundaria', E.weapon2],
        ['armor', 'Armadura', E.armor],
        ['helmet', 'Casco', E.helmet],
        ['amulet', 'Amuleto', E.amulet],
      ];
      const eq = $('inv-equip');
      eq.innerHTML = '';
      for (const [slot, label, id] of slots) {
        const it = id ? itemOf(id) : null;
        const s = el('div', 'eslot');
        const ic = el('div', 'icon');
        const c = iconOf(it); if (c) ic.appendChild(c);
        s.appendChild(ic);
        const txt = el('div');
        txt.innerHTML = '<small>' + label + '</small>';
        txt.appendChild(el('span')).textContent = it ? it.name : '— vacío —';
        if (it) txt.lastChild.style.color = OG.RARITY[it.rarity].color;
        s.appendChild(txt);
        s.addEventListener('mouseenter', () => detail(it));
        s.addEventListener('click', () => {
          if (slot === 'weapon') E.weapon = null; else E[slot] = null;
          save(); OG.Audio.play('click'); this.buildInventory();
        });
        eq.appendChild(s);
      }
      const grid = $('inv-grid');
      grid.innerHTML = '';
      const equippedIds = new Set([E.weapon || cls.weapon, E.weapon2, E.armor, E.helmet, E.amulet]);
      const total = Math.max(24, Math.ceil(P.stash.length / 6) * 6);
      for (let i = 0; i < total; i++) {
        const id = P.stash[i], it = id ? itemOf(id) : null;
        const cell = el('div', 'cell' + (it ? '' : ' empty') + (it && equippedIds.has(id) ? ' eq' : ''));
        if (it) {
          const ic = el('div', 'icon'); ic.appendChild(iconOf(it)); cell.appendChild(ic);
          cell.style.boxShadow = '0 0 0 calc(var(--u) * .75) #120c0a, inset 0 0 0 calc(var(--u) * .6) ' + OG.RARITY[it.rarity].color;
          cell.addEventListener('mouseenter', () => detail(it));
          cell.addEventListener('click', () => {
            if (it.type) {
              if (E.weapon2 === id) E.weapon2 = E.weapon || cls.weapon;
              E.weapon = id === cls.weapon ? null : id;
              if (E.weapon2 === (E.weapon || cls.weapon)) E.weapon2 = null;
            } else E[it.slot] = E[it.slot] === id ? null : id;
            save(); OG.Audio.play('select'); this.buildInventory(); detail(it);
          });
          cell.addEventListener('contextmenu', ev => {
            ev.preventDefault();
            if (!it.type || id === (E.weapon || cls.weapon)) return;
            E.weapon2 = E.weapon2 === id ? null : id;
            save(); OG.Audio.play('select'); this.buildInventory();
          });
        }
        grid.appendChild(cell);
      }
      // Estadísticas totales
      const st = { hp: cls.hp, mp: cls.mp, armor: cls.armor, crit: cls.crit, speed: cls.speed };
      for (const s of ['armor', 'helmet', 'amulet']) { const g = OG.gearById(E[s]); if (g) for (const k in g.stats) st[k] += g.stats[k]; }
      $('inv-stats').innerHTML = '<h3>Estadísticas · ' + cls.name + '</h3>Vida: <b>' + st.hp + '</b><br>Maná: <b>' + st.mp + '</b><br>Armadura: <b>' + st.armor +
        '</b><br>Crítico: <b>' + Math.round(st.crit * 100) + '%</b><br>Velocidad: <b>' + st.speed + '</b><br><span class="muted">Clic der. en un arma = secundaria</span>';
    },

    // ------------------------------------------------ árbol de habilidades (solo interfaz)
    buildSkills() {
      const cls = OG.classById(OG.profile.classId);
      $('skill-head').innerHTML = '<b style="color:' + cls.color + '">' + cls.name + '</b><span class="points">Puntos de talento: 0</span><span class="muted">Árbol en desarrollo: los talentos aún no tienen efecto.</span>';
      const tree = $('skill-tree');
      tree.innerHTML = '';
      const branches = ['Defensa', 'Ofensiva', 'Utilidad'];
      const det = $('skill-detail');
      det.innerHTML = '<b>' + cls.skill.name + '</b> [Q] — ' + cls.skill.desc + ' <span class="muted">(Maná ' + cls.skill.mana + ' · ' + cls.skill.cd + 's)</span><br><b>' + cls.skill2.name + '</b> [E] — ' + cls.skill2.desc + ' <span class="muted">(Maná ' + cls.skill2.mana + ' · ' + cls.skill2.cd + 's)</span><br><b>' + OG.ULT.name + '</b> [R] — ' + OG.ULT.desc;
      cls.tree.forEach((nodes, bi) => {
        const b = el('div', 'branch');
        b.appendChild(el('div', 'branch-name')).textContent = branches[bi];
        nodes.forEach((name, ni) => {
          const base = bi === 1 && ni === 0;
          const n = el('div', 'node' + (base ? ' base' : ''));
          n.appendChild(el('span')).textContent = base ? 'Activa' : ni + 1 + '';
          n.title = name;
          n.addEventListener('click', () => {
            tree.querySelectorAll('.node').forEach(x => x.classList.remove('sel'));
            n.classList.add('sel');
            OG.Audio.play('click');
            det.innerHTML = '<b>' + name + '</b> <span class="muted">· ' + branches[bi] + ' · Rango ' + (base ? '1/1' : '0/3') + '</span><br>' +
              (base ? cls.skill.desc : 'Talento de nivel ' + (ni + 1) + '. Requiere ' + (ni * 2) + ' puntos en la rama. <i class="muted">(Efecto pendiente de implementar)</i>');
          });
          b.appendChild(n);
        });
        tree.appendChild(b);
      });
    },

    // ------------------------------------------------ opciones
    buildOptions() {
      const O = () => OG.profile.options;
      $('opt-vol').addEventListener('input', e => { O().volume = +e.target.value; OG.Audio.setVolume(O().volume); save(); });
      $('opt-vol').addEventListener('change', () => OG.Audio.play('coin'));
      $('opt-shake').addEventListener('change', e => { O().shake = e.target.checked; save(); });
      $('opt-fps').addEventListener('change', e => { O().fps = e.target.checked; save(); $('fps').classList.toggle('hidden', !O().fps); });
      $('opt-full').addEventListener('click', () => {
        if (document.fullscreenElement) document.exitFullscreen();
        else document.documentElement.requestFullscreen().catch(() => this.toast('Pantalla completa no disponible'));
      });
    },
    refreshOptions() {
      const O = OG.profile.options;
      $('opt-vol').value = O.volume; $('opt-shake').checked = O.shake; $('opt-fps').checked = O.fps;
    },
  };
})(OG);
