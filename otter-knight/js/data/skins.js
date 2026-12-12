'use strict';
// 10 trajes para la nutria. Cada traje son capas de pixel art ancladas a la cabeza
// o al torso (se mueven con la animación) y, opcionalmente, una paleta de pelaje propia.
(function (OG) {
  OG.SKINS = [
    { id: 'classic', name: 'Clásica', desc: 'La nutria original con sus gafas de sol.', overlays: [] },
    {
      id: 'knight', name: 'Caballero', desc: 'Yelmo de acero con penacho rojo.',
      overlays: [{
        on: 'head', at: [0, -3], pal: { r: '#d8302a', m: '#9aa4b0', l: '#e4ecf4' },
        rows: ['...rr......', '..rrmmmm...', '.mmmmmmmmm.', 'mmlmmmmmmmm', 'mmmmmmmmmmm'],
      }, {
        on: 'torso', at: [0, 1], layer: 'torso', pal: { m: '#9aa4b0', l: '#e4ecf4' },
        rows: ['mmmm.', 'mlmm.', 'mmm..'],
      }],
    },
    {
      id: 'pirate', name: 'Pirata', desc: 'Pañuelo rojo de corsario del río.',
      overlays: [{
        on: 'head', at: [-2, -1], pal: { r: '#c62828', w: '#f4f4f4' },
        rows: ['....rrrrrrr..', '...rrwrrrwrrr', 'rr.rrrrrrrrrr', '.r...........'],
      }],
    },
    {
      id: 'wizard', name: 'Hechicera', desc: 'Sombrero puntiagudo cubierto de estrellas.',
      overlays: [{
        on: 'head', at: [-1, -6], pal: { u: '#3b4fc4', y: '#ffd23a' },
        rows: ['...uu........', '....uuu......', '.....uuuu....', '....uuyuuu...', '...uuuuuuuu..', '..uuuuuuuuyu.', 'uuuuuuuuuuuuu', '.uuuuuuuuuuu.'],
      }],
    },
    {
      id: 'ninja', name: 'Ninja', desc: 'Capucha y máscara de las sombras.',
      overlays: [{
        on: 'head', at: [-2, -1], pal: { k: '#2a2a3a', r: '#d03030' },
        rows: ['...kkkkkkkk..', '..kkkkkkkkkk.', 'kkrrrrrrrrrrr', '.k...........'],
      }, {
        on: 'head', at: [0, 9], pal: { k: '#2a2a3a' },
        rows: ['kkkkkkkkkkk', '.kkkkkkkkk.'],
      }],
    },
    {
      id: 'viking', name: 'Vikinga', desc: 'Casco con cuernos de las tierras del norte.',
      overlays: [{
        on: 'head', at: [-1, -4], pal: { h: '#f0e6c8', m: '#8a6a3a', l: '#c8a060' },
        rows: ['h...........h', 'hh.........hh', '.hhmmmmmmmhh.', '..mmmmmmmmm..', '.mmlmmmmmmmm.', '.mmmmmmmmmmm.'],
      }],
    },
    {
      id: 'royal', name: 'Realeza', desc: 'Corona de oro y capa carmesí.',
      overlays: [{
        on: 'head', at: [2, -4], pal: { y: '#ffd23a', r: '#e0283a', e: '#3a8aff' },
        rows: ['y.y.y.y', 'yyyyyyy', 'yryyyey', 'yyyyyyy'],
      }, {
        on: 'torso', at: [-3, 0], layer: 'back', pal: { r: '#b01e3a' },
        rows: ['rrrr.', 'rrrrr', 'rrrrr', 'rrrrr', 'rrrrr', 'rrrrr', 'rrrrr', 'rrrrr', 'rrrrr', '.rrrr', '..rr.'],
      }, {
        on: 'torso', at: [0, 0], layer: 'torso', pal: { w: '#f4f4f4', k: '#2a2a2a' },
        rows: ['wwwwwww..', '.wkwwkw..'],
      }],
    },
    {
      id: 'chef', name: 'Chef', desc: 'Gorro de cocinera de mariscos.',
      overlays: [{
        on: 'head', at: [1, -6], pal: { w: '#ffffff', g: '#d8d8e0' },
        rows: ['.wwwww...', 'wwwwwwww.', 'wwwwwwwww', '.wwwwwww.', '.wwwwwww.', '.ggggggg.', '.ggggggg.'],
      }],
    },
    {
      id: 'arctic', name: 'Ártica', desc: 'Pelaje blanco de nutria polar y bufanda.',
      fur: '#e8eef4', cream: '#ffffff',
      overlays: [{
        on: 'torso', at: [-1, 0], layer: 'torso', pal: { t: '#2ab5a5' },
        rows: ['tttttttttt', '.tttttttt.', 'tt........', 'tt........', '.t........'],
      }],
    },
    {
      id: 'otter', name: 'Otter Systems', desc: 'Gorra oficial naranja de la marca.',
      overlays: [{
        on: 'head', at: [0, -3], pal: { a: '#E8752A', w: '#ffffff', d: '#b8561a' },
        rows: ['..aaaaaa......', '.aaaawwaaa....', 'aaaaaaaaaaaaa.', 'ddddddddddddaa'],
      }],
    },
  ];
  OG.skinById = id => OG.SKINS.find(s => s.id === id) || OG.SKINS[0];

  OG.FUR_PRESETS = [
    { name: 'Clásico', c: '#c8642a' }, { name: 'Chocolate', c: '#7a4426' }, { name: 'Canela', c: '#d8894a' },
    { name: 'Gris río', c: '#8a8e96' }, { name: 'Medianoche', c: '#3e3646' }, { name: 'Dorado', c: '#e0a83a' },
    { name: 'Coral', c: '#e07a6a' }, { name: 'Menta', c: '#5ab89a' },
  ];
  OG.GLASSES_PRESETS = [
    { name: 'Rojo', c: '#e0281e' }, { name: 'Azul', c: '#2a6ae0' }, { name: 'Verde', c: '#2ab84a' },
    { name: 'Dorado', c: '#ffc830' }, { name: 'Negro', c: '#3a3a3a' }, { name: 'Rosa', c: '#ff5ab4' },
    { name: 'Blanco', c: '#f0f0f0' }, { name: 'Naranja Otter', c: '#E8752A' },
  ];
})(OG);
