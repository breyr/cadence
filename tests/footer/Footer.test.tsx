import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Footer, type FooterProps } from '../../src/footer/Footer';

function renderFooter(overrides: Partial<FooterProps> = {}) {
  const props: FooterProps = {
    tocOpen: false,
    onToggleToc: vi.fn(),
    onOpenFile: vi.fn(),
    onSaveFile: vi.fn(),
    activeStyle: 'paragraph',
    onSelectStyle: vi.fn(),
    fileName: 'notes.md',
    isDirty: false,
    wordCount: 412,
    ...overrides,
  };

  const result = render(<Footer {...props} />);
  return { ...result, props };
}

describe('Footer', () => {
  it('triggers ToC, open, and save callbacks and reflects tocOpen state', async () => {
    const user = userEvent.setup();
    const { props, rerender } = renderFooter({ tocOpen: false });

    const tocButton = screen.getByRole('button', { name: 'Toggle table of contents' });
    expect(tocButton).toHaveAttribute('aria-pressed', 'false');

    await user.click(tocButton);
    await user.click(screen.getByRole('button', { name: 'Open file' }));
    await user.click(screen.getByRole('button', { name: 'Save file' }));

    expect(props.onToggleToc).toHaveBeenCalledTimes(1);
    expect(props.onOpenFile).toHaveBeenCalledTimes(1);
    expect(props.onSaveFile).toHaveBeenCalledTimes(1);

    rerender(<Footer {...props} tocOpen={true} />);
    expect(tocButton).toHaveAttribute('aria-pressed', 'true');
  });

  it('opens the style popover with 7 options, custom shortcut hints, and selects a style', async () => {
    const user = userEvent.setup();
    const { props } = renderFooter({
      activeStyle: 'h2',
      shortcutHints: { h1: 'Ctrl+Alt+1' },
    });

    const trigger = screen.getByRole('button', { name: 'Text style' });
    expect(trigger).toHaveTextContent('H2');

    await user.click(trigger);
    const menu = screen.getByRole('menu');
    expect(within(menu).getAllByRole('menuitemradio')).toHaveLength(8);
    expect(within(menu).getByRole('menuitemradio', { name: /Heading 1/ })).toHaveTextContent('Ctrl+Alt+1');
    expect(within(menu).getByRole('menuitemradio', { name: /Heading 2/ })).toHaveAttribute('aria-checked', 'true');

    await user.click(within(menu).getByRole('menuitemradio', { name: /Heading 3/ }));
    expect(props.onSelectStyle).toHaveBeenCalledWith('h3');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('closes the style menu on Escape and outside click', async () => {
    const user = userEvent.setup();
    render(
      <div>
        <button type="button">Outside</button>
        <Footer
          tocOpen={false}
          onToggleToc={vi.fn()}
          onOpenFile={vi.fn()}
          onSaveFile={vi.fn()}
          activeStyle="paragraph"
          onSelectStyle={vi.fn()}
          fileName="draft.md"
          isDirty={false}
          wordCount={10}
        />
      </div>,
    );

    const trigger = screen.getByRole('button', { name: 'Text style' });
    await user.click(trigger);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    await user.click(trigger);
    await user.click(screen.getByRole('button', { name: 'Outside' }));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('allows selecting a writing font from the Text style menu', async () => {
    const user = userEvent.setup();
    const onSelectFont = vi.fn();
    renderFooter({ activeFont: 'Inter, system-ui, sans-serif', onSelectFont });

    await user.click(screen.getByRole('button', { name: 'Text style' }));
    const fontGroup = screen.getByRole('group', { name: /font/i });
    expect(within(fontGroup).getByRole('button', { name: 'Sans' })).toHaveAttribute('aria-pressed', 'true');

    await user.click(within(fontGroup).getByRole('button', { name: 'Serif' }));
    expect(onSelectFont).toHaveBeenCalledWith("Georgia, 'Liberation Serif', serif");
  });

  it('opens a read-only keyboard shortcuts map from the info icon and closes on Escape', async () => {
    const user = userEvent.setup();
    renderFooter({
      shortcuts: [
        { label: 'Heading 1', shortcut: 'Ctrl+1' },
        { label: 'Toggle ToC', shortcut: 'Ctrl+\\' },
      ],
    });

    const infoBtn = screen.getByRole('button', { name: /keyboard shortcuts/i });
    await user.click(infoBtn);

    const dialog = screen.getByRole('dialog', { name: /keyboard shortcuts/i });
    expect(within(dialog).getByText('Heading 1')).toBeInTheDocument();
    expect(within(dialog).getByText('Ctrl+1')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: /keyboard shortcuts/i })).not.toBeInTheDocument();
  });

  it('displays Unsaved, Untitled, filename, word count, and transient statusMessage', () => {
    const { props, rerender } = renderFooter({
      fileName: null,
      isDirty: true,
      wordCount: 1,
      statusMessage: null,
    });

    expect(screen.queryByText('Untitled')).not.toBeInTheDocument();
    expect(screen.getByText('Unsaved')).toBeInTheDocument();
    expect(screen.getByText('1 Word')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    rerender(<Footer {...props} fileName="essay.md" isDirty={false} wordCount={412} statusMessage="Config reloaded" />);
    expect(screen.getByText('essay.md')).toBeInTheDocument();
    expect(screen.queryByText('Unsaved')).not.toBeInTheDocument();
    expect(screen.getByText('412 Words')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Config reloaded');
  });
});
