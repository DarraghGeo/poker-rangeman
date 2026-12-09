import { jest } from '@jest/globals';
import { RangeManager, RangeQuery } from '../src/rangeManager.js';

// ============================================================================
// TEST IMPLEMENTATIONS - Must be defined before describe blocks
// ============================================================================

// Helper function to create RangeManager instance for testing private methods
function createTestInstance(input, deadCards = []) {
  return new RangeManager(input, deadCards);
}

// ============================================================================
// NORMALIZATION TEST IMPLEMENTATIONS
// ============================================================================

const testNormalization = {
  normalizeNotation: {
    trimWhitespace: () => {
      const rm = createTestInstance('AKs');
      expect(rm.normalizeNotation('  AKs  ')).toBe('AKs');
      expect(rm.normalizeNotation('22-AA, AKs')).toContain('22-AA');
    },
    caseConversion: () => {
      const rm = createTestInstance('AKs');
      const normalized = rm.normalizeNotation('aks');
      expect(normalized).toBe('AKs');
    },
    multipleSpaces: () => {
      const rm = createTestInstance('AKs');
      const normalized = rm.normalizeNotation('22-AA,   AKs');
      expect(normalized).not.toMatch(/\s{2,}/);
    }
  }
};


// ============================================================================
// FILTERING TEST IMPLEMENTATIONS
// ============================================================================

const testConstructor = {
    string: () => {
      const rm = new RangeManager('AKs');
      expect(rm).toBeInstanceOf(RangeManager);
      expect(rm.size()).toBe(4);
    },
    array: () => {
      const rm = new RangeManager(['AhKd', 'AsKs']);
      expect(rm).toBeInstanceOf(RangeManager);
      expect(rm.size()).toBe(2);
    },
    deadCards: () => {
      const rm = new RangeManager('AKs', ['Ah']);
      expect(rm.deadCards).toContain('Ah');
    },
    parse: () => {
      const rm = new RangeManager('22-AA');
      expect(rm.size()).toBeGreaterThan(0);
    },
    rawInput: () => {
      const rm = new RangeManager('AKs');
      expect(rm.rawInput).toBe('AKs');
    },
    deadCardsStored: () => {
      const rm = new RangeManager('AKs', ['Ah', 'Kd']);
      expect(rm.deadCards.length).toBe(2);
    },
    filteredHands: () => {
      const rm = new RangeManager('AKs');
      expect(Array.isArray(rm.filteredHands)).toBe(true);
    }
};

const testErrors = {
    invalidCard: () => {
      expect(() => new RangeManager('XKs')).toThrow();
    },
    invalidNotation: () => {
      expect(() => new RangeManager('invalid')).toThrow();
    },
    empty: () => {
      expect(() => new RangeManager('')).toThrow();
    },
    invalidType: () => {
      expect(() => new RangeManager(123)).toThrow();
  }
};

// ============================================================================
// FILTERING TEST IMPLEMENTATIONS
// ============================================================================

const testFiltering = {
  exclude: {
    filter: () => {
      const rm = new RangeManager('AKs');
      const filtered = rm.exclude(['Ah']);
      expect(filtered.size()).toBeLessThan(rm.size());
      expect(filtered.contains('AhKs')).toBe(false);
    },
    newInstance: () => {
      const rm = new RangeManager('AKs');
      const filtered = rm.exclude(['Ah']);
      expect(filtered).toBeInstanceOf(RangeManager);
      expect(filtered).not.toBe(rm);
    },
    immutable: () => {
      const rm = new RangeManager('AKs');
      const originalSize = rm.size();
      rm.exclude(['Ah']);
      expect(rm.size()).toBe(originalSize);
    },
    multiple: () => {
      const rm = new RangeManager('AKs');
      const filtered = rm.exclude(['Ah', 'Ks']);
      expect(filtered.size()).toBeLessThan(rm.size());
    },
    empty: () => {
      const rm = new RangeManager('AKs');
      const filtered = rm.exclude([]);
      expect(filtered.size()).toBe(rm.size());
    }
  },
  handContainsDeadCard: {
    detect: () => {
      const rm = createTestInstance('AKs');
      expect(rm.handContainsDeadCard('AhKd', ['Ah'])).toBe(true);
    },
    bothCards: () => {
      const rm = createTestInstance('AKs');
      expect(rm.handContainsDeadCard('AhKd', ['Kd'])).toBe(true);
      expect(rm.handContainsDeadCard('AhKd', ['Ah'])).toBe(true);
    },
    noMatch: () => {
      const rm = createTestInstance('AKs');
      expect(rm.handContainsDeadCard('AhKd', ['Qs'])).toBe(false);
    },
    multiple: () => {
      const rm = createTestInstance('AKs');
      expect(rm.handContainsDeadCard('AhKd', ['Qs', 'Ah'])).toBe(true);
    }
  },
  makesHand: {
    filter: async () => {
      const rm = new RangeManager('AKs');
      const board = ['2h', '3d', '4c', '5s', '6h'];
      const filtered = await rm.makesHand(['Pair'], board);
      expect(filtered).toBeInstanceOf(RangeManager);
    },
    requiresBoard: async () => {
      const rm = new RangeManager('AKs');
      await expect(rm.makesHand(['Pair'])).rejects.toThrow();
    },
    errorNoBoard: async () => {
      const rm = new RangeManager('AKs');
      await expect(rm.makesHand(['Pair'])).rejects.toThrow();
    },
    newInstance: async () => {
      const rm = new RangeManager('AKs');
      const board = ['2h', '3d', '4c', '5s', '6h'];
      const filtered = await rm.makesHand(['Pair'], board);
      expect(filtered).not.toBe(rm);
    },
    immutable: async () => {
      const rm = new RangeManager('AKs');
      const originalSize = rm.size();
      const board = ['2h', '3d', '4c', '5s', '6h'];
      await rm.makesHand(['Pair'], board);
      expect(rm.size()).toBe(originalSize);
    },
    multiple: async () => {
      const rm = new RangeManager('AKs');
      const board = ['2h', '3d', '4c', '5s', '6h'];
      const filtered = await rm.makesHand(['Pair', 'Two Pair'], board);
      expect(filtered).toBeInstanceOf(RangeManager);
    },
    normalize: async () => {
      const rm = new RangeManager('AKs');
      const board = ['2h', '3d', '4c', '5s', '6h'];
      const filtered = await rm.makesHand(['Pair'], board);
      expect(filtered).toBeInstanceOf(RangeManager);
    }
  },
  handHasSuit: {
    detect: () => {
      const rm = createTestInstance('AKs');
      expect(rm.handHasSuit('AhKd', 'h')).toBe(true);
      expect(rm.handHasSuit('AhKd', 'd')).toBe(true);
    },
    bothCards: () => {
      const rm = createTestInstance('AKs');
      expect(rm.handHasSuit('AhKh', 'h')).toBe(true);
    },
    noMatch: () => {
      const rm = createTestInstance('AKs');
      expect(rm.handHasSuit('AhKd', 's')).toBe(false);
      expect(rm.handHasSuit('AhKd', 'c')).toBe(false);
    },
    invalidSuit: () => {
      const rm = createTestInstance('AKs');
      expect(rm.handHasSuit('AhKd', 'x')).toBe(false);
      expect(rm.handHasSuit('AhKd', '')).toBe(false);
    }
  },
  handSuitedOf: {
    detect: () => {
      const rm = createTestInstance('AKs');
      expect(rm.handSuitedOf('AhKh', 'h')).toBe(true);
      expect(rm.handSuitedOf('AsKs', 's')).toBe(true);
    },
    noMatch: () => {
      const rm = createTestInstance('AKs');
      expect(rm.handSuitedOf('AhKd', 'h')).toBe(false);
      expect(rm.handSuitedOf('AhKd', 'd')).toBe(false);
    },
    offsuit: () => {
      const rm = createTestInstance('AKo');
      expect(rm.handSuitedOf('AhKd', 'h')).toBe(false);
      expect(rm.handSuitedOf('AhKd', 'd')).toBe(false);
    },
    invalidSuit: () => {
      const rm = createTestInstance('AKs');
      expect(rm.handSuitedOf('AhKh', 'x')).toBe(false);
      expect(rm.handSuitedOf('AhKh', '')).toBe(false);
    }
  },
  hasSuit: {
    filter: () => {
      const rm = new RangeManager('AKs,AKo');
      const filtered = rm.hasSuit('h');
      expect(filtered.size()).toBeGreaterThan(0);
      expect(filtered.contains('AhKh')).toBe(true);
      expect(filtered.contains('AhKd')).toBe(true);
    },
    newInstance: () => {
      const rm = new RangeManager('AKs');
      const filtered = rm.hasSuit('h');
      expect(filtered).toBeInstanceOf(RangeManager);
      expect(filtered).not.toBe(rm);
    },
    immutable: () => {
      const rm = new RangeManager('AKs');
      const originalSize = rm.size();
      rm.hasSuit('h');
      expect(rm.size()).toBe(originalSize);
    },
    multipleSuits: () => {
      const rm = new RangeManager('AKs,AKo');
      const hearts = rm.hasSuit('h');
      const spades = rm.hasSuit('s');
      expect(hearts.size()).toBeGreaterThan(0);
      expect(spades.size()).toBeGreaterThan(0);
    },
    invalidSuit: () => {
      const rm = new RangeManager('AKs');
      expect(() => rm.hasSuit('x')).toThrow();
      expect(() => rm.hasSuit('')).toThrow();
    }
  },
  suitedOf: {
    filter: () => {
      const rm = new RangeManager('AKs,AKo');
      const filtered = rm.suitedOf('h');
      expect(filtered.size()).toBeGreaterThan(0);
      expect(filtered.contains('AhKh')).toBe(true);
      expect(filtered.contains('AhKd')).toBe(false);
    },
    newInstance: () => {
      const rm = new RangeManager('AKs');
      const filtered = rm.suitedOf('h');
      expect(filtered).toBeInstanceOf(RangeManager);
      expect(filtered).not.toBe(rm);
    },
    immutable: () => {
      const rm = new RangeManager('AKs');
      const originalSize = rm.size();
      rm.suitedOf('h');
      expect(rm.size()).toBe(originalSize);
    },
    specificSuit: () => {
      const rm = new RangeManager('AKs,AKo');
      const hearts = rm.suitedOf('h');
      const spades = rm.suitedOf('s');
      expect(hearts.contains('AhKh')).toBe(true);
      expect(hearts.contains('AsKs')).toBe(false);
      expect(spades.contains('AsKs')).toBe(true);
      expect(spades.contains('AhKh')).toBe(false);
    },
    invalidSuit: () => {
      const rm = new RangeManager('AKs');
      expect(() => rm.suitedOf('x')).toThrow();
      expect(() => rm.suitedOf('')).toThrow();
    }
  },
  getObject: {
    combine: async () => {
      const rm = createTestInstance('AKs');
      const board = ['2h', '3d', '4c'];
      const result = await rm.getObject('AhKd', board);
      expect(result).toBeDefined();
    },
    callExtval: async () => {
      const { evaluateHand } = await import('poker-extval');
      expect(typeof evaluateHand).toBe('function');
      const rm = createTestInstance('AKs');
      const board = ['2h', '3d', '4c', '5s', '6h'];
      const result = await rm.getObject('AhKd', board);
      expect(result).toBeDefined();
      expect(typeof result).toBe('object');
    },
    returnsObject: async () => {
      const rm = createTestInstance('AKs');
      const board = ['2h', '3d', '4c', '5s', '6h'];
      const result = await rm.getObject('AhKd', board);
      expect(typeof result).toBe('object');
    },
    fivePlus: async () => {
      const rm = createTestInstance('AKs');
      const board = ['2h', '3d', '4c', '5s', '6h'];
      const result = await rm.getObject('AhKd', board);
      expect(result).toBeDefined();
    }
  },
  intersect: {
    withString: () => {
      const rm1 = new RangeManager('22+,AKs,AKo');
      const intersection = rm1.intersect('QQ+');
      expect(intersection).toBeInstanceOf(RangeManager);
      expect(intersection.size()).toBeGreaterThan(0);
    },
    withRankXNotation: () => {
      const rm = new RangeManager('22+,AKs,AKo');
      // This should work - intersect with KXo notation
      const intersection = rm.intersect('KXo');
      expect(intersection).toBeInstanceOf(RangeManager);
      expect(intersection.size()).toBeGreaterThan(0);
    },
    withJXsJXo: () => {
      // Reproduces the bug: JXs notation in intersect() should work without throwing "Unrecognized notation: JXs"
      // This test verifies that JXs,JXo notation is properly parsed when used in intersect()
      const rm = new RangeManager('22+,AKs,AKo,JQs,JQo,J2o,J2s');
      // This should NOT throw "Unrecognized notation: JXs"
      const intersection = rm.intersect('JXs,JXo');
      expect(intersection).toBeInstanceOf(RangeManager);
      // Should contain J hands from the original range
      expect(intersection.contains('JcQc')).toBe(true); // JQs
      expect(intersection.contains('JcQd')).toBe(true); // JQo
      expect(intersection.contains('Jc2d')).toBe(true); // J2o
      expect(intersection.contains('Jc2c')).toBe(true); // J2s
      expect(intersection.contains('JcJd')).toBe(true); // JJ (from JXo)
    },
    withMultipleRankX: () => {
      const rm = new RangeManager('22+,AKs,AKo');
      const intersection = rm.intersect('JXs,JXo,KXo');
      expect(intersection).toBeInstanceOf(RangeManager);
    },
    newInstance: () => {
      const rm = new RangeManager('AKs');
      const intersection = rm.intersect('AKo');
      expect(intersection).not.toBe(rm);
    },
    immutable: () => {
      const rm = new RangeManager('AKs');
      const originalSize = rm.size();
      rm.intersect('AKo');
      expect(rm.size()).toBe(originalSize);
    },
    preservesEvaluationState: async () => {
      // Test that intersect preserves lastBoardCards and lastHandStrength
      const rm = new RangeManager('22+,AKs,AKo');
      const board = ['Ah', 'Kd', 'Qc', 'Js', '9h'];
      const evaluatedRange = await rm.hitsHand(['Pair'], board);
      
      // Verify original has evaluation state
      expect(evaluatedRange.lastBoardCards).toEqual(board);
      expect(evaluatedRange.lastHandStrength).toBeDefined();
      
      // Create new instance via intersect
      const highlightHands = ['AhKd', 'AsKs'];
      const highlightRange = evaluatedRange.intersect(highlightHands.join(','));
      
      // New instance should preserve evaluation state
      expect(highlightRange.lastBoardCards).toEqual(board);
      expect(highlightRange.lastHandStrength).toBeDefined();
    },
    hasKeyCardAfterIntersect: async () => {
      // This is the exact scenario from the consumer bug report
      const rm = new RangeManager('22+,AKs,AKo');
      const board = ['Ah', 'Kd', 'Qc', 'Js', '9h'];
      const evaluatedRange = await rm.hitsHand(['Pair'], board);
      
      const highlightHands = ['AhKd', 'AsKs'];
      const highlightRange = evaluatedRange.intersect(highlightHands.join(','));
      
      // This should NOT throw "evaluateHandCache is not a function"
      const card = 'Ah';
      const category = 'Pair';
      const handsWithCard = highlightRange.hasKeyCard([card], false, category);
      
      expect(handsWithCard).toBeInstanceOf(RangeManager);
      // Should return a valid result (may be empty, but shouldn't throw)
      expect(handsWithCard.size()).toBeGreaterThanOrEqual(0);
    },
    hasKeyCardAfterIntersectWithoutPriorEvaluation: async () => {
      // Edge case: intersect before any evaluation, then evaluate, then hasKeyCard
      const rm = new RangeManager('22+,AKs,AKo');
      const board = ['Ah', 'Kd', 'Qc', 'Js', '9h'];
      
      // Create intersection first (no evaluation yet)
      const highlightHands = ['AhKd', 'AsKs'];
      const intersected = rm.intersect(highlightHands.join(','));
      
      // Now evaluate the intersected range
      const evaluatedRange = await intersected.hitsHand(['Pair'], board);
      
      // Now hasKeyCard should work
      const handsWithCard = evaluatedRange.hasKeyCard(['Ah'], false, 'Pair');
      
      expect(handsWithCard).toBeInstanceOf(RangeManager);
      expect(handsWithCard.size()).toBeGreaterThanOrEqual(0);
    },
    hasKeyCardWithEmptyCache: async () => {
      // Test when evaluation cache is empty but lastBoardCards exists
      const rm = new RangeManager('22+,AKs,AKo');
      const board = ['Ah', 'Kd', 'Qc', 'Js', '9h'];
      
      // Evaluate to set lastBoardCards and lastHandStrength
      const evaluatedRange = await rm.hitsHand(['Pair'], board);
      
      // Create new instance via intersect (cache may be empty for new hands)
      const highlightHands = ['AhKd', 'AsKs'];
      const highlightRange = evaluatedRange.intersect(highlightHands.join(','));
      
      // Clear the cache to simulate the bug scenario
      highlightRange.evaluationCache.clear();
      
      // This should handle empty cache gracefully or trigger evaluation
      // The fix should ensure evaluateHandCache is initialized if needed
      const handsWithCard = highlightRange.hasKeyCard(['Ah'], false, 'Pair');
      
      expect(handsWithCard).toBeInstanceOf(RangeManager);
    },
    hasKickerAfterIntersect: async () => {
      // Same bug pattern but with hasKicker
      const rm = new RangeManager('22+,AKs,AKo');
      const board = ['Ah', 'Kd', 'Qc', 'Js', '9h'];
      const evaluatedRange = await rm.hitsHand(['Pair'], board);
      
      const highlightHands = ['AhKd', 'AsKs'];
      const highlightRange = evaluatedRange.intersect(highlightHands.join(','));
      
      // This should NOT throw "evaluateHandCache is not a function"
      const handsWithKicker = highlightRange.hasKicker(['Qc'], false, 'Pair');
      
      expect(handsWithKicker).toBeInstanceOf(RangeManager);
      expect(handsWithKicker.size()).toBeGreaterThanOrEqual(0);
    },
    chainedOperationsWithHasKeyCard: async () => {
      // Test chaining: makesHand -> intersect -> hasKeyCard
      const rm = new RangeManager('22+,AKs,AKo');
      const board = ['Ah', 'Kd', 'Qc', 'Js', '9h'];
      
      const result = await rm
        .makesHand(['Pair'], board)
        .then(range => range.intersect('AKs'))
        .then(range => range.hasKeyCard(['Ah'], false, 'Pair'));
      
      expect(result).toBeInstanceOf(RangeManager);
      expect(result.size()).toBeGreaterThanOrEqual(0);
    },
    getKeyCardsAfterIntersect: async () => {
      // Test getKeyCards on intersected instance
      const rm = new RangeManager('22+,AKs,AKo');
      const board = ['Ah', 'Kd', 'Qc', 'Js', '9h'];
      const evaluatedRange = await rm.hitsHand(['Pair'], board);
      
      const highlightHands = ['AhKd', 'AsKs'];
      const highlightRange = evaluatedRange.intersect(highlightHands.join(','));
      
      // This should work without errors
      const keyCards = highlightRange.getKeyCards('Pair');
      
      expect(Array.isArray(keyCards)).toBe(true);
      // May be empty, but shouldn't throw
    }
  },
  setDeadCards: {
    basicFiltering: () => {
      // Basic filtering with setDeadCards() - exact scenario from bug report
      const rm = new RangeManager('87s');
      const filtered = rm.setDeadCards(['7c', '7s']);
      
      // Should exclude 8c7c (contains 7c) and 8s7s (contains 7s)
      // Should return ['8d7d', '8h7h']
      const hands = filtered.toArray();
      expect(hands.length).toBe(2);
      expect(hands).toContain('8d7d');
      expect(hands).toContain('8h7h');
      expect(hands).not.toContain('8c7c');
      expect(hands).not.toContain('8s7s');
      expect(filtered.size()).toBe(2);
    },
    exactBugScenario: () => {
      // Exact scenario from bug report
      const rm = new RangeManager('87s');
      const filtered = rm.setDeadCards(['7c', '7s', '2d', 'As', 'Kd']);
      
      // Should exclude 8c7c (contains 7c) and 8s7s (contains 7s)
      // Should return ['8d7d', '8h7h']
      const hands = filtered.toArray();
      expect(hands.length).toBe(2);
      expect(hands).toContain('8d7d');
      expect(hands).toContain('8h7h');
      expect(hands).not.toContain('8c7c');
      expect(hands).not.toContain('8s7s');
      expect(filtered.size()).toBe(2);
    },
    multipleDeadCardsAffectingDifferentHands: () => {
      // Multiple dead cards affecting different hands
      const rm = new RangeManager('AKs');
      const filtered = rm.setDeadCards(['Ah', 'Kd']);
      
      // AKs has 4 combos: AcKc, AdKd, AhKh, AsKs
      // Should exclude AdKd (contains Kd) and AhKh (contains Ah)
      const hands = filtered.toArray();
      expect(hands.length).toBe(2);
      expect(hands).toContain('AcKc');
      expect(hands).toContain('AsKs');
      expect(hands).not.toContain('AdKd');
      expect(hands).not.toContain('AhKh');
      expect(filtered.size()).toBe(2);
    },
    deadCardsWithPairs: () => {
      // Dead cards with pairs
      const rm = new RangeManager('22');
      const filtered = rm.setDeadCards(['2h', '2d']);
      
      // 22 has 6 combos: 2c2d, 2c2h, 2c2s, 2d2h, 2d2s, 2h2s
      // Should exclude combos containing 2h or 2d
      const hands = filtered.toArray();
      // Should only have 2c2s (doesn't contain 2h or 2d)
      expect(hands.length).toBe(1);
      expect(hands).toContain('2c2s');
      expect(filtered.size()).toBe(1);
    },
    wildcardDeadCards: () => {
      // Wildcard dead cards - Ax should expand to all Aces
      const rm = new RangeManager('AKs');
      const filtered = rm.setDeadCards(['Ax']);
      
      // Ax expands to: Ac, Ad, Ah, As
      // AKs has 4 combos: AcKc, AdKd, AhKh, AsKs
      // All combos contain an Ace, so all should be filtered
      const hands = filtered.toArray();
      expect(hands.length).toBe(0);
      expect(filtered.size()).toBe(0);
    },
    chainingSetDeadCards: () => {
      // Chaining setDeadCards - multiple calls should work correctly
      const rm = new RangeManager('AKs');
      const filtered1 = rm.setDeadCards(['Ah']);
      const filtered2 = filtered1.setDeadCards(['Kd']);
      
      // First filter removes AhKh, leaving: AcKc, AdKd, AsKs
      // Second filter removes AdKd, leaving: AcKc, AsKs
      const hands = filtered2.toArray();
      expect(hands.length).toBe(2);
      expect(hands).toContain('AcKc');
      expect(hands).toContain('AsKs');
      expect(hands).not.toContain('AdKd');
      expect(hands).not.toContain('AhKh');
      expect(filtered2.size()).toBe(2);
    },
    emptyDeadCards: () => {
      // Empty dead cards should return all hands unchanged
      const rm = new RangeManager('AKs');
      const filtered = rm.setDeadCards([]);
      
      expect(filtered.size()).toBe(rm.size());
      expect(filtered.toArray()).toEqual(rm.toArray());
    },
    deadCardsThatDontAffectRange: () => {
      // Dead cards that don't match any hands in range
      const rm = new RangeManager('AKs');
      const filtered = rm.setDeadCards(['2c', '3d', '4h', '5s']);
      
      // No AKs combo contains 2, 3, 4, or 5, so all should remain
      expect(filtered.size()).toBe(rm.size());
      expect(filtered.toArray()).toEqual(rm.toArray());
    },
    newInstance: () => {
      // Should return new RangeManager instance
      const rm = new RangeManager('AKs');
      const filtered = rm.setDeadCards(['Ah']);
      
      expect(filtered).toBeInstanceOf(RangeManager);
      expect(filtered).not.toBe(rm);
    },
    immutable: () => {
      // Should not modify original range
      const rm = new RangeManager('AKs');
      const originalSize = rm.size();
      rm.setDeadCards(['Ah']);
      
      expect(rm.size()).toBe(originalSize);
    },
    withPairsRange: () => {
      // Test with pairs range
      const rm = new RangeManager('22+');
      const filtered = rm.setDeadCards(['Ah', 'Ad']);
      
      // Should filter out AA combos containing Ah or Ad
      // AA has 6 combos, some will be filtered
      const originalSize = rm.size();
      expect(filtered.size()).toBeLessThan(originalSize);
      
      // Verify no hands contain Ah or Ad
      const hands = filtered.toArray();
      hands.forEach(hand => {
        expect(hand).not.toContain('Ah');
        expect(hand).not.toContain('Ad');
      });
    },
    withOffsuitRange: () => {
      // Test with offsuit range
      const rm = new RangeManager('AKo');
      const filtered = rm.setDeadCards(['Ah', 'Kd']);
      
      // AKo has 12 combos
      // Should filter out combos containing Ah or Kd
      const hands = filtered.toArray();
      hands.forEach(hand => {
        expect(hand).not.toContain('Ah');
        expect(hand).not.toContain('Kd');
      });
      expect(filtered.size()).toBeLessThan(rm.size());
    },
    toNotationWithDeadCards: () => {
      // Test that toNotation() works correctly after setDeadCards()
      const rm = new RangeManager('87s');
      const filtered = rm.setDeadCards(['7c', '7s']);
      
      const notation = filtered.toNotation();
      expect(typeof notation).toBe('string');
      // Should not contain excluded hands
      const hands = filtered.toArray();
      expect(hands.length).toBe(2);
    }
  },
  errors: {
    noBoard: async () => {
      const rm = new RangeManager('AKs');
      await expect(rm.makesHand(['Pair'])).rejects.toThrow();
    },
    invalidCriteria: async () => {
      const rm = new RangeManager('AKs');
      const board = ['2h', '3d', '4c', '5s', '6h'];
      await expect(rm.makesHand(['Invalid'], board)).rejects.toThrow();
    },
    invalidBoard: async () => {
      const rm = new RangeManager('AKs');
      await expect(rm.makesHand(['Pair'], ['invalid'])).rejects.toThrow();
    }
  }
};

