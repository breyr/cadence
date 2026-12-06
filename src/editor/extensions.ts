import Link from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import TaskItem from '@tiptap/extension-task-item';
import TaskList from '@tiptap/extension-task-list';
import type { AnyExtension } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';

/**
 * Configuration options for the base TipTap extension set used by Cadence.
 */
export interface BaseExtensionsOptions {
  /** Placeholder text displayed when the document is empty. */
  placeholder?: string;
}

/**
 * Builds the canonical TipTap extension list for core prose Markdown editing.
 * Shared by `CadenceEditor` and headless editor tests/commands.
 */
export function createBaseExtensions(options: BaseExtensionsOptions = {}): AnyExtension[] {
  return [
    StarterKit.configure({
      heading: {
        levels: [1, 2, 3, 4, 5, 6],
      },
    }),
    TaskList,
    TaskItem.configure({
      nested: true,
    }),
    Link.configure({
      openOnClick: false,
      autolink: true,
    }),
    Placeholder.configure({
      placeholder: options.placeholder ?? 'Start writing...',
    }),
  ];
}
