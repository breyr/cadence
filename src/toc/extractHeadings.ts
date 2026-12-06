import type { Node as ProseMirrorNode } from '@tiptap/pm/model';

/**
 * A single heading entry extracted from a ProseMirror document for the Table of Contents.
 */
export interface HeadingItem {
  /** Deterministic, disambiguated anchor slug (e.g. `intro`, `intro-2`). */
  id: string;
  /** Heading depth from H1 (`1`) through H6 (`6`). */
  level: 1 | 2 | 3 | 4 | 5 | 6;
  /** Plain text content of the heading, trimmed. Empty string for blank headings. */
  text: string;
  /** ProseMirror document position of the heading node. */
  pos: number;
}

type HeadingLevel = HeadingItem['level'];

function toHeadingLevel(value: unknown): HeadingLevel | null {
  if (value === 1 || value === 2 || value === 3 || value === 4 || value === 5 || value === 6) {
    return value;
  }
  return null;
}

/**
 * Converts heading text into a URL-safe, deterministic anchor slug.
 * Lowercases text, strips punctuation and symbols, collapses whitespace and hyphens
 * into single `-` separators, trims edge hyphens, and falls back to `'heading'`.
 */
export function slugifyHeading(text: string): string {
  const slug = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/[\s-]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return slug.length > 0 ? slug : 'heading';
}

/**
 * Walks a ProseMirror document and extracts all heading nodes (`H1`-`H6`) in document order
 * with deterministic, collision-free anchor IDs and node positions.
 */
export function extractHeadingsFromDoc(doc: ProseMirrorNode): HeadingItem[] {
  const headings: HeadingItem[] = [];
  const usedIds = new Set<string>();
  const slugCounts = new Map<string, number>();

  doc.descendants((node, pos) => {
    if (node.type.name !== 'heading') {
      return true;
    }

    const level = toHeadingLevel(node.attrs.level);
    if (level === null) {
      return false;
    }

    const text = node.textContent.trim();
    const baseSlug = slugifyHeading(text);

    let count = slugCounts.get(baseSlug) ?? 0;
    let candidate = count === 0 ? baseSlug : `${baseSlug}-${count + 1}`;
    while (usedIds.has(candidate)) {
      count += 1;
      candidate = `${baseSlug}-${count + 1}`;
    }

    slugCounts.set(baseSlug, count + 1);
    usedIds.add(candidate);

    headings.push({
      id: candidate,
      level,
      text,
      pos,
    });

    return false;
  });

  return headings;
}

/**
 * Returns the ID of the heading that owns `cursorPos` — the last heading whose
 * document position is less than or equal to `cursorPos` — or `null` if the cursor
 * precedes the first heading or the document has no headings.
 */
export function findActiveHeadingId(
  headings: readonly HeadingItem[],
  cursorPos: number,
): string | null {
  let activeId: string | null = null;

  for (const heading of headings) {
    if (heading.pos <= cursorPos) {
      activeId = heading.id;
    } else {
      break;
    }
  }

  return activeId;
}
