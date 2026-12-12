'use strict';
// Bendiciones: poderes roguelite que se eligen (1 de 3) al cruzar cada portal.
(function (OG) {
  OG.BLESSINGS = [
    { id: 'fuerza', name: 'Garra feroz', icon: '⚔', color: '#ff6a4a', desc: '+20% de daño con todo.', apply: p => { p.dmgMul += 0.2; } },
    { id: 'cadencia', name: 'Reflejos de río', icon: '≫', color: '#ffd23a', desc: 'Atacas un 15% más rápido.', apply: p => { p.rateMul *= 0.85; } },
    { id: 'vida', name: 'Corazón de roble', icon: '♥', color: '#ff5a6a', desc: '+25 de vida máxima y curación completa.', apply: p => { p.maxHp += 25; p.hp = p.maxHp; } },
    { id: 'piel', name: 'Pelaje de piedra', icon: '◆', color: '#a8b4c0', desc: '+2 de armadura.', apply: p => { p.armor += 2; } },
    { id: 'critico', name: 'Ojo de halcón', icon: '✦', color: '#ffb020', desc: '+10% de probabilidad de crítico.', apply: p => { p.crit += 0.1; } },
    { id: 'vampiro', name: 'Festín del río', icon: '✚', color: '#5aff7a', desc: 'Cada enemigo derrotado te cura 2 de vida.', apply: p => { p.lifeOnKill += 2; } },
    { id: 'veloz', name: 'Patas veloces', icon: '»', color: '#7ae8ff', desc: '+12 de velocidad de movimiento.', apply: p => { p.speed += 12; } },
    { id: 'mana', name: 'Mente arcana', icon: '❖', color: '#5a9aff', desc: '+40 de maná máximo.', apply: p => { p.maxMp += 40; p.mp = p.maxMp; } },
    { id: 'igneo', name: 'Rastro ígneo', icon: '☀', color: '#ff8a2a', unique: true, desc: 'Tu esquiva explota en llamas al aterrizar.', apply: p => { p.dodgeBlast = true; } },
    { id: 'multi', name: 'Disparo doble', icon: '⇉', color: '#c8f07a', desc: 'Las armas a distancia lanzan +1 proyectil.', apply: p => { p.extraProj += 1; } },
    { id: 'espinas', name: 'Púas de erizo', icon: '✷', color: '#d8a060', desc: 'Quien te toque recibe 12 de daño.', apply: p => { p.thorns += 12; } },
    { id: 'pociones', name: 'Botiquín', icon: '⚗', color: '#ff7a8a', desc: '+2 pociones.', apply: p => { p.potions += 2; } },
    { id: 'iman', name: 'Bolsillo dorado', icon: '◎', color: '#ffd23a', desc: '+50% de oro y el imán de botín llega más lejos.', apply: p => { p.goldMul += 0.5; p.magnet += 0.6; } },
  ];

  OG.rollBlessings = (player, n = 3) => {
    const pool = OG.BLESSINGS.filter(b => !(b.unique && player.blessings.includes(b.id)));
    const out = [];
    while (out.length < n && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    return out;
  };
  OG.applyBlessing = (player, b) => {
    b.apply(player);
    player.blessings.push(b.id);
  };
})(OG);
