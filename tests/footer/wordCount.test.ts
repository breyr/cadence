import { describe, expect, it } from 'vitest';
import { countWords, formatWordCount } from '../../src/footer/wordCount';

describe('countWords', () => {
  it.each([
    ['empty string', ''],
    ['spaces only', '     '],
    ['mixed whitespace and newlines', ' \n\t\r\n  '],
  ])('returns 0 for %s', (_label, input) => {
    expect(countWords(input)).toBe(0);
  });

  it('counts words separated by spaces, tabs, and newlines', () => {
    expect(countWords('one   two\n\nthree\tfour')).toBe(4);
  });

  it('excludes punctuation-only tokens', () => {
    expect(countWords('--- ... ( ) ! ?')).toBe(0);
    expect(countWords('hello — world -- again!')).toBe(3);
  });

  it('counts contractions and hyphenated compounds as single words', () => {
    expect(countWords("don't stop well-known state-of-the-art don’t")).toBe(5);
  });

  it('strips surrounding punctuation and counts unicode letters and numbers', () => {
    expect(countWords("'café' (résumé) -2026-")).toBe(3);
  });
});

describe('formatWordCount', () => {
  it.each([
    [0, '0 words'],
    [1, '1 word'],
    [2, '2 words'],
    [412, '412 words'],
  ])('formats %i as "%s"', (count, expected) => {
    expect(formatWordCount(count)).toBe(expected);
  });
});
