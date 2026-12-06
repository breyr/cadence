import { getSchema } from '@tiptap/core';
import { describe, expect, it } from 'vitest';
import { createBaseExtensions } from '../../src/editor/extensions';
import { markdownToJson } from '../../src/editor/markdownCodec';
import {
  extractHeadingsFromDoc,
  findActiveHeadingId,
  slugifyHeading,
  type HeadingItem,
} from '../../src/toc/extractHeadings';

const schema = getSchema(createBaseExtensions());

function docFromMarkdown(markdown: string) {
  return schema.nodeFromJSON(markdownToJson(markdown));
}

describe('slugifyHeading', () => {
  it.each([
    ['Getting Started', 'getting-started'],
    ['Hello, World! (2026)', 'hello-world-2026'],
    ['  --  Foo   Bar --  ', 'foo-bar'],
    ['Section 1 — Overview & Summary', 'section-1-overview-summary'],
    ['a---b   c', 'a-b-c'],
    ['Café Résumé', 'café-résumé'],
  ])('normalizes "%s" to "%s"', (input, expected) => {
    expect(slugifyHeading(input)).toBe(expected);
  });

  it.each(['', '   ', '!!!', '---', '... ???'])('falls back to "heading" for "%s"', (input) => {
    expect(slugifyHeading(input)).toBe('heading');
  });
});

describe('extractHeadingsFromDoc', () => {
  it('returns an empty list when the document has no headings', () => {
    const doc = docFromMarkdown('Just a paragraph.\n\n- A list item\n\n```\n# Not a heading\n```');

    expect(extractHeadingsFromDoc(doc)).toEqual([]);
  });

  it('extracts H1-H6 headings in document order with accurate levels, text, ids, and positions', () => {
    const doc = docFromMarkdown(
      [
        '# Title',
        '',
        'Intro paragraph.',
        '',
        '## Section A',
        '',
        '### Subsection',
        '',
        '#### Level 4',
        '',
        '##### Level 5',
        '',
        '###### Level 6',
      ].join('\n'),
    );

    const headings = extractHeadingsFromDoc(doc);

    expect(headings).toHaveLength(6);
    expect(headings.map(({ id, level, text }) => ({ id, level, text }))).toEqual([
      { id: 'title', level: 1, text: 'Title' },
      { id: 'section-a', level: 2, text: 'Section A' },
      { id: 'subsection', level: 3, text: 'Subsection' },
      { id: 'level-4', level: 4, text: 'Level 4' },
      { id: 'level-5', level: 5, text: 'Level 5' },
      { id: 'level-6', level: 6, text: 'Level 6' },
    ]);

    for (const heading of headings) {
      const nodeAtPos = doc.nodeAt(heading.pos);
      expect(nodeAtPos?.type.name).toBe('heading');
      expect(nodeAtPos?.attrs.level).toBe(heading.level);
      expect(nodeAtPos?.textContent).toBe(heading.text);
    }
  });

  it('disambiguates duplicate heading slugs deterministically without collisions', () => {
    const doc = docFromMarkdown(
      ['# Intro', '', '## Intro', '', '### Intro', '', '## Intro 2'].join('\n'),
    );

    const headings = extractHeadingsFromDoc(doc);

    expect(headings.map((h) => h.id)).toEqual(['intro', 'intro-2', 'intro-3', 'intro-2-2']);
  });

  it('preserves empty headings with empty text and disambiguated fallback ids', () => {
    const doc = schema.nodeFromJSON({
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 1 } },
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: '   ' }] },
      ],
    });

    const headings = extractHeadingsFromDoc(doc);

    expect(headings.map(({ id, level, text }) => ({ id, level, text }))).toEqual([
      { id: 'heading', level: 1, text: '' },
      { id: 'heading-2', level: 2, text: '' },
    ]);
  });

  it('extracts headings nested inside blockquotes', () => {
    const doc = docFromMarkdown('> ## Quoted Heading\n\nBody text');

    const headings = extractHeadingsFromDoc(doc);

    expect(headings).toHaveLength(1);
    expect(headings[0]).toMatchObject({
      id: 'quoted-heading',
      level: 2,
      text: 'Quoted Heading',
    });
    expect(doc.nodeAt(headings[0].pos)?.type.name).toBe('heading');
  });
});

describe('findActiveHeadingId', () => {
  const headings: HeadingItem[] = [
    { id: 'intro', level: 1, text: 'Intro', pos: 10 },
    { id: 'details', level: 2, text: 'Details', pos: 35 },
    { id: 'summary', level: 2, text: 'Summary', pos: 80 },
  ];

  it('returns null when there are no headings', () => {
    expect(findActiveHeadingId([], 20)).toBeNull();
  });

  it('returns null when cursorPos is before the first heading', () => {
    expect(findActiveHeadingId(headings, 0)).toBeNull();
    expect(findActiveHeadingId(headings, 9)).toBeNull();
  });

  it('returns the heading whose pos matches cursorPos exactly', () => {
    expect(findActiveHeadingId(headings, 10)).toBe('intro');
    expect(findActiveHeadingId(headings, 35)).toBe('details');
    expect(findActiveHeadingId(headings, 80)).toBe('summary');
  });

  it('returns the last heading whose pos is less than or equal to cursorPos', () => {
    expect(findActiveHeadingId(headings, 34)).toBe('intro');
    expect(findActiveHeadingId(headings, 60)).toBe('details');
    expect(findActiveHeadingId(headings, 250)).toBe('summary');
  });
});
