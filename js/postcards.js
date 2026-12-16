// Seasonal postcards: four authored 12×12 pictures, each with a unique solution (tests/content.test.mjs
// checks it). Played as boards of their own; the caption greets the player on the results screen.
'use strict';

const ART_WINTER = [
  '....#..#....', '..#.#..#.#..', '...##..##...', '....####....', '...######...', '....####....',
  '....####....', '...######...', '..########..', '..########..', '..########..', '...######...',
];
const ART_SPRING = [
  '....####....', '...######...', '.##.####.##.', '.###.##.###.', '..##.##.##..', '...######...',
  '....####....', '.....##.....', '..#..##..#..', '..##.##.##..', '...######...', '.....##.....',
];
const ART_SUMMER = [
  '.....##.....', '..#..##..#..', '...######...', '#.########.#', '.##########.', '############',
  '############', '.##########.', '#.########.#', '...######...', '..#..##..#..', '.....##.....',
];
const ART_AUTUMN = [
  '.....##.....', '....####....', '...######...', '..########..', '.##########.', '..########..',
  '.##########.', '..########..', '...######...', '....####....', '.....##.....', '.....##.....',
];

// Colored pictures: digits 1-3 are palette colors. Touching cells (up, down, left, right) always share a
// color, so every colored run is a plain run and plain line logic proves the picture unique.
export const COLOR_HEX = ['', '#ef6b6b', '#f2c94c', '#5fcf8e'];
export const COLOR_NAMES = ['', 'Red', 'Yellow', 'Green'];
const ART_GARDEN = [
  '............', '..11....22..', '.1111..2222.', '.1111..2222.', '..11....22..', '...1....2...',
  '..3.3..3.3..', '..33...33...', '...3..3.3...', '..333.333...', '...3...3....', '............',
];
const ART_HARBOR = [
  '..........2.', '.....1...222', '....11....2.', '...111......', '..1111......', '.11111......',
  '............', '333333333333', '.3333333333.', '..33333333..', '............', '............',
];

export const POSTCARDS = [
  { id: 'postcard-winter', season: 'winter', name: 'Winter Ornament', caption: 'Warm wishes from the winter lights!', theme: 'snow-signal', art: ART_WINTER },
  { id: 'postcard-spring', season: 'spring', name: 'Spring Blossom', caption: 'Greetings from the first bloom of spring!', theme: 'dawn-garden', art: ART_SPRING },
  { id: 'postcard-summer', season: 'summer', name: 'Summer Sun', caption: 'Sunny greetings from the longest days!', theme: 'tide-glass', art: ART_SUMMER },
  { id: 'postcard-autumn', season: 'autumn', name: 'Autumn Leaf', caption: 'Golden greetings from the falling leaves!', theme: 'ember-night', art: ART_AUTUMN },
  { id: 'postcard-garden', season: 'colors', name: 'Color Garden', caption: 'A bouquet in three colors, just for you!', theme: 'dawn-garden', art: ART_GARDEN },
  { id: 'postcard-harbor', season: 'colors', name: 'Color Harbor', caption: 'Fair winds and bright colors from the harbor!', theme: 'tide-glass', art: ART_HARBOR },
].map((p) => {
  const cells = p.art.join('').split('');
  const colored = cells.some((c) => c >= '1' && c <= '9');
  return {
    ...p, rows: p.art.length, cols: p.art[0].length,
    solution: cells.map((c) => (c === '.' ? 0 : 1)),
    ...(colored ? { colors: cells.map((c) => (c === '.' ? 0 : +c)) } : {}),
  };
});
