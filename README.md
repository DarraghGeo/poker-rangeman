# Poker Range Manager

A JavaScript library for parsing, managing, filtering and analysing poker hand ranges: range notation, dead cards, how a range hits a board, equity against another range, hand strength rankings and blockers. Hand evaluation uses [poker-extval](https://github.com/DarraghGeo/poker-extval); equity uses [poker-bitvaljs](https://github.com/DarraghGeo/poker-bitvaljs).

> **Version 4.** A rewrite for speed: per-hand equity and range-vs-range reports in milliseconds, board filters
> on every combo at once, synchronous equity, and a new typed-array [core API](#core-api). All equity comes from
> poker-bitvaljs; hand evaluation from poker-extval 6. The `RangeManager` API keeps 3.8's methods and options. See [Version 4](#version-4) and [BENCHMARKS.md](BENCHMARKS.md).

## Table of Contents

- [Version 4](#version-4)
  - [What changed](#what-changed)
  - [Core API](#core-api)
  - [Workers](#workers)
  - [Synchronous equity](#synchronous-equity)
  - [Browsers and bundlers](#browsers-and-bundlers)
  - [Breaking changes](#breaking-changes)
- [Installation](#installation)
- [Quick Start](#quick-start)
- [API Reference](#api-reference)
  - [Constructor](#constructor)
  - [Query Methods](#query-methods)
  - [Filtering Methods](#filtering-methods)
  - [Evaluation Options](#evaluation-options)
  - [Evaluation Methods](#evaluation-methods)
  - [Equity Methods](#equity-methods)
  - [Strength, Breakdown and Blockers](#strength-breakdown-and-blockers)
  - [Range vs Range Analysis](#range-vs-range-analysis)
  - [Board Texture](#board-texture)
  - [Combo Weights](#combo-weights)
- [Range Notation Guide](#range-notation-guide)
- [Hand Strength Criteria](#hand-strength-criteria)
- [Method Chaining Examples](#method-chaining-examples)
- [Examples](#examples)
- [TypeScript](#typescript)
- [Releasing](#releasing)

## Version 4

### What changed

Version 4 keeps the `RangeManager` API (now the compatibility layer) and rewrites what's underneath:

- **Equity** comes entirely from [poker-bitvaljs](https://github.com/DarraghGeo/poker-bitvaljs). 3.8 ran its
  `compareRange` once per hand. Version 4 uses `compareRangeHands` (poker-bitvaljs 1.11): one call gives every hero hand's
  and every villain hand's wins, ties and losses, so `against()` + `compare()` costs about one 3.8 hand. Range totals use
  `compareRange`. poker-rangeman has no equity code of its own: `src/core/bitval-equity.js` only maps combo ids to
  poker-bitvaljs's range entries and its per-hand rows back to arrays.
- **Hand classification** comes from [poker-extval 6](https://github.com/DarraghGeo/poker-extval)'s core, which
  classifies all 1,326 combos on a board at once into flag bits. `makesHand`, `breakdown`, `handClasses`, ranking and
  capping read those bits and scores instead of building an evaluation object per hand.
- **Ranges** in the core are `Float64Array(1326)` weights indexed by combo id; set operations are single passes.
- **Caching**: notation strings and segments are parsed once; `toNotation()` is worked out once per range.
- **Workers**: poker-bitvaljs's own Web Workers, in browsers; see [Workers](#workers).

[BENCHMARKS.md](BENCHMARKS.md) has the full table (`npm run bench`). Some timings (Node 22, one thread):

| Operation | 4.0 | 3.8.0, for scale |
| --- | --- | --- |
| `getEquity` per hand, flop (174 vs 202 combos) | 16 ms | about 0.5–0.7 s |
| `getEquity` per hand, flop (about 570 combos each) | 38 ms | about 4–6 s |
| `against()` + `compare()`, flop | 16 ms | about 0.9–1.4 s |
| `against()` + `compare()`, river | 4 ms | about 55 ms |
| `makesHand`, flop | 0.4 ms | about 25 ms |
| `handClasses`, flop | 0.6 ms | about 18 ms |

### Core API

The core works on combo ids and typed arrays, for engines that analyse many spots. It's exported from
`poker-rangeman` and `poker-rangeman/core`.

```javascript
import { Range, Board } from 'poker-rangeman/core';

const hero = Range.from('66+,A9s+,KTs+,QTs+,JTs,T9s,ATo+,KJo+');
const villain = Range.from('22-88,A2s-A8s,K9s,Q9s+,J9s+,T8s+,97s+,87s,76s,A9o-AJo,KTo-KQo,QJo');

const spot = await hero.vs(villain, ['Ad', '7c', '6h']);   // every combo, both sides, one poker-bitvaljs call
spot.hero.total();                  // { win, tie, lose, equity: 0.600 }
spot.hero.equity;                   // Float64Array(1326) by combo id (NaN when not in the range)
spot.villain.equity;                // villain's combos against hero's range
spot.hero.above(0.75).toNotation(); // a Range of hero's strong hands

const board = await Board.from(['Ad', '7c', '6h']);
board.matching(hero, ['Top Pair', 'Overpair']);           // flag bits, all combos at once
board.strongest(hero, 0.2);                               // by made-hand score
```

| `Range` | |
| --- | --- |
| `Range.from(input, { dead })` | Notation, an array of exact hands, an object of weights, or a Range |
| `weights`, `ids`, `size`, `weightedSize`, `isWeighted` | Weight by combo id (`Float64Array(1326)`), the ids in the range |
| `has(hand)`, `weightOf(hand)`, `hands()`, `toObject()`, `toNotation()` | Hands as strings or ids |
| `include`, `exclude`, `intersect`, `scale`, `setWeight` | Same weight rules as `RangeManager` |
| `filter((id, weight) => …)`, `withoutCards`, `withSuit`, `suitedOf` | Filters |
| `vs(villain, board, { dead, iterations, workers })` | A `Matchup` (below), from one poker-bitvaljs `compareRangeHands` call |
| `board.strongest(range, share, { ties })` / `board.weakest(...)` | As `RangeManager`'s: `ties: 'split'` for exactly the share, default `'keep'` keeps the whole tied group |

A `Matchup` has `hero` and `villain` sides, each with `range`, `win`, `tie`, `lose` and `equity` (all
`Float64Array(1326)`, by combo id), plus `total()`, `between(min, max)`, `above(min)`, `below(max)` and `byHand()`.

**Slices by equity and blockers.** `side.strongest(share, { ties })` and `side.weakest(share, { ties })` give the
strongest or weakest share of a side's weight, ordered by its equity in the matchup (not by made hand, which differs
before the river and with card removal), as a `Range` whose `weights` is the slice's weight vector. With
`ties: 'split'`, combos of equal equity share the last slot pro rata, so the slice holds exactly the share; combos that
can't be dealt are left out. `sliceByEquity(weights, equity, share, { from, ties })` does the same on any pair of
vectors by combo id and returns the weight vector. `blockedShare(ids, weights)` gives, for each combo, the share of a
weight vector's total held by combos sharing a card with it (exactly 0 when it blocks nothing). All are synchronous:

```javascript
await ready();
const spot = Range.from(hero).vsSync(villain, turn);
const value = spot.villain.strongest(0.25, { ties: 'split' });   // villain's strongest 25% by equity
const vsValue = Range.from(hero).vsSync(value, turn);            // hero's equity against it
const blocks = blockedShare(spot.hero.range.ids, value.weights); // how much of it each hero combo blocks
```

A `Board` has every combo's poker-extval flag bits (`lo`, `hi`), `strength` and `score`, and `has(id, flag)`,
`matching(range, criteria)`, `rank(range)`, `strongest(range, share)` and `weakest(range, share)`. Card numbers are
`rank * 4 + suit` (`'2s'` = 0 … `'Ac'` = 51), as in poker-extval; `HAND_STRINGS[id]` and `idOfHand(hand)` convert
combo ids. In the core, dead cards remove the combos that hold them from both ranges.

**Reports.** A `Matchup` gives the same reports as `RangeManager`, computed straight from its arrays: `buckets(options)`,
`compare(options)` (advantages, shapes, capping, nuts, hand classes and flags side by side) and
`compareTo(reference, options)` (its `common`, `missing` and `extra` are Ranges). A `Board` has `handClasses(range)` and
`breakdown(range)`. Options and defaults are `RangeManager`'s (`bands`, `shape`, `nuts`, `street`). They cost about the
same as `vs()` itself: on the river, `vs()` + `compare()` takes about 1.5 ms.

```javascript
const spot = await hero.vs(villain, ['Ad', '7c', '6h', '2s', 'Kd']);
const report = spot.compare();            // same numbers as RangeManager's compare()
report.advantage.nut;                     // hero's effective-nut share minus villain's
report.hero.shape.dominant;               // 'linear', 'polarized', 'condensed' or null
spot.compareTo('77+,ATs+,KQs,AJo+').distance;
```

**Per-card and per-runout equity.** `vs()` / `vsSync()` take `byCard: true` (flop or turn) and `byRunout: true`
(flop), from poker-bitvaljs 1.13's options in the same single pass. Each side then has:

- `byCard`: `{ win, tie, lose, equity }`, each a `Float64Array(1326 * 52)` indexed `id * 52 + card` (card numbers as
  above). On the flop each turn + river runout counts toward both of its cards, so a combo's counts over all cards sum
  to twice its totals; on the turn they sum to the totals.
- `byRunout` (flop): `{ equity, n, rowOf }`, kept in poker-bitvaljs's row order rather than by combo id (by id it would
  be ~12 MB per side, mostly empty): a combo's equity on runout `k` is `equity[rowOf[id] * n + k]`, with `rowOf[id]`
  -1 for combos not in the range. The `Matchup` has `runouts` (card numbers, `runoutSize` = 2 per runout, `n` = 1,176
  runouts) to tell which cards runout `k` is.

Entries are NaN for combos not in the range and for cards on the board, dead or in the hand. A combo that meets
nothing on a card (every opposing combo blocked) has exact 0/0/0 counts and NaN equity. The options throw on preflop
and river boards. A ~300 × 300 turn with `byCard` takes about 3–5 ms (about 2 ms without it); a ~470 × 300 flop with both options about 65 ms
(about 22 ms without them).

```javascript
await ready();
const spot = Range.from(hero).vsSync(villain, turn, { byCard: true });
const id = idOfHand('KhKs');
spot.hero.byCard.equity[id * 52 + cardIndex('Kd')];   // KhKs's equity if the river is the Kd

const flop = Range.from(hero).vsSync(villain, ['Ad', '7c', '6h'], { byRunout: true });
const { equity, n, rowOf } = flop.hero.byRunout;
equity[rowOf[id] * n + 0];                            // on runout 0: cards flop.runouts[0] and flop.runouts[1]
```

### Workers

`vs()` takes `workers: true` to let poker-bitvaljs use its Web Workers (browsers; default `false`). Postflop results
are exact either way. poker-bitvaljs keeps its workers between calls; `terminateWorkers()` stops them. In Node,
equity runs on the calling thread: a flop matchup takes about 20 ms.

### Synchronous equity

For code that can't `await`, the equity methods have synchronous twins, built on poker-bitvaljs 1.12's
`compareRangeHandsSync`. Call `await ready()` once (it loads poker-bitvaljs and poker-extval); after that:

```javascript
import { RangeManager, Range, ready } from 'poker-rangeman';
await ready();

const spot = new RangeManager(opener).againstSync(defender, ['Ad', '7c', '6h']);
spot.compareSync().advantage.nut;
new RangeManager(opener).equitySync(defender, flop).equity;
Range.from(opener).vsSync(defender, flop).compare();
```

| Async | Sync |
| --- | --- |
| `equity`, `equityByHand` | `equitySync`, `equityByHandSync` |
| `getEquity`, `against` | `getEquitySync`, `againstSync` (return the `RangeManager`) |
| `buckets`, `compare`, `compareTo` | `bucketsSync`, `compareSync`, `compareToSync` |
| `bluffCandidates` | `bluffCandidatesSync` |
| `Range#vs`, `Matchup#compareTo` | `Range#vsSync`, `Matchup#compareToSync` |

The results are identical to the async methods, and each pair is one implementation. Synchronous calls run on the
calling thread (no Web Workers) and block until done: a flop matchup takes about 20 ms. Before `ready()` they throw
"Call `await ready()` first". `Board.fromSync` and the equity filters after `getEquity` were already synchronous.

### Browsers and bundlers

Everything is browser-safe: poker-rangeman uses no Node built-ins. `npm run test:browser` bundles the package with
esbuild, runs it in headless Chromium and checks the results match Node. For poker-bitvaljs's Web Workers, see its
`workerUrl` option.

Bundle size: an app bundle with esbuild is about 400 KB unminified: poker-rangeman 153 KB, poker-bitvaljs 132 KB and
poker-extval 112 KB, one copy each. poker-extval 6 depends on poker-rangeman 4, so npm and bundlers share
the app's copy.

### Breaking changes

The public `RangeManager` API keeps 3.8's methods and options, and the 3.8 unit tests pass unchanged apart from two
that inspected internals. What changed:

- **Key and kicker cards** are poker-extval's for the board followed by the hole cards (its core's order). When the
  board and the hand share a rank, the listed card can differ from 3.8's, which evaluated the hole cards first: for
  example J-T-9-8-7 with `Jc` in hand and `Jd` on the board lists the board's `Jd`. `getObject()`/`evaluateHand()`,
  `hitsHand`/`hitsHandBoth` and `hasKicker`/`hasKeyCard`/`getKeyCards` all use this order; strict `hitsHand` and the
  key-card filters now read poker-extval's core (about 40x faster).
- **Straight draws** follow poker-extval 6's corrected outs: an out counts only when its straight beats the board's own
  straight with the same card, so a few draws 3.8 reported (on poker-extval 5.2), such as 4-2 on 7-9-6-8, are gone
  (about 0.2% of hands). This affects straight-draw criteria, `breakdown()` flags and the oesd/gutshot hand classes.

- **Preflop per-hand equity** is still a Monte Carlo estimate, now from boards shared by every hand rather than
  separate samples per hand, so individual estimates differ from 3.8's by sampling noise. Postflop is exact, as before.
- **A hand that blocks every villain combo meets nothing.** Its counts are exactly 0 and its equity `null` (`NaN` in the
  core). 4.0.0-beta.0 to beta.4 had their own equity engine, which counted by subtraction and could leave a tiny float
  remainder there, giving a meaningless equity (e.g. −0.08) with fractional weights. Equity now comes from
  poker-bitvaljs's `compareRangeHands`, which reports exactly 0.
- **Core API (since the earlier betas):** the `seed` option, `Matchup#runouts`, `setWorkerUrl`, `AUTO_WORK`,
  `rangeEquity` and `runoutCount` are gone with the engine; `Matchup#compareTo` is async (`compareToSync` is its
  synchronous twin); `workers` is a boolean passed to poker-bitvaljs.
- **Range shape** (`shape` in `buckets()`, `compare()` and `compareTo()`) is scored from each range's own hands on
  the board, not from equity against villain, so a range's shape no longer changes with the other range. Value plus
  air now scores 1 polarized, linear needs medium hands, `shape.equity` is gone, `shape` is `null` preflop, and
  `shape.topMin` / `shape.bottomMax` set the tiers. See [Range shape](#range-shape).
- **Private methods** (`_computeEquity`, `_handEquity`, the notation parsers, the report helpers and similar) are gone
  or moved into `src/core`.
- **New draw flags** from poker-extval 6: `isNutFlushDraw`, `isNutBackdoorFlushDraw`, `isDoubleGutshot`,
  `isBackdoorStraightDraw` and `isBackdoorComboDraw` appear in `getObject()`/`evaluateHand()` evaluations,
  `breakdown()` and `compare().flags`, and work as criteria ('Nut Flush Draw', 'Nut Backdoor Flush Draw',
  'Double Gutshot', 'Backdoor Straight Draw', 'Backdoor Combo Draw'). Nothing else in those results changes.
- **poker-extval 6.1** (poker-rangeman 4.1): on a paired board, a two pair made of the board's pair plus a pair
  that uses a hole card also holds that pair's label, so 'Bottom Pair' takes A-5 on 9-9-5 and 'Overpair' K-K
  there (and 'Middling Pair' 7-7). The new `isBoardPaired` flag appears in evaluations and `breakdown()`, and works as
  a criterion ('Board Paired') with `makesHand` (never `hitsHand`, as its key cards are board cards). Hand classes are unchanged: those hands are still `twoPair`.
- **Dependencies**: poker-bitvaljs 1.12, and poker-extval as a **peer dependency** (`^6.1.0`), so an app has
  one copy of it. npm 7+ installs it automatically; with other package managers, install `poker-extval` yourself.
  poker-rangeman reads its flags through poker-extval's own `hasFlag()`, so later layout changes don't break it.

## Installation

```bash
npm install poker-rangeman
```

The library uses ES modules and requires Node.js 20.19+ or 22.13+ (the versions poker-extval supports). It's available on [npm](https://www.npmjs.com/package/poker-rangeman).

## Quick Start

```javascript
import { RangeManager } from 'poker-rangeman';

// Create a range from notation
const rm = new RangeManager('22+,AKs,AKo');

// Query the range
console.log(rm.size());           // 94
console.log(rm.contains('AcKc')); // true
console.log(rm.toString());       // "22,33,44,55,66,77,88,99,TT,JJ,QQ,KK,AA,AKs,AKo"

// Filter by dead cards
const filtered = rm.exclude(['Ah', 'Kd']);
console.log(filtered.size());     // 92

// Filter by hand strength (requires board cards)
const board = ['Ah', 'Kd', 'Qc', 'Js', 'Th'];
const pairs = await rm.makesHand(['Pair'], board);
console.log(pairs.toString());

// Filter by suit
const spadeHands = rm.hasSuit('s');      // Hands with at least one spade
const heartSuited = rm.suitedOf('h');     // Hands suited in hearts
console.log(spadeHands.size());
console.log(heartSuited.toString());

// Use Rank X notation for all hands containing a specific rank
const allKHands = new RangeManager('KXo');  // All offsuit K hands (including KK)
const all5Suited = new RangeManager('5Xs');  // All suited 5 hands (excluding 55)
console.log(allKHands.size());              // 150
console.log(all5Suited.size());             // 48

// Use specific hand notation for exact hands
const specificHand = new RangeManager('5h2s');  // Exact hand: 5h2s
const combined = new RangeManager('5h2s,AKs,22+');  // Specific hand + other notation
console.log(specificHand.size());            // 1
console.log(combined.contains('5h2s'));     // true
```

## API Reference

### Constructor

#### `new RangeManager(input, deadCards?)`

Creates a new RangeManager instance.

**Parameters:**
- `input` (string | array | object): Range notation, an array of hands or notation, or an object of weights. Any part can carry a weight: see [Combo Weights](#combo-weights)
- `deadCards` (string[], optional): Array of dead cards (e.g., `['Ah', 'Kd']`). Hands containing them are removed immediately. Supports wildcards: `'Ax'` (all Aces), `'Xh'` (all hearts)

**Returns:** RangeManager instance

**Examples:**
```javascript
// From notation string
const rm1 = new RangeManager('22+,AKs,AKo');

// From array of hands
const rm2 = new RangeManager(['AcKc', 'AdKd', 'AhKh', 'AsKs']);

// With dead cards
const rm3 = new RangeManager('22+,AKs,AKo', ['Ah', 'Kd']);
```

**Throws:**
- `Error`: If input is empty or invalid type
- `Error`: If deadCards is not an array or contains an invalid card

---

### Query Methods

#### `toArray()`

Returns all hands in the filtered range as an array.

**Returns:** `string[]` - Array of normalized hand strings (e.g., `['AcKc', 'AdKd', ...]`)

**Example:**
```javascript
const rm = new RangeManager('AKs');
rm.toArray(); // ['AcKc', 'AdKd', 'AhKh', 'AsKs']
```

#### `getHands()`

Alias for `toArray()`.

**Returns:** `string[]` - Array of normalized hand strings

**Example:**
```javascript
const rm = new RangeManager('AKs');
rm.getHands(); // ['AcKc', 'AdKd', 'AhKh', 'AsKs']
```

#### `size()`

Returns the number of hands in the filtered range.

**Returns:** `number` - Count of hands

**Example:**
```javascript
const rm = new RangeManager('22+,AKs,AKo');
rm.size(); // 94
```

#### `contains(hand)`

Checks if a specific hand is in the filtered range.

**Parameters:**
- `hand` (string): Hand notation (e.g., `'AcKc'` or `'KcAc'`)

**Returns:** `boolean` - True if hand is in range

**Example:**
```javascript
const rm = new RangeManager('AKs');
rm.contains('AcKc'); // true
rm.contains('KcAc');  // true (normalized automatically)
rm.contains('QcJc');  // false
```

#### `toString()`

Returns the range as a compact notation string.

**Returns:** `string` - Range notation (e.g., `"22,33,44,AKs,AKo"`)

**Example:**
```javascript
const rm = new RangeManager('22+,AKs,AKo');
rm.toString(); // "22,33,44,55,66,77,88,99,TT,JJ,QQ,KK,AA,AKs,AKo"
```

#### `toNotation()`

Returns the range as an abbreviated notation string, using `+` and `-` notation where possible. Works correctly with dead cards - when hands are filtered by dead cards (via `exclude()` or `setDeadCards()`), the abbreviated notation reflects only the remaining hands.

**Returns:** `string` - Abbreviated range notation

**Example:**
```javascript
const rm = new RangeManager('22,33,44,55,66,77,88,99,TT,JJ,QQ,KK,AA,AKs');
rm.toString();    // "22,33,44,55,66,77,88,99,TT,JJ,QQ,KK,AA,AKs"
rm.toNotation();  // "22+,AKs"

const rm2 = new RangeManager('A2s,A3s,A4s,A5s,A6s,AJs');
rm2.toString();   // "A2s,A3s,A4s,A5s,A6s,AJs"
rm2.toNotation(); // "A2s-A6s,AJs"

// With dead cards - notation reflects filtered hands
const rm3 = new RangeManager('22-AA,AKs,AKo');
const filtered = rm3.exclude(['Ah', 'Kd']);
filtered.toNotation(); // Abbreviated notation without hands containing Ah or Kd

// Dead cards breaking up ranges still produce abbreviated notation
const rm4 = new RangeManager('22-AA');
const filtered2 = rm4.exclude(['Ah', 'Ad']); // Removes AA pair
filtered2.toNotation(); // "22-KK" (abbreviated, excluding AA)
```

---

### Filtering Methods

All filtering methods return a new `RangeManager` instance, allowing for method chaining. The original instance remains unchanged.

#### `exclude(input)`

Excludes hands from the range. Accepts either dead cards (array of 2-character card strings) or range notation/array of hands.

**Parameters:**
- `input` (string | string[]): 
  - If array of 2-character strings: treated as dead cards (e.g., `['Ah', 'Kd']`)
  - If string or array of 4-character strings: treated as range notation or hands to exclude

**Returns:** `RangeManager` - New instance with excluded hands removed

**Examples:**
```javascript
const rm = new RangeManager('AKs');

// Exclude by dead cards
const filtered1 = rm.exclude(['Ah']);
filtered1.size();        // 3 (removed AhKh)
rm.size();               // 4 (original unchanged)

// Exclude by range notation
const filtered2 = rm.exclude('AhKh');
filtered2.size();        // 3

// Exclude by array of hands
const filtered3 = rm.exclude(['AhKh', 'AdKd']);
filtered3.size();        // 2
```

#### `include(input)`

Adds hands to the range. Accepts range notation string or array of hands.

**Parameters:**
- `input` (string | array | object | RangeManager): Range notation, hands or weights (see [Combo Weights](#combo-weights))

**Returns:** `RangeManager` - New instance with included hands added

**Examples:**
```javascript
const rm = new RangeManager('AKs');

// Include by range notation
const expanded = rm.include('AKo');
expanded.size();         // 16 (4 suited + 12 offsuit)
expanded.toString();     // "AKs,AKo"

// Include by array of hands
const expanded2 = rm.include(['QcJc', 'QdJd']);
expanded2.size();        // 6
```

#### `intersect(input)`

Returns only hands that exist in both the current range and the input range.

**Parameters:**
- `input` (string | array | object | RangeManager): Range notation, hands or weights (see [Combo Weights](#combo-weights))

**Returns:** `RangeManager` - New instance with intersecting hands only

**Examples:**
```javascript
const rm1 = new RangeManager('22+,AKs,AKo');
const rm2 = new RangeManager('AKs,AKo,QQ+');

const intersection = rm1.intersect('QQ+');
intersection.size();     // Only QQ, KK, AA, AKs, AKo
intersection.toString();  // "QQ,KK,AA,AKs,AKo"
```

#### `hasSuit(suit)`

Filters the range to only include hands where at least one card matches the specified suit.

**Parameters:**
- `suit` (string): Suit to filter by (`'s'`, `'h'`, `'d'`, `'c'`)

**Returns:** `RangeManager` - New instance with filtered hands

**Example:**
```javascript
const rm = new RangeManager('AKs,AKo,22+');
const spadeHands = rm.hasSuit('s');
spadeHands.size();        // Hands with at least one spade
spadeHands.contains('AsKs'); // true
spadeHands.contains('AhKd'); // true (has spade in pairs)
rm.size();                // Original unchanged
```

**Throws:**
- `Error`: If suit is invalid

#### `suitedOf(suit)`

Filters the range to only include hands that are suited (both cards same suit) AND both cards match the specified suit.

**Parameters:**
- `suit` (string): Suit to filter by (`'s'`, `'h'`, `'d'`, `'c'`)

**Returns:** `RangeManager` - New instance with filtered hands

**Example:**
```javascript
const rm = new RangeManager('AKs,AKo,22+');
const heartSuited = rm.suitedOf('h');
heartSuited.size();       // Only hands suited in hearts
heartSuited.contains('AhKh'); // true
heartSuited.contains('AsKs'); // false (that's spades)
heartSuited.contains('AhKd'); // false (offsuit)
rm.size();                // Original unchanged
```

**Throws:**
- `Error`: If suit is invalid

#### `makesHand(criteria, boardCards, options?)`

Filters the range to only include hands that make the specified strength criteria on the given board. Requires at least 3 board cards. Each hand is evaluated as the player's hole cards, so board-relative labels (top pair, over pair), draws and overcards describe that hand, not the board.

**Parameters:**
- `criteria` (string[]): Array of hand strength criteria (e.g., `['Pair', 'Straight']`)
- `boardCards` (string[]): Array of board cards (must have at least 3 cards)
- `options` (boolean | object, optional): `strict` boolean, or an [options object](#evaluation-options)

**Returns:** `RangeQuery` - a pending range: `await` it for the new instance, or keep chaining (see [Chaining async steps](#chaining-async-steps))

**Example:**
```javascript
const rm = new RangeManager('22+,AKs,AKo');
const board = ['Ah', 'Kd', 'Qc', 'Js', 'Th']; // Broadway straight board

// Find pairs
const pairs = await rm.makesHand(['Pair'], board);
pairs.toString();

// Find multiple criteria (OR logic - matches ANY)
const strong = await rm.makesHand(['Pair', 'Straight', 'Flush'], board);
```

**Throws:**
- `Error`: If criteria is not an array
- `Error`: If boardCards is empty or invalid
- `Error`: If invalid criteria are provided

**Note:** This method is asynchronous and requires the `poker-extval` library for hand evaluation.

#### `hitsHand(criteria, boardCards, options?)`

Filters the range to only include hands where at least one hand card is used in making the specified criteria. Requires at least 3 board cards.

**Parameters:**
- `criteria` (string[]): Array of hand strength criteria
- `boardCards` (string[]): Array of board cards (must have at least 3 cards)
- `options` (boolean | object, optional): `strict` boolean, or an [options object](#evaluation-options)

**Returns:** `RangeQuery` - a pending range: `await` it for the new instance, or keep chaining (see [Chaining async steps](#chaining-async-steps))

**Example:**
```javascript
const rm = new RangeManager('22+,AKs,AKo');
const board = ['Ah', 'Kd', 'Qc', 'Js', 'Th'];

// Find hands where at least one card is used in making a pair
const hands = await rm.hitsHand(['Pair'], board);
```

**Note:** This method is asynchronous and requires the `poker-extval` library for hand evaluation.

#### `hitsHandBoth(criteria, boardCards, options?)`

Filters the range to only include hands where both hand cards are used in making the specified criteria. Requires at least 3 board cards.

**Parameters:**
- `criteria` (string[]): Array of hand strength criteria
- `boardCards` (string[]): Array of board cards (must have at least 3 cards)
- `options` (boolean | object, optional): `strict` boolean, or an [options object](#evaluation-options)

**Returns:** `RangeQuery` - a pending range: `await` it for the new instance, or keep chaining (see [Chaining async steps](#chaining-async-steps))

**Example:**
```javascript
const rm = new RangeManager('22+,AKs,AKo');
const board = ['Ah', 'Kd', 'Qc', 'Js', 'Th'];

// Find hands where both cards are used in making a pair
const hands = await rm.hitsHandBoth(['Pair'], board);
```

**Note:** This method is asynchronous and requires the `poker-extval` library for hand evaluation.

#### Evaluation Options

`makesHand()`, `hitsHand()`, `hitsHandBoth()`, `evaluateHand()` and `getObject()` take either the `strict` boolean (as in earlier versions) or an options object:

| Option | Default | Meaning |
| --- | --- | --- |
| `strict` | `true` | Only the strongest made hand when true; every 5-card combination when false |
| `street` | inferred | `'flop'`, `'turn'` or `'river'`. Decides which draws can still complete (no backdoor draws on the turn, no draws on the river). Inferred from the card count when not given |
| `excludeBoardPlays` | `false` | When true, a made hand that uses neither hole card does not count: AK on 8-8-3 "makes" a pair, but the pair is the board's |

```javascript
const rm = new RangeManager('AKo,A8s');
const board = ['8h', '8d', '3c'];

(await rm.makesHand(['Pair'], board)).toNotation();                               // 'AKo' (playing the board's pair)
(await rm.makesHand(['Pair'], board, { excludeBoardPlays: true })).toNotation();  // ''
(await rm.makesHand(['Three of a Kind'], board, { excludeBoardPlays: true })).toNotation(); // 'A8s'

// Evaluate a 5-card board as the river: no draws
await rm.makesHand(['Flush Draw'], ['Kh', '9h', '4h'], { street: 'river' });
```

#### `setDeadCards(deadCards)`

Sets dead cards and filters the range to exclude any hands containing those dead cards.

**Parameters:**
- `deadCards` (string[]): Array of dead cards (2-character strings, e.g., `['Ah', 'Kd']`). Supports wildcards: `'Ax'` (all Aces), `'Xh'` (all hearts)

**Returns:** `RangeManager` - New instance with dead cards set and hands filtered

**Example:**
```javascript
const rm = new RangeManager('87s');
const withDeadCards = rm.setDeadCards(['7c', '7s']);
// Filters out hands containing 7c or 7s
// Original: ['8c7c', '8d7d', '8h7h', '8s7s'] (4 combos)
// Filtered: ['8d7d', '8h7h'] (2 combos)
console.log(withDeadCards.size()); // 2
console.log(withDeadCards.toArray()); // ['8d7d', '8h7h']

// Wildcard support
const rm2 = new RangeManager('AKs');
const withWildcards = rm2.setDeadCards(['Ax']); // All Aces are dead
// Filters out all hands containing any Ace
console.log(withWildcards.size()); // 0 (all AKs combos contain an Ace)
```

**Throws:**
- `Error`: If deadCards is not an array
- `Error`: If any card is invalid

#### `hasKeyCard(cards, and?, handStrength?)`

Filters the range to only include hands where the specified cards are key cards for the hand strength. Requires board cards to be set via `hitsHand()` or `makesHand()` first.

**Parameters:**
- `cards` (string[]): Array of cards to check (e.g., `['As', 'Kd']`). Supports wildcards: `'Ax'` (all Aces), `'Xh'` (all hearts)
- `and` (boolean, optional): If `true`, all cards must be present (AND logic). If `false`, any card can be present (OR logic). Default: `false`
- `handStrength` (string, optional): Specific hand strength to check (e.g., `'Pair'`, `'Top Pair'`). If not provided, uses cached hand strength from previous `hitsHand()` call

**Returns:** `RangeManager` - New instance with filtered hands

**Example:**
```javascript
const rm = new RangeManager('22+,AKs,AKo');
const board = ['Ah', 'Kd', 'Qc'];

// First, filter to hands that hit a pair
const hitHands = await rm.hitsHand(['Pair'], board);

// Then filter to hands where As is a key card
const withAs = hitHands.hasKeyCard(['As']);
console.log(withAs.toString());

// Check for specific hand strength
const topPairWithAs = hitHands.hasKeyCard(['As'], false, 'Top Pair');

// Check multiple cards (OR logic - any card)
const withAsOrKd = hitHands.hasKeyCard(['As', 'Kd'], false);

// Check multiple cards (AND logic - all cards)
const withAsAndKd = hitHands.hasKeyCard(['As', 'Kd'], true);

// Wildcard support
const withAnyAce = hitHands.hasKeyCard(['Ax']); // Any Ace
const withAnyHeart = hitHands.hasKeyCard(['Xh']); // Any heart
```

**Note:** This method requires `poker-extval` 3.0.0+ and board cards to be set via `hitsHand()` or `makesHand()` first. If no board cards are cached, returns an empty range.

#### `hasKicker(cards, and?, handStrength?)`

Filters the range to only include hands where the specified cards are kicker cards for the hand strength. Requires board cards to be set via `hitsHand()` or `makesHand()` first.

**Parameters:**
- `cards` (string[]): Array of cards to check (e.g., `['As', 'Kd']`). Supports wildcards: `'Ax'` (all Aces), `'Xh'` (all hearts)
- `and` (boolean, optional): If `true`, all cards must be present (AND logic). If `false`, any card can be present (OR logic). Default: `false`
- `handStrength` (string, optional): Specific hand strength to check (e.g., `'Pair'`, `'Top Pair'`). If not provided, uses cached hand strength from previous `hitsHand()` call

**Returns:** `RangeManager` - New instance with filtered hands

**Example:**
```javascript
const rm = new RangeManager('22+,AKs,AKo');
const board = ['Ah', 'Kd', 'Qc'];

// First, filter to hands that hit a pair
const hitHands = await rm.hitsHand(['Pair'], board);

// Then filter to hands where As is a kicker
const withAsKicker = hitHands.hasKicker(['As']);
console.log(withAsKicker.toString());

// Check for specific hand strength
const topPairWithAsKicker = hitHands.hasKicker(['As'], false, 'Top Pair');

// Check multiple cards (OR logic)
const withAsOrKdKicker = hitHands.hasKicker(['As', 'Kd'], false);

// Wildcard support
const withAnyAceKicker = hitHands.hasKicker(['Ax']); // Any Ace as kicker
```

**Note:** This method requires `poker-extval` 3.0.0+ and board cards to be set via `hitsHand()` or `makesHand()` first. If no board cards are cached, returns an empty range.

---

### Evaluation Methods

#### `evaluateHand(hand, boardCards, options?)`

Evaluates a single hand against board cards and returns a fluent API for checking hand strength. Returns a Promise that resolves to an object with `.is()` and `.isAll()` methods.

**Parameters:**
- `hand` (string): Hand to evaluate (e.g., `'AcKc'`)
- `boardCards` (string[]): Array of board cards (must have at least 3 cards)

**Returns:** `Promise<object>` - Promise resolving to object with `.is()` and `.isAll()` methods

**Example:**
```javascript
const rm = new RangeManager('AKs');
const board = ['Ah', 'Kd', 'Qc', 'Js', 'Th'];

// Check if hand matches ANY criteria (OR logic)
const evaluation = await rm.evaluateHand('AcKc', board);
const pairsOrStraights = evaluation.is(['Pair', 'Straight']);
console.log(Object.keys(pairsOrStraights).length > 0); // true if matches

// Check if hand matches ALL criteria (AND logic)
const flushAndStraight = evaluation.isAll(['Flush', 'Straight']);
console.log(Object.keys(flushAndStraight).length > 0); // true if both match

// Single criterion
const isPair = evaluation.is('Pair');
```

**Note:** This method is asynchronous and requires the `poker-extval` library for hand evaluation.

#### `getObject(hand, boardCards, options?)`

Returns the evaluation object from `poker-extval` for a single hand, evaluated with the hand as hole cards. Besides every flag it includes `usesHoleCards` (whether the made hand uses a hole card), `keyCards` and `kickerCards`, and rangeman's `isMiddlingPair`.

**Parameters:**
- `hand` (string): Hand to evaluate (e.g., `'AcKc'`)
- `boardCards` (string[]): Array of board cards (must have at least 3 cards)

**Returns:** `Promise<object>` - Promise resolving to raw evaluation object

**Example:**
```javascript
const rm = new RangeManager('AKs');
const board = ['Ah', 'Kd', 'Qc', 'Js', 'Th'];

const evaluation = await rm.getObject('AcKc', board);
// Returns raw poker-extval evaluation object
```

**Note:** This method is asynchronous and requires the `poker-extval` library for hand evaluation.

---

### Equity Methods

Equity runs out the board for every matchup between this range and villain's: exact on the flop and turn, and preflop a lookup table or Monte Carlo estimate. Hands that share a card with the board, the range's dead cards or `options.deadCards` are skipped.

Run equity once with [`getEquity()`](#getequityvillain-boardcards-options), then filter on it as often as you like. `villain` can be range notation (`'QQ+,AK'`), an array of hands, two cards (`['Ah', 'Kd']`) or another `RangeManager`. `boardCards` is `[]` (preflop) or 3 to 5 cards. `options` are `{ deadCards, iterations }`: extra dead cards (wildcards allowed) and Monte Carlo samples per matchup preflop (default 10000).

Equity thresholds are a number from 0 to 1 (`0.8`) or a percentage string (`'80%'`).

#### `equity(villain?, boardCards?, options?)`

The whole range's equity against villain. With no arguments, it totals the equity stored by `getEquity()` instead of calculating.

**Returns:** `Promise<{ win, tie, lose, equity }>`: runout counts from this range's side, and `equity = (win + tie / 2) / total` (`null` if no matchup is possible)

```javascript
const hero = new RangeManager('TT+,AQs+,AK');
await hero.equity('QQ+,AK', ['Kh', '9h', '4d']);
// { win: 233331, tie: 80460, lose: 541569, equity: 0.3198... }
```

#### `getEquity(villain, boardCards?, options?)`

Runs equity against villain once for every hand in the range and stores it on the range it returns. The equity filters, `equity()` and `equityByHand()` then read the stored values instead of recalculating, and later filters keep them. Like the other async steps it returns a chainable `RangeQuery`.

```javascript
const hero = new RangeManager('22+,A2s+,KTs+,QTs+,JTs,AJo+,KQo');
const flop = ['Kh', '9h', '4d'];

const withEquity = await hero.getEquity('TT+,AQs+,AK', flop);  // the only equity run

withEquity.equityAbove('80%').toNotation();            // 'KK+,99,44'
withEquity.equityBetween('70%', '90%').toNotation();   // 'AA,99,44,AKs,AKo'
withEquity.equityBelow(0.2).size();                    // 101
(await withEquity.equity()).equity;                    // 0.307..., the whole range

// Or in one chain
const bluffCatchers = await hero
  .makesHand(['Pair'], flop)
  .getEquity('TT+,AQs+,AK', flop)
  .equityBetween(0.4, 0.6);
bluffCatchers.toNotation();                            // 'QQ,A4s,KTs+,KQo'
```

Run `getEquity()` again after changing the villain range or the board. `setDeadCards()` clears the stored equity, since dead cards change the result. A filter throws if a hand has no stored equity, for example one added with `include()` after `getEquity()`.

#### `equityAbove(min)` / `equityBelow(max)` / `equityBetween(min, max)`

Keep the hands whose stored equity is greater than `min`, less than `max`, or between `min` and `max` inclusive. They need `getEquity()` earlier in the chain, run synchronously, and return a new `RangeManager`. Hands that cannot be dealt (equity `null`) are dropped.

The 3.6.0 form, `equityAbove(min, villain, boardCards?, options?)`, still works: given a villain it runs `getEquity()` first and returns a `RangeQuery`.

#### `equityByHand(villain?, boardCards?, options?)`

Each hand's equity, as `Promise<{ [hand]: { win, tie, lose, equity } }>`. With no arguments it returns the stored equity; with a villain it calculates (results are cached). `equity` is `null` for a hand that cannot be dealt.

`equity()` likewise totals the stored equity when called with no arguments.

**Performance:** `getEquity()` gets every hand's equity, and villain's hands theirs, from one poker-bitvaljs `compareRangeHands` call (see [What changed](#what-changed)). The example above (198 hero combos against 50 villain combos on the flop) takes about 15 ms; turn and river boards take a few milliseconds. Preflop uses poker-bitvaljs's Monte Carlo (`iterations`, default 10,000) unless its preflop table is loaded: two ranges of about 570 combos take about 0.2 s.

---

### Strength, Breakdown and Blockers

These need a board of 3 to 5 cards and take `options` `{ street }`. Hands that share a card with the board are left out.

#### `rankHands(boardCards, options?)`

Every hand in the range, strongest first, by made hand (draws do not count).

**Returns:** `Promise<Array<{ hand, category, strength, rank, value, weight }>>`: `category` is the made hand flag (e.g. `'isFlush'`), `strength` 10 (royal flush) down to 1 (high card), `rank` an array that compares element by element (higher wins), and `value` the same order as one integer from poker-bitvaljs's evaluator (higher wins, equal values tie). Hands are sorted, and `strongest()`, `weakest()` and capping rank them, by `value`.

#### `strongest(portion, boardCards, options?)` / `weakest(portion, boardCards, options?)`

The strongest or weakest share of the range on this board (`0.2` or `'20%'`), by made hand and by weight. The share is of the hands that can be dealt (hands sharing a card with the board are left out). Returns a `RangeQuery` (await it, or keep chaining).

`options`: `{ street, ties }`.

**Ties.** Hands of equal strength tie. By default (`ties: 'keep'`) every hand tied with the last hand taken is kept, so **the result can exceed the requested share by the whole tied group**, which can be large where many hands tie: when the board plays, or many hands make the same straight or the same overpair. With `ties: 'split'` the result holds exactly the requested share: each hand in the tied group keeps the same fraction of its weight (tied hands are equal in strength, so none is preferred).

```javascript
const rm = new RangeManager('22+,AK,AQ,KQ');
const top = await rm.strongest('20%', ['Kh', '9h', '4d']);
const bottom = await rm.weakest(0.3, ['Kh', '9h', '4d']);

// KK (3 sets), then 6 tied AA overpairs, then 6 tied QQ: 15 combos, so 25% is 3.75
const sets = new RangeManager('AA,KK,QQ');
(await sets.strongest('25%', ['Kh', '9h', '4c'])).toNotation();                    // 'KK+': 9 combos, the whole AA group
(await sets.strongest('25%', ['Kh', '9h', '4c'], { ties: 'split' })).toNotation(); // 'KK,AA:0.125': exactly 3.75
```

#### `breakdown(boardCards, options?)`

How the range hits the board: the number and share of combos holding each flag.

**Returns:** `Promise<{ total, flags }>`: `flags` maps each flag held by at least one hand to `{ count, share, combos }`, most common first.

```javascript
const { total, flags } = await new RangeManager('TT+,AK,AQs').breakdown(['Kh', '9h', '4d']);
flags.isPair.count;              // combos with exactly one pair
flags.isTopPair.share;           // share of the range with top pair
flags.isBackdoorFlushDraw.combos // the combos themselves
```

#### `blockers(boardCards, heroCards?, options?)`

Treats this range as villain's and splits it by which known cards block it, as poker-extval's `classifyRange()` does. `heroCards` (`'AhJs'` or `['Ah', 'Js']`) is optional, but the board plus hero cards must be at least 5 cards.

**Returns:** `Promise<{ boardBlocks, heroBlocks, allBlocks }>`, each `{ unblocked, blocked }`. `unblocked` lists the combos villain can still hold; `blocked` groups blocked combos under the made hand and draws villain would have held with them, or under `onBoard` when a board card blocks them.

```javascript
const villain = new RangeManager('AQs,AA,QQ');
const { heroBlocks, allBlocks } = await villain.blockers(['Kh', '9h', '4h', '2c'], 'AhJs');
heroBlocks.blocked.isFlush;  // ['AhQh']: your Ah blocks the nut flush
allBlocks.unblocked;         // combos villain can actually hold
```

---

### Range vs Range Analysis

Compare your range with an opponent's on a board: how the equity is shared out, which side has the range and nut advantage, how each range is shaped, how they hit the board, and which hands defend or bluff at a given bet size. The method follows Michael Acevedo's *Modern Poker Theory* (Ch. 10), which compares ranges with **equity buckets**: each hand's equity against the other range, grouped into bands.

| Band | Hand vs range equity |
| --- | --- |
| `strong` | 75% or more |
| `good` | 50% to under 75% |
| `weak` | 33% to under 50% |
| `trash` | under 33% |

```javascript
const opener = new RangeManager('66+,A9s+,KTs+,QTs+,JTs,T9s,ATo+,KJo+');
const defender = '22-88,A2s-A8s,K9s,Q9s+,J9s+,T8s+,97s+,87s,76s,A9o-AJo,KTo-KQo,QJo';
const flop = ['Ad', '7c', '6h'];

const spot = await opener.against(defender, flop);  // set villain and board once
const report = await spot.compare();

report.hero.equity;               // 0.600
report.hero.buckets.strong.share; // 0.405  (good 0.243, weak 0.257, trash 0.095)
report.villain.buckets.strong.share; // 0.069 (good 0.241, weak 0.092, trash 0.598)
report.advantage.range;           // 0.200: hero equity minus villain equity
report.advantage.nut;             // 0.026: effective nuts (90%+ equity), 6.1% of hero's range vs 3.4% of villain's
report.advantage.bands.strong;    // 0.336: hero has far more Strong hands...
report.advantage.bands.trash;     // -0.503: ...and far less trash
report.hero.shape;                // { polarized: 0, linear: 0.30, condensed: 0, dominant: null, ... }: by board strength
report.hero.capped;               // { relative: 0, absolute: 0 }: the opener has its share of the nuts
report.handClasses.air;           // { hero: 0.081, villain: 0.184, heroCount: 12, villainCount: 32 }
report.flags.isTopPair;           // { hero: 0.345, villain: 0.241, heroCount: 51, villainCount: 42 }

// Filters chain as usual
await opener.against(defender, flop).bucket('good').hasSuit('h').toNotation(); // 'KK-88'
```

#### `against(villain, boardCards?, options?)`

Sets villain's range and the board, runs your range's equity once (the same as [`getEquity()`](#getequityvillain-boardcards-options)), and stores the matchup on the range it returns, so the methods below need no more arguments. Async and chainable.

`options`: `{ bands, deadCards, iterations }`. `bands` is `'acevedo'` (the table above, the default), `'quartiles'` (75 / 50 / 25), or your own: `[{ name: 'value', min: '70%' }, { name: 'rest', min: 0 }]`. The lowest band must start at 0.

The analysis only covers hands that can be dealt. Run `against()` again after changing villain or the board; `setDeadCards()` clears the matchup.

#### `bucket(...names)` and `bandsByHand()`

`bucket('good')` or `bucket('strong', 'good')` keeps the hands in those bands. `bandsByHand()` returns each hand's band, e.g. `{ AcAd: 'strong', ... }`.

#### `buckets()` and `compare()`

`buckets()` returns `{ bands, hero, villain }`. Each side is `{ combos, equity, buckets, shape }`, and each bucket is `{ count, share, combos }`. Villain's side is villain's equity against your current hands, calculated when first needed and cached.

`compare()` adds to that:

- `advantage`: range, nut and polarization advantage, and one per equity band and hand class; see [Advantages](#advantages).
- `handClasses`: each range split into hand classes, every combo in exactly one, so each side adds up to 1: sets, top pair, flush draws, air and so on (see [`handClasses()`](#handclassesboardcards-options)). `null` preflop.
- `flags`: the share of each range holding each poker-extval flag (made hands, pair positions, draws, overcards). A combo can hold several, so these overlap; most common first. `null` preflop.
- `reference`: with the default bands, the book's averages over all 1,755 flops for a big blind defending against an in-position opener with 20-40bb ranges: BB strong 7% / good 25% / weak 23% / trash about 45%, opener 22% / 43% / 29% / 6% (PDF p. 600). A point of comparison, not a target.

#### Range shape

*Modern Poker Theory* (Ch. 1, Range Morphology) names three main range shapes: **linear**, **polarized** and **condensed**. They compete, but most ranges are a mix of them. Separately, a range can be **capped** (missing its strongest hands) or uncapped; that describes the top of the range rather than its shape, so it can go with any of the three. It is reported next to `shape` (see [Capping](#capping)).

`shape` scores the three shapes from 0 to 1. They describe **the range itself on the board**, not how it does against villain: a range's shape doesn't change when villain's range does. (Equity against villain is what `equity`, `nuts` and the buckets are for.)

Each combo's **strength** is the share of every combo that can be dealt on the board that its made hand beats, from 0 to 1. Draws don't count, as with capping. The range is split three ways:

- **T**, the top: strength of at least `shape.topMin` (default 0.9). On K-8-3 that is sets, two pair, overpairs and top pair with a good kicker.
- **B**, the bottom: hands whose hole cards make nothing (high cards and draws), and made hands with strength under `shape.bottomMax` (default 0.5).
- **M**, everything between.

T + M + B = 1. The shapes are about which part of the range is **hollow**, so each share is compared with an even spread: every combo that can be dealt on the board, in other words a random hand. A part's **density** is the range's share in it divided by an even spread's share in it, so a random hand has every density 1. A part is hollow when it is thinner than its neighbours: `hollow(part, than) = 1 − part / than`, from 0 (as dense) to 1 (empty).

| Score | Formula | The book's definition |
| --- | --- | --- |
| `shape.polarized` | enough(T) × enough(B) × hollow(middle, thinner end) | "High equity value hands and low equity bluffing hands", perfectly polarized with "no hands in between" |
| `shape.linear` | enough(T) × enough(M) × hollow(bottom, middle) × contiguity | "The highest equity hands without gaps in between" |
| `shape.condensed` | enough(M) × hollow(thicker end, middle) | "It has the top and bottom hands removed and is comprised of middle equity hands" |

So value hands plus air with nothing between is 1 polarized, whatever villain holds. Linear needs medium hands as well as the top: a range of only sets has no shape. Combos count by weight.

**Enough.** A part counts fully once it holds a minimum share of the range, and partly below that: `enough(x) = min(1, x / e)`, with `e` = 10% by default. Set it with `against(villain, board, { shape: { enough: 0.15 } })`. Move the tiers with `shape: { topMin: 0.85, bottomMax: 0.4 }`.

A random hand scores 0 on all three (it has no hollow part). `shape.density` gives the three densities, and `shape.top`, `shape.middle` and `shape.bottom` the shares themselves. `shape` is `null` preflop, where there is no board to rank on.

The three scores are independent and need not add up to 1: a range can be partly linear and partly condensed. `shape.dominant` names the highest (on a tie, the first of polarized, linear, condensed) when it reaches 0.5, and is `null` otherwise: a range close to an even spread, or one that is mostly air, has no dominant shape. Change the minimum with `shape: { minDominant: 0.4 }`.

`shape.contiguity` is the share of the range's hands that are among the top N hands, by board strength, of the range as it was at `against()`, where N is the range's own size. It checks the "without gaps" part of linear: a range that skips its medium hands is not a top slice, so its contiguity and linear score drop. For the range `against()` was called on (and for villain's range) it is 1, because gaps can only be seen against the hands that were available.

Some examples, on A-7-6 rainbow with the ranges above. The bucket filters (strong + trash and so on) choose hands by equity against villain, while T / M / B is by board strength, so they don't line up exactly:

| Range | T / M / B | polarized | linear | condensed | dominant | capped (relative / absolute) |
| --- | --- | --- | --- | --- | --- | --- |
| Opener, whole range | .41 / .24 / .35 | 0 | 0.30 | 0 | none | 0 / 0 |
| Opener, strong + trash | .81 / 0 / .19 | 1 | 0 | 0 | polarized | 0 / 0 |
| Opener, strong + good | .63 / .38 / 0 | 0 | 1 | 0 | linear | 0 / 0 |
| Opener, good + weak | 0 / .49 / .51 | 0 | 0 | 0.49 | none | 1 / 1 |
| Opener, good + trash | 0 / .72 / .28 | 0 | 0 | 0.81 | condensed | 1 / 1 |
| AA,77,66,A7s,A6s,KQs,KJs,QJs,JTs,KQo (sets, two pair, air) | .32 / 0 / .68 | 1 | 0 | 0 | polarized | 0 / 0 |
| AA,77,66 (sets only) | 1 / 0 / 0 | 0 | 0 | 0 | none | 0 / 0 |
| Defender, whole range | .24 / .28 / .48 | 0 | 0.15 | 0 | none | 0.13 / 0 |

The opener's whole range is top-heavy (more than four times a random hand's share of strong hands) with less air than a random hand, so it isn't polarized; its bottom is a little thinner than its middle, so it is partly linear.

Limits worth knowing:

- The tier edges are hard cut-offs: a hand at strength 0.89 is middle and one at 0.91 is top. Ranges with many hands near an edge can move noticeably.
- Strength is the made hand only: a flush draw counts as air for the shape, though it has equity.
- Strength is relative to the board, so the same tier edges catch different hands on different streets: bottom pair is about 0.6 on a flop but can drop under 0.5 by the river, as more two pairs and better become possible.
- No hand reaches strength 1 (it is the share of combos a hand beats), so `topMin: 1` leaves the top empty.
- Gaps are only detected against the range at `against()`.
- With few combos, single hands move the shares a lot; `combos` is reported next to the shape.
- The book says both that "a condensed range is capped" and, in its next example, that a condensed range can hold very strong hands and not be capped. Here condensed falls as strong hands appear, and capped is scored on its own.
- The book's "merged" describes betting the polarized and condensed parts together with one small size, a strategy rather than a range shape, so it has no score.

#### Advantages

`compare().advantage` gives each advantage as hero minus villain, so a positive number favours (or, for weak hands, describes) hero:

| Advantage | Measure | Modern Poker Theory |
| --- | --- | --- |
| `range` | Equity: hero's minus villain's | "Having the range vs range equity advantage can help the weaker hands in your range realize their equity" (Ch. 1). Its example: IP's 62% to the BB's 38% on A76r |
| `nut` | Share of the range that is effective nuts | "A player has the nut advantage if the effective nut hands make up a larger portion of his range than the Villain's range" (Glossary) |
| `polarization` | `shape.polarized`, hero's minus villain's | Its toy games raise bet sizes "as Hero's range gains the polarization advantage" (Ch. 10); the measure is derived, not given by the book |
| `bands.<band>` | Share of each equity band (`strong`, `good`, `weak`, `trash`) | The equity bucket comparison of Ch. 10, e.g. "the BB has 8% strong hands and IP has a staggering 31%" on A76r |
| `classes.<class>` | Share of each [hand class](#handclassesboardcards-options), e.g. `classes.air` | The range breakdowns of Ch. 1 and Ch. 12 |

For bands and classes the number is a difference in share, not a judgement: an air advantage of 0.2 means hero holds 20 percentage points more air than villain, which means more bluff candidates and fewer hands that can call.

**Effective nuts** are the hands with **at least 90% equity against the other range**. The book defines them as "a poker hand that is not the actual nuts but is strong enough that it should be played as if it were the nuts. For example, 7♣7♥ is the effective nuts on 8♥7♦2♦", with no numeric threshold. Each side reports them as `nuts: { count, share }`; change the threshold with `against(villain, board, { nuts: { minEquity: 0.85 } })`. Because they are measured by equity, they reflect vulnerability (a set on a wet board can fall short) and work preflop too. They are separate from [capping](#capping), which looks at made hands.

This is narrower than the strong band (75%+). On A76r the opener has a large strong-band advantage (any ace is about 85% against the defender's range) but little nut advantage: its effective nuts are its sets (AA, 77, 66, 6.1% of the range) against the defender's 77 and 66 sets (3.4%).

#### Capping

A range is capped when it is missing the strongest hands: in the book's example, the big blind on A♥J♦T♠ "lacks all nut hands such as straights (KQ), sets (AA, JJ, TT), and most two pairs". That is about made hands on the board, not equity, so capping ranks every combo by its made hand (straight flush down to high card) and looks at the **top end**: the strongest 5% of combos, ties at the cut-off included. `capped` has two scores, each from 0 (uncapped) to 1 (capped):

| Score | Top end | Formula |
| --- | --- | --- |
| `capped.relative` | The strongest 5% of the combos in **both ranges** | 1 − min(1, the range's share of that top end ÷ its share of all their combos) |
| `capped.absolute` | The strongest 5% of **every combo** that can be dealt on the board | 1 − min(1, the range's share in that top end ÷ the share of all combos in it) |

A range that holds at least its fair share of the top end scores 0; one that holds none scores 1; holding half its fair share scores 0.5. Relative capping says which of the two ranges holds the top hands between them. Absolute capping says whether a range reaches the board's actual nuts: when neither range can hold them, both are capped absolutely, while relative capping still shows who has more of the strongest hands. Change the top end with `shape: { topEnd: 0.1 }`; capping is `null` preflop, with no board to rank on.

With the 5% default, capping matches the book's examples: the big blind without KQ, sets and AJ/AT on A♥J♦T♠ is capped (relative 1) and the button is not (0); on 5♥4♦3♠ the big blind holds the straights and is not capped (0). A 10% or 20% top end reaches down into one pair and no longer matches them.

#### `handClasses(boardCards, options?)`

Splits the range into hand classes on the board, putting each combo in exactly one class so the shares add up to 1. The classes and their order follow *Modern Poker Theory* (Ch. 1, "Post-flop Range Breakdown", and Ch. 12): a combo goes in the first class it fits, made hands before draws, flush draws before straight draws.

| Group | Classes |
| --- | --- |
| Made hands | `straightFlush`, `quads`, `fullHouse`, `flush`, `straight`, `set` (a pocket pair), `trips` (one hole card), `twoPair` |
| Pairs | `overpair`, `topPair`, `pocketPair12` (a pocket pair between the top and second board ranks), `secondPair`, `pocketPair23`, `thirdPair`, `pocketPair34`, `fourthPair`, `pocketPair45`, `bottomPair`, `underpair` |
| Draws | `flushDraw` (including straight flush draws and combo draws), `oesd`, `gutshot` |
| No pair, no draw | `aceHigh`, `kingHigh`, `air` |

Pair positions count the board's distinct ranks from the top, and the lowest is always `bottomPair`; on a three-rank flop `secondPair` is the middle pair. A made hand counts only when it uses a hole card: AK on 8-8-3 is ace-high, not a pair. Backdoor draws stay in their no-pair class (they are in `flags`).

**Returns:** `Promise<{ total, classes }>`, with every class as `{ count, share, combos }`. `options`: `{ highCards, street }`; `highCards: false` counts ace-high and king-high as air, as the book's Chapter 1 breakdown does.

```javascript
// The book's example: a hijack opening range against hero's A♦3♦ on A♣J♥9♥
const hijack = new RangeManager('22+,A2s+,KQs,KJs,KTs,K9s,K8s,QJs,QTs,Q9s,Q8s,JTs,J9s,J8s,T9s,T8s,98s,97s,87s,76s,AKo,AQo,AJo,ATo,KQo,KJo,KTo,QJo,QTo', ['Ad', '3d']);
const { total, classes } = await hijack.handClasses(['Ac', 'Jh', '9h'], { highCards: false });
// total 225: set 7, twoPair 10, topPair 38, pocketPair12 12, secondPair 30, pocketPair23 6,
// bottomPair 15, underpair 39, flushDraw 8, oesd 18, gutshot 36, air 6, the book's own counts
classes.air.combos;  // ['Kc8c', 'Kd8d', 'Ks8s', '7c6c', '7d6d', '7s6s']
```

#### `compareTo(reference)`

Compares your range with a reference range (notation, hands or a `RangeManager`), such as a chart you are studying:

```javascript
const vsChart = await spot.compareTo('77+,ATs+,KQs,AJo+');
vsChart.overlap;           // 0.598: combos in common / combos in either
vsChart.notation.extra;    // '66,A9s,KTs-KJs,QTs+,JTs,T9s,ATo,KJo+' (yours only)
vsChart.notation.missing;  // '' (the chart's only)
vsChart.equity;            // { range: 0.600, reference: 0.713 } against the same villain and board
vsChart.distance;          // 0.113
```

`common`, `missing` and `extra` list the combos. After `against()`, it also compares both ranges against the same villain and board: `equity`, `buckets` (each a side summary), and `distance`, the earth mover's distance between the two equity distributions. 0 means the same shape; it is the average amount of equity that would have to move to turn one distribution into the other. Without `against()`, only the combos are compared.

#### Betting math: `bettingMath()`, `defend()`, `bluffCandidates()`

```javascript
spot.bettingMath({ pot: 6, bet: 2 });
// { alpha: 0.25, mdf: 0.75, potOdds: 0.2, bluffShare: 0.2, valueToBluff: 4 }

// As the defender facing a 1/3-pot bet from the opener's range (202 combos, 174 can be dealt)
const bb = await new RangeManager(defender).against(opener, flop);
bb.defend({ pot: 6, bet: 2 }).size();                     // 129: equity >= pot odds
bb.defend({ pot: 6, bet: 2, realization: 0.9 }).size();   // 114: out of position
bb.defend({ pot: 6, bet: 2, by: 'mdf' }).size();          // 132: the strongest 75%

// As the bettor: bluffs to go with the strong hands at a 2/3-pot bet
const bluffs = await spot.bluffCandidates({ pot: 6, bet: 4 });
bluffs.size();             // 24 (60 strong combos x alpha 0.4)
```

- `bettingMath({ pot, bet })`: `alpha` = bet / (pot + bet), how often a bluff must work; `mdf` = 1 - alpha; `potOdds` = bet / (pot + 2 × bet), the equity a call needs, which is also the bluff share of a balanced river bet (`bluffShare`); `valueToBluff` = value combos per bluff.
- `defend({ pot, bet, by?, realization? })`: your continuing range against villain's bet (villain being the betting range you gave `against()`). By default it keeps hands whose equity × `realization` reaches the pot odds; `by: 'mdf'` keeps the strongest MDF share instead. The book warns that MDF is only a rough guide before the river: on A-Q-3 against a 1/3-pot bet, MDF says defend 75%, but the solver defends 42%, because the defender's weakest hands don't have the equity to call. `realization` scales equity for how much of it a hand realizes; the book gives about 0.9 out of position and 1.1 in position for symmetric ranges. Realization itself needs a solver.
- `bluffCandidates({ pot, bet, value? })`: as the bettor, bluffs to pair with your value hands (the bands in `value`, default the top band). The count is value combos × alpha, so bluffs make up the pot-odds share of the betting range. It takes the lowest-band hands first, preferring those that block more of villain's continuing range (villain hands with at least the pot odds), then lower equity. Async and chainable.

**Performance:** `against()` gets both ranges' per-hand equity from one poker-bitvaljs call; `buckets()`, `compare()` and `compareTo()` then work from per-combo arrays (`src/core/reports.js`) and add a few milliseconds. The example above takes about 22 ms for `against()` + `compare()` on the flop and about 5 ms on the turn and river (3.8: 1.5 s on the flop). Two ranges of about 570 combos each take about 55 ms on the flop. The [core API](#core-api)'s `vs()` + `compare()` skips the `RangeManager` layer: about 21 ms on the flop and 3–4 ms on the turn and river, where the equity itself takes 0.3–1.5 ms.

---

### Board Texture

Coaches describe boards as wet or dry, connected, and static or dynamic. `RangeManager.boardTexture()` describes the board itself, without any range: it scores each degree from 0 to 1, as `shape.polarized` is, and adds labels and counts.

#### `RangeManager.boardTexture(boardCards, deadCards?)`

A static method, async to match the other evaluation methods. It takes any board of 3, 4 or 5 cards and optional dead cards (wildcards such as `'Ax'` work as in the constructor). Board and dead cards are left out of every count.

```javascript
const texture = await RangeManager.boardTexture(['Jh', 'Th', '9c']);
texture.scores.wetness;   // 0.81
texture.scores.dynamism;  // 0.53
texture.suits;            // 'twoTone'
texture.straights;        // 3 (7-J, 8-Q and 9-K)
```

The counts are exact, not Monte Carlo: every two-card hand that can be dealt is evaluated with poker-bitvaljs's integer ranking. Every score is defined for any board size, not per street: the formulas use the board's own size, and the scaled scores compare it with every board of that size. A report takes a few milliseconds.

#### Texture scores

| Score | Formula | 0 means | 1 means |
| --- | --- | --- | --- |
| `scores.suitedness` | (most cards of one suit − 1) / (board size − 1) | No two cards share a suit | Every card one suit |
| `scores.pairedness` | (board size − distinct ranks) / (board size − ⌈size / 4⌉), ⌈size / 4⌉ being the fewest distinct ranks possible | Unpaired | As paired as the size allows: trips on 3 cards, quads on 4, a full house or quads on 5 |
| `scores.height` | (mean rank − 2) / 12, with J = 11, Q = 12, K = 13, A = 14 | Every card a 2 | Every card an ace |
| `scores.connectedness` | Share of hands with a made straight, OESD or gutshot, scaled against all boards of the same size | The board with the least straight potential | The board with the most |
| `scores.wetness` | Share of hands with two pair or better, or any draw (each hand counted once), scaled against all boards of the same size | The driest board | The wettest board |
| `scores.dynamism` | Mean, over every next card, of the mean absolute change in each hand's strength percentile, scaled against all boards of the same size; `null` on 5 cards, with no card to come | The next card rarely changes who's ahead | Most next cards reshuffle hand strength |

What each count takes into account:

- **Made straight**: the hand makes a higher straight than the board alone (on 5 cards the board can be a straight itself).
- **OESD or gutshot**: one more card of some rank, with a live card left, would give the hand a straight above any the board makes with that card. Two or more such ranks is an OESD (or double gutshot), one a gutshot. On J-T-9-8 a queen gives everyone 8-Q, so a king in the hand is a draw (to 9-K) but 2-2 is not.
- **Flush draw**: four to a flush, at least one of them a hole card, with a live card of the suit left.
- **Two pair or better**: the hand's made hand, kickers aside, beats the board's own. On K-K-7-7 the board's two pair doesn't count, nor does a better kicker, but A-A (a better two pair) and any full house do. On a 5-card flush board, a higher flush counts.
- **Strength percentile**: a hand's rank among all hands that can be dealt on the board, from 0 (the weakest) to 1 (the best), ties sharing the middle rank. `dynamism` deals each next card in turn, ranks the hands left again, and averages how far each hand's percentile moved.

Draws need a card to come, so on 5 cards `connectedness` counts made straights only and `wetness` made hands only.

**Scaling.** `connectedness`, `wetness` and `dynamism` have no natural 1, so they are rescaled: for each board size, the lowest raw value over every board of that size is 0 and the highest is 1. The constants are worked out once over the suit-distinct boards (1,755 flops, 16,432 turns, 134,459 rivers) by `node scripts/board-texture-scales.js`, which writes `src/boardTextureScales.js`, and a test checks that they still match the script. No board is scored against constants from another size. Dead cards can push a raw value outside the range seen without them; the score is then clamped to 0 or 1.

#### Other fields

- **Labels:** `suits` (the most cards of one suit: 1 `rainbow`, 2 `twoTone`, 3 `monotone`, 4 `fourFlush`, 5 `fiveFlush`; so a turn with three hearts is `monotone`), `pairing` (`unpaired`, `paired`, `twoPair`, `trips`, `fullHouse` or `quads`) and `highCard` (the top rank, e.g. `'J'`).
- **Counts:** `combos` (hands that can be dealt), `straights` (distinct straights the board allows: five-rank windows that two hole cards can complete, with live cards for the missing ranks), `flushDraws`, `straightDraws` (OESD or gutshot, without a made straight) and `madeHands` (two pair or better, as above).
- **Raw:** `raw.connectedness` and `raw.wetness` (the unscaled shares of `combos`) and `raw.dynamism` (the unscaled mean change in percentile, `null` on 5 cards).

Some examples:

| Board | suitedness | pairedness | height | connectedness | wetness | dynamism | Labels |
| --- | --- | --- | --- | --- | --- | --- | --- |
| J-T-9 two-tone | 0.50 | 0 | 0.67 | 1 | 0.81 | 0.53 | twoTone, unpaired |
| 8-7-6 monotone | 1 | 0 | 0.42 | 1 | 1 | 0.90 | monotone, unpaired |
| K-7-2 rainbow | 0 | 0 | 0.44 | 0 | 0 | 0.19 | rainbow, unpaired |
| 7-4-2 rainbow | 0 | 0 | 0.19 | 0.17 | 0.14 | 0.49 | rainbow, unpaired |
| A-A-7 rainbow | 0 | 0.50 | 0.81 | 0 | 0.32 | 0.21 | rainbow, paired |
| J-T-9-8 two-tone | 0.33 | 0 | 0.63 | 0.79 | 0.60 | 0.27 | twoTone, unpaired |
| K-7-2-9, four hearts | 1 | 0 | 0.48 | 0.23 | 0.54 | 0.05 | fourFlush, unpaired |
| J-T-9-8-2 | 0.25 | 0 | 0.50 | 1 | 0.50 | `null` | twoTone, unpaired |
| K-K-7-7-2 | 0.25 | 0.67 | 0.53 | 0 | 0.24 | `null` | twoTone, twoPair |

7-4-2 is dry but dynamic: few hands have anything, so most turns change who's ahead. A-A-7 is static: the next card rarely moves the hands. K-7-2-9 with four hearts is wet but static, because the flush is already there.

Limits worth knowing:

- Every hand counts equally: these are properties of the board, not of anyone's range. Range-relative fit and advantage, blockers and backdoor draws are left out.
- On a paired board any pair in the hand makes two pair, so paired boards score wetter than coaches' "dry" might suggest (A-A-7 above).
- The scaled scores rank boards against each other; a 0.5 is halfway between the least and most of all boards of that size, not "half the hands".

---

### Combo Weights

Every combo has a weight from 0 to 1: how often it is in the range. Unweighted combos weigh 1, so an unweighted range
behaves exactly as before.

**Formats** (later entries override earlier ones; weight 0 removes a combo):

```javascript
new RangeManager('AA,KK:0.5,AKs:0.25,AhKh:1');        // colon weights on any notation
new RangeManager(['KsKc:0.5', 'KhKd', ['AhKh', 0.25], { hand: 'AsKs', weight: 0.25 }]); // arrays of exact hands
new RangeManager({ KsKc: 0.5, AhKh: 0.25 });          // an object of exact hands and weights
```

**Reading weights:**

| Method | Returns |
|---|---|
| `weightOf(hand)` | The combo's weight, 0 if it isn't in the range |
| `weights()` | `{ hand: weight }` for every combo |
| `weightedSize()` | Sum of the weights (`size()` still counts combos) |
| `isWeighted()` | `true` when any combo weighs less than 1 |
| `handWeights` | Only the combos whose weight isn't 1 |

**Changing weights** (each returns a new range):

| Method | Effect |
|---|---|
| `scale(factor)` | Multiplies every weight (capped at 1); `scale(0.5)` halves the range's frequencies |
| `setWeight(input, weight)` | Sets the weight of those combos in the range; 0 removes them |
| `include(input)` | Adds combos; a combo in both keeps the larger weight |
| `exclude(input)` | Removes that share of each combo: excluding `'AKs:0.25'` keeps 75% of AKs |
| `intersect(input)` | Keeps combos in both, weights multiplied |

`include`, `exclude` and `intersect` also take another RangeManager, weights included. `exclude` with a list of
cards (`['Ah', 'Kx']`) still removes every combo holding one.

```javascript
const range = new RangeManager('AA,KK,AKs').setWeight('KK', 0.5).exclude('AKs:0.25');
range.toNotation();     // 'AA,AKs:0.75,KK:0.5'
range.weightedSize();   // 6 + 3 + 3 = 12
```

`toNotation()` writes weights back in colon form and round-trips: a hand class whose combos share a weight is written
once (`'KK:0.5'`), one with mixed weights as exact combos.

**Weighted analysis.** Equity, `against()`, buckets, shapes, capping, nuts, hand classes, `breakdown()`,
`rankHands()`, `strongest()`/`weakest()`, `compareTo()`, `defend()` and `bluffCandidates()` all count by weight: a
combo at 0.5 is half a combo. Both sides can be weighted. Results add a `weight` beside each `count`, and `share` is
by weight.

Weights go straight to poker-bitvaljs (1.8.0+), which counts each hero/villain matchup heroWeight × villainWeight
times, so weighted equity is exact and costs the same as unweighted:

```javascript
const hero = new RangeManager('AA,KK:0.5,AKs:0.25');
const spot = await hero.against('QQ+,AK:0.5', ['Kh', '9h', '4d']);
```

---

## Range Notation Guide

### Pairs

- `AA` - Pocket Aces (6 combinations)
- `22+` - All pairs from 22 to AA (78 combinations)
- `22-55` - Pairs from 22 to 55 (inclusive)

### Suited Hands

- `AKs` - Ace-King suited (4 combinations)
- `A2s+` - All suited hands from A2s to AKs (48 combinations)
  - The `+` notation means the second rank increases until it reaches one rank below the first rank
  - For `A2s+`, the second rank goes from 2 to K (where K is one rank below A)
  - Examples: `QTs+` = QTs, QJs (T to J, where J is one rank below Q); `J8s+` = J8s, J9s, JTs (8 to T, where T is one rank below J)
- `A3s-A6s` - Suited range from A3s to A6s (16 combinations)

### Offsuit Hands

- `AKo` - Ace-King offsuit (12 combinations)
- `A2o+` - All offsuit hands from A2o to AKo (144 combinations)
  - The `+` notation means the second rank increases until it reaches one rank below the first rank
  - For `A2o+`, the second rank goes from 2 to K (where K is one rank below A)
  - Examples: `QTo+` = QTo, QJo (T to J, where J is one rank below Q); `J8o+` = J8o, J9o, JTo (8 to T, where T is one rank below J)
- `A3o-A6o` - Offsuit range from A3o to A6o (48 combinations)

### Suited and Offsuit Together

- `AK` - Ace-King suited and offsuit (16 combinations), the same as `AKs,AKo`
- `AT+` - `ATs+,ATo+` (64 combinations)
- `AK-AT` - `AKs-ATs,AKo-ATo`

### Wildcards

- `AxKh` - Any Ace offsuit with the King of hearts: `AsKh`, `AdKh`, `AcKh` (the `x` suit excludes the other card's suit)
- `KxAh` - Any King offsuit with the Ace of hearts
- `AhXs` - The Ace of hearts with any spade (`XsAh` is treated the same way)

### Rank X Notation

- `KXo` - All offsuit hands containing a King, including pocket Kings (equivalent to `K2o+,AKo,KK`)
- `5Xo` - All offsuit hands containing a 5, including pocket 5s (equivalent to `52o+,A5o,55`)
- `5Xs` - All suited hands containing a 5 from A-2 (equivalent to `52s+,A5s`, excludes `55` since suited pairs don't exist)
- `AXs` - All suited hands containing an Ace from 2-K (equivalent to `A2s+,AKs`, excludes `AA`)

**Note:** 
- `RXo` includes the pocket pair (e.g., `KXo` includes `KK`)
- `RXs` excludes the pocket pair (e.g., `5Xs` excludes `55` since suited pairs don't exist)

### Specific Hands

You can specify exact hands using rank and suit notation:

- `5h2s` - Five of hearts, Two of spades (1 combination)
- `AcKd` - Ace of clubs, King of diamonds (1 combination)
- `KhKs` - King of hearts, King of spades (1 combination - pocket pair)

**Note:**
- Hands are automatically normalized (sorted by rank, suits sorted for pairs)
- `5h2s` and `2s5h` are treated as the same hand
- Can be combined with other notation types using commas

### Combining Notations

Use commas to separate different notation types:

```javascript
'22+,AKs,AKo'        // All pairs 22+, plus AKs, plus AKo
'A2s+,KQo'           // All suited A2s+, plus KQo
'KXo,5Xs'            // All offsuit K hands (including KK), plus all suited 5 hands
'22+,KXo,AXs'        // All pairs 22+, all offsuit K hands, all suited A hands
'5h2s,AKs'           // Specific hand 5h2s, plus all AK suited hands
'AcKd,22+'           // Specific hand AcKd, plus all pairs 22+
```

---

## Hand Strength Criteria

The following criteria can be used with the `makesHand()`, `hitsHand()`, and `hitsHandBoth()` methods. Each criterion is a display name (`'Top Pair'`) or the poker-extval flag it maps to (`'isTopPair'`). Unknown criteria throw an error.

### Made Hands
- `'Pair'` - One pair
- `'Two Pair'` - Two pair
- `'Three of a Kind'` - Three of a kind
- `'Straight'` - Straight
- `'Flush'` - Flush
- `'Full House'` - Full house
- `'Four of a Kind'` - Four of a kind
- `'Straight Flush'` - Straight flush
- `'Royal Flush'` - Royal flush
- `'High Card'` - High card

### Pair Categorization

Pair types are **board-relative**: poker-extval judges them against the whole board, using the hand as hole cards. A label applies only when the made hand is that pair, so AA on K-K-4 is two pair and has no over pair label, and a pair made only of board cards gets no label.

- **Pairs that use a board card:** `'Top Pair'` (pair the board’s highest card), `'Middle Pair'` (pair the board’s middle card), `'Bottom Pair'` (pair the board’s lowest card).
- **Pocket pairs vs board:** `'Overpair'` (pocket pair above the board’s highest card), `'Underpair'` (pocket pair below the board’s lowest card), `'Middling Pair'` (pocket pair with rank strictly between the board’s highest and lowest, and that rank does not appear on the board; distinct from Middle Pair, which pairs a board card).

Criteria available for use with `makesHand()`, `hitsHand()`, and `hitsHandBoth()`:

- `'Top Pair'` - Top pair (pair the board’s highest card)
- `'Middle Pair'` - Middle pair (pair the board’s middle card)
- `'Bottom Pair'` - Bottom pair (pair the board’s lowest card)
- `'Overpair'` (or `'Over Pair'`, flag `isOverPair`) - Overpair (pocket pair above the board’s highest card)
- `'Underpair'` (or `'Under Pair'`) - Underpair (pocket pair below the board’s lowest card)
- `'Middling Pair'` - Middling pair (pocket pair between board high and low, rank not on board)

### Two Pair Categorization
- `'Top And Middle Pair'` - Top and middle pair
- `'Top And Bottom Pair'` - Top and bottom pair
- `'Middle And Bottom Pair'` - Middle and bottom pair

### Three of a Kind Categorization
- `'Top Three Of A Kind'` - Top three of a kind
- `'Middle Three Of A Kind'` - Middle three of a kind
- `'Bottom Three Of A Kind'` - Bottom three of a kind

### Draws
- `'Flush Draw'` - Flush draw
- `'Backdoor Flush Draw'` - Backdoor flush draw
- `'Open Ended Straight Draw'` - Open-ended straight draw
- `'Inside Straight Draw'` - Inside straight draw (gutshot)
- `'Straight Draw'` - Straight draw
- `'Combo Draw'` - Combo draw (both flush and straight draw)
- `'Nut Flush Draw'`, `'Nut Backdoor Flush Draw'`, `'Double Gutshot'`, `'Backdoor Straight Draw'`, `'Backdoor Combo Draw'` - poker-extval 6's refinements of the draws above (version 4)

Draws must use a hole card: four hearts on the board are not a flush draw for a hand without a heart.

### Wheel Straight Support
- `'Straight Wheel'` - Wheel straight (A-2-3-4-5)
- `'Open Ended Straight Draw Wheel'` - Open-ended wheel straight draw
- `'Inside Straight Draw Wheel'` - Inside wheel straight draw

### Hole Cards Against the Board

Each hole card is an overcard (above every board card), a middle card, an undercard (below every board card), or paired.

- `'Overcard'` - At least one overcard
- `'Two Overcards'` - Two overcards
- `'Overcard And Middle Card'` - One of each
- `'Overcard And Undercard'` - One of each
- `'Two Middle Cards'` - Two middle cards
- `'Middle And Undercard'` - One of each
- `'Two Undercards'` - Two undercards

---

## Method Chaining Examples

Every filter returns a new range, so filters chain. The original range never changes.

```javascript
import { RangeManager } from 'poker-rangeman';

const rm = new RangeManager('22+,AKs,AKo,AQs,AQo');
const result = rm
  .hasSuit('s')           // Hands with at least one spade
  .exclude(['As'])        // Remove hands with the As
  .intersect('AKs,AKo');  // Only keep AK

result.toNotation(); // 'AKo' (the only suited AK with a spade is AsKs, which holds the As)
```

### Chaining async steps

The board and equity filters are asynchronous: `makesHand()`, `hitsHand()`, `hitsHandBoth()`, `getEquity()`, `strongest()` and `weakest()`. They return a `RangeQuery`, a pending range you can keep chaining. Any filter can follow, and a single `await` at the end runs the steps in order and gives the final `RangeManager`:

```javascript
const board = ['Ah', 'Kd', '7c'];

const pairsWithSpade = await rm
  .makesHand(['Pair'], board)  // async
  .hasSuit('s');               // queued after it
pairsWithSpade.toNotation();   // 'QQ-88,66-22,AQs,AQo'

const strongPairs = await new RangeManager('22+,AK,AQ,KQ')
  .exclude(['Qh'])
  .makesHand(['Pair', 'Two Pair', 'Three of a Kind'], board)
  .getEquity('TT+,AK', board)  // one equity run per hand
  .equityAbove('50%')          // reads the stored equity
  .hasSuit('s');
```

- Awaiting each step separately works too: `(await rm.makesHand(['Pair'], board)).hasSuit('s')`.
- Without the `await`, the result is a `RangeQuery`, not a `RangeManager`. `rm.makesHand(['Pair'], board).hasSuit('s').size()` returns a Promise of the size.
- Methods that return a value (`size()`, `toArray()`, `toNotation()`, `contains()`, `equity()`, `breakdown()`, ...) return a Promise of that value when called on a pending chain. Use `toNotation()` there rather than `toString()`, which a `RangeQuery` does not override.
- An error in any step rejects the whole chain, so one `try`/`catch` (or `.catch()`) around the `await` covers every step.

---

## Examples

### Example 1: Basic Range Management

```javascript
import { RangeManager } from 'poker-rangeman';

// Create a tight range
const tight = new RangeManager('22+,AKs,AKo');
console.log(tight.size()); // 94

// Create a loose range (using Rank X notation)
const loose = new RangeManager('22+,A2s+,A2o+,K2s+,KXo');
console.log(loose.size()); // Much larger
// Note: KXo is equivalent to K2o+,AKo,KK
```

### Example 2: Dead Cards and Exclusion

```javascript
import { RangeManager } from 'poker-rangeman';

const rm = new RangeManager('22+,AKs,AKo');

// Remove hands with dead cards
const filtered = rm.exclude(['Ah', 'Kd', 'Qc']);
console.log('Original:', rm.size());     // 94
console.log('Filtered:', filtered.size()); // 91

// Check if specific hand is still available
console.log(filtered.contains('AhKh')); // false
console.log(filtered.contains('AcKc')); // true
```

### Example 3: Hand Strength Filtering

```javascript
import { RangeManager } from 'poker-rangeman';

const rm = new RangeManager('22+,AKs,AKo');
const board = ['Ah', 'Kd', 'Qc', 'Js', 'Th']; // Broadway straight

// Find all pairs
const pairs = await rm.makesHand(['Pair'], board);
console.log('Pairs:', pairs.toString());

// Find straights
const straights = await rm.makesHand(['Straight'], board);
console.log('Straights:', straights.toString());

// Find multiple criteria (OR logic)
const strong = await rm.makesHand(['Pair', 'Straight', 'Flush'], board);
console.log('Strong hands:', strong.toString());
```

### Example 4: Suit Filtering

```javascript
import { RangeManager } from 'poker-rangeman';

const rm = new RangeManager('A2s+,A2o+,22+');

// Filter hands with at least one spade
const spadeHands = rm.hasSuit('s');
console.log('Hands with spades:', spadeHands.size());
console.log('Examples:', spadeHands.toArray().slice(0, 5));

// Filter hands suited in hearts
const heartSuited = rm.suitedOf('h');
console.log('Hearts suited:', heartSuited.size());
console.log('Contains AhKh:', heartSuited.contains('AhKh')); // true
console.log('Contains AsKs:', heartSuited.contains('AsKs')); // false
```

### Example 5: Method Chaining

```javascript
import { RangeManager } from 'poker-rangeman';

const rm = new RangeManager('22+,AKs,AKo,AQs,AQo');
const board = ['Ah', 'Kd', 'Qc'];

// Chain sync and async filters with one await
const result = await rm
  .exclude(['As'])                    // Remove As
  .hasSuit('s')                       // Filter to spades
  .makesHand(['Two Pair'], board)     // Filter to two pair
  .intersect('AKo,AQo');              // Only keep offsuit AK and AQ

console.log(result.size());     // 4
console.log(result.toArray());  // ['AcKs', 'AdKs', 'AcQs', 'AdQs']
```

### Example 6: Include and Intersect

```javascript
import { RangeManager } from 'poker-rangeman';

// Start with a tight range
const rm = new RangeManager('22+,AKs');

// Add more hands
const expanded = rm.include('AKo');
console.log(expanded.toString()); // "22+,AKs,AKo"

// Find intersection with another range
const intersection = expanded.intersect('QQ+,AKs,AKo');
console.log(intersection.toString()); // "QQ,KK,AA,AKs,AKo"
```

### Example 7: Hand Evaluation API

```javascript
import { RangeManager } from 'poker-rangeman';

const rm = new RangeManager('AKs');
const board = ['Ah', 'Kd', 'Qc', 'Js', 'Th']; // Broadway straight board

// Evaluate a hand and check criteria
const eval = await rm.evaluateHand('AcKc', board);

// Check if hand matches ANY of these (OR logic)
const pairsOrStraights = eval.is(['Pair', 'Straight']);
if (Object.keys(pairsOrStraights).length > 0) {
  console.log('Hand has pair or straight!');
}

// Check if hand matches ALL criteria (AND logic)
const flushAndStraight = eval.isAll(['Flush', 'Straight']);
if (Object.keys(flushAndStraight).length > 0) {
  console.log('Hand is a straight flush!');
}

// Single criterion
const isPair = eval.is('Pair');
console.log('Is pair:', Object.keys(isPair).length > 0);
```

### Example 8: Hits Hand Methods

```javascript
import { RangeManager } from 'poker-rangeman';

const rm = new RangeManager('22+,AKs,AKo');
const board = ['Ah', 'Kd', 'Qc', 'Js', 'Th'];

// Find hands where at least one card is used
const oneCard = await rm.hitsHand(['Pair'], board);
console.log('Hands using at least one card:', oneCard.size());

// Find hands where both cards are used
const bothCards = await rm.hitsHandBoth(['Pair'], board);
console.log('Hands using both cards:', bothCards.size());
```

### Example 9: Key Cards and Kickers

```javascript
import { RangeManager } from 'poker-rangeman';

const rm = new RangeManager('22+,AKs,AKo,AQs,AQo');
const board = ['As', '8d', '5c'];

// First, filter to hands that hit a pair
const hitHands = await rm.hitsHand(['Pair'], board);

// Filter to hands where As is a key card
const withAsKeyCard = hitHands.hasKeyCard(['As']);
console.log('Hands with As as key card:', withAsKeyCard.toString());

// Filter to hands where Kd is a kicker
const withKdKicker = hitHands.hasKicker(['Kd']);
console.log('Hands with Kd as kicker:', withKdKicker.toString());

// Chain methods together: pairs of aces with a king kicker
const result = await rm
  .hitsHand(['Pair'], board)
  .hasKeyCard(['As'])
  .hasKicker(['Kx']);
console.log('Hands with As key card and a king kicker:', result.toNotation()); // 'AKs,AKo'

// Use wildcards
const withAnyAceKeyCard = hitHands.hasKeyCard(['Ax']);
console.log('Hands with any Ace as key card:', withAnyAceKeyCard.size());

// Check specific hand strength
const topPairWithAs = hitHands.hasKeyCard(['As'], false, 'Top Pair');
console.log('Top pairs with As:', topPairWithAs.toString());
```

### Example 10: Notation Abbreviation

```javascript
import { RangeManager } from 'poker-rangeman';

// Create a range
const rm = new RangeManager('22,33,44,55,66,77,88,99,TT,JJ,QQ,KK,AA,AKs');

// Get full notation
console.log(rm.toString());   // "22,33,44,55,66,77,88,99,TT,JJ,QQ,KK,AA,AKs"

// Get abbreviated notation
console.log(rm.toNotation()); // "22+,AKs"

// Another example
const rm2 = new RangeManager('A2s,A3s,A4s,A5s,A6s,AJs');
console.log(rm2.toString());   // "A2s,A3s,A4s,A5s,A6s,AJs"
console.log(rm2.toNotation()); // "A2s-A6s,AJs"

// With dead cards - notation still abbreviates correctly
const rm3 = new RangeManager('22-AA,AKs,AKo');
const filtered = rm3.exclude(['Ah', 'Kd']);
console.log('Original:', rm3.toNotation());     // "22+,AKs,AKo"
console.log('Filtered:', filtered.toNotation()); // Abbreviated notation without Ah/Kd hands

// Dead cards breaking up ranges
const rm4 = new RangeManager('AKs');
const filtered2 = rm4.exclude(['Ah']); // Removes AhKh
console.log(filtered2.toNotation());   // Still abbreviated (e.g., "AKs" or individual hands)
```

---

## TypeScript

Types ship with the package (`index.d.ts`, and `core.d.ts` for the core API) and cover every method, option and
criterion:

```typescript
import { RangeManager, RangeQuery, type Criterion, type EquityResult } from 'poker-rangeman';
import { Range, Board, type Matchup } from 'poker-rangeman/core';
```

## Releasing

- **Tests** (`.github/workflows/test.yml`) run on every push and pull request, on the oldest supported and current Node versions, and type-check `index.d.ts`.
- **Publishing** (`.github/workflows/publish.yml`) runs when a push to `main` changes `src/`, `index.d.ts` or `package.json`; docs or test changes alone do not publish. It runs the tests, then:
  - if `package.json` holds a version newer than npm's latest (e.g. after `npm version minor --no-git-tag-version`), publishes that version;
  - otherwise bumps the patch past npm's latest and commits the bump back to `main`.

  It then tags the release `v<version>` and publishes with npm trusted publishing (no stored token, with provenance). It can also be started by hand from the Actions tab.
- Only `main` publishes, always under npm's `latest` tag; the workflow refuses a prerelease version such as `4.1.0-beta.0`.
- **Browser and benchmarks**: `npm run test:browser` runs the browser check (needs a Playwright Chromium); `npm run bench` times the main operations (`-- --write` saves BENCHMARKS.md).

## License

MIT

## Author

Poker Range Manager - A tool for managing and analyzing poker hand ranges.
