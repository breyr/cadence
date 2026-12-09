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

describe('closing with unsaved work', () => {
  const unsavedDraft = {
    file_path: null,
    content: 'Words not yet saved',
    updated_at: 1700000000,
  };

  async function renderUnsavedDraft() {
    const fake = createFakeBridge({ recovery: unsavedDraft });
    render(<App bridge={fake.bridge} />);
    await screen.findByText('Unsaved');
    return fake;
  }

  function requestClose(fake: ReturnType<typeof createFakeBridge>) {
    let closing!: Promise<boolean>;
    act(() => {
      closing = fake.requestClose();
    });
    return closing;
  }

  it('keeps the window open and the recovery snapshot when the prompt is cancelled', async () => {
    const user = userEvent.setup();
    const fake = await renderUnsavedDraft();

    const closing = requestClose(fake);
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));

    expect(await closing).toBe(false);
    expect(fake.recovery).toEqual(unsavedDraft);
  });

  it('closes and drops the recovery snapshot when the changes are discarded', async () => {
    const user = userEvent.setup();
    const fake = await renderUnsavedDraft();

    const closing = requestClose(fake);
    await user.click(await screen.findByRole('button', { name: 'Discard' }));

    expect(await closing).toBe(true);
    expect(fake.recovery).toBeNull();
  });

  it('closes a saved document without prompting', async () => {
    const fake = createFakeBridge({
      initialFile: '/notes/a.md',
      files: { '/notes/a.md': 'Saved' },
    });
    render(<App bridge={fake.bridge} />);
    await screen.findByText('a.md');

    expect(await requestClose(fake)).toBe(true);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
});

describe('files opened by the operating system', () => {
  const files = { '/notes/from-finder.md': '# From Finder' };

  it('opens a file requested while the app is running', async () => {
    const fake = createFakeBridge({ files });
    render(<App bridge={fake.bridge} />);
    await screen.findByText('Untitled');

    act(() => fake.emitFileOpenRequested('/notes/from-finder.md'));

    expect(await screen.findByText('from-finder.md')).toBeInTheDocument();
  });

  it('opens a file that was requested before the app started listening', async () => {
    const fake = createFakeBridge({ files });
    fake.pendingOpen = '/notes/from-finder.md';

    render(<App bridge={fake.bridge} />);

    expect(await screen.findByText('from-finder.md')).toBeInTheDocument();
  });

  it('asks before replacing unsaved work, and keeps it when cancelled', async () => {
    const user = userEvent.setup();
    const fake = createFakeBridge({
      files,
      recovery: { file_path: null, content: 'Words not yet saved', updated_at: 1700000000 },
    });
    render(<App bridge={fake.bridge} />);
    await screen.findByText('Unsaved');

    act(() => fake.emitFileOpenRequested('/notes/from-finder.md'));
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));

    expect(screen.getByText('Words not yet saved')).toBeInTheDocument();
    expect(screen.queryByText('from-finder.md')).not.toBeInTheDocument();
  });
});

describe('launching with a file after a crash', () => {
  const files = { '/notes/other.md': 'Other file', '/notes/draft.md': 'Saved version' };
  const draft = {
    file_path: '/notes/draft.md',
    content: 'Words not yet saved',
    updated_at: 1700000000,
  };

  it('shows the recovered draft and keeps it when opening the other file is cancelled', async () => {
    const user = userEvent.setup();
    const fake = createFakeBridge({ files, recovery: draft, initialFile: '/notes/other.md' });
    render(<App bridge={fake.bridge} />);

    await user.click(await screen.findByRole('button', { name: 'Cancel' }));

    expect(screen.getByText('Words not yet saved')).toBeInTheDocument();
    expect(screen.getByText('Unsaved')).toBeInTheDocument();
    expect(fake.recovery).toEqual(draft);
  });

  it('opens the requested file once the recovered draft is discarded', async () => {
    const user = userEvent.setup();
    const fake = createFakeBridge({ files, recovery: draft, initialFile: '/notes/other.md' });
    render(<App bridge={fake.bridge} />);

    await user.click(await screen.findByRole('button', { name: 'Discard' }));

    expect(await screen.findByText('other.md')).toBeInTheDocument();
    expect(fake.recovery).toBeNull();
  });

  it('restores the draft without prompting when the requested file is the drafted one', async () => {
    const fake = createFakeBridge({ files, recovery: draft, initialFile: '/notes/draft.md' });

    render(<App bridge={fake.bridge} />);

    expect(await screen.findByText('Words not yet saved')).toBeInTheDocument();
    expect(screen.getByText('Unsaved')).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('still opens later files after a close request replaces the startup prompt', async () => {
    const user = userEvent.setup();
    const fake = createFakeBridge({ files, recovery: draft, initialFile: '/notes/other.md' });
    render(<App bridge={fake.bridge} />);
    await screen.findByRole('alertdialog');

    act(() => {
      void fake.requestClose();
    });
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    act(() => fake.emitFileOpenRequested('/notes/other.md'));
    await user.click(await screen.findByRole('button', { name: 'Discard' }));

    expect(await screen.findByText('other.md')).toBeInTheDocument();
  });
});

describe('showing the window at launch', () => {
  const files = { '/notes/a.md': 'Document body', '/notes/draft.md': 'Saved version' };

  it('waits until the startup document is on screen', async () => {
    const fake = createFakeBridge({ files, initialFile: '/notes/a.md' });

    render(<App bridge={fake.bridge} />);

    await waitFor(() => expect(fake.textWhenShown).toContain('Document body'));
  });

  it('shows the window when startup is waiting on the unsaved-draft prompt', async () => {
    const fake = createFakeBridge({
      files,
      initialFile: '/notes/a.md',
      recovery: { file_path: '/notes/draft.md', content: 'Draft words', updated_at: 1700000000 },
    });

    render(<App bridge={fake.bridge} />);

    await waitFor(() => expect(fake.textWhenShown).toContain('Discard them?'));
  });
});