// ============================================================================
// QUERY TEST IMPLEMENTATIONS
// ============================================================================

const testQuery = {
  toArray: {
    returnsArray: () => {
      const rm = new RangeManager('AKs');
      const hands = rm.toArray();
      expect(Array.isArray(hands)).toBe(true);
    },
    copy: () => {
      const rm = new RangeManager('AKs');
      const hands1 = rm.toArray();
      const hands2 = rm.toArray();
      expect(hands1).not.toBe(hands2);
    },
    empty: () => {
      const rm = new RangeManager('AKs');
      const filtered = rm.exclude(['As', 'Ah', 'Ad', 'Ac', 'Ks', 'Kh', 'Kd', 'Kc']);
      expect(filtered.toArray()).toEqual([]);
    }
  },
  toString: {
    compact: () => {
      const rm = new RangeManager('AKs');
      const str = rm.toString();
      expect(typeof str).toBe('string');
      expect(str.length).toBeGreaterThan(0);
    },
    groupPairs: () => {
      const rm = new RangeManager('22-AA');
      const str = rm.toString();
      expect(str).toContain('22');
    },
    groupSuited: () => {
      const rm = new RangeManager('A2s+,AKs');
      const str = rm.toString();
      expect(str).toContain('s');
    },
    groupOffsuit: () => {
      const rm = new RangeManager('A2o+,KQo');
      const str = rm.toString();
      expect(str).toContain('o');
    },
    commaSeparated: () => {
      const rm = new RangeManager('AKs,KQo');
      const str = rm.toString();
      expect(str).toContain(',');
    }
  },
  size: {
    correct: () => {
      const rm = new RangeManager('AKs');
      expect(rm.size()).toBe(4);
    },
    empty: () => {
      const rm = new RangeManager('AKs');
      const filtered = rm.exclude(['As', 'Ah', 'Ad', 'Ac', 'Ks', 'Kh', 'Kd', 'Kc']);
      expect(filtered.size()).toBe(0);
    },
    length: () => {
      const rm = new RangeManager('22-AA');
      expect(rm.size()).toBe(rm.filteredHands.length);
    }
  },
  contains: {
    exists: () => {
      const rm = new RangeManager('AKs');
      expect(rm.contains('AsKs')).toBe(true);
    },
    notExists: () => {
      const rm = new RangeManager('AKs');
      expect(rm.contains('AhQd')).toBe(false);
    },
    normalize: () => {
      const rm = new RangeManager('AKs');
      expect(rm.contains('KsAs')).toBe(true);
    },
    formats: () => {
      const rm = new RangeManager('AKs');
      expect(rm.contains('AsKs')).toBe(true);
      expect(rm.contains('AhKh')).toBe(true);
    }
  },
  getHands: {
    returnsArray: () => {
      const rm = new RangeManager('AKs');
      const hands = rm.getHands();
      expect(Array.isArray(hands)).toBe(true);
    },
    alias: () => {
      const rm = new RangeManager('AKs');
      expect(rm.getHands()).toEqual(rm.toArray());
    }
  },
  getKeyCards: {
    returnsEmptyArrayWhenNoBoard: async () => {
      const rm = new RangeManager('22+,AKs');
      const keyCards = rm.getKeyCards();
      expect(Array.isArray(keyCards)).toBe(true);
      expect(keyCards.length).toBe(0);
    },
    returnsEmptyArrayWhenNoHandStrength: async () => {
      const rm = new RangeManager('22+,AKs');
      // No filtering done, so lastHandStrength is null
      const keyCards = rm.getKeyCards();
      expect(Array.isArray(keyCards)).toBe(true);
      expect(keyCards.length).toBe(0);
    },
    returnsKeyCardsForPair: async () => {
      const rm = new RangeManager('22+,AKs,AKo');
      // Hands sharing a card with the board are impossible and must not be evaluated
      const board = ['Ah', '8d', '7c', '4s', '2h'];
      const filtered = await rm.hitsHand(['Pair'], board);
      const keyCards = filtered.getKeyCards();
      
      expect(Array.isArray(keyCards)).toBe(true);
      expect(keyCards.length).toBeGreaterThan(0);
      // Board Ah pairs with the Ace in AK
      expect(keyCards).toContain('Ah');
      expect(keyCards).toContain('Ac');
    },
    returnsKeyCardsForSpecificHandStrength: async () => {
      const rm = new RangeManager('22+,AKs,AKo');
      const board = ['Ah', 'Kd', 'Qc', 'Js', '9h'];
      const filtered = await rm.hitsHand(['Pair'], board);
      const topPairKeyCards = filtered.getKeyCards('Top Pair');
      
      expect(Array.isArray(topPairKeyCards)).toBe(true);
      // Top Pair key cards should be the highest pair on board
      if (topPairKeyCards.length > 0) {
        expect(topPairKeyCards.some(c => c.includes('A') || c.includes('K'))).toBe(true);
      }
    },
    returnsSortedKeyCards: async () => {
      const rm = new RangeManager('22+,AKs,AKo');
      const board = ['Ah', 'Kd', 'Qc', 'Js', '9h'];
      const filtered = await rm.hitsHand(['Pair'], board);
      const keyCards = filtered.getKeyCards();
      
      expect(Array.isArray(keyCards)).toBe(true);
      if (keyCards.length > 1) {
        const sorted = [...keyCards].sort();
        expect(keyCards).toEqual(sorted);
      }
    },
    returnsUniqueKeyCards: async () => {
      const rm = new RangeManager('22+,AKs,AKo');
      const board = ['Ah', 'Kd', 'Qc', 'Js', '9h'];
      const filtered = await rm.hitsHand(['Pair'], board);
      const keyCards = filtered.getKeyCards();
      
      expect(Array.isArray(keyCards)).toBe(true);
      const unique = [...new Set(keyCards)];
      expect(keyCards.length).toBe(unique.length);
    },
    returnsKeyCardsForMultipleCriteria: async () => {
      const rm = new RangeManager('22+,AKs,AKo');
      const board = ['Ah', 'Kd', 'Qc', 'Js', '9h'];
      const filtered = await rm.hitsHand(['Pair', 'Two Pair'], board);
      const keyCards = filtered.getKeyCards();
      
      expect(Array.isArray(keyCards)).toBe(true);
      expect(keyCards.length).toBeGreaterThan(0);
    },
    returnsEmptyArrayForEmptyRange: async () => {
      const rm = new RangeManager('22+,AKs');
      const board = ['Ah', 'Kd', 'Qc', 'Js', '9h'];
      // Exclude all hands in the range to create an empty range
      const allHands = rm.toArray();
      const filtered = await rm.exclude(allHands);
      const hitHands = await filtered.hitsHand(['Pair'], board);
      const keyCards = hitHands.getKeyCards();
      
      expect(Array.isArray(keyCards)).toBe(true);
      expect(keyCards.length).toBe(0);
    },
    worksAfterMakesHand: async () => {
      const rm = new RangeManager('22+,AKs,AKo');
      const board = ['Ah', 'Kd', 'Qc', 'Js', '9h'];
      const filtered = await rm.makesHand(['Pair'], board);
      const keyCards = filtered.getKeyCards();
      
      expect(Array.isArray(keyCards)).toBe(true);
      expect(keyCards.length).toBeGreaterThan(0);
    },
    worksAfterHitsHandBoth: async () => {
      const rm = new RangeManager('22+,AKs,AKo');
      const board = ['Ah', 'Kd', 'Qc', 'Js', '9h'];
      const filtered = await rm.hitsHandBoth(['Pair'], board);
      const keyCards = filtered.getKeyCards();
      
      expect(Array.isArray(keyCards)).toBe(true);
      // May be empty if no hands use both cards, but should still return array
      expect(Array.isArray(keyCards)).toBe(true);
    }
  },
  hasKeyCard: {
    returnsEmptyWhenNoBoard: async () => {
      const rm = new RangeManager('22+,AKs,AKo');
      const result = rm.hasKeyCard(['Ah']);
      expect(result.size()).toBe(0);
    },
    returnsEmptyWhenNoHandStrength: async () => {
      const rm = new RangeManager('22+,AKs,AKo');
      // No filtering done, so lastHandStrength is null
      const result = rm.hasKeyCard(['Ah']);
      expect(result.size()).toBe(0);
    },
    filtersByKeyCard: async () => {
      const rm = new RangeManager('22+,AKs,AKo');
      const board = ['Ah', '8d', '7c', '4s', '2h'];
      const filtered = await rm.hitsHand(['Pair'], board);
      const withKeyCard = filtered.hasKeyCard(['Ah']);
      
      expect(withKeyCard.size()).toBeGreaterThan(0);
      // Should only include hands where Ah is a key card
      const hands = withKeyCard.toArray();
      expect(hands.length).toBeGreaterThan(0);
      // Verify Ah is actually a key card for these hands
      for (const hand of hands.slice(0, 3)) {
        const evaluation = await rm.getObject(hand, board);
        const evaluations = Object.values(evaluation);
        const pairEval = evaluations.find(e => e.isPair === true);
        if (pairEval && pairEval.keyCards && pairEval.keyCards.isPair) {
          expect(pairEval.keyCards.isPair).toContain('Ah');
        }
      }
    },
    usesORLogicByDefault: async () => {
      const rm = new RangeManager('22+,AKs,AKo');
      const board = ['Ah', 'Kd', 'Qc', 'Js', '9h'];
      const filtered = await rm.hitsHand(['Pair'], board);
      const withAhOrKd = filtered.hasKeyCard(['Ah', 'Kd'], false);
      const withAh = filtered.hasKeyCard(['Ah'], false);
      const withKd = filtered.hasKeyCard(['Kd'], false);
      
      // OR logic: should be at least as many as individual checks, possibly more
      expect(withAhOrKd.size()).toBeGreaterThanOrEqual(Math.max(withAh.size(), withKd.size()));
    },
    usesANDLogicWhenSpecified: async () => {
      const rm = new RangeManager('22+,AKs,AKo');
      const board = ['Ah', 'Kd', 'Qc', 'Js', '9h'];
      const filtered = await rm.hitsHand(['Pair'], board);
      const withAhAndKd = filtered.hasKeyCard(['Ah', 'Kd'], true);
      const withAh = filtered.hasKeyCard(['Ah'], false);
      const withKd = filtered.hasKeyCard(['Kd'], false);
      
      // AND logic: should be fewer or equal to individual checks
      expect(withAhAndKd.size()).toBeLessThanOrEqual(Math.min(withAh.size(), withKd.size()));
    },
    worksWithSpecificHandStrength: async () => {
      const rm = new RangeManager('22+,AKs,AKo');
      const board = ['Ah', 'Kd', 'Qc', 'Js', '9h'];
      const filtered = await rm.hitsHand(['Pair'], board);
      const topPairWithAh = filtered.hasKeyCard(['Ah'], false, 'Top Pair');
      
      expect(topPairWithAh.size()).toBeGreaterThanOrEqual(0);
    },
    returnsNewInstance: async () => {
      const rm = new RangeManager('22+,AKs,AKo');
      const board = ['Ah', 'Kd', 'Qc', 'Js', '9h'];
      const filtered = await rm.hitsHand(['Pair'], board);
      const withKeyCard = filtered.hasKeyCard(['Ah']);
      
      expect(withKeyCard).not.toBe(filtered);
      expect(withKeyCard.size()).toBeLessThanOrEqual(filtered.size());
    }
  },
  hasKicker: {
    returnsEmptyWhenNoBoard: async () => {
      const rm = new RangeManager('22+,AKs,AKo');
      const result = rm.hasKicker(['Ah']);
      expect(result.size()).toBe(0);
    },
    returnsEmptyWhenNoHandStrength: async () => {
      const rm = new RangeManager('22+,AKs,AKo');
      // No filtering done, so lastHandStrength is null
      const result = rm.hasKicker(['Ah']);
      expect(result.size()).toBe(0);
    },
    filtersByKicker: async () => {
      const rm = new RangeManager('22+,AKs,AKo');
      const board = ['Ah', 'Kd', 'Qc', 'Js', '9h'];
      const filtered = await rm.hitsHand(['Pair'], board);
      const withKicker = filtered.hasKicker(['Qc']);
      
      expect(withKicker.size()).toBeGreaterThanOrEqual(0);
      // If there are results, verify Qc is actually a kicker
      if (withKicker.size() > 0) {
        const hands = withKicker.toArray();
        for (const hand of hands.slice(0, 3)) {
          const evaluation = await rm.getObject(hand, board);
          const evaluations = Object.values(evaluation);
          const pairEval = evaluations.find(e => e.isPair === true);
          if (pairEval && pairEval.kickerCards && pairEval.kickerCards.isPair) {
            expect(pairEval.kickerCards.isPair).toContain('Qc');
          }
        }
      }
    },
    usesORLogicByDefault: async () => {
      const rm = new RangeManager('22+,AKs,AKo');
      const board = ['Ah', 'Kd', 'Qc', 'Js', '9h'];
      const filtered = await rm.hitsHand(['Pair'], board);
      const withQcOrJs = filtered.hasKicker(['Qc', 'Js'], false);
      const withQc = filtered.hasKicker(['Qc'], false);
      const withJs = filtered.hasKicker(['Js'], false);
      
      // OR logic: should be at least as many as individual checks
      expect(withQcOrJs.size()).toBeGreaterThanOrEqual(Math.max(withQc.size(), withJs.size()));
    },
    usesANDLogicWhenSpecified: async () => {
      const rm = new RangeManager('22+,AKs,AKo');
      const board = ['Ah', 'Kd', 'Qc', 'Js', '9h'];
      const filtered = await rm.hitsHand(['Pair'], board);
      const withQcAndJs = filtered.hasKicker(['Qc', 'Js'], true);
      const withQc = filtered.hasKicker(['Qc'], false);
      const withJs = filtered.hasKicker(['Js'], false);
      
      // AND logic: should be fewer or equal to individual checks
      expect(withQcAndJs.size()).toBeLessThanOrEqual(Math.min(withQc.size(), withJs.size()));
    },
    worksWithSpecificHandStrength: async () => {
      const rm = new RangeManager('22+,AKs,AKo');
      const board = ['Ah', 'Kd', 'Qc', 'Js', '9h'];
      const filtered = await rm.hitsHand(['Pair'], board);
      const topPairWithKicker = filtered.hasKicker(['Qc'], false, 'Top Pair');
      
      expect(topPairWithKicker.size()).toBeGreaterThanOrEqual(0);
    },
    returnsNewInstance: async () => {
      const rm = new RangeManager('22+,AKs,AKo');
      const board = ['Ah', 'Kd', 'Qc', 'Js', '9h'];
      const filtered = await rm.hitsHand(['Pair'], board);
      const withKicker = filtered.hasKicker(['Qc']);
      
      expect(withKicker).not.toBe(filtered);
      expect(withKicker.size()).toBeLessThanOrEqual(filtered.size());
    }
  },
  toNotation: {
    basicWithDeadCardsViaSetDeadCards: () => {
      // Test basic toNotation() with dead cards set via setDeadCards()
      const rm = new RangeManager('22-AA,AKs,AKo');
      const withDeadCards = rm.setDeadCards(['Ah']);
      const notation = withDeadCards.toNotation();
      
      expect(typeof notation).toBe('string');
      // Should not contain Ah (dead card)
      expect(notation).not.toContain('Ah');
      // Should still produce abbreviated notation
      expect(notation.length).toBeGreaterThan(0);
    },
    withDeadCardsViaExclude: () => {
      // Test toNotation() after excluding specific hands
      const rm = new RangeManager('22-AA,AKs');
      const filtered = rm.exclude(['Ah']);
      const notation = filtered.toNotation();
      
      expect(typeof notation).toBe('string');
      // Should not contain Ah (excluded)
      expect(notation).not.toContain('Ah');
      // Should still be abbreviated
      expect(notation.length).toBeGreaterThan(0);
    },
    deadCardsBreakingUpPairs: () => {
      // Test when dead cards break up consecutive pairs
      // If Ah and Ad are dead, AA pair is filtered, but other pairs should still abbreviate
      const rm = new RangeManager('22-AA');
      const filtered = rm.exclude(['Ah', 'Ad']);
      const notation = filtered.toNotation();
      
      expect(typeof notation).toBe('string');
      // Should still produce abbreviated pair notation
      // May be "22-KK" or similar, but should be abbreviated
      if (notation.length > 0) {
        expect(notation).toMatch(/^([AKQJT2-9])\1/); // Should start with pair notation
      }
    },
    deadCardsBreakingUpSuitedRange: () => {
      // Test when dead cards break up suited ranges (e.g., Ah dead breaks up AKs)
      const rm = new RangeManager('AKs');
      const filtered = rm.exclude(['Ah']);
      const notation = filtered.toNotation();
      
      expect(typeof notation).toBe('string');
      // Should not contain Ah
      expect(notation).not.toContain('Ah');
      // Should still produce valid notation for remaining suited hands
      if (notation.length > 0) {
        // Should contain suited notation (s suffix) or be empty
        expect(notation.includes('s') || notation === '').toBe(true);
      }
    },
    deadCardsBreakingUpOffsuitRange: () => {
      // Test when dead cards break up offsuit ranges
      const rm = new RangeManager('AKo');
      const filtered = rm.exclude(['Ah']);
      const notation = filtered.toNotation();
      
      expect(typeof notation).toBe('string');
      // Should not contain Ah
      expect(notation).not.toContain('Ah');
      // Should still produce valid notation for remaining offsuit hands
      if (notation.length > 0) {
        // Should contain offsuit notation (o suffix) or be empty
        expect(notation.includes('o') || notation === '').toBe(true);
      }
    },
    allHandsFiltered: () => {
      // Test that toNotation() returns empty string when all hands are filtered
      const rm = new RangeManager('AKs');
      // Exclude all 4 suited AK combinations
      const filtered = rm.exclude(['As', 'Ah', 'Ad', 'Ac', 'Ks', 'Kh', 'Kd', 'Kc']);
      const notation = filtered.toNotation();
      
      expect(notation).toBe('');
    },
    abbreviatedNotationPreserved: () => {
      // Test that ranges are still abbreviated correctly even when dead cards fragment them
      const rm = new RangeManager('22-AA,AKs,AKo');
      // Exclude some cards but not all
      const filtered = rm.exclude(['Ah', 'Kd']);
      const notation = filtered.toNotation();
      
      expect(typeof notation).toBe('string');
      // Should produce abbreviated notation (not individual hands)
      // Check that it doesn't contain individual hand notation like "AcKc,AdKd" etc
      if (notation.length > 0) {
        // Should contain abbreviated patterns like ranges or single notations
        const parts = notation.split(',');
        parts.forEach(part => {
          // Each part should be abbreviated notation (pairs, suited, or offsuit)
          const isPairNotation = /^([AKQJT2-9])\1([+-]|$)/.test(part);
          const isSuitedOffsuitNotation = /^[AKQJT2-9]{2}[so]([+-]|$)/.test(part);
          const isRangeNotation = /^[AKQJT2-9]{2}[so]-[AKQJT2-9]{2}[so]$/.test(part);
          expect(isPairNotation || isSuitedOffsuitNotation || isRangeNotation).toBe(true);
        });
      }
    },
    pairsAbbreviationWithDeadCards: () => {
      // Test that pair abbreviations work correctly with dead cards
      const rm = new RangeManager('22-AA');
      // Exclude some pairs but leave consecutive ones
      const filtered = rm.exclude(['2h', '2d', '3h', '3d']); // Exclude 22 and 33
      const notation = filtered.toNotation();
      
      expect(typeof notation).toBe('string');
      // Should still abbreviate remaining pairs
      if (notation.length > 0) {
        // Should contain pair notation
        expect(notation).toMatch(/[AKQJT2-9]{2}/);
      }
    },
    suitedAbbreviationWithDeadCards: () => {
      // Test that suited abbreviations work correctly with dead cards
      const rm = new RangeManager('A2s+,AKs');
      // Exclude some suited hands
      const filtered = rm.exclude(['Ah', '2h']); // Exclude Ah2h
      const notation = filtered.toNotation();
      
      expect(typeof notation).toBe('string');
      // Should still abbreviate remaining suited hands
      if (notation.length > 0) {
        // Should contain suited notation (s suffix)
        expect(notation).toMatch(/s/);
      }
    },
    offsuitAbbreviationWithDeadCards: () => {
      // Test that offsuit abbreviations work correctly with dead cards
      const rm = new RangeManager('A2o+,AKo');
      // Exclude some offsuit hands
      const filtered = rm.exclude(['Ah', '2d']); // Exclude Ah2d
      const notation = filtered.toNotation();
      
      expect(typeof notation).toBe('string');
      // Should still abbreviate remaining offsuit hands
      if (notation.length > 0) {
        // Should contain offsuit notation (o suffix)
        expect(notation).toMatch(/o/);
      }
    },
    constructorDeadCards: () => {
      // Test behavior when dead cards are provided in constructor
      // Constructor dead cards are stored and filtered immediately
      const rm = new RangeManager('AKs', ['Ah']);
      const notation = rm.toNotation();
      
      expect(typeof notation).toBe('string');
      // The AhKh combo is removed
      expect(rm.size()).toBe(3);
      expect(rm.deadCards).toContain('Ah');
    },
    multipleDeadCardsBreakingRanges: () => {
      // Test with multiple dead cards that break up multiple ranges
      const rm = new RangeManager('22-AA,AKs,AKo,KQs');
      const filtered = rm.exclude(['Ah', 'Kd', 'Qc']);
      const notation = filtered.toNotation();
      
      expect(typeof notation).toBe('string');
      // Should not contain excluded cards
      expect(notation).not.toContain('Ah');
      expect(notation).not.toContain('Kd');
      expect(notation).not.toContain('Qc');
      // Should still produce valid abbreviated notation
      if (notation.length > 0) {
        expect(notation.length).toBeGreaterThan(0);
      }
    },
    deadCardsWithWildcards: () => {
      // Test toNotation() with wildcard dead cards via setDeadCards
      // Note: setDeadCards sets dead cards but doesn't re-filter immediately
      // The dead cards are stored for future filtering operations
      const rm = new RangeManager('22-AA,AKs,AKo');
      const filtered = rm.setDeadCards(['Ax']); // All Aces are dead
      const notation = filtered.toNotation();
      
      expect(typeof notation).toBe('string');
      // Dead cards are set but hands aren't filtered until next operation
      // So notation may still contain Ace hands, but dead cards are stored
      expect(filtered.deadCards.length).toBeGreaterThan(0);
      // Verify wildcard was expanded (Ax should expand to all 4 Aces)
      const aceCards = filtered.deadCards.filter(card => card[0] === 'A');
      expect(aceCards.length).toBe(4); // All 4 Aces should be in dead cards
    }
  }
};

