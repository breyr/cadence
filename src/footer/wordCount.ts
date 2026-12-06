const WORD_PATTERN = /[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu;

/**
 * Counts words in plain text, excluding punctuation-only tokens and keeping
 * contractions and hyphenated compounds as single words.
 */
export function countWords(text: string): number {
  const matches = text.match(WORD_PATTERN);
  return matches ? matches.length : 0;
}

/**
 * Formats a word count for display in the footer (e.g. "0 words", "1 word", "412 words").
 */
export function formatWordCount(count: number): string {
  return count === 1 ? '1 word' : `${count} words`;
}
