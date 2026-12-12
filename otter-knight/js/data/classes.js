'use strict';
// Clases básicas (todas desbloqueadas). Cada una define estadísticas, arma inicial,
// habilidad activa (Q / clic derecho) y un árbol de talentos (solo interfaz por ahora).
(function (OG) {
  OG.CLASSES = [
    {
      id: 'knight', name: 'Caballero', role: 'Cuerpo a cuerpo · Tanque',
      desc: 'Resistente y directo. Su espada destruye las balas enemigas.',
      hp: 110, mp: 60, armor: 2, speed: 90, crit: 0.08, weapon: 'sword_wood', color: '#c8d4e0',
      skill: { id: 'whirl', name: 'Torbellino', mana: 18, cd: 5, desc: 'Gira con la espada: 4 golpes a todo a su alrededor, desviando balas.' },
      skill2: { id: 'shield', name: 'Muro de roble', mana: 15, cd: 9, desc: 'Durante 3 s recibe un 70% menos de daño de cualquier dirección.' },
      tree: [
        ['Piel dura', 'Escudo de roble', 'Bastión', 'Muralla viviente'],
        ['Filo afilado', 'Tajo doble', 'Torbellino+', 'Tormenta de acero'],
        ['Grito de guerra', 'Embestida', 'Contraataque', 'Rey del río'],
      ],
    },
    {
      id: 'ranger', name: 'Guardabosques', role: 'Distancia · Precisión',
      desc: 'Ágil arquera que castiga desde lejos.',
      hp: 90, mp: 80, armor: 1, speed: 98, crit: 0.12, weapon: 'bow', color: '#8ad06a',
      skill: { id: 'volley', name: 'Lluvia de flechas', mana: 20, cd: 5, desc: 'Dispara un abanico de 9 flechas perforantes.' },
      skill2: { id: 'tumble', name: 'Disparo acrobático', mana: 10, cd: 3.5, desc: 'Rueda (invulnerable) mientras dispara 3 flechas críticas.' },
      tree: [
        ['Ojo de halcón', 'Disparo certero', 'Flecha perforante', 'Tiro imposible'],
        ['Pies ligeros', 'Rodar+', 'Trampa de lazo', 'Sombra del bosque'],
        ['Carcaj amplio', 'Flechas de fuego', 'Lluvia+', 'Diluvio de flechas'],
      ],
    },
    {
      id: 'wizard', name: 'Mago', role: 'Magia · Área',
      desc: 'Mucho maná y hechizos de área. Frágil de cerca.',
      hp: 75, mp: 140, armor: 0, speed: 88, crit: 0.08, weapon: 'staff_fire', color: '#6a8aff',
      skill: { id: 'nova', name: 'Nova helada', mana: 25, cd: 7, desc: 'Explosión de hielo que daña y congela a los cercanos.' },
      skill2: { id: 'meteor', name: 'Meteoro', mana: 22, cd: 7, desc: 'Un meteoro cae en el cursor: gran daño en área y quemadura.' },
      tree: [
        ['Mente clara', 'Regeneración arcana', 'Escudo de maná', 'Archimago'],
        ['Chispa', 'Bola de fuego+', 'Combustión', 'Meteoro'],
        ['Escarcha', 'Nova+', 'Ventisca', 'Cero absoluto'],
      ],
    },
    {
      id: 'rogue', name: 'Asesina', role: 'Crítico · Movilidad',
      desc: 'Rápida y letal. 25% de probabilidad de crítico.',
      hp: 85, mp: 70, armor: 1, speed: 106, crit: 0.25, weapon: 'daggers', color: '#b07aff',
      skill: { id: 'shadow', name: 'Paso sombrío', mana: 15, cd: 4, desc: 'Se teletransporta hacia el cursor dañando todo en su camino.' },
      skill2: { id: 'knives', name: 'Abanico de dagas', mana: 12, cd: 5, desc: 'Lanza 10 dagas en círculo que atraviesan enemigos.' },
      tree: [
        ['Sigilo', 'Golpe por la espalda', 'Veneno', 'Muerte silenciosa'],
        ['Reflejos', 'Paso sombrío+', 'Clones', 'Danza de cuchillas'],
        ['Codicia', 'Ladrona', 'Botín doble', 'Reina de los ladrones'],
      ],
    },
  ];
  OG.classById = id => OG.CLASSES.find(c => c.id === id) || OG.CLASSES[0];

  OG.ULT = { name: 'Furia Nutria', mana: 35, cd: 18, desc: 'Onda expansiva enorme que arrasa la sala.' };
})(OG);
