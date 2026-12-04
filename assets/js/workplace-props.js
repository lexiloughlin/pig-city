/* Hand-drawn room props. Sizes are measured around the prop's floor contact. */
(function (root) {
  'use strict';

  const ink = '#694d45';
  const cream = '#fff4dd';
  const wood = '#c2906e';
  const pastel = ['#c3849a', '#b4a4c9', '#86a796'];
  const props = {
    counter(p, o) {
      const w = o.w ?? 200;
      p.shadow(w / 2 + 2, 6);
      p.rect(-w / 2, -15, w, 27, 4, o.front ?? wood);
      p.rect(-w / 2 - 4, -22, w + 8, 10, 5, o.top ?? '#eac6a8');
      const n = Math.max(1, Math.round(w / 43));
      for (let i = 0; i < n; i++) {
        const left = -w / 2 + i * w / n;
        p.rect(left + 4, -8, w / n - 8, 14, 3, 'rgba(255,246,224,.22)', '#8d6656', .7);
        p.stroke([[left + w / n / 2 - 3, -3], [left + w / n / 2 + 3, -3]], '#fff4d8', 1.6);
      }
    },
    sofa(p, o) {
      const fabric = o.color ?? '#ba8ea5';
      p.shadow(43, 5);
      p.rect(-37, 5, 9, 7, 2, wood);
      p.rect(28, 5, 9, 7, 2, wood);
      p.rect(-38, -35, 76, 36, 13, fabric);
      p.rect(-37, -12, 74, 21, 8, fabric);
      for (const x of [-35, 0]) p.rect(x + 1, -11, 33, 11, 5, '#e0b8ca', '#8f637d', .8);
      p.rect(-41, -18, 14, 22, 7, fabric);
      p.rect(27, -18, 14, 22, 7, fabric);
      p.rect(-24, -27, 14, 13, 4, '#f0d69f');
      p.rect(9, -28, 15, 13, 4, '#bad3b9');
      for (const x of [-20, 0, 20]) p.ellipse(x, -29, 1.2, 1.2, '#f9eddb');
    },
    stool(p, o) {
      p.shadow(11, 2.7);
      p.stroke([[-7, 8], [-4, -5], [4, -5], [7, 8]], wood, 2.4);
      p.stroke([[-5, 5], [5, 5]], wood, 1.8);
      p.ellipse(0, -5, 11, 4.5, o.color ?? '#bb7386', ink);
      p.ellipse(-1, -6.5, 7, 1.8, 'rgba(255,239,214,.55)');
    },
    table(p) {
      p.shadow(24, 4);
      p.stroke([[0, -11], [0, 9], [-8, 13], [8, 13]], wood, 3.2);
      p.ellipse(0, -8, 24, 8, '#cda686', ink);
      p.ellipse(0, -10.5, 24, 7, cream, ink);
      p.rect(4, -17, 8, 7, 2.5, '#d4a1b5');
      p.ellipse(8, -17, 4, 1.4, '#aa745d');
      p.ellipse(-7, -12, 6, 2.9, '#d6ac84');
      p.ellipse(-7, -13, 4, 2, '#efc88b');
    },
    plant(p) {
      p.shadow(12, 3);
      p.rect(-9, -12, 18, 17, 4, '#c58a70');
      p.rect(-11, -13, 22, 5, 2, '#e4af87');
      p.stroke([[0, -13], [-2, -26], [2, -36]], '#5e765d', 1.4);
      p.ellipse(-6, -25, 7, 4, '#7f9e77', '#5e765d');
      p.ellipse(6, -28, 7, 4, '#8cac79', '#5e765d');
      p.ellipse(-2, -35, 5, 6, '#9eb77b', '#5e765d');
    },
    rug(p, o) {
      const w = o.w ?? 100;
      p.ellipse(0, 0, w / 2, 18, o.color ?? '#c99cb0', '#9b7064');
      p.ellipse(0, 0, w / 2 - 6, 14, 'rgba(255,244,230,.23)', '#f3dcc9');
      p.ellipse(0, 0, w / 2 - 15, 10, 'rgba(255,244,230,.20)');
      for (const x of [-.29, -.14, 0, .14, .29]) p.star(x * w, 0, 3, '#f4e0cb');
    },
    rack(p, o) {
      p.shadow(49, 5);
      p.rect(-44, -55, 88, 62, 5, o.color ?? wood);
      p.rect(-38, -39, 76, 39, 4, '#f3dfc9');
      p.stroke([[-37, -2], [37, -2]], ink, 1.4);
      p.stroke([[-37, -19], [37, -19]], ink, 1.4);
      for (let i = 0; i < (o.icons ?? []).length; i++) {
        const x = -25 + i * 25;
        p.text(o.icons[i], x, -21, 15);
        p.rect(x - 7, -14, 14, 10, 2, pastel[i], ink, .65);
      }
      p.text(o.label, 0, -44, 7, '#fff3dc');
    },
    mirror(p) {
      p.ellipse(0, -5, 26, 31, '#e2bc83', ink);
      p.ellipse(0, -5, 20, 26, '#cee0e0', '#a07758');
      p.stroke([[-11, -5], [3, -19]], '#f9ffff', 2.2);
      p.stroke([[-4, 1], [7, -10]], '#f9ffff', 1.4);
      p.star(10, 10, 4, '#fffdf3');
    },
    vanity(p) {
      p.shadow(38, 5);
      p.rect(-32, -18, 64, 22, 4, '#c895aa');
      p.rect(-35, -25, 70, 9, 4, '#ecd1b6');
      p.rect(-28, -13, 24, 10, 3, '#e2b9c4');
      p.rect(4, -13, 24, 10, 3, '#e2b9c4');
      p.ellipse(-16, -8, 2, 2, '#ffefc0');
      p.ellipse(16, -8, 2, 2, '#ffefc0');
      p.rect(17, -36, 7, 11, 2, '#b8a0c2');
      p.rect(27, -31, 6, 6, 1, '#cadab8');
    },
    schoolDesk(p) {
      p.shadow(26, 4);
      p.stroke([[-20, 8], [-17, -21], [17, -21], [20, 8]], wood, 3.4);
      p.rect(-28, -22, 56, 8, 3, '#e0b393');
      p.rect(-16, -27, 24, 8, 2, cream);
      p.stroke([[-5, -26], [-5, -21]], '#ad8d78', .7);
      p.stroke([[13, -22], [21, -29]], '#b48061', 2);
    },
    radio(p, o) {
      p.rect(-22, -24, 44, 27, 6, o.color ?? '#8895a6');
      p.rect(-17, -19, 24, 14, 3, '#494a59');
      p.rect(-15, -16, 19, 4, 1, '#9bd2ae');
      for (const x of [13, 17]) p.ellipse(x, -13, 2, 2, cream);
      p.stroke([[14, -24], [18, -43]], ink, 1.8);
    },
    hoseReel(p) {
      p.shadow(29, 5);
      p.rect(-25, -58, 50, 64, 6, '#6b5350');
      p.ellipse(0, -31, 23, 23, '#ad6860', ink);
      p.ellipse(0, -31, 17, 17, '#d99061', ink);
      p.ellipse(0, -31, 11, 11, '#be7c55', ink);
      p.ellipse(0, -31, 6, 6, '#e4b987', ink);
      p.stroke([[14, -17], [21, -5], [15, 3]], '#e3b278', 3.8);
    },
    garmentRail(p, o) {
      p.shadow(45, 5);
      p.stroke([[-43, 5], [-36, 5], [-36, -51], [36, -51], [36, 5], [43, 5]], '#9d7359', 3);
      for (let i = 0; i < 3; i++) {
        const x = -22 + i * 22;
        p.stroke([[x, -49], [x, -42], [x - 9, -34], [x + 9, -34], [x, -42]], '#94735e', 1.4);
        p.poly([[x - 10, -38], [x - 3, -39], [x, -34], [x + 3, -39], [x + 10, -38], [x + 9, -16], [x - 9, -16]],
          i === 0 && o.color ? o.color : pastel[i]);
        p.stroke([[x - 5, -22], [x + 5, -22]], 'rgba(255,255,255,.6)', .9);
      }
    },
    screen(p, o) {
      p.shadow(30, 4);
      for (const x of [-29, 0, 29]) {
        p.rect(x - 1, -71, 28, 78, 4, wood);
        p.rect(x + 3, -65, 20, 65, 3, o.color ?? '#b9a3c1');
        p.stroke([[x + 9, -60], [x + 9, -6]], 'rgba(255,244,225,.51)', 1);
      }
    },
    terminal(p, o) {
      const w = o.w ?? 43;
      p.rect(-w / 2, -32, w, 29, 4, '#5c5261');
      p.rect(-w / 2 + 4, -28, w - 8, 20, 2, '#373a4e');
      p.stroke([[-w * .35, -14], [-w * .15, -19], [0, -16], [w * .15, -24], [w * .34, -21]], '#afd5a0', 1.4);
      p.rect(-10, -4, 20, 5, 1.5, '#8b7383');
    },
    cabinet(p, o) {
      p.shadow(25, 4);
      p.rect(-21, -61, 42, 65, 5, o.color ?? '#a78fc3');
      p.rect(-16, -55, 32, 26, 3, '#433951');
      p.text(o.icon ?? '★', 0, -36, 16, '#ffe393');
      p.rect(-17, -25, 34, 13, 2, '#e3c3d7');
      p.ellipse(-7, -21, 2.5, 2.5, '#ad5c6a');
      p.ellipse(9, -19, 2.5, 2.5, '#6c8c72');
      p.ellipse(3, -19, 2.5, 2.5, '#b978a0');
    },
    pool(p) {
      p.ellipse(0, 0, 101, 43, '#d1c7a5', ink);
      p.ellipse(0, -2, 93, 36, '#8cd1cb', '#5f9b99');
      for (const x of [-61, -22, 17, 56]) p.stroke([[x, 6], [x + 7, 2], [x + 22, 2], [x + 31, -3]], '#d8f2e7', 1.6);
      p.ellipse(34, -11, 14, 8, '#cb8599', '#9e596d');
      p.ellipse(34, -11, 7, 4, '#8cd1cb', '#9e596d');
      p.stroke([[-81, 14], [-85, -3], [-80, -13], [-75, -11], [-72, 15]], '#e7f1eb', 2.5);
    },
    curtains(p) {
      p.rect(-129, -63, 258, 63, 5, '#443d55');
      for (const x of [-124, -108, -92, 76, 92, 108]) p.rect(x, -63, 18, 69, 4, x % 3 ? '#925a82' : '#b17b9a');
      p.rect(-132, -66, 264, 9, 4, '#bc926a');
      p.star(-53, -44, 5, '#f4d485');
      p.star(52, -31, 7, '#f4d485');
      p.star(-26, -17, 3, '#f4d485');
    },
    stage(p) {
      p.rect(-116, -10, 232, 21, 6, '#9b697f');
      p.ellipse(0, -11, 119, 17, '#d1a68d', ink);
      p.ellipse(0, -11, 32, 7, '#e6be98');
      p.stroke([[0, -45], [0, -12], [-6, -8], [6, -8]], '#5c5060', 2);
      p.ellipse(0, -46, 5, 3, '#5c5060', ink);
    },
    cot(p, o) {
      const w = o.w ?? 79;
      p.shadow(w / 2, 5);
      p.stroke([[-w * .43, 9], [-w * .43, -24], [w * .43, -24], [w * .43, 9]], '#869694', 2.5);
      p.rect(-w / 2, -22, w, 23, 5, o.color ?? '#a9c8c7');
      p.rect(-w / 2 + 4, -23, w * .3, 15, 4, '#fff9e9');
      p.stroke([[w * .2, -16], [w * .2, -4]], 'rgba(255,255,255,.72)', 1.4);
    },
    millwheel(p) {
      p.shadow(36, 6);
      p.rect(-29, -47, 58, 50, 5, wood);
      p.ellipse(0, -32, 35, 33, '#d5ab6e', ink);
      p.ellipse(0, -32, 26, 24, '#f0d6a3', '#8a684f');
      for (const [x, y] of [[24, 0], [-24, 0], [0, 23], [0, -23], [17, 15], [-17, -15], [-17, 15], [17, -15]]) {
        p.stroke([[0, -32], [x, -32 + y]], '#996d4a', 2.2);
      }
      p.ellipse(0, -32, 6, 6, '#8f654d', ink);
    },
    popper(p) {
      p.rect(-22, -52, 44, 48, 5, '#f1e1c7', ink);
      p.rect(-16, -43, 32, 29, 3, '#d6e9e7', '#a4776d');
      for (const [x, y] of [[-10, -20], [-4, -21], [2, -19], [7, -21], [10, -18], [-7, -24], [-1, -27], [4, -26]]) {
        p.ellipse(x, y, 3.4, 2.8, '#f9df90', '#ba9059');
      }
      p.rect(-23, -54, 46, 9, 3, '#b66e7b');
      p.rect(-23, -13, 46, 9, 3, '#b66e7b');
    }
  };

  function draw(ctx, kind, x, y, options) {
    if (!Object.hasOwn(props, kind)) return false;
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const fill = (color, edge, width = 1.2) => {
      if (color) { ctx.fillStyle = color; ctx.fill(); }
      if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = width; ctx.stroke(); }
    };
    const ellipse = (x1, y1, rx, ry, color, edge) => {
      ctx.beginPath(); ctx.ellipse(x1, y1, rx, ry, 0, 0, Math.PI * 2); fill(color, edge);
    };
    function path(points) {
      ctx.beginPath();
      ctx.moveTo(...points[0]);
      for (const point of points.slice(1)) ctx.lineTo(...point);
    }
    const paint = {
      rect(x1, y1, w, h, r, color, edge = ink, width) {
        ctx.beginPath(); ctx.roundRect(x1, y1, w, h, r); fill(color, edge, width);
      },
      ellipse,
      shadow(rx, ry) { ellipse(0, 10, rx, ry, 'rgba(83,54,46,.12)'); },
      stroke(points, edge, width) { path(points); fill(null, edge, width); },
      poly(points, color, edge = ink) { path(points); ctx.closePath(); fill(color, edge); },
      text(value, x1, y1, size, color = ink) {
        ctx.font = 'bold ' + size + 'px Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = color;
        ctx.fillText(value ?? '', x1, y1);
      },
      star(x1, y1, r, color) {
        path([[x1, y1 - r], [x1 + 1, y1 - 1], [x1 + r, y1], [x1 + 1, y1 + 1],
          [x1, y1 + r], [x1 - 1, y1 + 1], [x1 - r, y1], [x1 - 1, y1 - 1]]);
        ctx.closePath(); fill(color);
      }
    };
    props[kind](paint, options ?? {});
    ctx.restore();
    return true;
  }

  const api = { draw, kinds: Object.keys(props) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PigWorkplaceProps = api;
})(globalThis);