// ============================================================================
// PLUS NOTATION TEST IMPLEMENTATIONS
// ============================================================================

const testPlusNotation = {
  suitedPlus: {
    QTPlus: () => {
      // QTs+ should generate QTs, QJs (T to J where J is one below Q)
      const rm = new RangeManager('QTs+');
      expect(rm.size()).toBe(8); // 2 hands × 4 suits
      expect(rm.contains('QcTc')).toBe(true);
      expect(rm.contains('QcJc')).toBe(true);
      expect(rm.contains('QcKc')).toBe(false); // Should not include QKs
    },
    J8Plus: () => {
      // J8s+ should generate J8s, J9s, JTs (8 to T where T is one below J)
      const rm = new RangeManager('J8s+');
      expect(rm.size()).toBe(12); // 3 hands × 4 suits
      expect(rm.contains('Jc8c')).toBe(true);
      expect(rm.contains('Jc9c')).toBe(true);
      expect(rm.contains('JcTc')).toBe(true);
      expect(rm.contains('JcQc')).toBe(false); // Should not include JQs
      expect(rm.contains('JcKc')).toBe(false); // Should not include JKs
    },
    A2sPlus: () => {
      // A2s+ should generate A2s, A3s, ..., AKs (2 to K where K is one below A)
      const rm = new RangeManager('A2s+');
      expect(rm.size()).toBe(48); // 12 hands × 4 suits
      expect(rm.contains('Ac2c')).toBe(true);
      expect(rm.contains('AcKc')).toBe(true);
      // Should not include AA (pairs don't exist in suited notation)
    },
    eightFourPlus: () => {
      // 84s+ should generate 84s, 85s, 86s, 87s (4 to 7 where 7 is one below 8)
      const rm = new RangeManager('84s+');
      expect(rm.size()).toBe(16); // 4 hands × 4 suits
      expect(rm.contains('8c4c')).toBe(true);
      expect(rm.contains('8c5c')).toBe(true);
      expect(rm.contains('8c6c')).toBe(true);
      expect(rm.contains('8c7c')).toBe(true);
      expect(rm.contains('8c9c')).toBe(false); // Should not include 89
      // Pairs (88) are not valid in suited notation, so we don't check for them
    },
    K2sPlus: () => {
      // K2s+ should generate K2s, K3s, ..., KQs (2 to Q where Q is one below K)
      const rm = new RangeManager('K2s+');
      expect(rm.size()).toBe(44); // 11 hands × 4 suits
      expect(rm.contains('Kc2c')).toBe(true);
      expect(rm.contains('KcQc')).toBe(true);
      // Should not include KK (pairs don't exist in suited notation)
      expect(rm.contains('KcAc')).toBe(false); // Should not include KAs
    },
    Q9Plus: () => {
      // Q9s+ should generate Q9s, QTs, QJs (9 to J where J is one below Q)
      const rm = new RangeManager('Q9s+');
      expect(rm.size()).toBe(12); // 3 hands × 4 suits
      expect(rm.contains('Qc9c')).toBe(true);
      expect(rm.contains('QcTc')).toBe(true);
      expect(rm.contains('QcJc')).toBe(true);
      expect(rm.contains('QcKc')).toBe(false); // Should not include QKs
    }
  },
  offsuitPlus: {
    QToPlus: () => {
      // QTo+ should generate QTo, QJo (T to J where J is one below Q)
      const rm = new RangeManager('QTo+');
      expect(rm.size()).toBe(24); // 2 hands × 12 offsuit combos
      expect(rm.contains('QcTd')).toBe(true);
      expect(rm.contains('QcJd')).toBe(true);
      expect(rm.contains('QcKd')).toBe(false); // Should not include QKo
    },
    J8oPlus: () => {
      // J8o+ should generate J8o, J9o, JTo (8 to T where T is one below J)
      const rm = new RangeManager('J8o+');
      expect(rm.size()).toBe(36); // 3 hands × 12 offsuit combos
      expect(rm.contains('Jc8d')).toBe(true);
      expect(rm.contains('Jc9d')).toBe(true);
      expect(rm.contains('JcTd')).toBe(true);
      expect(rm.contains('JcQd')).toBe(false); // Should not include JQo
    },
    A2oPlus: () => {
      // A2o+ should generate A2o, A3o, ..., AKo (2 to K where K is one below A)
      const rm = new RangeManager('A2o+');
      expect(rm.size()).toBe(144); // 12 hands × 12 offsuit combos
      expect(rm.contains('Ac2d')).toBe(true);
      expect(rm.contains('AcKd')).toBe(true);
      expect(rm.contains('AcAd')).toBe(false); // Should not include AA (pairs)
    },
    eightFourOPlus: () => {
      // 84o+ should generate 84o, 85o, 86o, 87o (4 to 7 where 7 is one below 8)
      const rm = new RangeManager('84o+');
      expect(rm.size()).toBe(48); // 4 hands × 12 offsuit combos
      expect(rm.contains('8c4d')).toBe(true);
      expect(rm.contains('8c5d')).toBe(true);
      expect(rm.contains('8c6d')).toBe(true);
      expect(rm.contains('8c7d')).toBe(true);
      expect(rm.contains('8c8d')).toBe(false); // Should not include 88 (pairs)
    }
  },
  pairsUnchanged: {
    twentyTwoPlus: () => {
      // 22+ should still generate all pairs 22 to AA (unchanged behavior)
      const rm = new RangeManager('22+');
      expect(rm.size()).toBe(78); // All pairs from 22 to AA
      expect(rm.contains('2c2d')).toBe(true);
      expect(rm.contains('AcAd')).toBe(true);
    }
  },
  toNotationPlusNotation: {
    QTsPlusCorrect: () => {
      // QTs+ should generate QTs, QJs and abbreviate to QTs+
      const rm = new RangeManager('QTs+');
      expect(rm.toNotation()).toBe('QTs+');
      expect(rm.size()).toBe(8); // 2 hands × 4 suits
    },
    QTsQJsQKsShouldNotUsePlus: () => {
      // QTs, QJs, QKs should NOT use QTs+ because QKs is beyond one rank below Q
      // Note: QKs gets normalized to KQs (K > Q)
      const rm = new RangeManager('QTs,QJs,QKs');
      const notation = rm.toNotation();
      // Should NOT be QTs+ because QKs (normalized to KQs) shouldn't be included in QTs+
      expect(notation).not.toBe('QTs+');
      // Should contain QTs and KQs (normalized form of QKs)
      expect(notation).toContain('QTs');
      expect(notation).toContain('KQs'); // QKs normalized to KQs
    },
    J8sPlusCorrect: () => {
      // J8s+ should generate J8s, J9s, JTs and abbreviate to J8s+
      const rm = new RangeManager('J8s+');
      expect(rm.toNotation()).toBe('J8s+');
      expect(rm.size()).toBe(12); // 3 hands × 4 suits
    },
    J8sJ9sJTsJQsShouldNotUsePlus: () => {
      // J8s, J9s, JTs, JQs should NOT use J8s+ because JQs is beyond one rank below J
      // Note: JQs gets normalized to QJs (Q > J)
      const rm = new RangeManager('J8s,J9s,JTs,JQs');
      const notation = rm.toNotation();
      // Should NOT be J8s+ because JQs (normalized to QJs) shouldn't be included in J8s+
      expect(notation).not.toBe('J8s+');
      // Should contain all hands (JQs normalized to QJs)
      expect(notation).toContain('J8s');
      expect(notation).toContain('QJs'); // JQs normalized to QJs
    },
    QToPlusCorrect: () => {
      // QTo+ should generate QTo, QJo and abbreviate to QTo+
      const rm = new RangeManager('QTo+');
      expect(rm.toNotation()).toBe('QTo+');
      expect(rm.size()).toBe(24); // 2 hands × 12 offsuit combos
    },
    J8oPlusCorrect: () => {
      // J8o+ should generate J8o, J9o, JTo and abbreviate to J8o+
      const rm = new RangeManager('J8o+');
      expect(rm.toNotation()).toBe('J8o+');
      expect(rm.size()).toBe(36); // 3 hands × 12 offsuit combos
    },
    A2sPlusCorrect: () => {
      // A2s+ should generate A2s to AKs and abbreviate to A2s+
      const rm = new RangeManager('A2s+');
      expect(rm.toNotation()).toBe('A2s+');
      expect(rm.size()).toBe(48); // 12 hands × 4 suits
    }
  }
};

// ============================================================================
// INTEGRATION TEST IMPLEMENTATIONS
// ============================================================================

const testRankXNotation = {
  KXo: {
    parse: () => {
      const rm = new RangeManager('KXo');
      expect(rm).toBeInstanceOf(RangeManager);
      expect(rm.size()).toBe(150); // 12 offsuit combos per rank (12 ranks) + 6 KK combos = 144 + 6 = 150
    },
    includesKK: () => {
      const rm = new RangeManager('KXo');
      expect(rm.contains('KcKd')).toBe(true);
      expect(rm.contains('KcKh')).toBe(true)
      expect(rm.contains('KcKs')).toBe(true);
      expect(rm.contains('KdKh')).toBe(true);
      expect(rm.contains('KdKs')).toBe(true);
      expect(rm.contains('KhKs')).toBe(true);
    },
    includesOffsuit: () => {
      const rm = new RangeManager('KXo');
      expect(rm.contains('Kc2d')).toBe(true);
      expect(rm.contains('KcAd')).toBe(true);
      expect(rm.contains('2cKd')).toBe(true);
      expect(rm.contains('AcKd')).toBe(true);
    },
    excludesSuited: () => {
      const rm = new RangeManager('KXo');
      expect(rm.contains('Kc2c')).toBe(false);
      expect(rm.contains('KcAc')).toBe(false);
    },
    size: () => {
      const rm = new RangeManager('KXo');
      // 12 ranks (A,2-9,T,J,Q) excluding K = 12 ranks
      // Each rank has 12 offsuit combos with K = 12 * 12 = 144
      // Plus 6 KK combos = 6
      // Total = 150
      expect(rm.size()).toBe(150);
    }
  },
  '5Xs': {
    parse: () => {
      const rm = new RangeManager('5Xs');
      expect(rm).toBeInstanceOf(RangeManager);
      expect(rm.size()).toBe(48); // 4 suited combos per rank (12 ranks) = 48
    },
    excludes55: () => {
      const rm = new RangeManager('5Xs');
      expect(rm.contains('5c5d')).toBe(false);
      expect(rm.contains('5c5h')).toBe(false);
    },
    includesSuited: () => {
      const rm = new RangeManager('5Xs');
      expect(rm.contains('5c2c')).toBe(true);
      expect(rm.contains('5cAc')).toBe(true);
      expect(rm.contains('2c5c')).toBe(true);
      expect(rm.contains('Ac5c')).toBe(true);
    },
    excludesOffsuit: () => {
      const rm = new RangeManager('5Xs');
      expect(rm.contains('5c2d')).toBe(false);
      expect(rm.contains('5cAd')).toBe(false);
    },
    size: () => {
      const rm = new RangeManager('5Xs');
      // 12 ranks (A,2-4,6-9,T,J,Q,K) excluding 5 = 12 ranks
      // Each rank has 4 suited combos with 5 = 12 * 4 = 48
      expect(rm.size()).toBe(48);
    }
  },
  'AXs': {
    parse: () => {
      const rm = new RangeManager('AXs');
      expect(rm).toBeInstanceOf(RangeManager);
      expect(rm.size()).toBe(48); // 4 suited combos per rank (12 ranks) = 48
    },
    excludesAA: () => {
      const rm = new RangeManager('AXs');
      expect(rm.contains('AcAd')).toBe(false);
    },
    includesSuited: () => {
      const rm = new RangeManager('AXs');
      expect(rm.contains('Ac2c')).toBe(true);
      expect(rm.contains('AcKc')).toBe(true);
    },
    size: () => {
      const rm = new RangeManager('AXs');
      // 12 ranks (2-9,T,J,Q,K) excluding A = 12 ranks
      // Each rank has 4 suited combos with A = 12 * 4 = 48
      expect(rm.size()).toBe(48);
    }
  },
  caseInsensitive: {
    lowercase: () => {
      const rm1 = new RangeManager('KXo');
      const rm2 = new RangeManager('kxo');
      expect(rm1.size()).toBe(rm2.size());
    },
    mixed: () => {
      const rm1 = new RangeManager('5Xs');
      const rm2 = new RangeManager('5xs');
      expect(rm1.size()).toBe(rm2.size());
    }
  },
  combining: {
    withPairs: () => {
      const rm = new RangeManager('22+,KXo');
      expect(rm.contains('KcKd')).toBe(true);
      expect(rm.contains('2c2d')).toBe(true);
      expect(rm.contains('Kc2d')).toBe(true);
    },
    withSuited: () => {
      const rm = new RangeManager('AKs,5Xs');
      expect(rm.contains('AcKc')).toBe(true);
      expect(rm.contains('5c2c')).toBe(true);
    },
    multipleRX: () => {
      const rm = new RangeManager('KXo,5Xs,AXs');
      expect(rm.size()).toBeGreaterThan(0);
      expect(rm.contains('Kc2d')).toBe(true);
      expect(rm.contains('5c2c')).toBe(true);
      expect(rm.contains('Ac2c')).toBe(true);
    }
  },
  edgeCases: {
    '2Xo': () => {
      const rm = new RangeManager('2Xo');
      expect(rm.size()).toBe(150); // Same as KXo
      expect(rm.contains('2c2d')).toBe(true);
    },
    'TXs': () => {
      const rm = new RangeManager('TXs');
      expect(rm.size()).toBe(48);
      expect(rm.contains('Tc2c')).toBe(true);
      expect(rm.contains('TcAc')).toBe(true);
      // TXs should not include TT (pocket pairs don't exist for suited notation)
      // We can't test contains('TcTc') because it's an invalid hand format
    }
  }
};

const testIntegration = {
  workflow: {
    full: async () => {
      const rm = new RangeManager('22-AA,AKs');
      const filtered = await rm.exclude(['Ah']).makesHand(['Pair'], ['2h', '3d', '4c', '5s', '6h']);
      const hands = filtered.toArray();
      expect(Array.isArray(hands)).toBe(true);
    },
    chaining: () => {
      const rm = new RangeManager('AKs,KQo');
      const result = rm.exclude(['Ah']).exclude(['Ks']).size();
      expect(typeof result).toBe('number');
    },
    immutability: async () => {
      const rm = new RangeManager('AKs');
      const originalSize = rm.size();
      await rm.exclude(['Ah']).makesHand(['Pair'], ['2h', '3d', '4c', '5s', '6h']);
      expect(rm.size()).toBe(originalSize);
    }
  },
  chaining: {
    multipleExclude: () => {
      const rm = new RangeManager('AKs');
      const filtered = rm.exclude(['Ah']).exclude(['Ks']);
      expect(filtered).toBeInstanceOf(RangeManager);
    },
    multipleMatch: async () => {
      const rm = new RangeManager('AKs');
      const board = ['2h', '3d', '4c', '5s', '6h'];
      const filtered = await (await rm.makesHand(['Pair'], board)).makesHand(['Two Pair'], board);
      expect(filtered).toBeInstanceOf(RangeManager);
    },
    excludeAndMatch: async () => {
      const rm = new RangeManager('AKs');
      const board = ['2h', '3d', '4c', '5s', '6h'];
      const filtered = await rm.exclude(['Ah']).makesHand(['Pair'], board);
      expect(filtered).toBeInstanceOf(RangeManager);
    },
    queryAfter: async () => {
      const rm = new RangeManager('AKs');
      const board = ['2h', '3d', '4c', '5s', '6h'];
      const size = (await rm.exclude(['Ah']).makesHand(['Pair'], board)).size();
      expect(typeof size).toBe('number');
    }
  },
  immutability: {
    exclude: () => {
      const rm = new RangeManager('AKs');
      const originalSize = rm.size();
      rm.exclude(['Ah']);
      expect(rm.size()).toBe(originalSize);
    },
    match: () => {
      const rm = new RangeManager('AKs');
      const originalSize = rm.size();
      const board = ['2h', '3d', '4c', '5s', '6h'];
      rm.makesHand(['Pair'], board);
      expect(rm.size()).toBe(originalSize);
    },
    independent: () => {
      const rm = new RangeManager('AKs');
      const filtered1 = rm.exclude(['Ah']);
      const filtered2 = rm.exclude(['Ks']);
      expect(filtered1.toArray()).not.toEqual(filtered2.toArray());
    }
  },
  edges: {
    empty: () => {
      const rm = new RangeManager('AKs');
      const filtered = rm.exclude(['As', 'Ah', 'Ad', 'Ac', 'Ks', 'Kh', 'Kd', 'Kc']);
      expect(filtered.size()).toBe(0);
      expect(filtered.toArray()).toEqual([]);
    },
    overlapping: () => {
      const rm = new RangeManager('22-AA,99');
      const hands = rm.toArray();
      const uniqueHands = [...new Set(hands)];
      expect(hands.length).toBe(uniqueHands.length);
    },
    deduplicate: () => {
      const rm = new RangeManager('AKs,AKs');
      expect(rm.size()).toBe(4);
    },
    allDead: () => {
      const rm = new RangeManager('AKs');
      const filtered = rm.exclude(['As', 'Ah', 'Ad', 'Ac', 'Ks', 'Kh', 'Kd', 'Kc']);
      expect(filtered.size()).toBe(0);
    },
    noMatch: async () => {
      const rm = new RangeManager('AKs');
      const board = ['2h', '3d', '4c', '5s', '6h'];
      const filtered = await rm.makesHand(['Royal Flush'], board);
      expect(filtered.size()).toBe(0);
    }
  }
};

