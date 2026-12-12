'use strict';
// Zonas (inspiradas en las regiones del original: Estepas del Sur, Marismas de Juncos,
// Bosque de la Tranquilidad), cada una con paleta, enemigos y jefe propios.
(function (OG) {
  OG.THEMES = {
    steppes: {
      grass: ['#35692c', '#3f7a33', '#4a8a3a', '#57983f', '#64a548'],
      dirt: ['#6e4f33', '#7d5c3c', '#8b6a45', '#9a7a52'],
      void: ['#0a120c', '#0d1710', '#101c13'],
      hedge: { base: '#1f3f1c', dark: '#14290f', mid: ['#25491f', '#1a3617', '#2b5425'], light: ['#346530', '#3a6e33'], hi: ['#4d8a40', '#5a9a48'], face: '#244a21', faceLit: '#3f7a36', faceHi: '#5f9e4a', faceMid: '#2f5f2b', faceShadow: '#173316' },
      tree: ['#173a1c', '#1f4a24', '#2e6a30', '#3f8a3a'],
      tuft: ['#6fb24e', '#7cc058', '#5a9a44'], flowers: ['#f6f0dc', '#ffd84a', '#ff8ab0', '#9ad0ff'],
      decor: 'none', ambient: null,
    },
    marsh: {
      grass: ['#20423a', '#285043', '#305e4c', '#3a6b55', '#467a60'],
      dirt: ['#3a3426', '#463f2e', '#524a36', '#5e5640'],
      void: ['#06100e', '#081512', '#0b1a16'],
      hedge: { base: '#2a3a1a', dark: '#18220e', mid: ['#3a4a20', '#2e3c18', '#465626'], light: ['#6a7a30', '#7a8a38'], hi: ['#a8b048', '#c0c45a'], face: '#3a4a1e', faceLit: '#7a8a34', faceHi: '#b4bc54', faceMid: '#566a28', faceShadow: '#222c12' },
      tree: ['#0e2a24', '#173a30', '#245044', '#336652'],
      tuft: ['#7aa860', '#a8b850', '#5a8a54'], flowers: ['#e8e0f0', '#c0d8ff', '#fff0a0'],
      decor: 'water', ambient: 'rgba(40,120,110,0.10)',
    },
    ruins: {
      floorStyle: 'stone', wallStyle: 'stone',
      stone: ['#343f44', '#3c484c', '#445256', '#4d5b5e', '#566466'],
      moss: ['#34503a', '#3e5e40', '#4a6c46'],
      grass: ['#2e4a3c', '#36553f', '#3f6046', '#4a6c4e', '#567a58'],
      dirt: ['#3a3630', '#45403a', '#504a42', '#5c554c'],
      void: ['#06080c', '#080b10', '#0a0e14'],
      wall: { top: ['#1e2428', '#252c30', '#2c3438'], topHi: '#3a4448', brick: ['#4a5458', '#525e62', '#5a6669'], mortar: '#262e32', hi: '#7a8a8c', moss: ['#3e6a3a', '#4f8048', '#62944e'], base: '#14181c' },
      hedge: { base: '#1e2428', dark: '#111518', faceLit: '#4a5458', faceHi: '#7a8a8c' },
      tree: ['#0e1e1a', '#16302a', '#22443a', '#30584a'],
      tuft: ['#4a7a50', '#5a8e5c', '#3a6644'], flowers: ['#c8e0ff', '#e8e0f0'],
      decor: 'water', dark: 0.62, torches: true, breakable: 'barrel',
    },
    forest: {
      grass: ['#26403a', '#2e4c44', '#37594f', '#41675a', '#4d7565'],
      dirt: ['#33283a', '#3e3146', '#4a3b52', '#56465e'],
      void: ['#07060c', '#0a0912', '#0d0c18'],
      hedge: { base: '#16242a', dark: '#0c1418', mid: ['#1c2e34', '#14242a', '#22383c'], light: ['#2a4a4e', '#345a5a'], hi: ['#6a5aa8', '#4a8a80'], face: '#1a2c30', faceLit: '#2e5250', faceHi: '#7a6ac0', faceMid: '#224044', faceShadow: '#0e181c' },
      tree: ['#0c1a1e', '#14282c', '#1e3a3c', '#2c4e4c'],
      tuft: ['#4a8a74', '#5aa08a', '#3a7062'], flowers: ['#b07aff', '#7af0ff', '#ff7ad8'],
      decor: 'glow', ambient: 'rgba(90,60,160,0.12)', dark: 0.24, torches: true,
    },
  };

  OG.ZONES = [
    { id: 'steppes', name: 'Estepas del Sur', theme: 'steppes', pool: ['boar', 'boar', 'goblin', 'shroom'], boss: 'boss' },
    { id: 'ruins', name: 'Ruinas Húmedas', theme: 'ruins', pool: ['toad', 'crab', 'crab', 'shroom'], boss: 'conch' },
    { id: 'forest', name: 'Bosque de la Tranquilidad', theme: 'forest', pool: ['voidbeast', 'shaman', 'shaman', 'vine', 'goblin'], boss: 'priest' },
  ];

  // Cada zona: un piso de exploración (termina en portal) y un piso de jefe.
  OG.FLOORS = [
    { name: '1-1', zone: 0, combat: 3, extra: 1, waves: [2, 2], perWave: [3, 4], elite: 0, end: 'portal' },
    { name: '1-2', zone: 0, combat: 3, extra: 0, waves: [2, 3], perWave: [3, 5], elite: 0.1, end: 'boss' },
    { name: '2-1', zone: 1, combat: 4, extra: 1, waves: [2, 3], perWave: [3, 5], elite: 0.12, end: 'portal' },
    { name: '2-2', zone: 1, combat: 3, extra: 0, waves: [2, 3], perWave: [4, 5], elite: 0.15, end: 'boss' },
    { name: '3-1', zone: 2, combat: 4, extra: 1, waves: [2, 3], perWave: [4, 5], elite: 0.18, end: 'portal' },
    { name: '3-2', zone: 2, combat: 3, extra: 0, waves: [3, 3], perWave: [4, 6], elite: 0.22, end: 'boss' },
  ];
  for (const f of OG.FLOORS) {
    const z = OG.ZONES[f.zone];
    f.title = z.name; f.pool = z.pool; f.theme = z.theme; f.boss = z.boss;
  }
})(OG);
