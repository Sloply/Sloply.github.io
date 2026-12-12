'use strict';
// Entrada de teclado + ratón. Guarda estado "mantenido" y flancos "pulsado este paso".
// Los flancos se limpian al final de cada paso fijo de simulación (ver loop.js).
(function (OG) {
  const I = OG.Input = {
    keys: Object.create(null),
    pressed: Object.create(null),
    mouse: { x: OG.W / 2, y: OG.H / 2, down: [false, false, false], pressed: [false, false, false], wheel: 0 },

    init(canvas) {
      const block = ['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
      window.addEventListener('keydown', e => {
        if (OG.scene === 'game' && block.includes(e.code)) e.preventDefault();
        if (!this.keys[e.code]) this.pressed[e.code] = true;
        this.keys[e.code] = true;
      });
      window.addEventListener('keyup', e => { this.keys[e.code] = false; });
      window.addEventListener('blur', () => {
        this.keys = Object.create(null);
        this.mouse.down = [false, false, false];
      });
      const toCanvas = e => {
        const r = canvas.getBoundingClientRect();
        this.mouse.x = ((e.clientX - r.left) / r.width) * OG.W;
        this.mouse.y = ((e.clientY - r.top) / r.height) * OG.H;
      };
      window.addEventListener('mousemove', toCanvas);
      canvas.addEventListener('mousedown', e => {
        toCanvas(e);
        this.mouse.down[e.button] = true;
        this.mouse.pressed[e.button] = true;
      });
      window.addEventListener('mouseup', e => { this.mouse.down[e.button] = false; });
      canvas.addEventListener('contextmenu', e => e.preventDefault());
      canvas.addEventListener('wheel', e => {
        this.mouse.wheel += Math.sign(e.deltaY);
        e.preventDefault();
      }, { passive: false });
    },

    down(code) { return !!this.keys[code]; },
    hit(code) { return !!this.pressed[code]; },

    endStep() {
      this.pressed = Object.create(null);
      this.mouse.pressed = [false, false, false];
      this.mouse.wheel = 0;
    },
    reset() {
      this.endStep();
      this.mouse.down = [false, false, false];
    },
  };
})(OG);
