'use strict';
// Fuente bitmap 3x5 para números de daño y textos dentro del mundo (nítida al escalar).
(function (OG) {
  const G = {
    '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111',
    '4': '101101111001001', '5': '111100111001111', '6': '111100111101111', '7': '111001010010010',
    '8': '111101111101111', '9': '111101111001111',
    A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110',
    E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
    I: '111010010010111', J: '001001001101010', K: '101110100110101', L: '100100100100111',
    M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100',
    Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
    U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101',
    Y: '101101010010010', Z: '111001010100111',
    '+': '000010111010000', '-': '000000111000000', '!': '010010010000010', '?': '110001010000010',
    '.': '000000000000010', ':': '000010000010000', '/': '001001010100100', ' ': '000000000000000',
    '¡': '010000010010010', '%': '101001010100101', '[': '110100100100110', ']': '011001001001011',
    'x': '000101010101000', '~': '000011110000000',
  };
  const cache = new Map();

  function build(text, color, outline) {
    text = String(text).normalize('NFD').replace(/[̀-ͯ]/g, '');
    text = text.replace(/[a-wyz]/g, ch => ch.toUpperCase());
    const w = Math.max(1, text.length * 4 - 1 + 2), h = 7;
    const [c, x] = OG.makeCanvas(w, h);
    const glyphs = (col, ox, oy) => {
      x.fillStyle = col;
      for (let i = 0; i < text.length; i++) {
        const g = G[text[i]];
        if (!g) continue;
        for (let p = 0; p < 15; p++) if (g[p] === '1') x.fillRect(1 + i * 4 + (p % 3) + ox, 1 + ((p / 3) | 0) + oy, 1, 1);
      }
    };
    if (outline) for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) glyphs(outline, ox, oy);
    glyphs(color, 0, 0);
    return c;
  }

  OG.PFont = {
    get(text, color = '#fff', outline = '#120c0c') {
      const k = text + '|' + color + '|' + outline;
      let c = cache.get(k);
      if (!c) {
        if (cache.size > 500) cache.clear();
        c = build(text, color, outline);
        cache.set(k, c);
      }
      return c;
    },
    draw(ctx, text, x, y, color = '#fff', scale = 1, align = 'center', outline = '#120c0c') {
      const c = this.get(text, color, outline);
      const w = c.width * scale, h = c.height * scale;
      const dx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
      ctx.drawImage(c, Math.round(dx), Math.round(y - h / 2), w, h);
    },
  };
})(OG);