// ============================================================================
// TEST DESCRIPTIONS - Easily skimmable section
// ============================================================================

describe('RangeManager', () => {
  
  // ==========================================================================
  // NORMALIZATION TESTS
  // ==========================================================================
  
  describe('Normalization Methods', () => {
    describe('normalizeNotation()', () => {
      it('should trim whitespace from notation', testNormalization.normalizeNotation.trimWhitespace);
      it('should handle case conversion', testNormalization.normalizeNotation.caseConversion);
      it('should normalize multiple spaces', testNormalization.normalizeNotation.multipleSpaces);
    });
  });

  // ==========================================================================
  // CONSTRUCTOR TESTS
  // ==========================================================================
  
  describe('Constructor', () => {
    it('should initialize with string notation', testConstructor.string);
    it('should initialize with array notation', testConstructor.array);
    it('should accept optional dead cards', testConstructor.deadCards);
    it('should parse input correctly', testConstructor.parse);
    it('should store rawInput', testConstructor.rawInput);
    it('should store deadCards', testConstructor.deadCardsStored);
    it('should initialize filteredHands', testConstructor.filteredHands);
  });

  // ==========================================================================
  // ERROR HANDLING TESTS
  // ==========================================================================
  
  describe('Invalid Notation Handling', () => {
    it('should throw error for invalid card format', testErrors.invalidCard);
    it('should throw error for invalid notation', testErrors.invalidNotation);
    it('should throw error for empty input', testErrors.empty);
    it('should throw error for non-array non-string input', testErrors.invalidType);
  });

  // ==========================================================================
  // FILTERING TESTS
  // ==========================================================================
  
  describe('Filtering Methods', () => {
    describe('exclude()', () => {
      it('should filter out hands containing dead cards', testFiltering.exclude.filter);
      it('should return new RangeManager instance', testFiltering.exclude.newInstance);
      it('should not modify original range', testFiltering.exclude.immutable);
      it('should handle multiple dead cards', testFiltering.exclude.multiple);
      it('should handle empty dead cards array', testFiltering.exclude.empty);
    });

    describe('handContainsDeadCard()', () => {
      it('should detect if hand contains dead card', testFiltering.handContainsDeadCard.detect);
      it('should check both cards in hand', testFiltering.handContainsDeadCard.bothCards);
      it('should return false if no dead cards match', testFiltering.handContainsDeadCard.noMatch);
      it('should handle multiple dead cards', testFiltering.handContainsDeadCard.multiple);
    });

    describe('makesHand()', () => {
      it('should filter by hand strength criteria', testFiltering.makesHand.filter);
      it('should require board cards for strength evaluation', testFiltering.makesHand.requiresBoard);
      it('should throw error if board cards missing', testFiltering.makesHand.errorNoBoard);
      it('should return new RangeManager instance', testFiltering.makesHand.newInstance);
      it('should not modify original range', testFiltering.makesHand.immutable);
      it('should handle multiple criteria', testFiltering.makesHand.multiple);
      it('should normalize criteria strings', testFiltering.makesHand.normalize);
    });

    describe('getObject()', () => {
      it('should combine hand and board cards', testFiltering.getObject.combine);
      it('should call poker-extval evaluateHand', testFiltering.getObject.callExtval);
      it('should return evaluation object', testFiltering.getObject.returnsObject);
      it('should handle 5+ total cards', testFiltering.getObject.fivePlus);
    });

    describe('evaluateHand()', () => {
      it('should return object with .is() and .isAll() methods', async () => {
        const rm = createTestInstance('AKs');
        const board = ['2h', '3d', '4c', '5s', '6h'];
        const result = await rm.evaluateHand('AhKd', board);
        expect(result).toBeDefined();
        expect(typeof result.is).toBe('function');
        expect(typeof result.isAll).toBe('function');
      });

      it('should filter evaluation with .is() using single criteria', async () => {
        const rm = createTestInstance('AKs');
        const board = ['2h', '3d', '4c', '5s', '6h'];
        const result = await rm.evaluateHand('AhKd', board);
        const filtered = result.is('Straight');
        expect(typeof filtered).toBe('object');
        expect(Object.keys(filtered).length).toBeGreaterThan(0);
        // All entries should have isStraight = true
        Object.values(filtered).forEach(evalObj => {
          expect(evalObj.isStraight).toBe(true);
        });
      });

      it('should filter evaluation with .is() using array criteria (OR logic)', async () => {
        const rm = createTestInstance('AKs');
        const board = ['2d', '6d', 'Ad', '5s', 'Td'];
        const result = await rm.evaluateHand('3c4d', board);
        const filtered = result.is(['Flush Draw', 'Straight Draw']);
        expect(typeof filtered).toBe('object');
        // All entries should have at least one of the criteria true
        Object.values(filtered).forEach(evalObj => {
          const hasFlushDraw = evalObj.isFlushDraw === true;
          const hasStraightDraw = evalObj.isStraightDraw === true || evalObj.isInsideStraightDraw === true;
          expect(hasFlushDraw || hasStraightDraw).toBe(true);
        });
      });

      it('should filter evaluation with .isAll() using array criteria (AND logic)', async () => {
        const rm = createTestInstance('AKs');
        const board = ['2d', '6d', 'Ad', '5s', 'Td'];
        const result = await rm.evaluateHand('3c4d', board);
        const filtered = result.isAll(['Flush Draw', 'Straight Draw']);
        expect(typeof filtered).toBe('object');
        // All entries should have ALL criteria true
        Object.values(filtered).forEach(evalObj => {
          const hasFlushDraw = evalObj.isFlushDraw === true;
          const hasStraightDraw = evalObj.isStraightDraw === true || evalObj.isInsideStraightDraw === true;
          expect(hasFlushDraw && hasStraightDraw).toBe(true);
        });
      });

      it('should return empty object when no criteria match with .is()', async () => {
        const rm = createTestInstance('22');
        const board = ['2h', '3d', '4c', '5s', '6h'];
        const result = await rm.evaluateHand('7c7d', board);
        const filtered = result.is('Royal Flush');
        expect(filtered).toEqual({});
        expect(Object.keys(filtered).length).toBe(0);
      });

      it('should return empty object when no criteria match with .isAll()', async () => {
        const rm = createTestInstance('22');
        const board = ['2h', '3d', '4c', '5s', '6h'];
        const result = await rm.evaluateHand('7c7d', board);
        const filtered = result.isAll(['Royal Flush', 'Straight Flush']);
        expect(filtered).toEqual({});
        expect(Object.keys(filtered).length).toBe(0);
      });

      it('should normalize human-readable criteria in .is()', async () => {
        const rm = createTestInstance('AKs');
        const board = ['2h', '3d', '4c', '5s', '6h'];
        const result = await rm.evaluateHand('AhKd', board);
        const filtered1 = result.is('Straight');
        const filtered2 = result.is('isStraight');
        // Both should work and return same structure
        expect(typeof filtered1).toBe('object');
        expect(typeof filtered2).toBe('object');
      });

      it('should normalize human-readable criteria in .isAll()', async () => {
        const rm = createTestInstance('AKs');
        const board = ['2d', '6d', 'Ad', '5s', 'Td'];
        const result = await rm.evaluateHand('3c4d', board);
        const filtered1 = result.isAll(['Flush Draw', 'Straight Draw']);
        const filtered2 = result.isAll(['isFlushDraw', 'isStraightDraw']);
        // Both should work and return same structure
        expect(typeof filtered1).toBe('object');
        expect(typeof filtered2).toBe('object');
      });
    });


    describe('intersect()', () => {
      it('should intersect with string notation', testFiltering.intersect.withString);
      it('should intersect with Rank X notation (KXo)', testFiltering.intersect.withRankXNotation);
      it('should intersect with JXs,JXo notation (reproduces bug)', testFiltering.intersect.withJXsJXo);
      it('should intersect with multiple Rank X notations', testFiltering.intersect.withMultipleRankX);
      it('should return new RangeManager instance', testFiltering.intersect.newInstance);
      it('should not modify original range', testFiltering.intersect.immutable);
    });

    describe('intersect() - Evaluation State Preservation', () => {
      it('should preserve evaluation state (lastBoardCards, lastHandStrength)', testFiltering.intersect.preservesEvaluationState);
      it('should allow hasKeyCard() after intersect()', testFiltering.intersect.hasKeyCardAfterIntersect);
      it('should allow hasKeyCard() after intersect() without prior evaluation', testFiltering.intersect.hasKeyCardAfterIntersectWithoutPriorEvaluation);
      it('should handle hasKeyCard() with empty cache', testFiltering.intersect.hasKeyCardWithEmptyCache);
      it('should allow hasKicker() after intersect()', testFiltering.intersect.hasKickerAfterIntersect);
      it('should support chained operations with hasKeyCard()', testFiltering.intersect.chainedOperationsWithHasKeyCard);
      it('should allow getKeyCards() after intersect()', testFiltering.intersect.getKeyCardsAfterIntersect);
    });

    describe('setDeadCards()', () => {
      it('should filter hands containing dead cards', testFiltering.setDeadCards.basicFiltering);
      it('should filter hands correctly in exact bug scenario', testFiltering.setDeadCards.exactBugScenario);
      it('should filter multiple dead cards affecting different hands', testFiltering.setDeadCards.multipleDeadCardsAffectingDifferentHands);
      it('should filter pairs with dead cards', testFiltering.setDeadCards.deadCardsWithPairs);
      it('should filter with wildcard dead cards', testFiltering.setDeadCards.wildcardDeadCards);
      it('should support chaining setDeadCards calls', testFiltering.setDeadCards.chainingSetDeadCards);
      it('should handle empty dead cards array', testFiltering.setDeadCards.emptyDeadCards);
      it('should handle dead cards that do not affect range', testFiltering.setDeadCards.deadCardsThatDontAffectRange);
      it('should return new RangeManager instance', testFiltering.setDeadCards.newInstance);
      it('should not modify original range', testFiltering.setDeadCards.immutable);
      it('should filter pairs range correctly', testFiltering.setDeadCards.withPairsRange);
      it('should filter offsuit range correctly', testFiltering.setDeadCards.withOffsuitRange);
      it('should work correctly with toNotation()', testFiltering.setDeadCards.toNotationWithDeadCards);
    });

    describe('hitsHand() - Pair on paired board bug assessment', () => {
      it('should not return hands that make Two Pair when searching for Pair on paired board', async () => {
        // Board: 3♠ K♠ T♠ K♦ (has pair of Kings)
        // Hand: A3 makes Two Pair (KK + 33), not just Pair
        // This should NOT be returned by hitsHand(['Pair'])
        const rm = new RangeManager('22+,A2o+,A2s+');
        const board = ['3s', 'Ks', 'Ts', 'Kd'];
        const result = await rm.hitsHand(['Pair'], board);
        
        // Check each returned hand to ensure it only makes Pair, not Two Pair
        const hands = result.toArray();
        for (const hand of hands) {
          const evaluation = await rm.getObject(hand, board);
          const evaluations = Object.values(evaluation);
          const makesTwoPair = evaluations.some(e => e.isTwoPair === true);
          
          // If it makes Two Pair, it should not be in results when searching for Pair
          expect(makesTwoPair).toBe(false);
        }
      });

      it('should return hands that make only Pair (not Two Pair) on paired board', async () => {
        // Board: 3♠ K♠ T♠ K♦ (has pair of Kings)
        // Hand: A2 should make only Pair (AA or 22), not Two Pair
        const rm = new RangeManager('A2o,A2s,22');
        const board = ['3s', 'Ks', 'Ts', 'Kd'];
        const result = await rm.hitsHand(['Pair'], board);
        
        const hands = result.toArray();
        for (const hand of hands) {
          const evaluation = await rm.getObject(hand, board);
          const evaluations = Object.values(evaluation);
          const makesTwoPair = evaluations.some(e => e.isTwoPair === true);
          const makesPair = evaluations.some(e => e.isPair === true);
          
          // Should make Pair but NOT Two Pair
          expect(makesPair).toBe(true);
          expect(makesTwoPair).toBe(false);
        }
      });

      it('should correctly filter Pair on board without a pair', async () => {
        // Board: 3♠ 4♠ T♠ 5♦ (no pair on board)
        // All hands that make a pair should be returned
        const rm = new RangeManager('22+,A2o+,A2s+');
        const board = ['3s', '4s', 'Ts', '5d'];
        const result = await rm.hitsHand(['Pair'], board);
        
        const hands = result.toArray();
        for (const hand of hands) {
          const evaluation = await rm.getObject(hand, board);
          const evaluations = Object.values(evaluation);
          const makesPair = evaluations.some(e => e.isPair === true);
          const makesTwoPair = evaluations.some(e => e.isTwoPair === true);
          
          // Should make Pair (Two Pair is fine if board has no pair)
          expect(makesPair || makesTwoPair).toBe(true);
        }
      });

      it('should not return hands that make trips when searching for Pair on paired board', async () => {
        // Board: 3♠ K♠ T♠ K♦ (has pair of Kings)
        // Hand: KK makes trips (KKK), not Pair
        const rm = new RangeManager('KK');
        const board = ['3s', 'Ks', 'Ts', 'Kd'];
        const result = await rm.hitsHand(['Pair'], board);
        
        const hands = result.toArray();
        for (const hand of hands) {
          const evaluation = await rm.getObject(hand, board);
          const evaluations = Object.values(evaluation);
          const makesTrips = evaluations.some(e => e.isThreeOfAKind === true);
          
          // Should not make trips if we're searching for Pair
          expect(makesTrips).toBe(false);
        }
      });

      it('should handle makesHand([Pair]) on paired board for comparison', async () => {
        // Compare makesHand behavior with hitsHand
        const rm = new RangeManager('22+,A2o+,A2s+');
        const board = ['3s', 'Ks', 'Ts', 'Kd'];
        const result = await rm.makesHand(['Pair'], board);
        
        const hands = result.toArray();
        for (const hand of hands) {
          const evaluation = await rm.getObject(hand, board);
          const evaluations = Object.values(evaluation);
          const makesTwoPair = evaluations.some(e => e.isTwoPair === true);
          
          // makesHand should also only return Pair, not Two Pair
          expect(makesTwoPair).toBe(false);
        }
      });

      it('should handle hitsHandBoth([Pair]) on paired board', async () => {
        // Test hitsHandBoth with same scenario
        const rm = new RangeManager('22+,A2o+,A2s+');
        const board = ['3s', 'Ks', 'Ts', 'Kd'];
        const result = await rm.hitsHandBoth(['Pair'], board);
        
        const hands = result.toArray();
        for (const hand of hands) {
          const evaluation = await rm.getObject(hand, board);
          const evaluations = Object.values(evaluation);
          const makesTwoPair = evaluations.some(e => e.isTwoPair === true);
          
          // Should only make Pair, not Two Pair
          expect(makesTwoPair).toBe(false);
        }
      });

      it('should verify specific example: A3 on K♠ K♦ 3♠ T♠ makes Two Pair, not Pair', async () => {
        // Specific test case from the bug report
        const rm = new RangeManager('A3o,A3s');
        const board = ['Ks', 'Kd', '3s', 'Ts'];
        const result = await rm.hitsHand(['Pair'], board);
        
        // A3 should NOT be in results because it makes Two Pair (KK + 33)
        const hands = result.toArray();
        const a3Hands = hands.filter(h => (h.includes('A') && h.includes('3')) || (h.includes('3') && h.includes('A')));
        
        // Verify A3 makes Two Pair
        if (a3Hands.length > 0) {
          const evaluation = await rm.getObject(a3Hands[0], board);
          const evaluations = Object.values(evaluation);
          const makesTwoPair = evaluations.some(e => e.isTwoPair === true);
          expect(makesTwoPair).toBe(true); // This confirms the bug if A3 is in results
        }
        
        // A3 should not be returned when searching for Pair only
        expect(a3Hands.length).toBe(0);
      });

      it('should return hands that pair the board card (not the paired rank) on paired board', async () => {
        // Board: 3♠ K♠ T♠ K♦ (has pair of Kings)
        // Hand: A3 makes Two Pair (should be excluded)
        // Hand: AT makes Two Pair (should be excluded)
        // Hand: A2 makes only Pair (should be included)
        const rm = new RangeManager('A2o,A3o,ATo');
        const board = ['3s', 'Ks', 'Ts', 'Kd'];
        const result = await rm.hitsHand(['Pair'], board);
        
        const hands = result.toArray();
        const a3Hands = hands.filter(h => (h.includes('A') && h.includes('3')) || (h.includes('3') && h.includes('A')));
        const atHands = hands.filter(h => (h.includes('A') && h.includes('T')) || (h.includes('T') && h.includes('A')));
        
        // A3 and AT should not be in results (they make Two Pair)
        expect(a3Hands.length).toBe(0);
        expect(atHands.length).toBe(0);
        
        // A2 should be in results if it makes only Pair
        const a2Hands = hands.filter(h => (h.includes('A') && h.includes('2')) || (h.includes('2') && h.includes('A')));
        if (a2Hands.length > 0) {
          const evaluation = await rm.getObject(a2Hands[0], board);
          const evaluations = Object.values(evaluation);
          const makesTwoPair = evaluations.some(e => e.isTwoPair === true);
          expect(makesTwoPair).toBe(false);
        }
      });

      it('should return hands that make Two Pair when searching for Two Pair on paired board', async () => {
        // This test verifies that searching for "Two Pair" correctly returns those hands
        // Board: 3♠ K♠ T♠ K♦ (has pair of Kings)
        // Hand: A3 makes Two Pair (KK + 33)
        const rm = new RangeManager('A3o,A3s,A2o');
        const board = ['3s', 'Ks', 'Ts', 'Kd'];
        const result = await rm.hitsHand(['Two Pair'], board);
        
        const hands = result.toArray();
        const a3Hands = hands.filter(h => (h.includes('A') && h.includes('3')) || (h.includes('3') && h.includes('A')));
        
        // A3 should be in results when searching for Two Pair
        expect(a3Hands.length).toBeGreaterThan(0);
        
        // Verify A3 actually makes Two Pair
        if (a3Hands.length > 0) {
          const evaluation = await rm.getObject(a3Hands[0], board);
          const evaluations = Object.values(evaluation);
          const makesTwoPair = evaluations.some(e => e.isTwoPair === true);
          expect(makesTwoPair).toBe(true);
        }
      });
    });

    describe('Board-relative pair criteria (Overpair, Underpair, Middling Pair)', () => {
      const board8T4 = ['8s', 'Td', '4d'];

      it('hitsHand Overpair returns only pocket pairs above board high', async () => {
        const rm = new RangeManager('22+');
        const result = await rm.hitsHand(['Overpair'], board8T4);
        const hands = result.toArray();
        ['AA', 'KK', 'QQ', 'JJ'].forEach(pair => {
          const hasPair = hands.some(h => h[0] === pair[0] && h[2] === pair[0]);
          expect(hasPair).toBe(true);
        });
        ['9', '8', '7', '4', '3', '2'].forEach(rank => {
          const pairHands = hands.filter(h => h[0] === rank && h[2] === rank);
          expect(pairHands.length).toBe(0);
        });
      });

      it('makesHand Overpair returns only hands that make overpair', async () => {
        const rm = new RangeManager('22+');
        const result = await rm.makesHand(['Overpair'], board8T4);
        const hands = result.toArray();
        expect(hands.length).toBeGreaterThan(0);
        for (const hand of hands) {
          const [c1, c2] = [hand.slice(0, 2), hand.slice(2, 4)];
          expect(c1[0]).toBe(c2[0]);
          const pairRank = c1[0];
          expect(['J', 'Q', 'K', 'A'].includes(pairRank)).toBe(true);
        }
      });

      it('hitsHand Underpair includes only pocket pairs below board low', async () => {
        const rm = new RangeManager('22+');
        const result = await rm.hitsHand(['Underpair'], board8T4);
        const hands = result.toArray();
        ['33', '22'].forEach(pair => {
          const hasPair = hands.some(h => h[0] === pair[0] && h[2] === pair[0]);
          expect(hasPair).toBe(true);
        });
        ['44', '77', '88', 'AA'].forEach(pair => {
          const pairRank = pair[0];
          const pairHands = hands.filter(h => (h[0] === pairRank && h[2] === pairRank));
          expect(pairHands.length).toBe(0);
        });
      });

      it('hitsHand Underpair on board with low 5 includes 44, 33, 22 only', async () => {
        const board = ['8s', 'Td', '5d'];
        const rm = new RangeManager('22+');
        const result = await rm.hitsHand(['Underpair'], board);
        const hands = result.toArray();
        ['44', '33', '22'].forEach(pair => {
          const hasPair = hands.some(h => h[0] === pair[0] && h[2] === pair[0]);
          expect(hasPair).toBe(true);
        });
        const has77 = hands.some(h => h[0] === '7' && h[2] === '7');
        expect(has77).toBe(false);
      });

      it('hitsHand Middling Pair includes 77, 66, 55, 99 on 8s Td 4d (between board high and low, not on board)', async () => {
        const rm = new RangeManager('22+');
        const result = await rm.hitsHand(['Middling Pair'], board8T4);
        const hands = result.toArray();
        ['77', '66', '55', '99'].forEach(pair => {
          const hasPair = hands.some(h => h[0] === pair[0] && h[2] === pair[0]);
          expect(hasPair).toBe(true);
        });
      });

      it('hitsHand Middling Pair excludes 88 and 44 on 8s Td 4d (pair board)', async () => {
        const rm = new RangeManager('88,44');
        const result = await rm.hitsHand(['Middling Pair'], board8T4);
        expect(result.size()).toBe(0);
      });

      it('77 on 8s Td 4d is Middling Pair; 44 on same board is not', async () => {
        const rm77 = new RangeManager('77');
        const rm44 = new RangeManager('44');
        const hit77 = await rm77.hitsHand(['Middling Pair'], board8T4);
        const hit44 = await rm44.hitsHand(['Middling Pair'], board8T4);
        expect(hit77.size()).toBeGreaterThan(0);
        expect(hit44.size()).toBe(0);
      });

      it('99 on 8s Td 4d is Middling Pair; 33 is not (underpair)', async () => {
        const rm99 = new RangeManager('99');
        const rm33 = new RangeManager('33');
        const hit99 = await rm99.hitsHand(['Middling Pair'], board8T4);
        const hit33 = await rm33.hitsHand(['Middling Pair'], board8T4);
        expect(hit99.size()).toBeGreaterThan(0);
        expect(hit33.size()).toBe(0);
      });

      it('hitsHand Overpair requires board and throws without board', async () => {
        const rm = new RangeManager('AA');
        await expect(rm.hitsHand(['Overpair'], [])).rejects.toThrow();
      });

      it('non-pocket-pair hands never match Overpair, Underpair, or Middling Pair', async () => {
        const rm = new RangeManager('AKo,AKs');
        const over = await rm.hitsHand(['Overpair'], board8T4);
        const under = await rm.hitsHand(['Underpair'], board8T4);
        const middling = await rm.hitsHand(['Middling Pair'], board8T4);
        expect(over.size()).toBe(0);
        expect(under.size()).toBe(0);
        expect(middling.size()).toBe(0);
      });
    });

    describe('Error Handling', () => {
      it('should throw error for missing board cards in makesHand()', testFiltering.errors.noBoard);
      it('should throw error for invalid criteria', testFiltering.errors.invalidCriteria);
      it('should throw error for invalid board cards', testFiltering.errors.invalidBoard);
    });
  });

  // ==========================================================================
  // QUERY TESTS
  // ==========================================================================
  
  describe('Query Methods', () => {
    describe('toArray()', () => {
      it('should return filteredHands as array', testQuery.toArray.returnsArray);
      it('should return copy of hands array', testQuery.toArray.copy);
      it('should return empty array for empty range', testQuery.toArray.empty);
    });

    describe('toString()', () => {
      it('should return compact notation string', testQuery.toString.compact);
      it('should group pairs together', testQuery.toString.groupPairs);
      it('should group suited hands together', testQuery.toString.groupSuited);
      it('should group offsuit hands together', testQuery.toString.groupOffsuit);
      it('should return comma-separated notation', testQuery.toString.commaSeparated);
    });

    describe('toNotation()', () => {
      it('should return abbreviated notation with dead cards via setDeadCards()', testQuery.toNotation.basicWithDeadCardsViaSetDeadCards);
      it('should return abbreviated notation with dead cards via exclude()', testQuery.toNotation.withDeadCardsViaExclude);
      it('should handle dead cards breaking up consecutive pairs', testQuery.toNotation.deadCardsBreakingUpPairs);
      it('should handle dead cards breaking up suited ranges', testQuery.toNotation.deadCardsBreakingUpSuitedRange);
      it('should handle dead cards breaking up offsuit ranges', testQuery.toNotation.deadCardsBreakingUpOffsuitRange);
      it('should return empty string when all hands are filtered', testQuery.toNotation.allHandsFiltered);
      it('should preserve abbreviated notation when dead cards fragment ranges', testQuery.toNotation.abbreviatedNotationPreserved);
      it('should abbreviate pairs correctly with dead cards', testQuery.toNotation.pairsAbbreviationWithDeadCards);
      it('should abbreviate suited hands correctly with dead cards', testQuery.toNotation.suitedAbbreviationWithDeadCards);
      it('should abbreviate offsuit hands correctly with dead cards', testQuery.toNotation.offsuitAbbreviationWithDeadCards);
      it('should handle dead cards provided in constructor', testQuery.toNotation.constructorDeadCards);
      it('should handle multiple dead cards breaking multiple ranges', testQuery.toNotation.multipleDeadCardsBreakingRanges);
      it('should handle wildcard dead cards', testQuery.toNotation.deadCardsWithWildcards);
    });

    describe('size()', () => {
      it('should return correct number of hands', testQuery.size.correct);
      it('should return 0 for empty range', testQuery.size.empty);
      it('should return filteredHands.length', testQuery.size.length);
    });

    describe('contains()', () => {
      it('should return true if hand exists in range', testQuery.contains.exists);
      it('should return false if hand does not exist', testQuery.contains.notExists);
      it('should normalize input hand before checking', testQuery.contains.normalize);
      it('should handle different hand formats', testQuery.contains.formats);
    });

    describe('getHands()', () => {
      it('should return filteredHands as array', testQuery.getHands.returnsArray);
      it('should be alias for toArray()', testQuery.getHands.alias);
    });

    describe('getKeyCards()', () => {
      it('should return empty array when no board cards', testQuery.getKeyCards.returnsEmptyArrayWhenNoBoard);
      it('should return empty array when no hand strength', testQuery.getKeyCards.returnsEmptyArrayWhenNoHandStrength);
      it('should return key cards for Pair', testQuery.getKeyCards.returnsKeyCardsForPair);
      it('should return key cards for specific hand strength', testQuery.getKeyCards.returnsKeyCardsForSpecificHandStrength);
      it('should return sorted key cards', testQuery.getKeyCards.returnsSortedKeyCards);
      it('should return unique key cards', testQuery.getKeyCards.returnsUniqueKeyCards);
      it('should return key cards for multiple criteria', testQuery.getKeyCards.returnsKeyCardsForMultipleCriteria);
      it('should return empty array for empty range', testQuery.getKeyCards.returnsEmptyArrayForEmptyRange);
      it('should work after makesHand', testQuery.getKeyCards.worksAfterMakesHand);
      it('should work after hitsHandBoth', testQuery.getKeyCards.worksAfterHitsHandBoth);
    });

    describe('hasKeyCard()', () => {
      it('should return empty when no board cards', testQuery.hasKeyCard.returnsEmptyWhenNoBoard);
      it('should return empty when no hand strength', testQuery.hasKeyCard.returnsEmptyWhenNoHandStrength);
      it('should filter by key card', testQuery.hasKeyCard.filtersByKeyCard);
      it('should use OR logic by default', testQuery.hasKeyCard.usesORLogicByDefault);
      it('should use AND logic when specified', testQuery.hasKeyCard.usesANDLogicWhenSpecified);
      it('should work with specific hand strength', testQuery.hasKeyCard.worksWithSpecificHandStrength);
      it('should return new instance', testQuery.hasKeyCard.returnsNewInstance);
    });

    describe('hasKicker()', () => {
      it('should return empty when no board cards', testQuery.hasKicker.returnsEmptyWhenNoBoard);
      it('should return empty when no hand strength', testQuery.hasKicker.returnsEmptyWhenNoHandStrength);
      it('should filter by kicker', testQuery.hasKicker.filtersByKicker);
      it('should use OR logic by default', testQuery.hasKicker.usesORLogicByDefault);
      it('should use AND logic when specified', testQuery.hasKicker.usesANDLogicWhenSpecified);
      it('should work with specific hand strength', testQuery.hasKicker.worksWithSpecificHandStrength);
      it('should return new instance', testQuery.hasKicker.returnsNewInstance);
    });
  });

  // ==========================================================================
  // PLUS NOTATION TESTS
  // ==========================================================================
  
  describe('Plus Notation', () => {
    describe('Suited Plus Notation', () => {
      it('should generate correct hands for QT+', testPlusNotation.suitedPlus.QTPlus);
      it('should generate correct hands for J8+', testPlusNotation.suitedPlus.J8Plus);
      it('should generate correct hands for A2s+', testPlusNotation.suitedPlus.A2sPlus);
      it('should generate correct hands for 84+', testPlusNotation.suitedPlus.eightFourPlus);
      it('should generate correct hands for K2s+', testPlusNotation.suitedPlus.K2sPlus);
      it('should generate correct hands for Q9+', testPlusNotation.suitedPlus.Q9Plus);
    });

    describe('Offsuit Plus Notation', () => {
      it('should generate correct hands for QTo+', testPlusNotation.offsuitPlus.QToPlus);
      it('should generate correct hands for J8o+', testPlusNotation.offsuitPlus.J8oPlus);
      it('should generate correct hands for A2o+', testPlusNotation.offsuitPlus.A2oPlus);
      it('should generate correct hands for 84o+', testPlusNotation.offsuitPlus.eightFourOPlus);
    });

    describe('Pairs (Unchanged)', () => {
      it('should still generate all pairs for 22+', testPlusNotation.pairsUnchanged.twentyTwoPlus);
    });

    describe('toNotation() with Plus Notation', () => {
      it('should correctly abbreviate QTs+ to QTs+', testPlusNotation.toNotationPlusNotation.QTsPlusCorrect);
      it('should NOT use QTs+ for QTs,QJs,QKs (QKs beyond one rank below Q)', testPlusNotation.toNotationPlusNotation.QTsQJsQKsShouldNotUsePlus);
      it('should correctly abbreviate J8s+ to J8s+', testPlusNotation.toNotationPlusNotation.J8sPlusCorrect);
      it('should NOT use J8s+ for J8s,J9s,JTs,JQs (JQs beyond one rank below J)', testPlusNotation.toNotationPlusNotation.J8sJ9sJTsJQsShouldNotUsePlus);
      it('should correctly abbreviate QTo+ to QTo+', testPlusNotation.toNotationPlusNotation.QToPlusCorrect);
      it('should correctly abbreviate J8o+ to J8o+', testPlusNotation.toNotationPlusNotation.J8oPlusCorrect);
      it('should correctly abbreviate A2s+ to A2s+', testPlusNotation.toNotationPlusNotation.A2sPlusCorrect);
    });
  });

  // ==========================================================================
  // RANK X NOTATION TESTS
  // ==========================================================================
  
  describe('Rank X Notation', () => {
    describe('KXo (All offsuit K hands including KK)', () => {
      it('should parse KXo notation', testRankXNotation.KXo.parse);
      it('should include pocket Kings', testRankXNotation.KXo.includesKK);
      it('should include all offsuit K hands', testRankXNotation.KXo.includesOffsuit);
      it('should exclude suited K hands', testRankXNotation.KXo.excludesSuited);
      it('should have correct size (150 hands)', testRankXNotation.KXo.size);
    });

    describe('5Xs (All suited 5 hands excluding 55)', () => {
      it('should parse 5Xs notation', testRankXNotation['5Xs'].parse);
      it('should exclude pocket 5s', testRankXNotation['5Xs'].excludes55);
      it('should include all suited 5 hands', testRankXNotation['5Xs'].includesSuited);
      it('should exclude offsuit 5 hands', testRankXNotation['5Xs'].excludesOffsuit);
      it('should have correct size (48 hands)', testRankXNotation['5Xs'].size);
    });

    describe('AXs (All suited A hands excluding AA)', () => {
      it('should parse AXs notation', testRankXNotation.AXs.parse);
      it('should exclude pocket Aces', testRankXNotation.AXs.excludesAA);
      it('should include all suited A hands', testRankXNotation.AXs.includesSuited);
      it('should have correct size (48 hands)', testRankXNotation.AXs.size);
    });

    describe('Case Insensitivity', () => {
      it('should handle lowercase notation', testRankXNotation.caseInsensitive.lowercase);
      it('should handle mixed case notation', testRankXNotation.caseInsensitive.mixed);
    });

    describe('Combining with Other Notations', () => {
      it('should combine with pair notation', testRankXNotation.combining.withPairs);
      it('should combine with suited notation', testRankXNotation.combining.withSuited);
      it('should combine multiple RX notations', testRankXNotation.combining.multipleRX);
    });

    describe('Edge Cases', () => {
      it('should handle 2Xo notation', testRankXNotation.edgeCases['2Xo']);
      it('should handle TXs notation', testRankXNotation.edgeCases['TXs']);
    });
  });

  // ==========================================================================
  // INTEGRATION TESTS
  // ==========================================================================
  
  describe('Integration Tests', () => {
    describe('Full Workflow', () => {
      it('should handle parse → exclude → match → query workflow', testIntegration.workflow.full);
      it('should work with method chaining', testIntegration.workflow.chaining);
      it('should maintain immutability throughout', testIntegration.workflow.immutability);
    });

    describe('Method Chaining', () => {
      it('should support multiple exclude() calls', testIntegration.chaining.multipleExclude);
      it('should support multiple makesHand() calls', testIntegration.chaining.multipleMatch);
      it('should support exclude() and makesHand() together', testIntegration.chaining.excludeAndMatch);
      it('should support query methods after filtering', testIntegration.chaining.queryAfter);
    });

    describe('Immutability', () => {
      it('should not modify original range after exclude()', testIntegration.immutability.exclude);
      it('should not modify original range after makesHand()', testIntegration.immutability.match);
      it('should allow independent filtering of same range', testIntegration.immutability.independent);
    });

    describe('Edge Cases', () => {
      it('should handle empty ranges', testIntegration.edges.empty);
      it('should handle overlapping notation', testIntegration.edges.overlapping);
      it('should deduplicate hands automatically', testIntegration.edges.deduplicate);
      it('should handle all dead cards scenario', testIntegration.edges.allDead);
      it('should handle no matching criteria scenario', testIntegration.edges.noMatch);
    });
  });
});




