'use strict';
// Bucle de juego con paso fijo (60 Hz) + render libre (requestAnimationFrame).
// La simulación es determinista respecto al framerate: en un monitor de 144 Hz
// o de 30 Hz el juego se mueve igual. Se limita la "espiral de la muerte" a 5 pasos.
(function (OG) {
  OG.Loop = {
    STEP: 1 / 60,
    fps: 60,
    start(update, render) {
      const STEP = this.STEP;
      let acc = 0, last = performance.now(), fpsT = 0, fpsN = 0;
      const frame = now => {
        let dt = (now - last) / 1000;
        last = now;
        if (dt > 0.25) dt = 0.25;
        acc += dt;
        fpsT += dt; fpsN++;
        if (fpsT >= 0.5) { this.fps = Math.round(fpsN / fpsT); fpsT = 0; fpsN = 0; }

        let steps = 0;
        while (acc >= STEP && steps < 5) {
          update(STEP);
          OG.Input.endStep();
          acc -= STEP;
          steps++;
        }
        if (steps === 5) acc = 0;
        render(acc / STEP);
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    },
  };
})(OG);
