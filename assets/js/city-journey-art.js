/* City Journey artwork: hand-drawn milestone icons and map scenery, as inline SVG.
 * Storybook style to match the game: ink outlines, pastel fills, slightly uneven shapes. No emoji.
 * Every icon is drawn in a 64 x 64 box. icon(key) returns the inner SVG markup. */
(function (root) {
  'use strict';
  const INK = '#3b2a1a';
  const C = { cream: '#fff8f0', pink: '#f4a3b8', rose: '#e88fa5', blush: '#f7dfe2', hay: '#e9c46a', gold: '#e9b93b', leaf: '#9cc65a', moss: '#5f8f2e',
    sky: '#bfe3f2', blue: '#7fc1ea', navy: '#3c5a8a', wood: '#dcb98a', bark: '#a77c4c', brick: '#e0907a', red: '#e0483f', lilac: '#c9b3e6', plum: '#a98bd9',
    stone: '#e7ddd0', slate: '#b9bec9', mint: '#bfe6cf', teal: '#6fb9a8', white: '#ffffff', night: '#2b3552' };
  const S = `stroke="${INK}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"`;
  const T = `stroke="${INK}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"`;
  const p = (d, fill, s = S) => `<path d="${d}" fill="${fill}" ${s}/>`;
  const r = (x, y, w, h, fill, rx = 2, s = S) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${s}/>`;
  const c = (x, y, rad, fill, s = S) => `<circle cx="${x}" cy="${y}" r="${rad}" fill="${fill}" ${s}/>`;
  const e = (x, y, rx, ry, fill, s = S) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${s}/>`;
  const l = (d, s = T) => `<path d="${d}" fill="none" ${s}/>`;
  const ground = (fill = C.leaf) => p('M5 54 Q18 49 32 51 T59 53 L59 58 Q32 62 5 58 Z', fill, T);
  const win = (x, y, w = 7, h = 8, fill = C.sky) => r(x, y, w, h, fill, 1.5, T) + l(`M${x + w / 2} ${y} V${y + h} M${x} ${y + h / 2} H${x + w}`, `stroke="${INK}" stroke-width="1" stroke-linecap="round"`);
  const door = (x, y, w = 8, h = 13, fill = C.bark) => p(`M${x} ${y + h} V${y + 4} Q${x + w / 2} ${y - 3} ${x + w} ${y + 4} V${y + h} Z`, fill, T) + c(x + w - 2.2, y + h / 2 + 1, .9, C.gold, `stroke="${INK}" stroke-width=".8"`);
  const tree = (x, y, s = 1, fill = C.leaf) => `<g transform="translate(${x} ${y}) scale(${s})">${r(-1.6, -3, 3.2, 9, C.bark, 1, T)}${p('M0 -18 C8 -18 10 -9 6 -5 C9 -1 2 3 0 0 C-3 3 -9 -1 -6 -5 C-10 -9 -8 -18 0 -18 Z', fill, T)}</g>`;
  const cloud = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">${p('M-10 3 C-14 3 -14 -3 -9 -3 C-9 -8 -1 -9 1 -5 C6 -8 12 -3 9 3 Z', C.white, T)}</g>`;
  const star = (x, y, s = 1, fill = C.gold) => `<g transform="translate(${x} ${y}) scale(${s})">${p('M0 -7 L2 -2.2 L7 -2 L3.2 1.3 L4.4 6.2 L0 3.5 L-4.4 6.2 L-3.2 1.3 L-7 -2 L-2 -2.2 Z', fill, T)}</g>`;
  const flag = (x, y, fill = C.rose) => l(`M${x} ${y} V${y - 12}`, S) + p(`M${x} ${y - 12} Q${x + 5} ${y - 14} ${x + 9} ${y - 10} Q${x + 5} ${y - 8} ${x} ${y - 7} Z`, fill, T);

  const ICONS = {
    cottage: () => ground() + p('M14 52 V31 L32 16 L50 31 V52 Z', C.cream) + p('M9 33 L32 12 L55 33 L50 36 L32 20 L14 36 Z', C.rose) + r(38, 15, 6, 10, C.brick, 1, T)
      + door(28, 38) + win(17, 37) + win(40, 37) + p('M15 49 q3 -5 6 0 M43 49 q3 -5 6 0', C.leaf, T) + c(18, 47, 1.6, C.pink, T) + c(46, 47, 1.6, C.gold, T),
    farm: () => ground(C.hay) + p('M10 52 V30 L22 20 L34 30 V52 Z', C.red) + p('M7 31 L22 16 L37 31', 'none') + door(17, 39, 10, 13, C.cream) + l('M17 39 L27 52 M27 39 L17 52')
      + p('M40 52 q-1 -12 5 -14 q8 -1 9 7 q1 4 -1 7 Z', C.hay) + l('M43 44 q5 -3 9 0 M42 48 q6 -3 11 0') + l('M40 36 v-8 M38 31 l2 -3 l2 3 M48 34 v-6 M46 30 l2 -2 l2 2', `stroke="${C.moss}" stroke-width="2" stroke-linecap="round" fill="none"`),
    shop: () => ground(C.stone) + r(12, 28, 40, 26, C.cream) + p('M9 28 L13 16 H51 L55 28 Q50 34 45.8 28 Q41 34 36.6 28 Q32 34 27.4 28 Q23 34 18.2 28 Q14 34 9 28 Z', C.pink)
      + l('M18.2 28 L20 16 M27.4 28 L28.5 16 M36.6 28 L35.5 16 M45.8 28 L44 16') + door(36, 39, 9, 15) + r(16, 37, 15, 10, C.sky, 2, T) + p('M19 47 q2 -6 5 0 M24 47 q2 -5 5 0', C.brick, T)
      + r(22, 6, 20, 8, C.gold, 3, T) + l('M26 10 h12'),
    park: () => ground() + tree(14, 46, 1.25) + tree(52, 48, .95, C.moss) + p('M26 52 V30 L44 44', 'none') + p('M24 30 H34 V34 H24 Z', C.rose, T) + l('M27 34 V52 M33 34 V52 M27 40 H33 M27 46 H33')
      + p('M34 31 Q46 34 50 50', 'none', `stroke="${INK}" stroke-width="5.4" stroke-linecap="round" fill="none"`) + p('M34 31 Q46 34 50 50', 'none', `stroke="${C.gold}" stroke-width="3" stroke-linecap="round" fill="none"`) + c(41, 18, 4.5, C.gold, T),
    charter: () => p('M14 14 Q12 9 17 9 H47 Q52 9 50 14 V46 Q52 52 46 52 H18 Q12 52 14 46 Z', C.cream) + p('M14 14 Q17 17 20 14 M50 46 Q47 43 44 46', 'none', T)
      + l('M21 20 H43 M21 26 H43 M21 32 H37') + c(40, 42, 6.5, C.red) + p('M36 46 L34 57 L40 53 L45 57 L44 46', C.rose, T) + star(40, 42, .55, C.gold),
    green: () => ground() + e(32, 46, 17, 6, C.sky, T) + l('M24 46 q3 -2 6 0 M34 47 q3 -2 6 0', `stroke="${C.white}" stroke-width="1.4" stroke-linecap="round" fill="none"`) + tree(12, 42, 1.15) + tree(53, 43, 1.05, C.moss)
      + r(26, 30, 12, 3.4, C.wood, 1.2, T) + l('M28 33 V38 M36 33 V38') + c(21, 40, 2, C.pink, T) + c(44, 39, 2, C.gold, T) + c(40, 53, 1.8, C.pink, T) + cloud(40, 14, .8),
    market: () => ground(C.stone) + p('M8 28 Q20 12 32 26 Q44 12 56 28 Z', C.rose) + p('M20 20 Q26 24 32 26 Q38 24 44 20', 'none', T) + l('M12 28 V52 M52 28 V52', S) + r(14, 40, 36, 12, C.wood, 2)
      + c(21, 38, 3.4, C.red, T) + c(28, 38, 3.4, C.gold, T) + c(35, 38, 3.4, C.leaf, T) + c(42, 38, 3.4, C.brick, T) + l('M20 46 H44'),
    bank: () => ground(C.stone) + r(11, 46, 42, 6, C.stone) + p('M9 26 L32 11 L55 26 Z', C.cream) + r(12, 26, 40, 4, C.stone, 1) + r(16, 30, 5, 16, C.cream, 1.5, T) + r(26, 30, 5, 16, C.cream, 1.5, T)
      + r(36, 30, 5, 16, C.cream, 1.5, T) + r(46, 30, 4, 16, C.cream, 1.5, T) + c(32, 20, 4, C.gold, T) + l('M32 18 v4 M30.6 19 h2.4'),
    fire: () => ground(C.stone) + r(10, 24, 34, 30, C.red) + r(44, 12, 10, 42, C.brick) + p('M42 12 L49 5 L56 12 Z', C.rose, T) + p('M15 54 V38 Q27 28 39 38 V54 Z', C.cream, T) + l('M15 44 H39 M15 49 H39 M27 34 V54')
      + r(14, 27, 26, 5, C.gold, 2, T) + win(46, 18, 6, 7) + win(46, 32, 6, 7),
    townhall: () => ground(C.stone) + r(12, 30, 40, 24, C.cream) + p('M9 30 L32 19 L55 30 Z', C.rose) + r(26, 8, 12, 14, C.cream) + p('M24 9 L32 2 L40 9 Z', C.navy, T) + c(32, 15, 3.6, C.white, T) + l('M32 15 V13 M32 15 h1.8')
      + door(28, 40, 8, 14) + win(16, 36) + win(41, 36) + flag(32, 2, C.gold),
    office: () => ground(C.stone) + r(14, 12, 22, 42, C.sky) + r(36, 24, 14, 30, C.lilac) + l('M14 20 H36 M14 28 H36 M14 36 H36 M14 44 H36 M21.5 12 V54 M28.5 12 V54') + l('M36 32 H50 M36 40 H50 M43 24 V54') + r(22, 46, 7, 8, C.navy, 1, T) + l('M25 12 V6', S) + c(25, 5, 1.6, C.red, T),
    downtown: () => ground(C.stone) + r(8, 30, 14, 24, C.pink) + r(22, 18, 16, 36, C.cream) + r(38, 26, 18, 28, C.mint) + p('M6 30 H24 L22 25 H10 Z', C.rose, T) + win(11, 36, 8, 7) + win(26, 23, 8, 7, C.gold) + win(26, 35, 8, 7, C.gold) + win(42, 32, 10, 7)
      + door(43, 42, 8, 12) + l('M30 18 V10', S) + c(30, 9, 3, C.red, T) + l('M22 48 H38'),
    island: () => p('M4 48 Q16 42 28 47 T60 46 V60 H4 Z', C.sky, T) + e(32, 46, 21, 7, C.hay) + p('M33 44 Q31 30 37 20', 'none', `stroke="${INK}" stroke-width="5" stroke-linecap="round" fill="none"`) + p('M33 44 Q31 30 37 20', 'none', `stroke="${C.bark}" stroke-width="2.8" stroke-linecap="round" fill="none"`)
      + p('M37 20 Q26 13 20 21 Q29 18 37 20 Z', C.leaf, T) + p('M37 20 Q47 12 54 19 Q45 17 37 20 Z', C.leaf, T) + p('M37 20 Q36 9 28 8 Q34 13 37 20 Z', C.moss, T) + p('M37 20 Q44 11 49 9 Q44 15 37 20 Z', C.moss, T) + c(46, 10, 4, C.gold, T) + l('M10 54 q3 -2 6 0 M44 55 q3 -2 6 0', `stroke="${C.white}" stroke-width="1.4" stroke-linecap="round" fill="none"`),
    exchange: () => ground(C.stone) + r(12, 20, 40, 34, C.cream) + p('M9 20 L32 8 L55 20 Z', C.gold) + r(18, 26, 28, 16, C.night, 2, T) + l('M21 38 L27 32 L31 35 L37 28 L43 31', `stroke="${C.leaf}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"`)
      + p('M41 27 L44 31 L39.6 31.6 Z', C.leaf, `stroke="${C.leaf}" stroke-width="1"`) + door(28, 44, 8, 10) + r(15, 44, 4, 10, C.stone, 1, T) + r(45, 44, 4, 10, C.stone, 1, T),
    factory: () => ground(C.stone) + p('M8 54 V34 L20 26 V34 L32 26 V34 L44 26 V54 Z', C.brick) + r(44, 10, 9, 44, C.cream) + r(43, 9, 11, 4, C.red, 1, T) + win(12, 40, 7, 7, C.gold) + win(24, 40, 7, 7, C.gold) + win(35, 40, 6, 7, C.gold)
      + p('M48 6 q-5 -3 -2 -6 q4 2 6 -1 q4 3 0 6 Z', C.white, T),
    tower: () => ground(C.stone) + p('M22 54 V16 L32 6 L42 16 V54 Z', C.sky) + l('M22 22 H42 M22 29 H42 M22 36 H42 M22 43 H42 M27 16 V54 M32 12 V54 M37 16 V54') + r(10, 36, 12, 18, C.lilac) + r(42, 30, 12, 24, C.pink) + l('M10 42 H22 M10 48 H22 M42 37 H54 M42 44 H54')
      + l('M32 6 V1', S) + star(32, 2, .45),
    ferris: () => ground() + c(32, 28, 19, 'none') + c(32, 28, 3, C.gold, T) + l('M32 9 V47 M13 28 H51 M18.6 14.6 L45.4 41.4 M45.4 14.6 L18.6 41.4') + p('M24 54 L32 28 L40 54', 'none')
      + r(28.5, 5, 7, 6, C.rose, 2, T) + r(47, 25, 7, 6, C.blue, 2, T) + r(10, 25, 7, 6, C.gold, 2, T) + r(15, 11, 7, 6, C.leaf, 2, T) + r(42, 11, 7, 6, C.plum, 2, T) + r(42, 39, 7, 6, C.pink, 2, T) + r(15, 39, 7, 6, C.teal, 2, T),
    bridge: () => p('M4 44 Q18 40 32 44 T60 44 V60 H4 Z', C.sky, T) + p('M4 36 Q32 20 60 36 V41 Q32 26 4 41 Z', C.wood) + l('M12 33 V44 M22 29 V46 M32 28 V46 M42 29 V46 M52 33 V44') + r(8, 20, 5, 18, C.brick, 1, T) + r(51, 20, 5, 18, C.brick, 1, T)
      + l('M10.5 20 Q32 30 53.5 20') + l('M12 52 q3 -2 6 0 M40 53 q3 -2 6 0', `stroke="${C.white}" stroke-width="1.4" stroke-linecap="round" fill="none"`),
    resort: () => ground(C.hay) + r(10, 24, 30, 30, C.cream) + p('M8 24 H42 L38 16 H12 Z', C.teal) + win(14, 29, 6, 6) + win(22, 29, 6, 6) + win(30, 29, 6, 6) + win(14, 39, 6, 6) + win(30, 39, 6, 6) + door(21, 42, 8, 12, C.rose)
      + p('M50 54 Q49 40 52 32', 'none', `stroke="${INK}" stroke-width="4.6" stroke-linecap="round" fill="none"`) + p('M50 54 Q49 40 52 32', 'none', `stroke="${C.bark}" stroke-width="2.4" stroke-linecap="round" fill="none"`)
      + p('M52 32 Q45 27 42 33 Q48 30 52 32 Z', C.leaf, T) + p('M52 32 Q58 26 62 31 Q56 30 52 32 Z', C.leaf, T) + p('M52 32 Q51 24 46 23 Q50 27 52 32 Z', C.moss, T) + c(53, 12, 4.5, C.gold, T),
    tram: () => ground(C.stone) + l('M4 54 H60', S) + r(10, 22, 44, 26, C.rose, 7) + r(10, 22, 44, 9, C.cream, 6) + win(15, 30, 8, 9) + win(26, 30, 8, 9) + win(37, 30, 8, 9) + r(47, 30, 4, 14, C.cream, 1, T)
      + c(20, 50, 4, C.night) + c(44, 50, 4, C.night) + l('M32 22 V12 M24 12 H40', S) + c(13, 42, 1.6, C.gold, T),
    cityhall: () => ground(C.stone) + r(8, 44, 48, 10, C.stone) + r(12, 28, 40, 16, C.cream) + p('M22 28 Q32 6 42 28 Z', C.blue) + r(29, 9, 6, 6, C.cream, 1, T) + l('M32 9 V3', S) + flag(32, 9, C.rose)
      + r(16, 31, 4, 13, C.cream, 1, T) + r(24, 31, 4, 13, C.cream, 1, T) + r(36, 31, 4, 13, C.cream, 1, T) + r(44, 31, 4, 13, C.cream, 1, T) + door(29, 34, 6, 10),
    utility: () => ground() + p('M22 54 L26 20 H38 L42 54 Z', C.sky) + e(32, 20, 13, 6, C.blue) + l('M24 34 H40 M23 44 H41') + p('M32 26 q-5 7 0 10 q5 -3 0 -10 Z', C.white, T)
      + l('M50 54 V26 M46 30 H54 M47 36 H53', S) + p('M9 40 l5 -8 l-1 6 l4 0 l-6 9 l1 -6 Z', C.gold, T),
    harbor: () => p('M4 44 Q18 40 32 44 T60 44 V60 H4 Z', C.sky, T) + p('M12 40 H50 L45 50 H18 Z', C.brick) + r(22, 30, 16, 10, C.cream) + r(27, 22, 6, 8, C.red, 1, T) + win(25, 33, 4, 4) + win(32, 33, 4, 4)
      + l('M50 40 V14 M50 14 L58 30 M50 20 H42', S) + p('M28 20 q-4 -3 -1 -6 q4 2 6 0 q2 4 -1 6 Z', C.white, T) + l('M8 54 q3 -2 6 0 M46 55 q3 -2 6 0', `stroke="${C.white}" stroke-width="1.4" stroke-linecap="round" fill="none"`),
    theatre: () => ground(C.stone) + r(10, 22, 44, 32, C.cream) + p('M8 22 Q32 4 56 22 Z', C.plum) + p('M16 54 V30 Q24 40 22 54 Z', C.red, T) + p('M48 54 V30 Q40 40 42 54 Z', C.red, T) + r(22, 44, 20, 10, C.wood, 1, T)
      + c(27, 34, 4.2, C.gold, T) + l('M25 35.4 q2 2 4 0') + c(38, 34, 4.2, C.sky, T) + l('M36 36.4 q2 -2 4 0') + star(32, 14, .6),
    school: () => ground() + r(10, 28, 44, 26, C.brick) + p('M7 28 L32 16 L57 28 Z', C.cream) + r(27, 6, 10, 12, C.cream) + p('M25 7 L32 1 L39 7 Z', C.red, T) + c(32, 12, 2.4, C.gold, T) + door(28, 40, 8, 14, C.cream) + win(14, 34) + win(43, 34) + flag(50, 28, C.leaf),
    metro: () => ground(C.stone) + r(6, 30, 10, 24, C.pink) + r(16, 16, 12, 38, C.sky) + r(28, 24, 10, 30, C.cream) + r(38, 10, 12, 44, C.lilac) + r(50, 32, 9, 22, C.mint)
      + l('M16 24 H28 M16 32 H28 M16 40 H28 M38 18 H50 M38 26 H50 M38 34 H50 M38 42 H50 M28 32 H38 M28 40 H38 M6 38 H16 M50 40 H59') + l('M44 10 V4', S) + cloud(14, 9, .7),
    capitol: () => ground(C.stone) + r(6, 46, 52, 8, C.stone) + r(10, 32, 44, 14, C.cream) + p('M20 32 Q32 2 44 32 Z', C.gold) + r(28.5, 8, 7, 7, C.cream, 1, T) + flag(32, 8, C.red)
      + r(14, 34, 3.6, 12, C.cream, 1, T) + r(21, 34, 3.6, 12, C.cream, 1, T) + r(39.4, 34, 3.6, 12, C.cream, 1, T) + r(46.4, 34, 3.6, 12, C.cream, 1, T) + door(28.5, 36, 7, 10) + l('M24 26 H40'),
    airport: () => ground(C.stone) + r(8, 40, 26, 14, C.cream) + r(34, 26, 8, 28, C.sky) + r(31, 20, 14, 7, C.blue, 2, T) + l('M10 46 H32') + win(11, 43, 5, 5) + win(19, 43, 5, 5)
      + p('M40 14 L58 8 Q62 8 60 11 L50 16 L52 24 L49 25 L45 18 L40 20 L39 23 L37 23 L37 18 L34 15 L35 13 Z', C.white, T),
    stadium: () => ground() + p('M6 36 Q32 20 58 36 V46 Q32 58 6 46 Z', C.cream) + e(32, 36, 26, 9, C.leaf) + e(32, 36, 14, 4.4, C.mint, T) + l('M32 31.6 V40.4') + l('M10 44 V38 M18 48 V41 M26 50 V43 M38 50 V43 M46 48 V41 M54 44 V38')
      + flag(12, 30, C.rose) + flag(50, 30, C.gold),
    expo: () => ground() + c(32, 30, 18, C.sky) + l('M14 30 H50 M32 12 V48 M19 18 Q32 26 45 18 M19 42 Q32 34 45 42 M24 13 Q16 30 24 47 M40 13 Q48 30 40 47') + p('M24 54 L32 46 L40 54 Z', C.wood, T) + star(52, 12, .6) + star(11, 14, .45, C.pink),
    landmark: () => ground(C.stone) + p('M27 54 L30 14 L32 6 L34 14 L37 54 Z', C.cream) + l('M29 24 H35 M28 36 H36 M27.6 46 H36.4') + r(22, 50, 20, 5, C.stone, 1) + star(32, 6, .7) + cloud(13, 18, .75) + cloud(51, 26, .7) + tree(12, 50, .8) + tree(52, 50, .8, C.moss),
    rocket: () => ground() + p('M32 4 Q42 14 40 36 H24 Q22 14 32 4 Z', C.cream) + p('M32 4 Q37 9 38.6 16 H25.4 Q27 9 32 4 Z', C.red, T) + c(32, 24, 4, C.sky, T) + p('M24 30 L16 42 L24 40 Z', C.rose, T) + p('M40 30 L48 42 L40 40 Z', C.rose, T)
      + p('M27 36 H37 L35 42 H29 Z', C.slate, T) + p('M29 42 Q32 54 35 42 Z', C.gold, T) + star(12, 14, .5) + star(52, 20, .45, C.pink),
    wonder: () => ground(C.hay) + p('M6 54 L32 10 L58 54 Z', C.hay) + l('M19 32 H45 M12.6 43 H51.4 M32 10 V54 M25.6 21 H38.4') + p('M32 10 L27 18.4 H37 Z', C.gold, T) + c(50, 14, 5, C.gold, T) + l('M50 6 v-2 M57 9 l1.6 -1.6 M59 14 h2', `stroke="${C.gold}" stroke-width="1.6" stroke-linecap="round"`),
    crown: () => p('M10 46 L7 20 L20 32 L32 12 L44 32 L57 20 L54 46 Z', C.gold) + r(10, 46, 44, 8, C.gold, 3) + c(32, 12, 3.2, C.red, T) + c(7, 20, 2.6, C.rose, T) + c(57, 20, 2.6, C.rose, T) + c(21, 50, 2, C.red, T) + c(32, 50, 2.4, C.blue, T) + c(43, 50, 2, C.leaf, T)
      + star(18, 8, .5, C.pink) + star(48, 6, .5, C.white),
  };
  // Small marks used across the screens.
  const MARKS = {
    check: () => c(12, 12, 10.4, C.leaf, S) + l('M7 12.4 L10.6 16 L17.2 8.6', `stroke="${C.white}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"`),
    lock: () => p('M7.4 11 V8 Q7.4 3 12 3 Q16.6 3 16.6 8 V11', 'none', S) + r(5, 11, 14, 10.4, C.gold, 3) + c(12, 15.4, 1.5, INK, `stroke="none"`) + l('M12 16 V18.6', S),
    pin: () => p('M12 21.5 Q4.6 12.6 4.6 8.6 Q4.6 2.5 12 2.5 Q19.4 2.5 19.4 8.6 Q19.4 12.6 12 21.5 Z', C.rose, S) + c(12, 8.8, 2.8, C.white, T),
    coin: () => c(12, 12, 9.6, C.gold, S) + c(12, 12, 6, 'none', T) + l('M12 8.6 V15.4 M10 10 H13.4 M10 14 H13.6', T),
    star: () => `<g transform="translate(12 12.6) scale(1.45)">${p('M0 -7 L2 -2.2 L7 -2 L3.2 1.3 L4.4 6.2 L0 3.5 L-4.4 6.2 L-3.2 1.3 L-7 -2 L-2 -2.2 Z', C.gold, T)}</g>`,
    soon: () => c(12, 12, 10.4, C.cream, S) + l('M12 6.4 V12 L15.6 14.4', S),
    xp: () => p('M12 2.6 L14.8 9 L21.6 9.4 L16.4 13.8 L18 20.6 L12 17 L6 20.6 L7.6 13.8 L2.4 9.4 L9.2 9 Z', C.plum, S),
    gear: () => c(12, 12, 8.6, C.sky, S) + c(12, 12, 3, C.white, T) + l('M12 1.6 V4 M12 20 V22.4 M1.6 12 H4 M20 12 H22.4 M4.6 4.6 L6.4 6.4 M17.6 17.6 L19.4 19.4 M19.4 4.6 L17.6 6.4 M6.4 17.6 L4.6 19.4', S),
  };
  const svg = (inner, size, box = 64, cls = '') => `<svg class="${cls}" viewBox="0 0 ${box} ${box}" width="${size}" height="${size}" aria-hidden="true" focusable="false">${inner}</svg>`;
  const icon = key => (ICONS[key] || ICONS.cottage)();
  const mark = key => (MARKS[key] || MARKS.star)();

  // Scenery for one stage of the map, drawn between y0 (bottom) and y1 (top). Deterministic, so the map never jumps.
  const STAGE_SKIES = ['#f3f8e3', '#fdf1e2', '#eaf5f6', '#e8f1fb', '#f6ecf6', '#eef0fb', '#fdf0e8', '#eef6ec', '#f8eef3', '#fff6dc'];
  function scenery(stage, width, y0, y1, rand) {
    const out = [];
    const span = y0 - y1;
    const put = n => { const side = rand() < .5; return { x: side ? 22 + rand() * width * .17 : width - 22 - rand() * width * .17, y: y1 + 30 + (n + rand() * .8) * (span - 60) / 7 }; };
    for (let n = 0; n < 7; n++) {
      const { x, y } = put(n), pick = rand();
      if (stage <= 2) out.push(pick < .55 ? `<g transform="translate(${x} ${y})">${tree(0, 0, 1.5 + rand() * .5, pick < .25 ? C.moss : C.leaf)}</g>`
        : pick < .8 ? `<g transform="translate(${x} ${y})">${p('M-12 0 q-1 -12 6 -14 q10 -1 11 8 q1 4 -1 6 Z', C.hay, T)}${l('M-9 -6 q6 -3 12 0')}</g>`
        : `<g transform="translate(${x} ${y})">${c(-5, 0, 2.6, C.pink, T)}${c(1, -3, 2.6, C.gold, T)}${c(6, 1, 2.6, C.white, T)}</g>`);
      else if (stage <= 4) out.push(pick < .4 ? `<g transform="translate(${x} ${y})">${tree(0, 0, 1.4, C.leaf)}</g>`
        : pick < .7 ? `<g transform="translate(${x} ${y})">${e(0, 0, 20, 7, C.sky, T)}${l('M-9 0 q3 -2 6 0 M3 1 q3 -2 6 0', `stroke="${C.white}" stroke-width="1.4" stroke-linecap="round" fill="none"`)}</g>`
        : `<g transform="translate(${x} ${y})">${r(-9, -16, 18, 16, C.cream, 2, T)}${p('M-12 -16 L0 -26 L12 -16 Z', C.rose, T)}${r(-2.5, -8, 5, 8, C.bark, 1, T)}</g>`);
      else if (stage <= 7) out.push(pick < .5 ? `<g transform="translate(${x} ${y})">${r(-8, -30, 16, 30, pick < .25 ? C.sky : C.lilac, 2, T)}${l('M-8 -22 H8 M-8 -14 H8 M-8 -6 H8 M0 -30 V0')}</g>`
        : pick < .8 ? `<g transform="translate(${x} ${y})">${cloud(0, 0, 1.5)}</g>` : `<g transform="translate(${x} ${y})">${tree(0, 0, 1.3, C.moss)}</g>`);
      else out.push(pick < .4 ? `<g transform="translate(${x} ${y})">${star(0, 0, 1.4, pick < .2 ? C.gold : C.pink)}</g>`
        : pick < .75 ? `<g transform="translate(${x} ${y})">${r(-7, -38, 14, 38, C.mint, 2, T)}${l('M-7 -28 H7 M-7 -18 H7 M-7 -8 H7')}${p('M-7 -38 L0 -46 L7 -38 Z', C.gold, T)}</g>`
        : `<g transform="translate(${x} ${y})">${cloud(0, 0, 1.6)}</g>`);
    }
    return out.join('');
  }

  root.PigCityJourneyArt = { INK, COLORS: C, STAGE_SKIES, icon, mark, svg, scenery, keys: Object.keys(ICONS) };
})(globalThis);