// ============================================================================
// REGRESSION TESTS
// ============================================================================

describe('RangeManager regressions', () => {
  const board = ['2c', '7d', '9h'];

  describe('toNotation()', () => {
    it('does not collapse non-consecutive K-suited hands into a plus range', () => {
      const rm = new RangeManager('KQs,K2s');
      const notation = rm.toNotation();
      expect(notation).toBe('K2s,KQs');
      expect(new RangeManager(notation).size()).toBe(8);
    });

    it('abbreviates pair ranges reaching AA with plus notation', () => {
      expect(new RangeManager('KK+').toNotation()).toBe('KK+');
      expect(new RangeManager('QQ+').toNotation()).toBe('QQ+');
      expect(new RangeManager('99+').toNotation()).toBe('99+');
      expect(new RangeManager('TT-77').toNotation()).toBe('TT-77');
    });

    it('round-trips pair plus notation to the same hands', () => {
      const rm = new RangeManager('KK+');
      expect(new RangeManager(rm.toNotation()).toArray().sort()).toEqual(rm.toArray().sort());
    });
  });

  describe('constructor dead cards', () => {
    it('filters hands containing dead cards immediately', () => {
      const rm = new RangeManager('AA', ['As']);
      expect(rm.size()).toBe(3);
      expect(rm.toArray().some(h => h.includes('As'))).toBe(false);
    });

    it('expands wildcard dead cards', () => {
      const rm = new RangeManager('AKs,QQ', ['Ax']);
      expect(rm.size()).toBe(6);
      expect(rm.deadCards).toHaveLength(4);
    });

    it('rejects invalid dead cards and non-array input', () => {
      expect(() => new RangeManager('AKs', ['Zz'])).toThrow('Invalid card');
      expect(() => new RangeManager('AKs', 'Ah')).toThrow('Dead cards must be an array');
    });
  });

  describe('card normalization', () => {
    it('uppercases lowercase ranks in array input', () => {
      expect(new RangeManager(['ahkd']).toArray()).toEqual(['AhKd']);
    });

    it('uppercases lowercase ranks in notation and contains()', () => {
      expect(new RangeManager('ahkd').toArray()).toEqual(['AhKd']);
      expect(new RangeManager('AKo').contains('ahkd')).toBe(true);
    });

    it('rejects hands with the same card twice regardless of case', () => {
      expect(() => new RangeManager(['AsAS'])).toThrow('Invalid hand');
      expect(() => new RangeManager('AsAS')).toThrow();
    });

    it('rejects wildcard cards in array input', () => {
      expect(() => new RangeManager(['XsKh'])).toThrow('Invalid hand');
    });
  });

  describe('wildcard hands', () => {
    it('AxKh generates offsuit hands with Kh', () => {
      expect(new RangeManager('AxKh').toArray().sort()).toEqual(['AcKh', 'AdKh', 'AsKh']);
    });

    it('AxKs generates offsuit hands with Ks', () => {
      expect(new RangeManager('AxKs').toArray().sort()).toEqual(['AcKs', 'AdKs', 'AhKs']);
    });

    it('treats a rank wildcard in first position like second position', () => {
      const hands = new RangeManager('XsKh').toArray();
      expect(hands.sort()).toEqual(new RangeManager('KhXs').toArray().sort());
      expect(hands.every(h => /^[AKQJT2-9][shdc][AKQJT2-9][shdc]$/.test(h))).toBe(true);
    });

    it('rejects a hand with two rank wildcards', () => {
      expect(() => new RangeManager('XsXh')).toThrow();
    });
  });

  describe('immutability of evaluation state', () => {
    it('makesHand() does not set board state on the source instance', async () => {
      const rm = new RangeManager('AA,KK');
      const filtered = await rm.makesHand(['Pair'], board);
      expect(rm.lastBoardCards).toBeNull();
      expect(rm.lastHandStrength).toBeNull();
      expect(filtered.lastBoardCards).toEqual(board);
    });

    it('hitsHand() does not set board state on the source instance', async () => {
      const rm = new RangeManager('AA,KK');
      await rm.hitsHand(['Pair'], board);
      expect(rm.lastBoardCards).toBeNull();
      expect(rm.lastHandStrength).toBeNull();
    });
  });

  describe('criteria validation', () => {
    it('rejects unknown is* criteria', async () => {
      const rm = new RangeManager('AA');
      await expect(rm.makesHand(['isBogus'], board)).rejects.toThrow('Invalid criteria');
      await expect(rm.hitsHand(['isBogus'], board)).rejects.toThrow('Invalid criteria');
    });

    it('rejects non-string and inherited-property criteria', async () => {
      const rm = new RangeManager('AA');
      await expect(rm.makesHand([42], board)).rejects.toThrow('Invalid criteria');
      await expect(rm.makesHand(['toString'], board)).rejects.toThrow('Invalid criteria');
    });

    it('accepts raw criterion keys', async () => {
      const rm = new RangeManager('AA');
      expect((await rm.makesHand(['isOverpair'], board)).size()).toBe(6);
    });
  });

  describe('board normalization', () => {
    it('accepts board cards in any case', async () => {
      const rm = new RangeManager('AA');
      expect((await rm.makesHand(['Pair'], ['2c', '7d', '9h'])).size()).toBe(6);
      expect((await rm.makesHand(['Pair'], ['2C', '7D', '9H'])).size()).toBe(6);
      expect((await rm.makesHand(['Pair'], ['2c', '7d', '9h'].map(c => c.toUpperCase()))).lastBoardCards).toEqual(board);
    });

    it('excludes hands overlapping a lowercase board', async () => {
      const rm = new RangeManager('AsKs,AhKh');
      const filtered = await rm.makesHand(['Pair'], ['as', '2d', '3h']);
      // AsKs is impossible on this board; AhKh pairs the board Ace
      expect(filtered.toArray()).toEqual(['AhKh']);
    });

    it('hitsHand() excludes hands that share a card with the board', async () => {
      const rm = new RangeManager('KK');
      const filtered = await rm.hitsHand(['Three of a Kind'], ['Kd', '7c', '2h']);
      expect(filtered.toArray().some(h => h.includes('Kd'))).toBe(false);
      expect(filtered.size()).toBe(3);
    });

    it('rejects invalid or duplicate board cards', async () => {
      const rm = new RangeManager('AA');
      await expect(rm.makesHand(['Pair'], ['Zz', '7d', '9h'])).rejects.toThrow('Invalid board card');
      await expect(rm.makesHand(['Pair'], ['2c', '2c', '9h'])).rejects.toThrow('unique');
    });

    it('evaluateHand() and getObject() normalize input and reject overlap', async () => {
      const rm = new RangeManager('AA');
      const result = await rm.getObject('ahkd', ['qc', 'js', 'th']);
      expect(Object.values(result)[0].isStraight).toBe(true);
      await expect(rm.evaluateHand('AsKs', ['As', '2d', '3h', '4c'])).rejects.toThrow('shares cards');
    });
  });

  describe('strict mode in cached lookups', () => {
    it('cached lookups use the strict mode of the evaluation that produced the instance', async () => {
      const rm = new RangeManager('AA');
      const strictRange = await rm.makesHand(['Pair'], board, true);
      // The cache now holds both strict:true and strict:false entries for each hand
      const nonStrict = await strictRange.makesHand(['Pair'], board, false);
      const hand = nonStrict.toArray()[0];
      const key = strict => nonStrict._cacheKey(hand, board.join(','), strict);
      expect(nonStrict.lastStrict).toBe(false);
      // Strict entries are either built or recorded for building on demand (makesHand's fast path)
      expect(nonStrict.evaluationCache.has(key(true)) || nonStrict.evaluatedKeys.has(key(true))).toBe(true);
      expect(nonStrict._getCachedOnly(hand, board)).toBe(nonStrict.evaluationCache.get(key(false)));
    });
  });
});

// ============================================================================
// POKER-EXTVAL 5 FEATURES
// ============================================================================

