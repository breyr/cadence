import { Editor } from '@tiptap/react';
import { describe, expect, it } from 'vitest';
import { createBaseExtensions } from '../../src/editor/extensions';
import { markdownToJson } from '../../src/editor/markdownCodec';
import {
  extractHeadingsFromDoc,
  findActiveHeadingId,
  slugifyHeading,
} from '../../src/toc/extractHeadings';

function docFromMarkdown(markdown: string) {
  const editor = new Editor({
    extensions: createBaseExtensions(),
    content: markdownToJson(markdown),
  });
  const doc = editor.state.doc;
  editor.destroy();
  return doc;
}

describe('extractHeadings', () => {
  it('slugifies headings and falls back to "heading" when empty or punctuation-only', () => {
    expect(slugifyHeading('Hello, World! (2026)')).toBe('hello-world-2026');
    expect(slugifyHeading('   ---  ??? ')).toBe('heading');
    expect(slugifyHeading('')).toBe('heading');
  });

  it('extracts H1-H6 headings in document order with disambiguated duplicate IDs', () => {
    const doc = docFromMarkdown('# Intro\n\nBody\n\n## Intro\n\n### Intro');
    const headings = extractHeadingsFromDoc(doc);

    expect(headings.map((h) => ({ id: h.id, level: h.level, text: h.text }))).toEqual([
      { id: 'intro', level: 1, text: 'Intro' },
      { id: 'intro-2', level: 2, text: 'Intro' },
      { id: 'intro-3', level: 3, text: 'Intro' },
    ]);
    expect(headings[0].pos).toBeLessThan(headings[1].pos);
    expect(headings[1].pos).toBeLessThan(headings[2].pos);
  });

  it('returns an empty list when the document has no headings', () => {
    expect(extractHeadingsFromDoc(docFromMarkdown('Just a paragraph.'))).toEqual([]);
  });

  it('finds the active heading owning the cursor position', () => {
    const headings = [
      { id: 'one', level: 1 as const, text: 'One', pos: 10 },
      { id: 'two', level: 2 as const, text: 'Two', pos: 30 },
    ];

    expect(findActiveHeadingId([], 15)).toBeNull();
    expect(findActiveHeadingId(headings, 5)).toBeNull();
    expect(findActiveHeadingId(headings, 10)).toBe('one');
    expect(findActiveHeadingId(headings, 25)).toBe('one');
    expect(findActiveHeadingId(headings, 45)).toBe('two');
  });
});
