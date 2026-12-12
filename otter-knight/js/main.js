'use strict';
// Arranque y orquestación de escenas: title -> menu -> game <-> paused -> ended.
(function (OG) {
  const KEY = 'otterknight.profile.v1';
  const DEFAULT = () => ({
    classId: 'knight', skin: 'classic', fur: '#c8642a', glasses: '#e0281e',
    gold: 0, gems: 0,
    equipped: { weapon: null, weapon2: null, armor: 'leather', helmet: null, amulet: null },
    stash: OG.WEAPONS.filter(w => w.rarity !== 'legendary').map(w => w.id).concat(OG.GEAR.map(g => g.id)),
    options: { volume: 0.5, shake: true, fps: false },
  });
  const saved = OG.store.load(KEY, {});
  const def = DEFAULT();
  OG.profile = Object.assign(def, saved, {
    equipped: Object.assign(def.equipped, saved.equipped || {}),
    options: Object.assign(def.options, saved.options || {}),
  });
  // armas añadidas en versiones nuevas: se agregan al alijo de perfiles antiguos
  for (const id of def.stash) if (!OG.profile.stash.includes(id)) OG.profile.stash.push(id);
  OG.saveProfile = () => OG.store.save(KEY, OG.profile);

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const stage = document.getElementById('stage');
  const fpsEl = document.getElementById('fps');

  function resize() {
    const s = Math.min(window.innerWidth / OG.W, window.innerHeight / OG.H);
    const w = Math.floor(OG.W * s), h = Math.floor(OG.H * s);
    stage.style.width = w + 'px';
    stage.style.height = h + 'px';
    document.documentElement.style.setProperty('--u', (h / OG.H) + 'px');
  }

  OG.App = {
    startGame() {
      OG.Audio.init();
      OG.game = new OG.Game(OG.profile, { onEnd: (v, s) => this.onEnd(v, s), onBlessing: (g, next) => this.blessing(g, next) });
      OG.scene = 'game';
      OG.Menus.hideAll();
      OG.HUD.setup(OG.game);
      OG.HUD.show(true);
      document.body.classList.add('playing');
      OG.Input.reset();
    },
    // Pausa la partida y muestra 3 bendiciones; al elegir, continúa al siguiente piso
    blessing(g, next) {
      OG.scene = 'bless';
      document.body.classList.remove('playing');
      OG.Menus.showBlessings(OG.rollBlessings(g.player), b => {
        OG.applyBlessing(g.player, b);
        OG.Menus.hideAll();
        OG.scene = 'game';
        document.body.classList.add('playing');
        OG.Input.reset();
        next();
        g.fx.text(g.player.x, g.player.y - 50, b.name, b.color, 1, 2);
      });
    },
    pause() {
      if (OG.scene !== 'game' || !OG.game || OG.game.ended) return;
      OG.scene = 'paused';
      OG.Menus.show('pause');
      document.body.classList.remove('playing');
    },
    resume() {
      OG.scene = 'game';
      OG.Menus.hideAll();
      document.body.classList.add('playing');
      OG.Input.reset();
    },
    onEnd(victory, stats) {
      OG.profile.gold += stats.gold;
      OG.profile.gems += stats.gems;
      OG.saveProfile();
      OG.scene = 'ended';
      OG.HUD.show(false);
      document.body.classList.remove('playing');
      setTimeout(() => { if (OG.scene === 'ended') OG.Menus.showEnd(victory, stats); }, victory ? 0 : 200);
    },
    toMenu() {
      OG.game = null;
      OG.scene = 'menu';
      OG.HUD.show(false);
      document.body.classList.remove('playing');
      OG.Menus.show('menu');
    },
  };

  function update(dt) {
    if (OG.scene === 'game' && OG.game) {
      OG.game.update(dt);
      OG.HUD.update(OG.game);
    } else if (!OG.game || OG.scene === 'menu' || OG.scene === 'title') {
      OG.MenuScene.update(dt);
      OG.Menus.tick(dt);
    } else {
      OG.Menus.tick(dt);
    }
  }

  function render() {
    if (OG.game && (OG.scene === 'game' || OG.scene === 'paused' || OG.scene === 'ended' || OG.scene === 'bless')) OG.game.render(ctx);
    else OG.MenuScene.render(ctx);
    if (OG.profile.options.fps) fpsEl.textContent = OG.Loop.fps + ' FPS';
  }

  // ---- Boot ----
  OG.Sprites.init();
  OG.Input.init(canvas);
  OG.Audio.setVolume(OG.profile.options.volume);
  OG.HUD.init();
  OG.MenuScene.init();
  OG.Menus.init();
  fpsEl.classList.toggle('hidden', !OG.profile.options.fps);
  resize();
  window.addEventListener('resize', resize);
  OG.scene = 'title';
  OG.Menus.show('title');
  OG.Loop.start(update, render);
})(OG);
