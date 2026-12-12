'use strict';
// Armas y equipo. Mismo esquema de rareza por colores que el original (blanco/azul/morado/naranja).
(function (OG) {
  OG.RARITY = {
    common: { name: 'Común', color: '#e8e8e8' },
    rare: { name: 'Raro', color: '#4aa8ff' },
    epic: { name: 'Épico', color: '#c86bff' },
    legendary: { name: 'Legendario', color: '#ffa630' },
  };

  // type: melee (hitbox en arco) | ranged (proyectil físico) | magic (proyectil, gasta maná)
  OG.WEAPONS = [
    { id: 'sword_wood', name: 'Espada de madera', type: 'melee', rarity: 'common', dmg: 10, rate: 0.36, range: 28, arc: 2.0, knock: 150, sprite: 'sword_wood', desc: 'Tajo en arco. Destruye balas enemigas.' },
    { id: 'sword_iron', name: 'Espada de hierro', type: 'melee', rarity: 'rare', dmg: 16, rate: 0.38, range: 31, arc: 2.1, knock: 170, sprite: 'sword_iron', desc: 'Más alcance y daño que la de madera.' },
    { id: 'sword_flame', element: 'fuego', name: 'Hoja Ígnea', type: 'melee', rarity: 'legendary', dmg: 22, rate: 0.33, range: 34, arc: 2.3, knock: 190, sprite: 'sword_flame', burn: true, desc: 'Cada tajo quema al enemigo.' },
    { id: 'daggers', name: 'Dagas gemelas', type: 'melee', rarity: 'common', dmg: 7, rate: 0.2, range: 23, arc: 1.5, knock: 60, sprite: 'daggers', critBonus: 0.15, desc: 'Muy rápidas, +15% crítico.' },
    { id: 'hammer', name: 'Martillo de roble', type: 'melee', rarity: 'rare', dmg: 28, rate: 0.72, range: 31, arc: 2.6, knock: 320, sprite: 'hammer', shake: 3, desc: 'Lento pero demoledor.' },
    { id: 'lance', name: 'Lanza del río', type: 'melee', rarity: 'rare', dmg: 15, rate: 0.42, range: 46, arc: 0.55, knock: 130, sprite: 'lance', thrust: true, desc: 'Estocada de largo alcance.' },
    { id: 'greatsword', element: 'planta', name: 'Mandoble de roble', type: 'melee', rarity: 'epic', dmg: 30, rate: 0.68, range: 40, arc: 2.7, knock: 280, sprite: 'greatsword', shake: 2, desc: 'Tajo enorme que barre todo.' },
    { id: 'bow', name: 'Arco corto', type: 'ranged', rarity: 'common', dmg: 9, rate: 0.32, proj: 'arrow', speed: 340, spread: 0.04, sprite: 'bow', desc: 'Flechas rápidas y precisas.' },
    { id: 'crossbow', name: 'Ballesta pesada', type: 'ranged', rarity: 'rare', dmg: 18, rate: 0.6, proj: 'bolt', speed: 430, pierce: 2, sprite: 'crossbow', desc: 'Los virotes atraviesan 2 enemigos.' },
    { id: 'bow_tri', name: 'Arco trino', type: 'ranged', rarity: 'epic', dmg: 8, rate: 0.42, proj: 'arrow', speed: 340, spread: 0.18, count: 3, sprite: 'bow_epic', desc: 'Dispara 3 flechas en abanico.' },
    { id: 'knives', name: 'Cuchillos arrojadizos', type: 'ranged', rarity: 'common', dmg: 7, rate: 0.24, proj: 'knife', speed: 340, count: 2, spread: 0.12, pierce: 1, sprite: 'knives', desc: 'Lanza 2 cuchillos que atraviesan.' },
    { id: 'blunderbuss', name: 'Trabuco pirata', type: 'ranged', rarity: 'rare', dmg: 6, rate: 0.62, proj: 'pellet', speed: 330, count: 6, spread: 0.11, life: 0.45, sprite: 'blunderbuss', desc: 'Escopetazo de 6 perdigones a corta distancia.' },
    { id: 'bow_long', element: 'planta', name: 'Arco largo élfico', type: 'ranged', rarity: 'epic', dmg: 22, rate: 0.66, proj: 'arrow', speed: 520, pierce: 3, sprite: 'bow_long', desc: 'Flechas veloces que atraviesan 3 enemigos.' },
    { id: 'staff_fire', element: 'fuego', name: 'Bastón de fuego', type: 'magic', rarity: 'common', dmg: 13, rate: 0.4, mana: 2, proj: 'fireball', speed: 220, splash: 22, sprite: 'staff_fire', desc: 'Bolas de fuego con daño en área.' },
    { id: 'staff_ice', element: 'agua', name: 'Bastón de escarcha', type: 'magic', rarity: 'rare', dmg: 10, rate: 0.3, mana: 2, proj: 'icebolt', speed: 260, slow: 1.2, sprite: 'staff_ice', desc: 'Ralentiza a los enemigos.' },
    { id: 'staff_thunder', name: 'Vara del trueno', type: 'magic', rarity: 'epic', dmg: 14, rate: 0.45, mana: 3, chain: true, sprite: 'staff_thunder', desc: 'Rayo que salta entre 3 enemigos.' },
    { id: 'tome_fire', element: 'fuego', name: 'Grimorio ígneo', type: 'magic', rarity: 'rare', dmg: 9, rate: 0.55, mana: 3, proj: 'fireball', speed: 210, count: 3, spread: 0.26, splash: 18, burn: true, sprite: 'tome_fire', desc: '3 bolas de fuego que queman.' },
    { id: 'staff_storm', name: 'Cetro tormenta', type: 'magic', rarity: 'epic', dmg: 6, rate: 0.11, mana: 1, proj: 'spark', speed: 300, spread: 0.14, sprite: 'staff_storm', desc: 'Lluvia continua de chispas.' },
  ];
  OG.weaponById = id => OG.WEAPONS.find(w => w.id === id) || OG.WEAPONS[0];
  OG.makeWeapon = id => Object.assign({ cd: 0 }, OG.weaponById(id));

  // Equipo: suma estadísticas al personaje (hp, mp, armor, crit, speed)
  OG.GEAR = [
    { id: 'leather', slot: 'armor', name: 'Chaleco de cuero', rarity: 'common', stats: { armor: 1, hp: 10 } },
    { id: 'chain', slot: 'armor', name: 'Cota de malla', rarity: 'rare', stats: { armor: 3, hp: 15 } },
    { id: 'mythril', slot: 'armor', name: 'Coraza de mitril', rarity: 'epic', stats: { armor: 5, hp: 25 } },
    { id: 'cloak', slot: 'armor', name: 'Capa del bosque', rarity: 'rare', stats: { armor: 1, hp: 5, speed: 8 } },
    { id: 'helm_iron', slot: 'helmet', name: 'Yelmo de hierro', rarity: 'common', stats: { armor: 1, hp: 5 } },
    { id: 'hood', slot: 'helmet', name: 'Capucha de explorador', rarity: 'rare', stats: { crit: 0.05, speed: 4 } },
    { id: 'wizard_cap', slot: 'helmet', name: 'Gorro arcano', rarity: 'rare', stats: { mp: 30 } },
    { id: 'amulet_life', slot: 'amulet', name: 'Amuleto de vida', rarity: 'rare', stats: { hp: 20 } },
    { id: 'amulet_mana', slot: 'amulet', name: 'Amuleto de maná', rarity: 'common', stats: { mp: 25 } },
    { id: 'amulet_fang', slot: 'amulet', name: 'Colmillo de jabalí', rarity: 'epic', stats: { crit: 0.08, armor: 1 } },
  ];
  OG.gearById = id => OG.GEAR.find(g => g.id === id);
  OG.GEAR_COLORS = { common: '#a8a8b4', rare: '#4a8ad8', epic: '#a85ad8', legendary: '#e8902a' };

  OG.STAT_NAMES = { hp: 'Vida', mp: 'Maná', armor: 'Armadura', crit: 'Crítico', speed: 'Velocidad' };
  OG.fmtStat = (k, v) => (k === 'crit' ? '+' + Math.round(v * 100) + '%' : '+' + v) + ' ' + OG.STAT_NAMES[k];
})(OG);
