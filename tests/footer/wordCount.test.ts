import { describe, expect, it } from 'vitest';
import { countWords, formatWordCount } from '../../src/footer/wordCount';

describe('wordCount', () => {
  it('returns 0 for empty, whitespace-only, or punctuation-only input', () => {
    expect(countWords('')).toBe(0);
    expect(countWords(' \n\t  ')).toBe(0);
    expect(countWords('--- ... ( ) ! ?')).toBe(0);
  });

  it('counts words across whitespace, contractions, hyphens, and unicode', () => {
    expect(countWords("one   two\n\ndon't well-known 'café'")).toBe(5);
  });

  it('formats singular and plural word counts', () => {
    expect(formatWordCount(0)).toBe('0 Words');
    expect(formatWordCount(1)).toBe('1 Word');
    expect(formatWordCount(412)).toBe('412 Words');
  });
});