describe('RangeManager with poker-extval 5', () => {
  const flop = ['Kh', '9s', '4d'];

  describe('hole cards passed to the evaluator', () => {
    it('does not call an under pair a bottom pair', async () => {
      const rm = new RangeManager('22');
      expect((await rm.makesHand(['Bottom Pair'], flop)).size()).toBe(0);
      expect((await rm.makesHand(['Underpair'], flop)).size()).toBe(6);
    });

    it('does not count draws made only of board cards', async () => {
      const rm = new RangeManager('AcQc');
      expect((await rm.makesHand(['Flush Draw'], ['Kh', '9h', '4h', '2h'])).size()).toBe(0);
    });

    it('labels over, middling and under pairs against the whole board', async () => {
      expect((await new RangeManager('AA').makesHand(['Overpair'], flop)).size()).toBe(6);
      expect((await new RangeManager('TT').makesHand(['Middling Pair'], flop)).size()).toBe(6);
      expect((await new RangeManager('TT').makesHand(['Overpair', 'Underpair'], flop)).size()).toBe(0);
      expect((await new RangeManager('22').makesHand(['Middling Pair'], flop)).size()).toBe(0);
    });

    it('accepts the old isOverpair flag name and the Over Pair name', async () => {
      const rm = new RangeManager('AA');
      expect((await rm.makesHand(['isOverpair'], flop)).size()).toBe(6);
      expect((await rm.makesHand(['Over Pair'], flop)).size()).toBe(6);
    });

    it('hitsHandBoth counts pocket pair labels as using both hole cards', async () => {
      expect((await new RangeManager('AA').hitsHandBoth(['Overpair'], flop)).size()).toBe(6);
    });

    it('getObject() reports usesHoleCards and isMiddlingPair', async () => {
      const rm = new RangeManager('AA');
      const result = Object.values(await rm.getObject('AcKd', ['8h', '8d', '3c']))[0];
      expect(result.isPair).toBe(true);
      expect(result.usesHoleCards).toBe(false);
      const middling = Object.values(await rm.getObject('TcTd', flop))[0];
      expect(middling.isMiddlingPair).toBe(true);
      expect(middling.keyCards.isMiddlingPair.sort()).toEqual(['Tc', 'Td']);
    });
  });

  describe('evaluation options', () => {
    it('excludeBoardPlays drops made hands that only use board cards', async () => {
      const rm = new RangeManager('AKo');
      const board = ['8h', '8d', '3c'];
      expect((await rm.makesHand(['Pair'], board)).size()).toBe(12);
      expect((await rm.makesHand(['Pair'], board, { excludeBoardPlays: true })).size()).toBe(0);
    });

    it('excludeBoardPlays keeps hands whose made hand uses a hole card', async () => {
      const rm = new RangeManager('A8s');
      expect((await rm.makesHand(['Three of a Kind'], ['8h', '8d', '3c'], { excludeBoardPlays: true })).size()).toBe(2);
    });

    it('street overrides the inferred street', async () => {
      // A 5-card flop allows a backdoor flush draw; evaluated as the river it does not
      const rm = new RangeManager('AhQh');
      const board = ['Kh', '9s', '4h'];
      expect((await rm.makesHand(['Backdoor Flush Draw'], board)).size()).toBe(0);
      const kh = new RangeManager('AhQs');
      expect((await kh.makesHand(['Backdoor Flush Draw'], ['Kh', '9s', '4h'])).size()).toBe(1);
      expect((await kh.makesHand(['Backdoor Flush Draw'], ['Kh', '9s', '4h'], { street: 'river' })).size()).toBe(0);
    });

    it('still accepts the positional strict flag', async () => {
      const rm = new RangeManager('AA');
      const filtered = await rm.makesHand(['Pair'], flop, false);
      expect(filtered.lastStrict).toBe(false);
      expect(filtered.size()).toBe(6);
    });

    it('rejects an invalid street or strict value', async () => {
      const rm = new RangeManager('AA');
      await expect(rm.makesHand(['Pair'], flop, { street: 'preflop' })).rejects.toThrow('Invalid street');
      await expect(rm.makesHand(['Pair'], flop, { strict: 'yes' })).rejects.toThrow('strict must be a boolean');
    });
  });

  describe('hole cards against the board criteria', () => {
    it('filters by overcards, middle cards and undercards', async () => {
      const board = ['Th', '7s', '2d'];
      expect((await new RangeManager('AKo').makesHand(['Two Overcards'], board)).size()).toBe(12);
      expect((await new RangeManager('A5o').makesHand(['Overcard And Middle Card'], board)).size()).toBe(12);
      expect((await new RangeManager('98s').makesHand(['Two Middle Cards'], board)).size()).toBe(4);
      expect((await new RangeManager('AKo').makesHand(['Overcard'], board)).size()).toBe(12);
      expect((await new RangeManager('98s').makesHand(['Two Overcards'], board)).size()).toBe(0);
    });
  });

  describe('any-suit notation', () => {
    it('AK means AKs and AKo', () => {
      const rm = new RangeManager('AK');
      expect(rm.size()).toBe(16);
      expect(rm.toNotation()).toBe('AKs,AKo');
    });

    it('AT+ means ATs+ and ATo+', () => {
      expect(new RangeManager('at+').toArray().sort()).toEqual(new RangeManager('ATs+,ATo+').toArray().sort());
    });

    it('AK-AT means AKs-ATs and AKo-ATo', () => {
      expect(new RangeManager('AK-AT').toArray().sort()).toEqual(new RangeManager('AKs-ATs,AKo-ATo').toArray().sort());
    });

    it('still treats AA as a pair', () => {
      expect(new RangeManager('AA').size()).toBe(6);
    });
  });

  describe('equity', () => {
    const turn = ['Kh', '9h', '4d', '3c'];

    it('equity() returns the range equity against villain', async () => {
      const result = await new RangeManager('AA').equity('KK', turn);
      expect(result.win + result.tie + result.lose).toBeGreaterThan(0);
      expect(result.equity).toBeGreaterThan(0);
      expect(result.equity).toBeLessThan(0.2); // KK has a set
    });

    it('accepts villain as notation, a hand array, two cards or a RangeManager', async () => {
      const rm = new RangeManager('AsAd');
      const a = await rm.equity('QcQd', turn);
      expect((await rm.equity(['QcQd'], turn)).equity).toBeCloseTo(a.equity, 10);
      expect((await rm.equity(['Qc', 'Qd'], turn)).equity).toBeCloseTo(a.equity, 10);
      expect((await rm.equity(new RangeManager('QcQd'), turn)).equity).toBeCloseTo(a.equity, 10);
    });

    it('equityByHand() gives each hand its own equity, null when it cannot be dealt', async () => {
      const rm = new RangeManager('AA,KhQh');
      const byHand = await rm.equityByHand('QQ', ['Kh', '9h', '4d']);
      expect(Object.keys(byHand)).toHaveLength(7);
      expect(byHand.KhQh.equity).toBeNull();
      expect(byHand.AcAd.equity).toBeGreaterThan(0.8);
    });

    it('equityAbove(), equityBelow() and equityBetween() filter and chain', async () => {
      const rm = new RangeManager('AA,KK,QQ,22');
      const villain = 'JJ';
      const above = await rm.equityAbove('80%', villain, turn);
      expect(above.toNotation()).toBe('QQ+');
      const below = await rm.equityBelow(0.2, villain, turn);
      expect(below.toNotation()).toBe('22');
      const between = await rm.equityBetween('70%', '100%', villain, turn);
      expect(between.toNotation()).toBe('QQ+');
      expect(between.contains('KcKh')).toBe(false); // the Kh is on the board, so it has no equity
      // KK has a set (100% against JJ); AA and QQ are about 95.5%
      const chained = await between.equityAbove(0.97, villain, turn);
      expect(chained.toNotation()).toBe('KK');
    });

    it('caches per-hand equity across chained filters', async () => {
      const rm = new RangeManager('AA,KK');
      await rm.equityByHand('QQ', turn);
      const cached = rm.equityCache.size;
      await rm.equityAbove(0.5, 'QQ', turn);
      expect(rm.equityCache.size).toBe(cached);
    });

    it('supports preflop equity with a Monte Carlo estimate', async () => {
      const result = await new RangeManager('AA').equity('KK', [], { iterations: 500 });
      expect(result.equity).toBeGreaterThan(0.7);
      expect(result.equity).toBeLessThan(0.9);
    });

    it('skips dead cards', async () => {
      const rm = new RangeManager('AA', ['As']);
      const byHand = await rm.equityByHand('KK', turn);
      expect(Object.keys(byHand)).toHaveLength(3);
    });

    it('rejects invalid thresholds and boards', async () => {
      const rm = new RangeManager('AA');
      await expect(rm.equityAbove('80', 'KK', turn)).rejects.toThrow('percentage');
      await expect(rm.equityAbove(1.5, 'KK', turn)).rejects.toThrow('0 to 1');
      await expect(rm.equityBetween(0.9, 0.7, 'KK', turn)).rejects.toThrow('empty');
      await expect(rm.equity('KK', ['Kh', '9h'])).rejects.toThrow('0 or 3 to 5');
      await expect(rm.equity(42, turn)).rejects.toThrow('Villain');
    });
  });

  describe('strength ranking', () => {
    it('rankHands() orders hands strongest first', async () => {
      const ranked = await new RangeManager('AA,KK,98s').rankHands(flop);
      expect(ranked[0].category).toBe('isThreeOfAKind');
      expect(ranked[0].hand[0]).toBe('K');
      // Then AA's pair of aces, then 98s's pair of nines
      expect(ranked[3].hand).toMatch(/^A.A.$/);
      expect(ranked[ranked.length - 1].hand).toMatch(/^9.8.$/);
      // KK loses three combos to the Kh and 98s one to the 9s
      expect(ranked).toHaveLength(12);
    });

    it('rankHands() values order hands exactly as the rank arrays do', async () => {
      const turn = ['Kh', '9s', '4d', '4c'];
      const ranked = await new RangeManager('22+,A2s+,K9s+,QTs+,JTs,ATo+,KJo+').rankHands(turn);
      const compare = (a, b) => {
        for (let i = 0; i < Math.max(a.length, b.length); i++) {
          const diff = (a[i] ?? -1) - (b[i] ?? -1);
          if (diff !== 0) return diff;
        }
        return 0;
      };
      for (let i = 1; i < ranked.length; i++) {
        expect(Math.sign(ranked[i - 1].value - ranked[i].value)).toBe(Math.sign(compare(ranked[i - 1].rank, ranked[i].rank)));
      }
      expect(ranked[0].category).toBe('isFourOfAKind'); // 44 on a 44 board
    });

    it('strongest() and weakest() take a share of the range', async () => {
      const rm = new RangeManager('KK,AA,22');
      expect((await rm.strongest('20%', flop)).toNotation()).toBe('KK');
      expect((await rm.weakest(0.4, flop)).toNotation()).toBe('22');
      expect((await rm.strongest(0, flop)).size()).toBe(0);
    });

    it("ties: 'split' takes exactly the share, splitting the tied group evenly", async () => {
      const board = ['Kh', '9h', '4c'];
      // KK: a set (3 combos; the Kh is on the board), then AA (6 tied overpairs), then QQ (6 tied underpairs): 15 combos
      const rm = new RangeManager('AA,KK,QQ');
      // 25% is 3.75 combos: KK (3) plus 0.75 of the 6 tied AA combos, each at 0.125
      const split = await rm.strongest('25%', board, { ties: 'split' });
      expect(split.weightedSize()).toBeCloseTo(3.75, 12);
      expect(split.toNotation()).toBe('KK,AA:0.125');
      // The default keeps the whole tied group: 9 combos for a 3.75 request
      expect((await rm.strongest('25%', board)).weightedSize()).toBe(9);
      const bottom = await rm.weakest(0.25, board, { ties: 'split' });
      expect(bottom.toNotation()).toBe('QQ:0.625');
      // Weighted: AA at 0.5 (3), KK (3), QQ (6) = 12; 40% = 4.8 = KK + 0.6 of AA's weight, AA combos at 0.3
      const weighted = await new RangeManager('AA:0.5,KK,QQ').strongest(0.4, board, { ties: 'split' });
      expect(weighted.weightedSize()).toBeCloseTo(4.8, 12);
      expect(weighted.weightOf('AsAd')).toBeCloseTo(0.3, 12);
      expect(weighted.weightOf('KsKd')).toBe(1);
      // When the whole tied group fits, split and keep agree
      expect((await rm.strongest(0.6, board, { ties: 'split' })).toNotation()).toBe((await rm.strongest(0.6, board)).toNotation());
      await expect(rm.strongest(0.2, board, { ties: 'half' })).rejects.toThrow("ties must be 'keep' or 'split'");
    });

    it("ties: 'split' on a board every hand ties on", async () => {
      // A royal flush on the board: every hand plays it, so every combo ties
      const royal = ['As', 'Ks', 'Qs', 'Js', 'Ts'];
      const rm = new RangeManager('99+,A9s+');
      const dealable = (await rm.strongest(1, royal)).weightedSize();
      expect((await rm.strongest('25%', royal)).weightedSize()).toBe(dealable); // keep: the whole range
      const split = await rm.strongest('25%', royal, { ties: 'split' });
      expect(split.weightedSize()).toBeCloseTo(dealable / 4, 12);
      expect(Object.values(split.weights()).every(w => Math.abs(w - 0.25) < 1e-12)).toBe(true);
    });

    it('keeps hands tied with the cutoff', async () => {
      const rm = new RangeManager('AA');
      expect((await rm.strongest(0.1, flop)).size()).toBe(6);
    });
  });

  describe('breakdown()', () => {
    it('counts combos per flag, most common first', async () => {
      const result = await new RangeManager('AA,KK,QJs').breakdown(flop);
      expect(result.total).toBe(13);
      expect(result.flags.isPair.count).toBe(6);
      expect(result.flags.isThreeOfAKind.count).toBe(3);
      expect(result.flags.isOverPair.combos).toHaveLength(6);
      expect(result.flags.isPair.share).toBeCloseTo(6 / 13, 10);
      const counts = Object.values(result.flags).map(f => f.count);
      expect(counts).toEqual([...counts].sort((a, b) => b - a));
    });
  });

  describe('blockers()', () => {
    it('splits the range by the cards that block it', async () => {
      const result = await new RangeManager('AQs,AA,QQ').blockers(['Kh', '9h', '4h', '2c'], 'AhJs');
      expect(result.heroBlocks.blocked.isFlush).toEqual(['AhQh']);
      expect(result.allBlocks.unblocked).toHaveLength(12);
    });

    it('accepts hero cards as an array and requires 5 known cards', async () => {
      const rm = new RangeManager('AA');
      const result = await rm.blockers(['Kh', '9h', '4h'], ['Ah', 'Js']);
      expect(result.heroBlocks.blocked.isPair).toHaveLength(3);
      await expect(rm.blockers(['Kh', '9h', '4h'])).rejects.toThrow('at least 5');
      await expect(rm.blockers(['Kh', '9h', '4h'], 'KhJs')).rejects.toThrow('shares cards');
    });
  });
});

// ============================================================================
// CHAINING ASYNC STEPS AND STORED EQUITY
// ============================================================================

describe('chaining async steps', () => {
  const board = ['Ah', 'Kd', '7c'];

  describe('README examples, as written', () => {
    it('sync chain', () => {
      const rm = new RangeManager('22+,AKs,AKo,AQs,AQo');
      expect(rm.hasSuit('s').exclude(['As']).intersect('AKs,AKo').toNotation()).toBe('AKo');
    });

    it('makesHand then hasSuit with one await', async () => {
      const rm = new RangeManager('22+,AKs,AKo,AQs,AQo');
      const pairsWithSpade = await rm.makesHand(['Pair'], board).hasSuit('s');
      expect(pairsWithSpade).toBeInstanceOf(RangeManager);
      expect(pairsWithSpade.toNotation()).toBe('QQ-88,66-22,AQs,AQo');
    });

    it('long chain through getEquity', async () => {
      const result = await new RangeManager('22+,AK,AQ,KQ')
        .exclude(['Qh'])
        .makesHand(['Pair', 'Two Pair', 'Three of a Kind'], board)
        .getEquity('TT+,AK', board)
        .equityAbove('50%')
        .hasSuit('s');
      expect(result).toBeInstanceOf(RangeManager);
      expect(result.size()).toBe(21);
    });

    it('Example 5', async () => {
      const result = await new RangeManager('22+,AKs,AKo,AQs,AQo')
        .exclude(['As']).hasSuit('s').makesHand(['Two Pair'], ['Ah', 'Kd', 'Qc']).intersect('AKo,AQo');
      expect(result.size()).toBe(4);
      expect(result.toArray()).toEqual(['AcKs', 'AdKs', 'AcQs', 'AdQs']);
    });

    it('Example 9', async () => {
      const result = await new RangeManager('22+,AKs,AKo,AQs,AQo')
        .hitsHand(['Pair'], ['As', '8d', '5c']).hasKeyCard(['As']).hasKicker(['Kx']);
      expect(result.toNotation()).toBe('AKs,AKo');
    });

    it('getEquity examples', async () => {
      const flop = ['Kh', '9h', '4d'];
      const hero = new RangeManager('22+,A2s+,KTs+,QTs+,JTs,AJo+,KQo');
      const withEquity = await hero.getEquity('TT+,AQs+,AK', flop);
      expect(withEquity.equityAbove('80%').toNotation()).toBe('KK+,99,44');
      expect(withEquity.equityBetween('70%', '90%').toNotation()).toBe('AA,99,44,AKs,AKo');
      expect(withEquity.equityBelow(0.2).size()).toBe(101);
      expect((await withEquity.equity()).equity).toBeCloseTo(0.307, 3);
      const bluffCatchers = await hero.makesHand(['Pair'], flop).getEquity('TT+,AQs+,AK', flop).equityBetween(0.4, 0.6);
      expect(bluffCatchers.toNotation()).toBe('QQ,A4s,KTs+,KQo');
    });
  });

  describe('RangeQuery', () => {
    it('async filters return a RangeQuery that resolves to a RangeManager', async () => {
      const query = new RangeManager('AA').makesHand(['Pair'], board);
      expect(query).toBeInstanceOf(RangeQuery);
      expect(Object.prototype.toString.call(query)).toBe('[object RangeQuery]');
      expect(await query).toBeInstanceOf(RangeManager);
    });

    it('supports then, catch and finally', async () => {
      const rm = new RangeManager('QQ');
      expect(await rm.makesHand(['Pair'], board).then(r => r.size())).toBe(6);
      expect(await rm.makesHand(['Pair'], []).catch(e => e.message)).toBe('Board cards are required');
      let finished = false;
      await rm.makesHand(['Pair'], board).finally(() => { finished = true; });
      expect(finished).toBe(true);
    });

    it('value methods return a Promise of the value', async () => {
      const query = new RangeManager('QQ,JJ').makesHand(['Pair'], board);
      await expect(query.size()).resolves.toBe(12);
      await expect(query.toNotation()).resolves.toBe('QQ-JJ');
      await expect(query.contains('QcQd')).resolves.toBe(true);
    });

    it('chains every kind of async step', async () => {
      const result = await new RangeManager('TT+,AQs+,AK')
        .hitsHand(['Pair'], ['Kh', '9h', '4d'])
        .strongest('50%', ['Kh', '9h', '4d'])
        .weakest(1, ['Kh', '9h', '4d'])
        .hitsHandBoth(['Pair'], ['Kh', '9h', '4d']);
      // The strongest half of the pairs is AA and AK; of those only AA uses both hole cards
      expect(result).toBeInstanceOf(RangeManager);
      expect(result.toNotation()).toBe('AA');
    });

    it('rejects the whole chain when any step fails', async () => {
      const chain = new RangeManager('AA').hasSuit('s').makesHand(['Bogus'], board).hasSuit('h');
      await expect(chain).rejects.toThrow('Invalid criteria: Bogus');
      await expect(new RangeManager('AA').makesHand(['Pair'], board).hasSuit('z')).rejects.toThrow('Invalid suit');
    });

    it('does not change the original range', async () => {
      const rm = new RangeManager('AA,KK');
      await rm.makesHand(['Pair'], board).exclude('AA');
      expect(rm.size()).toBe(12);
    });
  });

  describe('getEquity and stored equity', () => {
    const turn = ['Kh', '9h', '4d', '3c'];

    it('runs equity once, then filters read the stored values', async () => {
      const rm = new RangeManager('AA,KK,QQ,22');
      const spy = jest.spyOn(RangeManager.prototype, '_bitvalHandEquity');
      try {
        const withEquity = await rm.getEquity('JJ', turn);
        const runs = spy.mock.calls.length;
        expect(runs).toBe(1); // one engine pass for every hand that can be dealt
        expect(withEquity.equityAbove('80%').toNotation()).toBe('QQ+');
        expect(withEquity.equityBelow(0.2).toNotation()).toBe('22');
        expect(withEquity.equityBetween('70%', 0.97).equityAbove(0.9).toNotation()).toBe('AA,QQ');
        await withEquity.equity();
        await withEquity.equityByHand();
        expect(spy.mock.calls.length).toBe(runs);
      } finally {
        spy.mockRestore();
      }
    });

    it('equity filters after getEquity are synchronous and keep the stored equity', async () => {
      const withEquity = await new RangeManager('AA,KK,QQ,22').getEquity('JJ', turn);
      const above = withEquity.equityAbove(0.5);
      expect(above).toBeInstanceOf(RangeManager);
      expect(above.hasSuit('s').equityBelow(0.99).handEquity).toBe(withEquity.handEquity);
    });

    it('equity() and equityByHand() with no arguments use the stored equity of the current hands', async () => {
      const withEquity = await new RangeManager('AA,22').getEquity('JJ', turn);
      const aces = withEquity.equityAbove(0.5);
      const byHand = await aces.equityByHand();
      expect(Object.keys(byHand)).toHaveLength(6);
      const total = await aces.equity();
      expect(total.equity).toBeCloseTo(byHand.AcAd.equity, 10);
    });

    it('throws when no equity is stored or a hand has none', async () => {
      const rm = new RangeManager('AA');
      expect(() => rm.equityAbove(0.5)).toThrow('call getEquity');
      const withEquity = await rm.getEquity('KK', turn);
      expect(() => withEquity.include('22').equityAbove(0.5)).toThrow('added after getEquity');
      expect(() => withEquity.setDeadCards(['2c']).equityAbove(0.5)).toThrow('call getEquity');
      await expect(rm.getEquity()).rejects.toThrow('villain');
      await expect(rm.equity()).rejects.toThrow('call getEquity');
    });

    it('keeps the 3.6.0 form that takes villain and board', async () => {
      const rm = new RangeManager('AA,KK,QQ,22');
      const query = rm.equityAbove('80%', 'JJ', turn);
      expect(query).toBeInstanceOf(RangeQuery);
      expect((await query).toNotation()).toBe('QQ+');
      await expect(rm.equityAbove('80', 'JJ', turn)).rejects.toThrow('percentage');
    });
  });
});

