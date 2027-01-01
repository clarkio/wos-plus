import { describe, it, expect } from 'vitest';
import { buildBoardInsert, coerceSlots, findInvalidWords, findRedundantWords, hasInvalidWords, hasRedundantWords, isWellFormedSlot, normalizeLanguageCode, normalizeTwitchChannel, validateBoardName, wosLanguageIdToCode } from '@/lib/board-utils';

/**
 * Unit tests for board-utils.ts module (issue #119)
 */

describe('board-utils module', () => {
  describe('findRedundantWords', () => {
    it('should return empty array for slots with distinct words', () => {
      const slots = [
        { word: 'test' },
        { word: 'word' },
        { word: 'board' },
      ];

      expect(findRedundantWords(slots)).toEqual([]);
    });

    it('should detect a word that appears in multiple slots', () => {
      const slots = [
        { word: 'test' },
        { word: 'word' },
        { word: 'test' },
      ];

      expect(findRedundantWords(slots)).toEqual(['test']);
    });

    it('should detect redundant words case-insensitively', () => {
      const slots = [
        { word: 'Test' },
        { word: 'TEST' },
      ];

      expect(findRedundantWords(slots)).toEqual(['test']);
    });

    it('should report each redundant word once', () => {
      const slots = [
        { word: 'test' },
        { word: 'test' },
        { word: 'test' },
        { word: 'word' },
        { word: 'word' },
      ];

      expect(findRedundantWords(slots)).toEqual(['test', 'word']);
    });

    it('should ignore slots without a usable word', () => {
      const slots = [
        { word: '' },
        { word: '' },
        {},
        null,
        { word: 123 },
        { word: 'test' },
      ];

      expect(findRedundantWords(slots)).toEqual([]);
    });

    it('should return empty array for non-array input', () => {
      expect(findRedundantWords(null)).toEqual([]);
      expect(findRedundantWords(undefined)).toEqual([]);
      expect(findRedundantWords('slots')).toEqual([]);
      expect(findRedundantWords({})).toEqual([]);
    });

    it('should detect redundant words in a JSON-string slots column', () => {
      const stored = JSON.stringify([
        { word: 'test' },
        { word: 'word' },
        { word: 'test' },
      ]);

      expect(findRedundantWords(stored)).toEqual(['test']);
    });

    it('should return empty array for a clean JSON-string slots column', () => {
      const stored = JSON.stringify([{ word: 'test' }, { word: 'word' }]);

      expect(findRedundantWords(stored)).toEqual([]);
    });
  });

  describe('hasRedundantWords', () => {
    it('should return false for clean slots', () => {
      expect(hasRedundantWords([{ word: 'test' }, { word: 'word' }])).toBe(false);
    });

    it('should return true when a word is duplicated', () => {
      expect(hasRedundantWords([{ word: 'test' }, { word: 'test' }])).toBe(true);
    });

    it('should return false for non-array input', () => {
      expect(hasRedundantWords(null)).toBe(false);
    });

    it('should return true for a JSON-string slots column with duplicates', () => {
      expect(hasRedundantWords(JSON.stringify([{ word: 'test' }, { word: 'test' }]))).toBe(true);
    });
  });

  describe('findInvalidWords (issue #163)', () => {
    it('should return empty array when every word is spellable from the big word', () => {
      const slots = [{ word: 'ACT' }, { word: 'COAT' }, { word: 'CAUTION' }];
      expect(findInvalidWords(slots, 'CAUTION')).toEqual([]);
    });

    it('should detect a word using a letter the big word does not have', () => {
      // CAUTION has no R, so ACTOR could never have been played on this board.
      const slots = [{ word: 'ACT' }, { word: 'ACTOR' }, { word: 'CAUTION' }];
      expect(findInvalidWords(slots, 'CAUTION')).toEqual(['actor']);
    });

    it('should report each invalid word once, lower-cased', () => {
      const slots = [{ word: 'ACTOR' }, { word: 'Actor' }, { word: 'CAUTION' }];
      expect(findInvalidWords(slots, 'CAUTION')).toEqual(['actor']);
    });

    it('should treat letter frequency, not just membership', () => {
      // CAUTION has only one A; a word needing two is not buildable from it.
      const slots = [{ word: 'AA' }, { word: 'CAUTION' }];
      expect(findInvalidWords(slots, 'CAUTION')).toEqual(['aa']);
    });

    it('should be case-insensitive against the big word', () => {
      const slots = [{ word: 'act' }];
      expect(findInvalidWords(slots, 'caution')).toEqual([]);
    });

    it('should ignore slots without a usable word', () => {
      const slots = [{ word: '' }, {}, null, { word: 123 }, { word: 'ACT' }];
      expect(findInvalidWords(slots, 'CAUTION')).toEqual([]);
    });

    it('should return empty array for non-array input', () => {
      expect(findInvalidWords(null, 'CAUTION')).toEqual([]);
      expect(findInvalidWords(undefined, 'CAUTION')).toEqual([]);
      expect(findInvalidWords('slots', 'CAUTION')).toEqual([]);
    });

    it('should return empty array when the big word is missing or empty', () => {
      const slots = [{ word: 'ACTOR' }];
      expect(findInvalidWords(slots, '')).toEqual([]);
      expect(findInvalidWords(slots, undefined as unknown as string)).toEqual([]);
    });

    it('should detect invalid words in a JSON-string slots column', () => {
      const stored = JSON.stringify([{ word: 'ACTOR' }, { word: 'CAUTION' }]);
      expect(findInvalidWords(stored, 'CAUTION')).toEqual(['actor']);
    });
  });

  describe('hasInvalidWords (issue #163)', () => {
    it('should return false for a board whose words are all spellable', () => {
      expect(hasInvalidWords([{ word: 'ACT' }], 'CAUTION')).toBe(false);
    });

    it('should return true when a word uses a letter not on the board', () => {
      expect(hasInvalidWords([{ word: 'ACTOR' }], 'CAUTION')).toBe(true);
    });
  });

  describe('coerceSlots', () => {
    it('should return an array unchanged', () => {
      const slots = [{ word: 'test' }];
      expect(coerceSlots(slots)).toBe(slots);
    });

    it('should parse a JSON-string array', () => {
      expect(coerceSlots('[{"word":"test"}]')).toEqual([{ word: 'test' }]);
    });

    it('should return null for JSON that is not an array', () => {
      expect(coerceSlots('{"word":"test"}')).toBeNull();
    });

    it('should return null for invalid JSON and non-slot values', () => {
      expect(coerceSlots('not json')).toBeNull();
      expect(coerceSlots(null)).toBeNull();
      expect(coerceSlots(undefined)).toBeNull();
      expect(coerceSlots(42)).toBeNull();
      expect(coerceSlots({})).toBeNull();
    });
  });

  describe('normalizeTwitchChannel', () => {
    it('should lowercase and trim a valid channel name', () => {
      expect(normalizeTwitchChannel('  Clarkio ')).toBe('clarkio');
    });

    it('should strip a leading # from the channel name', () => {
      expect(normalizeTwitchChannel('#clarkio')).toBe('clarkio');
    });

    it('should accept digits and underscores', () => {
      expect(normalizeTwitchChannel('some_user123')).toBe('some_user123');
    });

    it('should return null for invalid characters', () => {
      expect(normalizeTwitchChannel('bad channel')).toBeNull();
      expect(normalizeTwitchChannel('bad;drop')).toBeNull();
      expect(normalizeTwitchChannel('name!')).toBeNull();
    });

    it('should return null for empty or non-string input', () => {
      expect(normalizeTwitchChannel('')).toBeNull();
      expect(normalizeTwitchChannel('#')).toBeNull();
      expect(normalizeTwitchChannel(null)).toBeNull();
      expect(normalizeTwitchChannel(undefined)).toBeNull();
      expect(normalizeTwitchChannel(42)).toBeNull();
    });

    it('should return null for names longer than 50 characters', () => {
      expect(normalizeTwitchChannel('a'.repeat(51))).toBeNull();
      expect(normalizeTwitchChannel('a'.repeat(50))).toBe('a'.repeat(50));
    });
  });

  describe('wosLanguageIdToCode (issue #124)', () => {
    it('should map the WoS language ids to their codes', () => {
      expect(wosLanguageIdToCode(1)).toBe('pt');
      expect(wosLanguageIdToCode(2)).toBe('en');
      expect(wosLanguageIdToCode(4)).toBe('fr');
    });

    it('should return null for unknown ids', () => {
      expect(wosLanguageIdToCode(0)).toBeNull();
      expect(wosLanguageIdToCode(3)).toBeNull();
      expect(wosLanguageIdToCode(5)).toBeNull();
      expect(wosLanguageIdToCode(-1)).toBeNull();
    });

    it('should return null for non-integer input', () => {
      expect(wosLanguageIdToCode('2')).toBeNull();
      expect(wosLanguageIdToCode(2.5)).toBeNull();
      expect(wosLanguageIdToCode(null)).toBeNull();
      expect(wosLanguageIdToCode(undefined)).toBeNull();
      expect(wosLanguageIdToCode({})).toBeNull();
    });
  });

  describe('isWellFormedSlot (issue #162)', () => {
    it('should accept a slot with letters and a non-empty word', () => {
      expect(isWellFormedSlot({ letters: ['A', 'C', 'T'], word: 'ACT' })).toBe(true);
    });

    it('should reject a slot with no letters', () => {
      expect(isWellFormedSlot({ word: 'ACT' })).toBe(false);
    });

    it('should reject a slot whose letters are not a list', () => {
      expect(isWellFormedSlot({ letters: 'ACT', word: 'ACT' })).toBe(false);
    });

    it('should reject a slot with no word', () => {
      expect(isWellFormedSlot({ letters: ['A', 'C', 'T'] })).toBe(false);
    });

    it('should reject a slot with an empty word', () => {
      expect(isWellFormedSlot({ letters: ['A', 'C', 'T'], word: '' })).toBe(false);
    });

    it('should reject a slot whose word is not text', () => {
      expect(isWellFormedSlot({ letters: ['A', 'C', 'T'], word: 42 })).toBe(false);
    });

    it('should reject null and non-object slots', () => {
      expect(isWellFormedSlot(null)).toBe(false);
      expect(isWellFormedSlot(undefined)).toBe(false);
      expect(isWellFormedSlot('ACT')).toBe(false);
    });
  });

  describe('validateBoardName (issue #162)', () => {
    it('should accept a 4-12 letter name', () => {
      expect(validateBoardName('CAUTION')).toEqual({ cleanId: 'CAUTION' });
    });

    it('should upper-case and strip whitespace from a valid name', () => {
      expect(validateBoardName(' c a u t i o n ')).toEqual({ cleanId: 'CAUTION' });
    });

    it('should reject a name shorter than 4 letters', () => {
      expect(validateBoardName('CAT')).toEqual({
        error: 'Invalid board ID length. Must be between 4 and 12 characters.',
      });
    });

    it('should reject a name longer than 12 letters', () => {
      expect(validateBoardName('A'.repeat(13))).toEqual({
        error: 'Invalid board ID length. Must be between 4 and 12 characters.',
      });
    });

    it('should reject a name containing anything other than letters', () => {
      expect(validateBoardName('CAUT10N')).toEqual({
        error: 'Invalid board ID format. Only letters are allowed.',
      });
    });

    it('should reject a missing or non-string name', () => {
      expect(validateBoardName(undefined)).toEqual({ error: 'Board ID is required' });
      expect(validateBoardName('')).toEqual({ error: 'Board ID is required' });
      expect(validateBoardName(42)).toEqual({ error: 'Board ID is required' });
    });
  });

  describe('buildBoardInsert', () => {
    const slots = [{ letters: ['A'], word: 'A' }];

    it('leaves the name out when the capture had none', () => {
      expect(buildBoardInsert({ slots }, undefined, 'en')).toEqual({ slots, language_code: 'en' });
    });

    it('leaves out a channel or capture time it cannot use', () => {
      const body = { slots, twitch_channel: 'not a channel', created_at: 12345 };

      expect(buildBoardInsert(body, 'CAUTION', 'fr')).toEqual({ id: 'CAUTION', slots, language_code: 'fr' });
    });
  });

  describe('normalizeLanguageCode (issue #124)', () => {
    it('should accept the supported language codes', () => {
      expect(normalizeLanguageCode('en')).toBe('en');
      expect(normalizeLanguageCode('pt')).toBe('pt');
      expect(normalizeLanguageCode('fr')).toBe('fr');
    });

    it('should lowercase and trim the code', () => {
      expect(normalizeLanguageCode('EN')).toBe('en');
      expect(normalizeLanguageCode(' Fr ')).toBe('fr');
    });

    it('should return null for unsupported codes', () => {
      expect(normalizeLanguageCode('es')).toBeNull();
      expect(normalizeLanguageCode('english')).toBeNull();
      expect(normalizeLanguageCode('e')).toBeNull();
    });

    it('should return null for empty or non-string input', () => {
      expect(normalizeLanguageCode('')).toBeNull();
      expect(normalizeLanguageCode(null)).toBeNull();
      expect(normalizeLanguageCode(undefined)).toBeNull();
      expect(normalizeLanguageCode(2)).toBeNull();
    });
  });
});
