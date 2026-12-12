'use strict';
// Sistema elemental (piedra-papel-tijera):  AGUA > FUEGO > PLANTA > AGUA
//   - Elemento fuerte contra el objetivo: x1.5 de daño ("¡EFICAZ!")
//   - Elemento débil contra el objetivo:  x0.6 de daño ("RESISTE")
// Cada elemento además aplica su estado: agua = MOJADO, fuego = QUEMADURA, planta = ENRAIZADO.
(function (OG) {
  OG.ELEMENTS = {
    agua: { name: 'Agua', color: '#5ac8ff', dark: '#1a5a9a' },
    fuego: { name: 'Fuego', color: '#ff8a2a', dark: '#a82a10' },
    planta: { name: 'Planta', color: '#6ad84a', dark: '#2a6a1e' },
  };
  OG.BEATS = { agua: 'fuego', fuego: 'planta', planta: 'agua' };
  OG.elemMul = (atk, def) => {
    if (!atk || !def) return 1;
    if (OG.BEATS[atk] === def) return 1.5;
    if (OG.BEATS[def] === atk) return 0.6;
    return 1;
  };

  // Iconos de 5x5 (gota, llama, hoja) para enemigos, HUD y armas
  OG.elemIcon = el => {
    if (!OG._elemIcons) {
      const P = { a: '#5ac8ff', A: '#e0f8ff', f: '#ff8a2a', F: '#ffe08a', p: '#6ad84a', P: '#c8f0a0', d: '#2a6a1e' };
      const mk = rows => OG.Sprites.fromRows(rows, P, '#0a0a10');
      OG._elemIcons = {
        agua: mk(['..a..', '.aaa.', 'aAaaa', 'aAaaa', '.aaa.']),
        fuego: mk(['..f..', '.ff.f', 'fffFf', 'ffFFf', '.fFf.']),
        planta: mk(['...pp', '.pPpp', 'pPpp.', 'ppd..', 'd....']),
      };
    }
    return OG._elemIcons[el];
  };
})(OG);