// ============================================================================
// RANGE VS RANGE ANALYSIS
// ============================================================================

describe('range vs range analysis', () => {
  // On this river every equity is exact. Hero AA (3 combos, set of aces) beats everything; TT beats 88 and
  // loses to QQ and KK (6 of 15 villain combos: 40%); 33 loses to everything. Villain 88 beats 33 (40%);
  // QQ and KK beat TT and 33 (80%). No combos share cards, so all 225 matchups count.
  const river = ['As', 'Kd', '7c', '4h', '2s'];
  const hero = new RangeManager('AA,TT,33');
  const villain = '88,QQ,KK';
  let spot;
  beforeAll(async () => { spot = await hero.against(villain, river); });

  describe('against()', () => {
    it('stores the matchup and hero equity, like getEquity()', async () => {
      expect(spot.matchup.board).toEqual(river);
      expect(spot.matchup.bands.map(b => b.name)).toEqual(['strong', 'good', 'weak', 'trash']);
      expect(spot.handEquity.AcAd.equity).toBe(1);
      expect(spot.handEquity.TcTd.equity).toBeCloseTo(0.4, 10);
      expect((await hero.getEquity(villain, river)).matchup.villainHands).toEqual(spot.matchup.villainHands);
    });

    it('uses the Modern Poker Theory bands by default: 75 / 50 / 33', () => {
      expect(spot.matchup.bands).toEqual([
        { name: 'strong', min: 0.75 }, { name: 'good', min: 0.5 }, { name: 'weak', min: 0.33 }, { name: 'trash', min: 0 }
      ]);
    });

    it('accepts the quartiles preset and custom bands', async () => {
      expect((await hero.against(villain, river, { bands: 'quartiles' })).matchup.bands[2]).toEqual({ name: 'weak', min: 0.25 });
      const custom = await hero.against(villain, river, { bands: [{ name: 'rest', min: 0 }, { name: 'value', min: '70%' }] });
      expect(custom.matchup.bands).toEqual([{ name: 'value', min: 0.7 }, { name: 'rest', min: 0 }]);
      expect(custom.bucket('value').toNotation()).toBe('AA');
    });

    it('rejects invalid bands', async () => {
      await expect(hero.against(villain, river, { bands: 'gto' })).rejects.toThrow('Unknown bands preset');
      await expect(hero.against(villain, river, { bands: [{ name: 'a', min: 0.5 }] })).rejects.toThrow('start at 0');
      await expect(hero.against(villain, river, { bands: [{ name: 'a', min: 0 }, { name: 'a', min: 0.5 }] })).rejects.toThrow('unique');
      await expect(hero.against()).rejects.toThrow('villain');
    });

    it('is cleared by setDeadCards()', () => {
      expect(() => spot.setDeadCards(['9c']).bucket('weak')).toThrow('against(villain, board)');
    });
  });

  describe('bands and buckets', () => {
    it('bandsByHand() labels each hand', () => {
      const bands = spot.bandsByHand();
      expect(bands.AcAd).toBe('strong');
      expect(bands.TcTd).toBe('weak');
      expect(bands['3c3d']).toBe('trash');
    });

    it('bucket() filters by band and chains', async () => {
      expect(spot.bucket('weak').toNotation()).toBe('TT');
      expect(spot.bucket('strong', 'trash').toNotation()).toBe('AA,33');
      expect(spot.bucket(['strong']).size()).toBe(3);
      expect(await hero.against(villain, river).bucket('weak').hasSuit('s').size()).toBe(3);
      expect(() => spot.bucket('best')).toThrow('Unknown band');
      expect(() => spot.bucket()).toThrow('at least one');
      expect(() => hero.bucket('weak')).toThrow('against(villain, board)');
    });

    it('buckets() gives both sides, with equities that add up to 100%', async () => {
      const { hero: h, villain: v } = await spot.buckets();
      expect(h.combos).toBe(15);
      expect(h.buckets.strong.share).toBeCloseTo(0.2, 10);
      expect(h.buckets.weak.share).toBeCloseTo(0.4, 10);
      expect(h.buckets.trash.share).toBeCloseTo(0.4, 10);
      expect(v.buckets.strong.share).toBeCloseTo(0.6, 10);
      expect(v.buckets.weak.combos).toHaveLength(6);
      expect(h.equity).toBeCloseTo(81 / 225, 10);
      expect(h.equity + v.equity).toBeCloseTo(1, 10);
    });
  });

  describe('compare()', () => {
    it('reports range and nut advantage, shape, hand classes and the reference', async () => {
      const report = await spot.compare();
      expect(report.advantage.range).toBeCloseTo(81 / 225 - 144 / 225, 10);
      // Effective nuts: 90%+ equity against the other range, here hero's AA sets (3 of 15 combos, 100%);
      // villain's QQ and KK have 80%
      expect(report.hero.nuts).toEqual({ count: 3, weight: 3, share: 0.2 });
      expect(report.villain.nuts).toEqual({ count: 0, weight: 0, share: 0 });
      expect(report.advantage.nut).toBeCloseTo(0.2, 10);
      // Shape from board strength: hero's AA set is the top (T .2), TT the middle (M .4) and 33 (beats under
      // half of all dealable combos) the bottom (B .4). Every dealable combo splits about .095 / .377 / .527, so
      // the densities are about 2.10 / 1.06 / .76: the middle is denser than the bottom, so not polarized
      expect(report.hero.shape.polarized).toBe(0);
      expect(report.hero.shape.density.top).toBeCloseTo(0.2 / 0.0953, 3);
      expect(report.advantage.polarization).toBeCloseTo(report.hero.shape.polarized - report.villain.shape.polarized, 10);
      // Per band and per class: hero's share minus villain's
      expect(report.advantage.bands.strong).toBeCloseTo(0.2 - 0.6, 10);
      expect(report.advantage.bands.trash).toBeCloseTo(0.4, 10);
      expect(report.advantage.bands.good).toBe(0);
      expect(report.advantage.classes.pocketPair23).toBeCloseTo(0.4 - 0.8, 10);
      expect(report.advantage.classes.pocketPair45).toBeCloseTo(0.4, 10);
      expect(report.advantage.classes.air).toBe(0);
      // linear = 1 x 1 x hollow(.76, 1.06), under 0.5 so no dominant; the top is the densest end: not condensed
      expect(report.hero.shape).toMatchObject({ condensed: 0, dominant: null, contiguity: 1 });
      expect(report.hero.shape.linear).toBeCloseTo(0.284, 3);
      // Hero's AA sets are the top end of both ranges and of the board; villain's KK sets are top end on the board only
      expect(report.hero.capped).toEqual({ relative: 0, absolute: 0 });
      expect(report.villain.capped).toEqual({ relative: 1, absolute: 0 });
      expect(report.hero.shape.top).toBeCloseTo(0.2, 10);
      expect(report.hero.shape.middle).toBeCloseTo(0.4, 10);
      expect(report.hero.shape.bottom).toBeCloseTo(0.4, 10);
      // Villain's KK sets are the top (T .2), QQ and 88 the middle (M .8), nothing at the bottom: fully linear
      // (top density 2.10 against the middle's 2.12: barely condensed)
      expect(report.villain.shape).toMatchObject({ linear: 1, polarized: 0, dominant: 'linear' });
      expect(report.villain.shape.condensed).toBeCloseTo(0.0097, 4);
      expect(report.villain.shape).not.toHaveProperty('capped');
      expect(report.flags.isThreeOfAKind).toEqual({ hero: 0.2, villain: 0.2, heroCount: 3, villainCount: 3 });
      // Each combo in one class: AA and KK are sets; TT, 88 and QQ sit between the K and the 7; 33 between the 4 and the 2
      expect(report.handClasses.set).toEqual({ hero: 0.2, villain: 0.2, heroCount: 3, villainCount: 3 });
      expect(report.handClasses.pocketPair23).toMatchObject({ heroCount: 6, villainCount: 12 });
      expect(report.handClasses.pocketPair45).toMatchObject({ heroCount: 6, villainCount: 0 });
      const heroTotal = Object.values(report.handClasses).reduce((sum, row) => sum + row.hero, 0);
      expect(heroTotal).toBeCloseTo(1, 10);
      expect(report.reference.bigBlind.strong).toBe(0.07);
      expect(report.reference.source).toMatch(/Modern Poker Theory/);
    });

    it('scores condensed ranges and reports capped separately', async () => {
      // TT is a middle-strength pair on this river: the middle only
      const condensed = (await (await new RangeManager('TT').against('88,QQ', river)).compare()).hero;
      expect(condensed.shape).toMatchObject({ polarized: 0, linear: 0, condensed: 1, dominant: 'condensed' });
      expect(condensed.capped).toEqual({ relative: 1, absolute: 1 });
    });

    it('lowers condensed as the bottom fills in', async () => {
      // TT (middle, 6 combos) + two 33 combos (bottom): M .75, B .25, densities about 1.99 and .47
      const mixed = (await (await new RangeManager('TT,3c3d,3h3s').against('88,QQ', river)).compare()).hero;
      expect(mixed.shape.condensed).toBeCloseTo(1 - mixed.shape.density.bottom / mixed.shape.density.middle, 10);
      expect(mixed.shape.condensed).toBeCloseTo(0.761, 3);
      expect(mixed.shape.dominant).toBe('condensed');
      // No top: not polarized
      expect(mixed.shape.polarized).toBe(0);
      expect(mixed.capped).toEqual({ relative: 1, absolute: 1 });
      // With as much bottom as middle (densities about 1.32 and .95), much less condensed
      const even = (await (await new RangeManager('TT,33').against('88,QQ', river)).compare()).hero;
      expect(even.shape.condensed).toBeCloseTo(0.284, 3);
    });

    it('scores 0 on every shape for pure air, with dominant null', async () => {
      const air = (await (await new RangeManager('33').against('88,QQ', river)).compare()).hero;
      expect(air.shape).toMatchObject({ polarized: 0, linear: 0, condensed: 0, dominant: null });
      expect(air.capped).toEqual({ relative: 1, absolute: 1 });
    });

    it('sets the effective nuts equity with nuts.minEquity', async () => {
      // With nuts.minEquity 0.8, villain's QQ and KK (80% against hero) count as effective nuts
      const report = await (await hero.against(villain, river, { nuts: { minEquity: 0.8 } })).compare();
      expect(report.hero.nuts).toEqual({ count: 3, weight: 3, share: 0.2 });
      expect(report.villain.nuts).toEqual({ count: 9, weight: 9, share: 0.6 });
      expect(report.advantage.nut).toBeCloseTo(-0.4, 10);
    });

    it('measures effective nuts preflop too', async () => {
      // AA is about 82% against KK: not effective nuts at 90%, effective nuts at 75%
      const strict = await (await new RangeManager('AA').against('KK', [])).compare();
      expect(strict.advantage.nut).toBe(0);
      expect(strict.advantage.classes).toBeNull();
      const lenient = await (await new RangeManager('AA').against('KK', [], { nuts: { minEquity: 0.75 } })).compare();
      expect(lenient.advantage.nut).toBe(1);
    });

    it('names no dominant shape below minDominant', async () => {
      // TT (middle, 6) + 33 (bottom, 6): condensed about 0.28, under the 0.5 default
      const even = (await (await new RangeManager('TT,33').against('88,QQ', river)).compare()).hero;
      expect(even.shape.dominant).toBeNull();
      const lenient = (await (await new RangeManager('TT,33').against('88,QQ', river, { shape: { minDominant: 0.2 } })).compare()).hero;
      expect(lenient.shape.dominant).toBe('condensed');
    });

    it('measures contiguity against the range at against(): gaps lower linear', async () => {
      // Hero by board strength: AA, then TT, then 33. AA + 33 skips TT; AA + TT is the top slice
      const polar = (await spot.bucket('strong', 'trash').buckets()).hero.shape;
      expect(polar.contiguity).toBeCloseTo(3 / 9, 10);
      // AA (top) and 33 (bottom) only, nothing between: perfectly polarized
      expect(polar).toMatchObject({ polarized: 1, linear: 0, dominant: 'polarized' });
      const top = (await spot.bucket('strong', 'weak').buckets()).hero.shape;
      // AA (top) and TT (middle), no bottom
      expect(top).toMatchObject({ linear: 1, polarized: 0, contiguity: 1 });
      // All 18 combos at against(), including the 3 AA combos with the As that can't be dealt (contiguity skips them)
      expect(spot.matchup.parentHands).toEqual(spot.filteredHands);
    });

    it('enough sets how much of an end counts as fully present', async () => {
      // AA + TT is fully linear (T 1/3); with enough = 50% the top counts 2/3, and so does AA + 33's top
      const strict = await hero.against(villain, river, { shape: { enough: 0.5 } });
      const side = (await strict.buckets()).hero;
      expect((await strict.bucket('strong', 'weak').buckets()).hero.shape.linear).toBeCloseTo(2 / 3, 10);
      expect((await strict.bucket('strong', 'trash').buckets()).hero.shape.polarized).toBeCloseTo(2 / 3, 10);
      expect(side.capped).toEqual({ relative: 0, absolute: 0 }); // capping uses topEnd, not enough
      await expect(hero.against(villain, river, { shape: { enough: 0 } })).rejects.toThrow('above 0');
    });

    it('leaves out the reference with custom bands and hand classes preflop', async () => {
      expect((await hero.against(villain, river, { bands: 'quartiles' }).compare()).reference).toBeNull();
      // Preflop equity is a Monte Carlo estimate: AA is about 82% against KK, so with the default 10,000
      // samples per matchup every AA combo stays well clear of the 75% Strong cut-off
      const preflop = await new RangeManager('AA').against('KK', []).compare();
      expect(preflop.handClasses).toBeNull();
      expect(preflop.hero.buckets.strong.share).toBe(1);
    });
  });

  describe('compareTo()', () => {
    it('compares combos without a matchup', async () => {
      const report = await hero.compareTo('AA,KK');
      expect(report.common).toHaveLength(6);
      expect(report.missing).toHaveLength(6);
      expect(report.extra).toHaveLength(12);
      expect(report.notation).toEqual({ common: 'AA', missing: 'KK', extra: 'TT,33' });
      expect(report.overlap).toBeCloseTo(6 / 24, 10);
      expect(report.distance).toBeNull();
    });

    it('compares equity, buckets and distance against the same villain after against()', async () => {
      const same = await spot.compareTo(hero);
      expect(same.distance).toBe(0);
      const report = await spot.compareTo('AA');
      expect(report.equity.reference).toBe(1);
      expect(report.buckets.reference.buckets.strong.share).toBe(1);
      // Hero: 20% at 1.0, 40% at 0.4, 40% at 0; reference: all at 1.0
      expect(report.distance).toBeCloseTo(0.4 * 0.6 + 0.4 * 1, 10);
    });
  });

  describe('betting math', () => {
    it('bettingMath() gives alpha, MDF, pot odds and the value to bluff ratio', () => {
      expect(spot.bettingMath({ pot: 10, bet: 10 })).toEqual({ alpha: 0.5, mdf: 0.5, potOdds: 1 / 3, bluffShare: 1 / 3, valueToBluff: 2 });
      expect(() => spot.bettingMath({ pot: 10 })).toThrow('bet must be a positive number');
    });

    it('defend() keeps hands with enough equity, scaled by realization', () => {
      expect(spot.defend({ pot: 10, bet: 5 }).toNotation()).toBe('AA,TT');
      expect(spot.defend({ pot: 10, bet: 5, realization: 0.6 }).toNotation()).toBe('AA');
      expect(() => spot.defend({ pot: 10, bet: 5, by: 'gto' })).toThrow('Unknown defend method');
    });

    it("defend({ by: 'mdf' }) keeps the strongest MDF share, ties included", () => {
      // MDF at 1/4 pot is 80%: 12 of 15 combos, so the cutoff falls inside the 33s and keeps them all
      expect(spot.defend({ pot: 10, bet: 2.5, by: 'mdf' }).size()).toBe(15);
      // MDF at 4x pot is 20%: the 3 AA combos
      expect(spot.defend({ pot: 10, bet: 40, by: 'mdf' }).toNotation()).toBe('AA');
    });

    it('bluffCandidates() picks value x alpha bluffs from the weakest hands, and chains', async () => {
      const bluffs = await spot.bluffCandidates({ pot: 10, bet: 10 });
      expect(bluffs.size()).toBe(2); // 3 strong combos x alpha 0.5, rounded
      expect(bluffs.toArray().every(hand => hand.startsWith('3'))).toBe(true);
      const withGood = await hero.against(villain, river).bluffCandidates({ pot: 10, bet: 10, value: ['strong', 'weak'] });
      expect(withGood.size()).toBe(5);
      await expect(spot.bluffCandidates({ pot: 10, bet: 10, value: 'best' })).rejects.toThrow('Unknown band');
    });

    it('bluffCandidates() prefers bluffs that block villain\'s continuing range', async () => {
      // Villain continues with QQ; of the hero trash hands, Qx hands block it
      const bettor = await new RangeManager('AA,Q3s,J3s').against('QQ,88', ['As', 'Kd', '7c', '4h', '2s']);
      const bluffs = await bettor.bluffCandidates({ pot: 10, bet: 10 });
      expect(bluffs.toArray().every(hand => hand.startsWith('Q'))).toBe(true);
    });
  });
});

describe('README range vs range example, as written', () => {
  const opener = new RangeManager('66+,A9s+,KTs+,QTs+,JTs,T9s,ATo+,KJo+');
  const defender = '22-88,A2s-A8s,K9s,Q9s+,J9s+,T8s+,97s+,87s,76s,A9o-AJo,KTo-KQo,QJo';
  const flop = ['Ad', '7c', '6h'];
  let spot;
  beforeAll(async () => { spot = await opener.against(defender, flop); });

  it('compare()', async () => {
    const report = await spot.compare();
    expect(report.hero.equity).toBeCloseTo(0.600, 3);
    expect(report.hero.buckets.strong.share).toBeCloseTo(0.405, 3);
    expect(report.hero.buckets.good.share).toBeCloseTo(0.243, 3);
    expect(report.hero.buckets.weak.share).toBeCloseTo(0.257, 3);
    expect(report.hero.buckets.trash.share).toBeCloseTo(0.095, 3);
    expect(report.villain.buckets.strong.share).toBeCloseTo(0.069, 3);
    expect(report.villain.buckets.good.share).toBeCloseTo(0.241, 3);
    expect(report.villain.buckets.weak.share).toBeCloseTo(0.092, 3);
    expect(report.villain.buckets.trash.share).toBeCloseTo(0.598, 3);
    expect(report.advantage.range).toBeCloseTo(0.200, 3);
    expect(report.advantage.nut).toBeCloseTo(0.026, 3);
    expect(report.advantage.bands.strong).toBeCloseTo(0.336, 3);
    expect(report.advantage.bands.trash).toBeCloseTo(-0.503, 3);
    expect(report.advantage.classes.air).toBeCloseTo(-0.103, 3);
    expect(report.advantage.polarization).toBe(0);
    // 90%+ equity: the opener's AA, 77 and 66 sets; the defender's 77 and 66 sets
    expect(report.hero.nuts.count).toBe(9);
    expect(report.villain.nuts.count).toBe(6);
    // By board strength T .405 / M .243 / B .351, densities against every dealable combo 4.41 / .82 / .57:
    // top-heavy, with the bottom a little thinner than the middle: partly linear, no dominant shape
    expect(report.hero.shape.linear).toBeCloseTo(0.302, 3);
    expect(report.hero.shape.polarized).toBe(0);
    expect(report.villain.shape.polarized).toBe(0);
    expect(report.hero.shape.condensed).toBe(0);
    expect(report.hero.shape.dominant).toBeNull();
    expect(report.hero.capped).toEqual({ relative: 0, absolute: 0 });
    expect(report.flags.isTopPair.hero).toBeCloseTo(0.345, 3);
    expect(report.flags.isTopPair.villain).toBeCloseTo(0.241, 3);
    expect(report.flags.isTopPair.heroCount).toBe(51);
    expect(report.flags.isTopPair.villainCount).toBe(42);
    expect(report.handClasses.air).toMatchObject({ heroCount: 12, villainCount: 32 });
    expect(report.handClasses.air.hero).toBeCloseTo(0.081, 3);
    expect(report.handClasses.air.villain).toBeCloseTo(0.184, 3);
    expect(report.villain.capped.relative).toBeCloseTo(0.129, 3);
  });

  it('bucket chain', async () => {
    expect(await opener.against(defender, flop).bucket('good').hasSuit('h').toNotation()).toBe('KK-88');
  });

  it('compareTo()', async () => {
    const vsChart = await spot.compareTo('77+,ATs+,KQs,AJo+');
    expect(vsChart.overlap).toBeCloseTo(0.598, 3);
    expect(vsChart.notation.extra).toBe('66,A9s,KTs-KJs,QTs+,JTs,T9s,ATo,KJo+');
    expect(vsChart.notation.missing).toBe('');
    expect(vsChart.equity.range).toBeCloseTo(0.600, 3);
    expect(vsChart.equity.reference).toBeCloseTo(0.713, 3);
    expect(vsChart.distance).toBeCloseTo(0.113, 3);
  });

  it('betting math', async () => {
    expect(spot.bettingMath({ pot: 6, bet: 2 })).toEqual({ alpha: 0.25, mdf: 0.75, potOdds: 0.2, bluffShare: 0.2, valueToBluff: 4 });
    const bb = await new RangeManager(defender).against(opener, flop);
    expect(bb.size()).toBe(202);
    expect((await bb.buckets()).hero.combos).toBe(174);
    expect(bb.defend({ pot: 6, bet: 2 }).size()).toBe(129);
    expect(bb.defend({ pot: 6, bet: 2, realization: 0.9 }).size()).toBe(114);
    expect(bb.defend({ pot: 6, bet: 2, by: 'mdf' }).size()).toBe(132);
    const bluffs = await spot.bluffCandidates({ pot: 6, bet: 4 });
    expect(bluffs.size()).toBe(24);
    expect(spot.bucket('strong').size()).toBe(60);
  });
});

