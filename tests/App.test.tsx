import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';
import { DEFAULT_APP_CONFIG } from '../src/config/types';
import { createFakeBridge } from './testUtils/fakeBridge';

describe('App integration', () => {
  it('loads the initial CLI file, renders its headings in the ToC, and shows filename + word count in the footer', async () => {
    const fake = createFakeBridge({
      initialFile: '/notes/journal.md',
      files: {
        '/notes/journal.md': '# Morning Notes\n\nHello world from Cadence\n\n## Next Steps\n\nWrite daily',
      },
      uiState: { toc_open: true, recent_files: [] },
    });

    render(<App bridge={fake.bridge} />);

    expect(await screen.findByText('journal.md')).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: /table of contents/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Morning Notes' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next Steps' })).toBeInTheDocument();
    expect(screen.getByText('10 Words')).toBeInTheDocument();
    expect(screen.queryByText('Unsaved')).not.toBeInTheDocument();
  });

  it('restores a crash recovery snapshot on startup and marks the document Unsaved', async () => {
    const fake = createFakeBridge({
      files: { '/notes/draft.md': 'Saved version' },
      recovery: {
        file_path: '/notes/draft.md',
        content: '# Recovered Draft\n\nUnsaved edits preserved',
        updated_at: 1700000000,
      },
      uiState: { toc_open: true },
    });

    render(<App bridge={fake.bridge} />);

    expect(await screen.findByText('draft.md')).toBeInTheDocument();
    expect(screen.getByText('Unsaved')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Recovered Draft' })).toBeInTheDocument();
  });

  it('toggles the Table of Contents via the footer button and persists UI state', async () => {
    const user = userEvent.setup();
    const fake = createFakeBridge({
      uiState: { toc_open: false, recent_files: [] },
    });

    render(<App bridge={fake.bridge} />);
    await screen.findByText('Untitled');

    expect(screen.queryByRole('complementary', { name: /table of contents/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /toggle table of contents/i }));

    expect(screen.getByRole('complementary', { name: /table of contents/i })).toBeInTheDocument();
    await waitFor(() => {
      expect(fake.uiState.toc_open).toBe(true);
    });
  });

  it('saves via footer Save button using Save As dialog when untitled and clears Unsaved + recovery', async () => {
    const user = userEvent.setup();
    const fake = createFakeBridge({
      recovery: {
        file_path: null,
        content: '# Draft Idea\n\nBody text here',
        updated_at: 1700000000,
      },
    });
    fake.nextSaveDialogPath = '/notes/saved-idea.md';

    render(<App bridge={fake.bridge} />);
    expect(await screen.findByText('Unsaved')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /save file/i }));

    expect(await screen.findByText('saved-idea.md')).toBeInTheDocument();
    expect(screen.queryByText('Unsaved')).not.toBeInTheDocument();
    expect(fake.files.get('/notes/saved-idea.md')).toContain('# Draft Idea');
    expect(fake.recovery).toBeNull();
  });

  it('opens a recent file through the Mod+P quick-open palette', async () => {
    const user = userEvent.setup();
    const fake = createFakeBridge({
      files: {
        '/notes/one.md': '# File One',
        '/notes/two.md': '# File Two',
      },
      uiState: {
        toc_open: true,
        recent_files: ['/notes/one.md', '/notes/two.md'],
      },
    });

    render(<App bridge={fake.bridge} />);
    expect(await screen.findByText('one.md')).toBeInTheDocument();

    await user.keyboard('{Control>}p{/Control}');
    const filterInput = await screen.findByRole('textbox', { name: /filter recent files/i });
    await user.type(filterInput, 'two{Enter}');

    expect(await screen.findByText('two.md')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'File Two' })).toBeInTheDocument();
  });

  it('applies live config updates, surfaces TOML parse errors in footer, and injects live theme.css', async () => {
    const fake = createFakeBridge({
      userCss: ':root { --cadence-accent: #ff00aa; }',
    });

    render(<App bridge={fake.bridge} />);
    await screen.findByText('Untitled');

    const styleTag = document.getElementById('cadence-user-theme');
    expect(styleTag?.textContent).toContain('--cadence-accent: #ff00aa');

    act(() => {
      fake.emitConfigChanged({
        config: {
          ...DEFAULT_APP_CONFIG,
          typography: { ...DEFAULT_APP_CONFIG.typography, column_width_px: 800 },
        },
        error: 'invalid TOML near line 4',
      });
    });

    expect(document.documentElement.style.getPropertyValue('--cadence-column-width')).toBe('800px');
    expect(screen.getByRole('status')).toHaveTextContent(/invalid TOML near line 4/i);

    act(() => {
      fake.emitUserCssChanged('body { letter-spacing: 0.01em; }');
    });

    expect(document.getElementById('cadence-user-theme')?.textContent).toContain('letter-spacing: 0.01em');
  });

  it('applies the current Omarchy theme on load and live-updates when Omarchy theme changes', async () => {
    const fake = createFakeBridge({
      omarchyTheme: {
        mode: 'dark',
        background: '#1a1b26',
        dark_background: '#13141c',
        lighter_background: '#24283b',
        foreground: '#a9b1d6',
        bright_foreground: '#c0caf5',
        dark_foreground: '#565f89',
        muted: '#414868',
        accent: '#7aa2f7',
        selection: '#292e42',
      },
    });

    render(<App bridge={fake.bridge} />);
    await screen.findByText('Untitled');

    expect(document.documentElement.style.getPropertyValue('--cadence-bg')).toBe('#1a1b26');
    expect(document.documentElement.style.getPropertyValue('--cadence-fg')).toBe('#c0caf5');
    expect(document.documentElement.style.getPropertyValue('--cadence-accent')).toBe('#7aa2f7');

    act(() => {
      fake.emitOmarchyThemeChanged({
        mode: 'light',
        background: '#f5f2eb',
        dark_background: '#ebe6da',
        lighter_background: '#ffffff',
        foreground: '#2b2a27',
        bright_foreground: '#1c1b18',
        dark_foreground: '#7c786e',
        muted: '#c8c3b8',
        accent: '#b45309',
        selection: '#e5dec9',
      });
    });

    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(document.documentElement.style.getPropertyValue('--cadence-bg')).toBe('#f5f2eb');
    expect(document.documentElement.style.getPropertyValue('--cadence-fg')).toBe('#1c1b18');
    expect(document.documentElement.style.getPropertyValue('--cadence-accent')).toBe('#b45309');
  });

  it('prompts in-app before discarding unsaved edits when clicking the Folder icon, then opens the selected file', async () => {
    const user = userEvent.setup();
    const fake = createFakeBridge({
      files: { '/notes/other.md': '# Opened File' },
      recovery: {
        file_path: null,
        content: 'Unsaved scratchpad',
        updated_at: 1700000000,
      },
      uiState: { toc_open: true },
    });
    fake.nextOpenDialogPath = '/notes/other.md';

    render(<App bridge={fake.bridge} />);
    expect(await screen.findByText('Unsaved')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /open file/i }));

    expect(screen.getByRole('alertdialog', { name: /unsaved changes/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /discard/i }));

    expect(await screen.findByText('other.md')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Opened File' })).toBeInTheDocument();
  });
});
