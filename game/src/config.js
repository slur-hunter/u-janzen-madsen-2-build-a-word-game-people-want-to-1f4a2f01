// EMBERLEX constants. One place, one meaning: every number the game
// balances on lives here so a tweak never hides in the logic.
export const BOARD_ROWS = 6;
export const BOARD_COLS = 6;
export const BOARD_SIZE = BOARD_ROWS * BOARD_COLS;
export const MIN_WORD_LEN = 3;
export const MAX_WORD_LEN = 8;
export const ROUND_SECONDS = 90;
export const HEAT_MAX = 3;
export const LENGTH_BONUS_PER_EXTRA = 5;
export const BEST_KEY = 'emberlex-best';

// Letter value by rarity: common letters are worth 1, mid letters 2,
// rare letters 3. Heat multiplies a tile's value by (1 + heat).
export const LETTER_VALUE = {
  E: 1, A: 1, R: 1, I: 1, O: 1, T: 1, N: 1, S: 1, L: 1,
  C: 2, U: 2, D: 2, P: 2, M: 2, H: 2, G: 2, B: 2, F: 2, Y: 2, W: 2,
  K: 3, V: 3, X: 3, Z: 3, J: 3, Q: 3,
};

// Spawn bag: each letter appears about as often as in English text.
// A new tile is drawn by picking one slot of this string at random.
export const SPAWN_BAG =
  'EEEEEEEEEEEE' + 'AAAAAAAAA' + 'IIIIIIIII' + 'OOOOOOOO' +
  'TTTTTTTTT' + 'NNNNNNN' + 'SSSSSSS' + 'RRRRRR' + 'LLLLL' +
  'CCCC' + 'UUUU' + 'DDDD' + 'PPP' + 'MMM' + 'HHH' + 'GGG' +
  'BB' + 'FF' + 'YY' + 'WW' + 'K' + 'V' + 'X' + 'Z' + 'J' + 'Q';

// Heat colours, cold to burning, one per heat level 0..3.
export const HEAT_LABEL = ['COLD', 'WARM', 'HOT', 'BURNING'];