describe('hand classes and capping, checked against Modern Poker Theory', () => {
  // Ch. 1 "Post-flop Range Breakdown": a HJ range (all pairs, 30 suited hands, 9 offsuit hands) against
  // hero's A♦3♦ on A♣J♥9♥. The book counts every class by hand.
  const hijack = new RangeManager(
    '22+,A2s+,KQs,KJs,KTs,K9s,K8s,QJs,QTs,Q9s,Q8s,JTs,J9s,J8s,T9s,T8s,98s,97s,87s,76s,AKo,AQo,AJo,ATo,KQo,KJo,KTo,QJo,QTo',
    ['Ad', '3d']
  );
  const flop = ['Ac', 'Jh', '9h'];

  it("reproduces the book's breakdown exactly (225 combos)", async () => {
    const { total, classes } = await hijack.handClasses(flop, { highCards: false });
    const counts = Object.fromEntries(Object.entries(classes).filter(([, c]) => c.count).map(([name, c]) => [name, c.count]));
    expect(total).toBe(225);
    expect(counts).toEqual({
      set: 7, twoPair: 10, topPair: 38, pocketPair12: 12, secondPair: 30, pocketPair23: 6, bottomPair: 15,
      underpair: 39, flushDraw: 8, oesd: 18, gutshot: 36, air: 6
    });
    expect(classes.air.combos.sort()).toEqual(['7c6c', '7d6d', '7s6s', 'Kc8c', 'Kd8d', 'Ks8s']);
    expect(Object.values(classes).reduce((sum, c) => sum + c.share, 0)).toBeCloseTo(1, 10);
  });

  it('splits ace-high and king-high out of air by default (as in Ch. 12)', async () => {
    const { classes } = await hijack.handClasses(flop);
    expect(classes.kingHigh.combos.sort()).toEqual(['Kc8c', 'Kd8d', 'Ks8s']);
    expect(classes.air.count).toBe(3);
  });

  it('counts made hands only when they use a hole card', async () => {
    // AK on 8-8-3 holds a pair, but it is the board's: ace-high
    const { classes } = await new RangeManager('AKo').handClasses(['8h', '8d', '3c']);
    expect(classes.aceHigh.count).toBe(12);
    expect(classes.trips.count).toBe(0);
  });

  describe('capping', () => {
    const button = '22+,A2s+,K6s+,Q8s+,J8s+,T8s+,97s+,86s+,75s+,65s,54s,A8o+,KTo+,QTo+,JTo';
    const bigBlind = '22-99,A2s-AJs,K2s+,Q5s+,J7s+,T7s+,96s+,85s+,74s+,64s+,53s+,43s,A2o-AJo,K9o+,Q9o+,J9o+,T9o,98o,87o';
    const capped = async (range, villain, board) => (await (await new RangeManager(range).against(villain, board)).buckets()).hero.capped;

    it("matches the book's A♥J♦T♠ example: BB without KQ, sets and AJ/AT is capped, the button is not", async () => {
      const bb = new RangeManager(bigBlind).exclude('AA,KK,QQ,JJ,TT,KQ,AJ,AT').toArray();
      expect((await capped(bb, button, ['Ah', 'Jd', 'Ts'])).relative).toBe(1);
      expect((await capped(button, bb, ['Ah', 'Jd', 'Ts'])).relative).toBe(0);
    });

    it("matches the book's 5♥4♦3♠ example: the BB has the straights, so it is not capped", async () => {
      expect(await capped(bigBlind, button, ['5h', '4d', '3s'])).toEqual({ relative: 0, absolute: 0 });
    });

    it("absolute capping measures the board's nuts, whoever holds them", async () => {
      // On K-Q-T, AJ is the nut straight; small pairs hold none of the board's top 5%
      expect((await capped('AJs', '22-55', ['Kh', 'Qd', 'Ts'])).absolute).toBe(0);
      expect((await capped('22-55', 'AJs', ['Kh', 'Qd', 'Ts'])).absolute).toBe(1);
    });

    it('is graded: less than a fair share of the top end is partly capped', async () => {
      // Top end on K-Q-T: the 16 AJ nut straights. Hero holds 4 of them (25%) with 28 of the 43 combos (65%)
      const result = await capped('AJs,22-55', 'AJo,QQ', ['Kh', 'Qd', 'Ts']);
      expect(result.relative).toBeCloseTo(1 - (4 / 16) / (28 / 43), 10);
      expect(result.absolute).toBe(0);
    });

    it('is null preflop', async () => {
      expect(await capped('AA', 'KK', [])).toEqual({ relative: null, absolute: null });
    });
  });
});

describe('combo weights', () => {
  const river = ['As', 'Kd', '7c', '4h', '2s'];

  describe('parsing and output', () => {
    it('reads colon weights on any notation and on single combos', () => {
      const rm = new RangeManager('QQ+,AKs:0.5,AhKh:0.25');
      expect(rm.size()).toBe(22);
      expect(rm.weightOf('AsKs')).toBe(0.5);
      expect(rm.weightOf('AhKh')).toBe(0.25); // later entries override earlier ones
      expect(rm.weightOf('QcQd')).toBe(1);
      expect(rm.weightOf('JcJd')).toBe(0);
      expect(rm.weightedSize()).toBeCloseTo(18 + 3 * 0.5 + 0.25, 10);
      expect(rm.isWeighted()).toBe(true);
      expect(new RangeManager('TT+:0.75').weightedSize()).toBeCloseTo(30 * 0.75, 10);
    });

    it('reads arrays and objects of exact combos', () => {
      expect(new RangeManager([['AhKh', 0.4], 'AsKs', 'QcQd:0.5']).weights()).toEqual({ AhKh: 0.4, AsKs: 1, QcQd: 0.5 });
      expect(new RangeManager({ AhKh: 0.4, AsKs: 1 }).weights()).toEqual({ AhKh: 0.4, AsKs: 1 });
    });

    it('drops combos with weight 0 and rejects weights outside 0 to 1', () => {
      expect(new RangeManager('AA,KK:0').toNotation()).toBe('AA');
      expect(() => new RangeManager('AA:1.5')).toThrow('Weights are numbers from 0 to 1');
      expect(() => new RangeManager('AA:x')).toThrow('Invalid weight');
      expect(() => new RangeManager({ AhKh: -1 })).toThrow('Invalid weight');
      expect(() => new RangeManager({})).toThrow('cannot be empty');
    });

    it('writes weighted notation that parses back to the same weights', () => {
      const rm = new RangeManager('QQ+,AKs:0.5,AhKh:0.25');
      const notation = rm.toNotation();
      expect(notation).toBe('QQ+,AcKc:0.5,AdKd:0.5,AsKs:0.5,AhKh:0.25');
      const back = new RangeManager(notation);
      expect(Object.entries(back.weights()).sort()).toEqual(Object.entries(rm.weights()).sort());
      expect(new RangeManager('22+,AKs:0.5').toNotation()).toBe('22+,AKs:0.5');
    });

    it('keeps weights in normalizeNotation()', () => {
      expect(new RangeManager('AA').normalizeNotation('aks:0.5, qq+')).toBe('AKs:0.5,QQ+');
    });
  });

  describe('operations', () => {
    const rm = new RangeManager('AA,KK:0.5');

    it('scale() multiplies every weight', () => {
      expect(rm.scale(0.5).weights()).toMatchObject({ AcAd: 0.5, KcKd: 0.25 });
      expect(rm.scale(3).weightOf('KcKd')).toBe(1); // capped at 1
      expect(rm.scale(0).size()).toBe(0);
    });

    it('setWeight() sets the weight of combos already in the range', () => {
      expect(rm.setWeight('KK', 1).isWeighted()).toBe(false);
      expect(rm.setWeight('AA', 0).toNotation()).toBe('KK:0.5');
      expect(rm.setWeight('QQ', 1).size()).toBe(12);
    });

    it('include() keeps the larger weight, exclude() removes a share, intersect() multiplies', () => {
      expect(rm.include('KK:0.25,QQ:0.5').toNotation()).toBe('AA,KK-QQ:0.5');
      expect(rm.exclude('KK:0.5').weightOf('KcKd')).toBeCloseTo(0.25, 10);
      expect(rm.exclude('AA').toNotation()).toBe('KK:0.5');
      expect(rm.intersect('AA:0.5,KK').weights()).toMatchObject({ AcAd: 0.5, KcKd: 0.5 });
      expect(rm.intersect(new RangeManager('KK:0.5')).toNotation()).toBe('KK:0.25');
    });

    it('keeps weights through filters and chains', async () => {
      const made = await new RangeManager('AA:0.5,KK').makesHand(['Pair'], ['Qh', '7d', '2c']).scale(0.5);
      expect(made.weightOf('AcAd')).toBe(0.25);
      expect(made.weightOf('KcKd')).toBe(0.5);
      expect(await new RangeManager('AA:0.5').hasSuit('s').weightedSize()).toBeCloseTo(1.5, 10);
    });
  });

  describe('weighted equity', () => {
    it("weights villain's combos: TT against 88 and QQ at half weight", async () => {
      // TT beats 88 (6 matchups, weight 1) and loses to QQ (6 matchups, weight 0.5): 6 / 9
      const byHand = await new RangeManager('TT').equityByHand('88,QQ:0.5', river);
      expect(byHand.TcTd.equity).toBeCloseTo(6 / 9, 10);
      expect(byHand.TcTd.win).toBeCloseTo(6, 10);
      expect(byHand.TcTd.lose).toBeCloseTo(3, 10);
    });

    it("weights hero's combos in the range's total equity", async () => {
      // TT beats 88 in 36 matchups (weight 1); 33 loses 36 (weight 0.5): 36 / 54
      const result = await new RangeManager('TT,33:0.5').equity('88', river);
      expect(result.equity).toBeCloseTo(36 / 54, 10);
      const stored = await new RangeManager('TT,33:0.5').getEquity('88', river).equity();
      expect(stored.equity).toBeCloseTo(36 / 54, 10);
    });

    it('uses exact weights (no rounding)', async () => {
      const exact = 6 / (6 + 6 * 0.333);
      expect((await new RangeManager('TT').equity('88,QQ:0.333', river)).equity).toBeCloseTo(exact, 10);
      const both = await new RangeManager('TT:0.37,99').equity('88:0.5,QQ:0.333', river);
      // TT and 99 both beat 88 and lose to QQ; TT's weight cancels out: 0.5 / (0.5 + 0.333)
      expect(both.equity).toBeCloseTo(0.5 / (0.5 + 0.333), 10);
    });

    it('accepts { hand, weight } array entries (bitval form)', () => {
      const rm = new RangeManager(['KsKc:0.5', 'KhKd', { hand: 'AsKs', weight: 0.25 }, { hand: 'QsQh' }]);
      expect(rm.weights()).toEqual({ KcKs: 0.5, KdKh: 1, AsKs: 0.25, QhQs: 1 }); // pairs normalise to c, d, h, s order
    });

    it('filters on weighted equity', async () => {
      const spot = await new RangeManager('TT,99').getEquity('88,QQ:0.5,JJ:0.5', river);
      // TT: beats 88 (6), loses QQ and JJ (12 x 0.5) -> 0.5; 99: beats 88, loses QQ and JJ -> 0.5
      expect(spot.equityAbove(0.49).size()).toBe(12);
      expect(spot.equityAbove(0.51).size()).toBe(0);
    });
  });

  describe('range shape from board strength', () => {
    // Ks8d3c: sets and two pair are the top of every dealable combo; middle and bottom pairs sit in the middle;
    // hands that make nothing (high cards, draws) are the bottom
    const flop = ['Ks', '8d', '3c'];
    const ip = 'KQ,KJ,KT,98s,87s,T8s,J8s,Q8s,A8s,77,66,55,QJ,JT,T9,A5s,A4s';
    const shapeOf = async (hero, villain, options) => (await (await new RangeManager(hero).against(villain, flop, options)).buckets());

    it("doesn't depend on the other range", async () => {
      const a = await shapeOf('KK,88,33,QJs,JTs,T9s,65s,54s', ip);
      const b = await shapeOf('AA,QQ,JJ,TT', ip);
      const c = await shapeOf('KK,88,33', ip);
      // IP's range is the same each time, so is its shape
      expect(b.villain.shape).toEqual(a.villain.shape);
      expect(c.villain.shape).toEqual(a.villain.shape);
      // and hero's shape is the same against a different villain
      const d = await shapeOf('KK,88,33,QJs,JTs,T9s,65s,54s', 'AA,22');
      expect(d.hero.shape).toEqual(a.hero.shape);
    });

    it('scores sets plus air as fully polarized', async () => {
      const { hero } = await shapeOf('KK,88,33,QJs,JTs,T9s,65s,54s', ip);
      expect(hero.shape).toMatchObject({ polarized: 1, linear: 0, condensed: 0, dominant: 'polarized', middle: 0 });
      expect(hero.shape.top + hero.shape.bottom).toBeCloseTo(1, 10);
    });

    it('needs medium hands for linear: only sets has no shape', async () => {
      const { hero } = await shapeOf('KK,88,33', ip);
      expect(hero.shape).toMatchObject({ top: 1, polarized: 0, linear: 0, condensed: 0, dominant: null });
    });

    it('scores the top, then medium hands, as linear', async () => {
      // Sets and two pair, then second and bottom pairs: no air
      const { hero } = await shapeOf('KK,88,33,K8s,98s,87s,A3s,43s', ip);
      expect(hero.shape).toMatchObject({ linear: 1, polarized: 0, bottom: 0, dominant: 'linear' });
    });

    it('scores medium hands only as condensed', async () => {
      const { hero } = await shapeOf('98s,87s,T8s,J8s,Q8s,A8s', ip);
      expect(hero.shape).toMatchObject({ condensed: 1, polarized: 0, linear: 0, top: 0, bottom: 0, dominant: 'condensed' });
    });

    it('scores pure air as no shape', async () => {
      const { hero } = await shapeOf('QJs,JTs,T9s,65s,54s', ip);
      expect(hero.shape).toMatchObject({ bottom: 1, polarized: 0, linear: 0, condensed: 0, dominant: null });
    });

    it('weights the tiers and leaves out dead combos', async () => {
      // KK sets at weight 1, QJs (air) at weight 0.5
      const { hero } = await shapeOf('KK:1,QJs:0.5', ip);
      // KK has 3 live combos (Ks is on the board), QJs 4 at 0.5: T 3/5, B 2/5
      expect(hero.shape.top).toBeCloseTo(3 / 5, 10);
      expect(hero.shape.bottom).toBeCloseTo(2 / 5, 10);
      // A dead Kh removes 2 of the KK combos: T 1/3, B 2/3
      const dead = (await (await new RangeManager('KK:1,QJs:0.5').against(ip, flop, { deadCards: ['Kh'] })).buckets()).hero;
      expect(dead.shape.top).toBeCloseTo(1 / 3, 10);
      expect(dead.shape.bottom).toBeCloseTo(2 / 3, 10);
    });

    it('has no shape preflop', async () => {
      const { hero, villain } = await (await new RangeManager('AA').against('KK', [])).buckets();
      expect(hero.shape).toBeNull();
      expect(villain.shape).toBeNull();
    });

    it('sets the tiers with shape.topMin and shape.bottomMax', async () => {
      // Weak-kicker top pair and second pair (about 0.87 and 0.79) go to the top when the top tier starts lower
      const strict = await shapeOf('K4s,98s', ip);
      const lenient = await shapeOf('K4s,98s', ip, { shape: { topMin: 0.5 } });
      expect(strict.hero.shape.top).toBe(0);
      expect(lenient.hero.shape.top).toBe(1);
      // and to the bottom when the bottom tier ends higher
      const loose = await shapeOf('K4s,98s', ip, { shape: { topMin: 0.99, bottomMax: 0.99 } });
      expect(loose.hero.shape.bottom).toBe(1);
      await expect(new RangeManager('AA').against(ip, flop, { shape: { topMin: 0.4, bottomMax: 0.5 } })).rejects.toThrow('topMin');
    });
  });

  describe('weighted analysis', () => {
    it('weights bucket shares, shape and nuts', async () => {
      // TT (Good, 6 combos at weight 1) and 33 (Trash, 6 combos at weight 0.5) against 88,QQ
      const { hero } = await (await new RangeManager('TT,33:0.5').against('88,QQ', river)).buckets();
      expect(hero.combos).toBe(12);
      expect(hero.weight).toBeCloseTo(9, 10);
      expect(hero.buckets.good).toMatchObject({ count: 6, weight: 6 });
      expect(hero.buckets.good.share).toBeCloseTo(6 / 9, 10);
      expect(hero.buckets.trash.share).toBeCloseTo(3 / 9, 10);
      expect(hero.shape.middle).toBeCloseTo(6 / 9, 10);
    });

    it("weights villain's side from its weights", async () => {
      const { villain } = await (await new RangeManager('TT').against('88,QQ:0.5', river)).buckets();
      // 88 (Trash vs TT) weight 6; QQ (Strong vs TT) weight 3
      expect(villain.buckets.trash.share).toBeCloseTo(6 / 9, 10);
      expect(villain.buckets.strong.share).toBeCloseTo(3 / 9, 10);
      expect(villain.nuts).toEqual({ count: 6, weight: 3, share: 3 / 9 });
    });

    it('weights hand classes and flags', async () => {
      const { total, weight, classes } = await new RangeManager('KK,33:0.5').handClasses(river);
      expect(total).toBe(9); // KK loses three combos to the Kd
      expect(weight).toBeCloseTo(6, 10);
      expect(classes.set.share).toBeCloseTo(3 / 6, 10);
      expect(classes.pocketPair45.share).toBeCloseTo(3 / 6, 10);
      const flags = await new RangeManager('KK,33:0.5').breakdown(river);
      expect(flags.flags.isThreeOfAKind.share).toBeCloseTo(0.5, 10);
    });

    it('weights compareTo() overlap', async () => {
      expect((await new RangeManager('AA').compareTo('AA:0.5')).overlap).toBeCloseTo(0.5, 10);
      expect((await new RangeManager('AA:0.5,KK').compareTo('AA,KK')).overlap).toBeCloseTo(9 / 12, 10);
    });

    it('weights strongest() and defend()', async () => {
      // On the river: KK sets (3 combos) above 33 (6 combos); with 33 at weight 0.25 KK holds 3 of 4.5
      const rm = new RangeManager('KK,33:0.25');
      expect((await rm.strongest(0.6, river)).toNotation()).toBe('KK');
      expect((await rm.strongest(0.7, river)).size()).toBe(9);
      const spot = await rm.against('88', river);
      // MDF 80% of 4.5 weight is 3.6, more than KK's 3, so the 33s are needed too; at 4x pot (MDF 20%) KK alone
      expect(spot.defend({ pot: 10, bet: 2.5, by: 'mdf' }).toNotation()).toBe('KK,33:0.25');
      expect(spot.defend({ pot: 10, bet: 40, by: 'mdf' }).toNotation()).toBe('KK');
    });
  });
});

describe('Paired boards (poker-extval 6.1)', () => {
  const board995 = ['9s', '9h', '5d'];
  const pairsOf = hands => [...new Set(hands.map(h => [h[0], h[2]].sort().join('')))].sort();

  it('Bottom Pair takes a hole card pairing the bottom card beside the board pair', async () => {
    const rm = new RangeManager('A5s,KQs,KK');
    const hands = (await rm.makesHand(['Bottom Pair'], board995)).toArray();
    expect(hands.length).toBeGreaterThan(0);
    expect(hands.every(h => h[0] === 'A' && h[2] === '5')).toBe(true);
  });

  it('Overpair, Middling Pair and Underpair take pocket pairs beside the board pair', async () => {
    const rm = new RangeManager('KK,77,33,AKs');
    expect(pairsOf((await rm.makesHand(['Overpair'], board995)).toArray())).toEqual(['KK']);
    expect(pairsOf((await rm.makesHand(['Middling Pair'], board995)).toArray())).toEqual(['77']);
    expect(pairsOf((await rm.makesHand(['Underpair'], board995)).toArray())).toEqual(['33']);
  });

  it('Board Paired holds every combo on a paired board and none on an unpaired one', async () => {
    const rm = new RangeManager('KK,AKs,72o');
    const total = rm.toArray().length;
    expect((await rm.makesHand(['Board Paired'], board995)).toArray().length).toBe(total);
    expect((await rm.makesHand(['isBoardPaired'], ['9s', '8h', '5d'])).toArray().length).toBe(0);
    // Its key cards are board cards, so no hole card ever hits it
    expect((await rm.hitsHand(['Board Paired'], board995)).toArray().length).toBe(0);
  });
});
