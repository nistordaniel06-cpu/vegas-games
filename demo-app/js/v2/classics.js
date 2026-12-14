// Family: classic fixed-line games (5×3, left to right from reel 1, highest award per line).
// Pays are multiples of the line bet (stake ÷ lines) before the calibration factor k (js/v2/cal.js).
// Each game lists what happened to the old shared features (free spins, dollar scatter, buy bonus,
// expanding clover): all are retired for these titles; Gamble x2 and jackpot eligibility are kept.
import { playBasic } from './core.js';
import { playFreeSpins, replayFreeSpins } from './bonus.js';

const F = (s, pays, extra = {}) => ({ id: s, set: [s], pays, ...extra });
const LOW = { 3: 5, 4: 20, 5: 50 }, MID = { 3: 15, 4: 50, 5: 150 };
const legacy = 'Retired from the old shell: dollar scatter, free spins, Buy Bonus and the expanding clover wild. Kept: Gamble x2 after a win and jackpot eligibility.';

export const CLASSICS = [
  {
    id: 'blazing-sevens', version: 2, family: 'lines', board: { reels: 5, rows: 3 }, lines: 5, label: '5 LINES',
    symbols: { cherry: 'Cherry', lemon: 'Lemon', orange: 'Orange', plum: 'Plum', grapes: 'Grapes', melon: 'Watermelon', seven: 'Red 7', 'seven-blue': 'Blue 7' },
    weights: { cherry: 6, lemon: 6, orange: 6, plum: 6, grapes: 4, melon: 4, seven: 2, 'seven-blue': 2 },
    entries: [
      F('seven', { 3: 50, 4: 200, 5: 1000 }, { name: 'Red 7 only' }),
      F('seven-blue', { 3: 40, 4: 150, 5: 750 }, { name: 'Blue 7 only' }),
      { id: 'mixed7', name: 'Mixed red and blue 7', set: ['seven', 'seven-blue'], pays: { 3: 20, 4: 80, 5: 300 } },
      F('grapes', MID), F('melon', MID), F('cherry', LOW), F('lemon', LOW), F('orange', LOW), F('plum', LOW)
    ],
    feature: 'Sevens come in red and blue. A line of only red or only blue sevens pays its own row; a line that mixes both colours pays the lower "Mixed 7" row. Each line pays its single highest award once.',
    ending: 'Every round is one spin.',
    features: { gamble: true, jackpot: true }, legacy,
    fixtures: [
      { name: 'zero win', grid: [['cherry', 'lemon', 'plum'], ['orange', 'grapes', 'melon'], ['plum', 'seven', 'cherry'], ['lemon', 'orange', 'grapes'], ['melon', 'plum', 'lemon']], expect: [] },
      { name: 'five red sevens on line 1', grid: [['plum', 'seven', 'lemon'], ['cherry', 'seven', 'orange'], ['lemon', 'seven', 'plum'], ['grapes', 'seven', 'melon'], ['orange', 'seven', 'cherry']], expect: [{ line: 0, entry: 'seven', count: 5 }] },
      { name: 'mixed sevens pay the mixed row', grid: [['plum', 'seven', 'lemon'], ['cherry', 'seven-blue', 'orange'], ['lemon', 'seven', 'plum'], ['grapes', 'lemon', 'melon'], ['orange', 'plum', 'cherry']], expect: [{ line: 0, entry: 'mixed7', count: 3 }] },
      { name: 'single colour beats mixed on the same line', grid: [['plum', 'seven-blue', 'lemon'], ['cherry', 'seven-blue', 'orange'], ['lemon', 'seven-blue', 'plum'], ['grapes', 'seven', 'melon'], ['orange', 'plum', 'cherry']], expect: [{ line: 0, entry: 'mixed7', count: 4 }], note: 'blue 7 ×3 = 40, mixed ×4 = 80: the line pays 80 once' }
    ],
    play: playBasic
  },
  {
    id: 'lucky-lemons', version: 2, family: 'lines', board: { reels: 5, rows: 3 }, lines: 10, label: '10 LINES',
    symbols: { lemon: 'Lemon', cherry: 'Cherry', orange: 'Orange', plum: 'Plum', grapes: 'Grapes', melon: 'Watermelon', bell: 'Golden Bell', seven: 'Red 7', star: 'Star (scatter)' },
    weights: { lemon: 6, cherry: 6, orange: 6, plum: 6, grapes: 4, melon: 4, bell: 3, seven: 2, star: 1 },
    scatters: [{ id: 'star', sym: 'star', name: 'Stars anywhere', pays: { 3: 2, 4: 10, 5: 50 } }],
    fs: { sym: 'star', spins: { 3: 8, 4: 12, 5: 16 }, retrigger: { 3: 3, 4: 5, 5: 8 }, maxSpins: 30, boost: { lemon: 3 }, capX: 5000,
      weights: { lemon: 10, cherry: 6, orange: 6, plum: 6, grapes: 4, melon: 4, bell: 3, seven: 2, star: 1 } },
    entries: [
      F('lemon', { 2: 1, 3: 5, 4: 20, 5: 80 }), F('seven', { 3: 50, 4: 200, 5: 1000 }), F('bell', { 3: 25, 4: 100, 5: 300 }),
      F('grapes', MID), F('melon', MID), F('cherry', { 3: 5, 4: 20, 5: 60 }), F('orange', { 3: 5, 4: 20, 5: 60 }), F('plum', { 3: 5, 4: 20, 5: 60 })
    ],
    feature: 'Lemons are the only symbol that pays for two in a row from reel 1. Three, four or five lemons pay their own row instead of the two-lemon award on the same line. Three or more Stars anywhere pay a scatter award and start 8, 12 or 16 Lemon Spins. During Lemon Spins every lemon award is tripled and lemons come up more often; 3 or more Stars during the feature add 3, 5 or 8 more spins (at most 30 in all).',
    ending: 'The feature ends when its spins run out. The base spin and all Lemon Spins are added and paid once; one round never pays more than 5,000 times your stake.',
    features: { gamble: true, jackpot: true, gambleAfterFeature: true, freeSpinsRound: true }, legacy,
    fixtures: [
      { name: 'zero win (two cherries do not pay)', grid: [['plum', 'cherry', 'orange'], ['grapes', 'cherry', 'melon'], ['lemon', 'plum', 'bell'], ['orange', 'melon', 'grapes'], ['bell', 'orange', 'plum']], expect: [] },
      { name: 'two lemons pay on line 1', grid: [['plum', 'lemon', 'orange'], ['grapes', 'lemon', 'melon'], ['cherry', 'plum', 'bell'], ['orange', 'melon', 'grapes'], ['bell', 'orange', 'plum']], expect: [{ line: 0, entry: 'lemon', count: 2 }] },
      { name: 'four lemons replace the two-lemon award', grid: [['plum', 'lemon', 'orange'], ['grapes', 'lemon', 'melon'], ['cherry', 'lemon', 'bell'], ['orange', 'lemon', 'grapes'], ['bell', 'orange', 'plum']], expect: [{ line: 0, entry: 'lemon', count: 4 }] },
      { name: 'three stars start 8 Lemon Spins; a lemon line in a spin pays triple', fx: { base: [['star', 'plum', 'cherry'], ['grapes', 'star', 'melon'], ['cherry', 'plum', 'star'], ['orange', 'melon', 'grapes'], ['bell', 'orange', 'plum']], spins: [[['plum', 'lemon', 'orange'], ['grapes', 'lemon', 'melon'], ['cherry', 'lemon', 'bell'], ['orange', 'melon', 'grapes'], ['bell', 'orange', 'plum']]] }, expect: { featureSteps: 8, wins: ['S:star:3', 'L:lemon:3'] } },
      { name: 'three stars during the feature add 3 spins', fx: { base: [['star', 'plum', 'cherry'], ['grapes', 'star', 'melon'], ['cherry', 'plum', 'star'], ['orange', 'melon', 'grapes'], ['bell', 'orange', 'plum']], spins: [[['star', 'plum', 'cherry'], ['grapes', 'star', 'melon'], ['cherry', 'plum', 'star'], ['orange', 'melon', 'grapes'], ['bell', 'orange', 'plum']]] }, expect: { featureSteps: 11, wins: ['S:star:3', 'S:star:3'] } }
    ],
    play: playFreeSpins, replay: replayFreeSpins
  },
  {
    id: 'ruby-classic-15', version: 2, family: 'lines', board: { reels: 5, rows: 3 }, lines: 15, label: '15 LINES',
    symbols: { cherry: 'Cherry', plum: 'Plum', bar1: 'Single Ruby Bar', bar2: 'Double Ruby Bar', bar3: 'Triple Ruby Bar', seven: 'Red 7', star: 'Star (scatter)' },
    weights: { cherry: 9, plum: 9, bar1: 4, bar2: 3, bar3: 2, seven: 2, star: 1 },
    scatters: [{ id: 'star', sym: 'star', name: 'Stars anywhere', pays: { 3: 2, 4: 10, 5: 50 } }],
    fs: { sym: 'star', spins: { 3: 8, 4: 12, 5: 15 }, retrigger: { 3: 2, 4: 4, 5: 6 }, maxSpins: 25, mult: { start: 1, step: 1, cap: 5 }, capX: 5000 },
    entries: [
      F('seven', { 3: 60, 4: 250, 5: 1000 }), F('bar3', { 3: 40, 4: 120, 5: 400 }, { name: 'Triple bars' }), F('bar2', { 3: 20, 4: 60, 5: 200 }, { name: 'Double bars' }),
      F('bar1', { 3: 10, 4: 30, 5: 100 }, { name: 'Single bars' }), { id: 'anybar', name: 'Any mixed bars', set: ['bar1', 'bar2', 'bar3'], pays: { 3: 5, 4: 15, 5: 50 } },
      F('cherry', { 3: 5, 4: 15, 5: 40 }), F('plum', { 3: 5, 4: 15, 5: 50 })
    ],
    feature: 'Ruby bars come as single, double and triple bars. Matching bars pay their own row; a line that mixes bar sizes pays the lower "Any mixed bars" row. The win display names the numbered line and the table row used. Three or more Stars anywhere pay a scatter award and start 8, 12 or 15 Ruby Spins. In Ruby Spins a multiplier starts at x1 and grows by 1 after every spin that wins, up to x5; every win is multiplied by it. 3 or more Stars during the feature add 2, 4 or 6 spins (25 at most).',
    ending: 'The feature ends when its spins run out. The base spin and all Ruby Spins are added and paid once; one round never pays more than 5,000 times your stake.',
    features: { gamble: true, jackpot: true, gambleAfterFeature: true, freeSpinsRound: true }, legacy,
    fixtures: [
      { name: 'zero win', grid: [['plum', 'bar1', 'seven'], ['bar2', 'cherry', 'plum'], ['seven', 'plum', 'bar3'], ['cherry', 'bar3', 'plum'], ['bar1', 'seven', 'cherry']], expect: [] },
      { name: 'three triple bars on line 1', grid: [['plum', 'bar3', 'seven'], ['plum', 'bar3', 'cherry'], ['seven', 'bar3', 'cherry'], ['cherry', 'plum', 'plum'], ['bar1', 'seven', 'cherry']], expect: [{ line: 0, entry: 'bar3', count: 3 }] },
      { name: 'mixed bars pay the lower row', grid: [['plum', 'bar1', 'seven'], ['plum', 'bar3', 'cherry'], ['seven', 'bar2', 'cherry'], ['cherry', 'plum', 'plum'], ['bar1', 'seven', 'cherry']], expect: [{ line: 0, entry: 'anybar', count: 3 }] },
      { name: 'three stars start 8 Ruby Spins; the multiplier grows after a win', fx: { base: [['star', 'bar1', 'cherry'], ['bar2', 'star', 'plum'], ['seven', 'cherry', 'star'], ['plum', 'bar1', 'bar3'], ['cherry', 'bar2', 'plum']], spins: [[['plum', 'bar3', 'seven'], ['plum', 'bar3', 'cherry'], ['seven', 'bar3', 'cherry'], ['cherry', 'plum', 'plum'], ['bar1', 'seven', 'cherry']], [['plum', 'bar3', 'seven'], ['plum', 'bar3', 'cherry'], ['seven', 'bar3', 'cherry'], ['cherry', 'plum', 'plum'], ['bar1', 'seven', 'cherry']]] }, expect: { featureSteps: 8, wins: ['S:star:3', 'L:bar3:3', 'L:bar3:3'] } }
    ],
    play: playFreeSpins, replay: replayFreeSpins
  },
  {
    id: 'super-hot-20', version: 2, family: 'lines', board: { reels: 5, rows: 3 }, lines: 20, label: '20 LINES',
    symbols: { cherry: 'Cherry', lemon: 'Lemon', orange: 'Orange', plum: 'Plum', grapes: 'Grapes', melon: 'Watermelon', seven: 'Red 7', star: 'Star (scatter)' },
    weights: { cherry: 12, lemon: 12, orange: 12, plum: 12, grapes: 8, melon: 8, seven: 4, star: 2 },
    entries: [F('seven', { 3: 20, 4: 200, 5: 1000 }), F('grapes', { 3: 10, 4: 40, 5: 100 }), F('melon', { 3: 10, 4: 40, 5: 100 }), F('cherry', { 2: 1, 3: 4, 4: 10, 5: 40 }), F('lemon', { 3: 4, 4: 10, 5: 40 }), F('orange', { 3: 4, 4: 10, 5: 40 }), F('plum', { 3: 4, 4: 10, 5: 40 })],
    scatters: [{ id: 'star', sym: 'star', name: 'Stars anywhere', pays: { 3: 2, 4: 10, 5: 50 } }],
    fs: { sym: 'star', spins: { 3: 10, 4: 15, 5: 20 }, retrigger: { 3: 5, 4: 8, 5: 12 }, maxSpins: 40, mult: { start: 2, step: 0, cap: 2 }, capX: 5000,
      weights: { cherry: 12, lemon: 12, orange: 12, plum: 12, grapes: 8, melon: 8, seven: 4, star: 5 } },
    feature: 'Fruits and sevens pay on 20 lines. Stars pay anywhere on the screen, as a multiple of the total stake, separately from line wins; both are added when they land together. Three or more Stars also start 10, 15 or 20 Star Spins in which every win pays double and Stars come up more often; 3 or more Stars during the feature add 5, 8 or 12 spins (40 at most).',
    ending: 'The feature ends when its spins run out. The base spin and all Star Spins are added and paid once; one round never pays more than 5,000 times your stake.',
    features: { gamble: true, jackpot: true, gambleAfterFeature: true, freeSpinsRound: true }, legacy,
    fixtures: [
      { name: 'zero win', grid: [['lemon', 'plum', 'orange'], ['grapes', 'cherry', 'melon'], ['plum', 'star', 'lemon'], ['orange', 'melon', 'grapes'], ['melon', 'orange', 'plum']], expect: [] },
      { name: 'three stars and a line win together (base spin of a feature round)', fx: { base: [['star', 'grapes', 'plum'], ['lemon', 'grapes', 'star'], ['orange', 'grapes', 'cherry'], ['star', 'melon', 'lemon'], ['plum', 'orange', 'lemon']], spins: [] }, expect: { featureSteps: 10, wins: ['L:grapes:3', 'S:star:3'] } },
      { name: 'three stars start 10 Star Spins; wins in the feature pay double', fx: { base: [['star', 'grapes', 'plum'], ['lemon', 'grapes', 'star'], ['orange', 'grapes', 'cherry'], ['star', 'melon', 'lemon'], ['plum', 'orange', 'lemon']], spins: [[['cherry', 'lemon', 'plum'], ['grapes', 'lemon', 'melon'], ['plum', 'lemon', 'orange'], ['orange', 'melon', 'grapes'], ['melon', 'orange', 'plum']]] }, expect: { featureSteps: 10, wins: ['L:grapes:3', 'S:star:3', 'L:lemon:3'] } }
    ],
    play: playFreeSpins, replay: replayFreeSpins
  },
  {
    id: 'hot-melon-5', version: 2, family: 'lines', board: { reels: 5, rows: 3 }, lines: 5, label: '5 LINES',
    symbols: { cherry: 'Cherry', lemon: 'Lemon', orange: 'Orange', plum: 'Plum', melon: 'Watermelon', bell: 'Golden Bell', seven: 'Red 7', star: 'Star (scatter)' },
    weights: { cherry: 6, lemon: 6, orange: 6, plum: 6, melon: 5, bell: 3, seven: 2, star: 1 },
    scatters: [{ id: 'star', sym: 'star', name: 'Stars anywhere', pays: { 3: 2, 4: 10, 5: 50 } }],
    fs: { sym: 'star', spins: { 3: 8, 4: 10, 5: 12 }, retrigger: { 3: 2, 4: 4, 5: 6 }, maxSpins: 24, mult: { start: 1, step: 1, cap: 8, on: 'spin' }, capX: 5000 },
    entries: [
      { id: 'melonrow', name: 'Full melon row (middle line only)', set: ['melon'], lines: [0], pays: { 5: 500 } },
      F('seven', { 3: 50, 4: 200, 5: 1000 }), F('bell', { 3: 25, 4: 100, 5: 300 }), F('melon', { 3: 15, 4: 50, 5: 150 }),
      F('cherry', { 2: 1, 3: 5, 4: 20, 5: 50 }), F('lemon', LOW), F('orange', LOW), F('plum', LOW)
    ],
    feature: 'Five watermelons across the middle line (line 1) pay the special Full melon row, which replaces the ordinary five-melon award on that line. Five melons on any other line pay the ordinary row. Other lines settle normally. Three or more Stars anywhere pay a scatter award and start 8, 10 or 12 Melon Spins. In Melon Spins the multiplier rises by 1 after EVERY spin, win or not (x1, x2, x3 … up to x8) and multiplies every win; 3 or more Stars during the feature add 2, 4 or 6 spins (24 at most).',
    ending: 'The feature ends when its spins run out. The base spin and all Melon Spins are added and paid once; one round never pays more than 5,000 times your stake.',
    features: { gamble: true, jackpot: true, gambleAfterFeature: true, freeSpinsRound: true }, legacy,
    fixtures: [
      { name: 'zero win', grid: [['lemon', 'plum', 'orange'], ['bell', 'orange', 'melon'], ['plum', 'lemon', 'cherry'], ['orange', 'melon', 'bell'], ['melon', 'orange', 'plum']], expect: [] },
      { name: 'full melon row on the middle line', grid: [['lemon', 'melon', 'orange'], ['bell', 'melon', 'plum'], ['plum', 'melon', 'cherry'], ['orange', 'melon', 'bell'], ['lemon', 'melon', 'plum']], expect: [{ line: 0, entry: 'melonrow', count: 5 }] },
      { name: 'five melons on the top line pay the ordinary row', grid: [['melon', 'lemon', 'orange'], ['melon', 'bell', 'plum'], ['melon', 'plum', 'cherry'], ['melon', 'orange', 'bell'], ['melon', 'cherry', 'plum']], expect: [{ line: 1, entry: 'melon', count: 5 }] },
      { name: 'three stars start 8 Melon Spins; the multiplier rises every spin', fx: { base: [['star', 'lemon', 'orange'], ['bell', 'star', 'plum'], ['plum', 'lemon', 'star'], ['orange', 'plum', 'bell'], ['lemon', 'orange', 'plum']], spins: [[['lemon', 'melon', 'orange'], ['bell', 'melon', 'plum'], ['plum', 'melon', 'cherry'], ['orange', 'melon', 'bell'], ['lemon', 'orange', 'plum']], [['lemon', 'melon', 'orange'], ['bell', 'melon', 'plum'], ['plum', 'melon', 'cherry'], ['orange', 'melon', 'bell'], ['lemon', 'orange', 'plum']], [['lemon', 'melon', 'orange'], ['bell', 'melon', 'plum'], ['plum', 'melon', 'cherry'], ['orange', 'melon', 'bell'], ['lemon', 'orange', 'plum']]] }, expect: { featureSteps: 8, wins: ['S:star:3', 'L:melon:4', 'L:melon:4', 'L:melon:4'] } }
    ],
    play: playFreeSpins, replay: replayFreeSpins
  },
  {
    id: 'crown-of-sevens', version: 2, family: 'lines', board: { reels: 5, rows: 3 }, lines: 5, label: '5 LINES',
    symbols: { seven: 'Red 7', crown: 'Crown (substitutes for 7)', bell: 'Golden Bell', grapes: 'Grapes', cherry: 'Cherry', lemon: 'Lemon', orange: 'Orange', plum: 'Plum', star: 'Star (scatter)' },
    weights: { cherry: 6, lemon: 6, orange: 6, plum: 6, grapes: 4, bell: 3, seven: 2, crown: 2, star: 1 },
    scatters: [{ id: 'star', sym: 'star', name: 'Stars anywhere', pays: { 3: 2, 4: 10, 5: 50 } }],
    fs: { sym: 'star', spins: { 3: 8, 4: 10, 5: 12 }, retrigger: { 3: 3, 4: 5, 5: 7 }, maxSpins: 24, mult: { start: 2, step: 0, cap: 2 }, capX: 5000,
      weights: { cherry: 5, lemon: 5, orange: 5, plum: 5, grapes: 4, bell: 3, seven: 4, crown: 6, star: 1 } },
    entries: [
      F('seven', { 3: 60, 4: 250, 5: 1000 }, { name: 'Natural 7s' }),
      { id: 'crown7', name: 'Crown-assisted 7s', set: ['seven'], subs: ['crown'], subsAlone: true, pays: { 3: 25, 4: 100, 5: 400 } },
      F('bell', { 3: 25, 4: 100, 5: 300 }), F('grapes', MID), F('cherry', { 2: 1, 3: 5, 4: 20, 5: 50 }), F('lemon', LOW), F('orange', LOW), F('plum', LOW)
    ],
    feature: 'The crown substitutes only for the 7. A line of natural sevens pays the Natural 7s row; a line completed with one or more crowns (or made only of crowns) pays the lower Crown-assisted row, and the substituted positions are highlighted in gold. Crowns never complete fruit or bell lines. Three or more Stars anywhere pay a scatter award and start 8, 10 or 12 Crown Spins: crowns and sevens come up much more often and every win pays double; 3 or more Stars during the feature add 3, 5 or 7 spins (24 at most).',
    ending: 'The feature ends when its spins run out. The base spin and all Crown Spins are added and paid once; one round never pays more than 5,000 times your stake.',
    features: { gamble: true, jackpot: true, gambleAfterFeature: true, freeSpinsRound: true }, legacy,
    fixtures: [
      { name: 'zero win (crown does not help fruits)', grid: [['lemon', 'plum', 'orange'], ['bell', 'crown', 'grapes'], ['lemon', 'plum', 'cherry'], ['orange', 'grapes', 'bell'], ['grapes', 'orange', 'plum']], expect: [] },
      { name: 'natural sevens', grid: [['lemon', 'seven', 'orange'], ['bell', 'seven', 'grapes'], ['plum', 'seven', 'cherry'], ['orange', 'grapes', 'bell'], ['grapes', 'orange', 'plum']], expect: [{ line: 0, entry: 'seven', count: 3 }] },
      { name: 'crown-assisted sevens', grid: [['lemon', 'seven', 'orange'], ['bell', 'crown', 'grapes'], ['plum', 'seven', 'cherry'], ['orange', 'seven', 'bell'], ['grapes', 'orange', 'plum']], expect: [{ line: 0, entry: 'crown7', count: 4 }] },
      { name: 'three stars start 8 Crown Spins; wins in the feature pay double', fx: { base: [['star', 'lemon', 'orange'], ['bell', 'star', 'plum'], ['plum', 'lemon', 'star'], ['orange', 'plum', 'bell'], ['lemon', 'orange', 'plum']], spins: [[['lemon', 'seven', 'orange'], ['bell', 'seven', 'grapes'], ['plum', 'seven', 'cherry'], ['orange', 'grapes', 'bell'], ['grapes', 'orange', 'plum']]] }, expect: { featureSteps: 8, wins: ['S:star:3', 'L:seven:3'] } }
    ],
    play: playFreeSpins, replay: replayFreeSpins
  }
];
