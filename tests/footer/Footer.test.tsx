import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Footer, type FooterBlockStyle, type FooterProps } from '../../src/footer/Footer';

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
  it('triggers ToC, open, and save callbacks and reflects tocOpen pressed state', async () => {
    const user = userEvent.setup();
    const { props, rerender } = renderFooter({ tocOpen: false });

    const tocButton = screen.getByRole('button', { name: 'Toggle table of contents' });
    const openButton = screen.getByRole('button', { name: 'Open file' });
    const saveButton = screen.getByRole('button', { name: 'Save file' });

    expect(tocButton).toHaveAttribute('aria-pressed', 'false');

    await user.click(tocButton);
    await user.click(openButton);
    await user.click(saveButton);

    expect(props.onToggleToc).toHaveBeenCalledTimes(1);
    expect(props.onOpenFile).toHaveBeenCalledTimes(1);
    expect(props.onSaveFile).toHaveBeenCalledTimes(1);

    rerender(<Footer {...props} tocOpen={true} />);
    expect(tocButton).toHaveAttribute('aria-pressed', 'true');
  });

  it.each<[FooterBlockStyle, string]>([
    ['paragraph', 'Body'],
    ['h1', 'H1'],
    ['h2', 'H2'],
    ['h3', 'H3'],
    ['h4', 'H4'],
    ['h5', 'H5'],
    ['h6', 'H6'],
  ])('shows %s label as %s on the text style trigger', (activeStyle, expectedLabel) => {
    renderFooter({ activeStyle });

    const trigger = screen.getByRole('button', { name: 'Text style' });
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveTextContent(expectedLabel);
  });

  it('opens style popover with 7 radio options, marks active style, and shows default shortcuts', async () => {
    const user = userEvent.setup();
    renderFooter({ activeStyle: 'h2' });

    const trigger = screen.getByRole('button', { name: 'Text style' });
    await user.click(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const menu = screen.getByRole('menu');
    const items = within(menu).getAllByRole('menuitemradio');
    expect(items).toHaveLength(7);

    expect(within(menu).getByRole('menuitemradio', { name: /Body/ })).toHaveTextContent('Mod+0');
    expect(within(menu).getByRole('menuitemradio', { name: /Heading 1/ })).toHaveTextContent('Mod+1');
    expect(within(menu).getByRole('menuitemradio', { name: /Heading 6/ })).toHaveTextContent('Mod+6');

    const h2Item = within(menu).getByRole('menuitemradio', { name: /Heading 2/ });
    expect(h2Item).toHaveAttribute('aria-checked', 'true');
    expect(within(menu).getByRole('menuitemradio', { name: /Body/ })).toHaveAttribute('aria-checked', 'false');
  });

  it('displays custom shortcutHints overrides while keeping defaults for unspecified styles', async () => {
    const user = userEvent.setup();
    renderFooter({
      shortcutHints: {
        h1: 'Ctrl+Alt+1',
        paragraph: 'Ctrl+Alt+0',
      },
    });

    await user.click(screen.getByRole('button', { name: 'Text style' }));
    const menu = screen.getByRole('menu');

    expect(within(menu).getByRole('menuitemradio', { name: /Body/ })).toHaveTextContent('Ctrl+Alt+0');
    expect(within(menu).getByRole('menuitemradio', { name: /Heading 1/ })).toHaveTextContent('Ctrl+Alt+1');
    expect(within(menu).getByRole('menuitemradio', { name: /Heading 2/ })).toHaveTextContent('Mod+2');
  });

  it('selects a style option and closes the menu', async () => {
    const user = userEvent.setup();
    const { props } = renderFooter({ activeStyle: 'paragraph' });

    const trigger = screen.getByRole('button', { name: 'Text style' });
    await user.click(trigger);
    await user.click(screen.getByRole('menuitemradio', { name: /Heading 3/ }));

    expect(props.onSelectStyle).toHaveBeenCalledWith('h3');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes the style menu on Escape', async () => {
    const user = userEvent.setup();
    renderFooter();

    const trigger = screen.getByRole('button', { name: 'Text style' });
    await user.click(trigger);
    expect(screen.getByRole('menu')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes the style menu when clicking outside', async () => {
    const user = userEvent.setup();
    render(
      <div>
        <button type="button">Outside target</button>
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

    await user.click(screen.getByRole('button', { name: 'Text style' }));
    expect(screen.getByRole('menu')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Outside target' }));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('displays Unsaved when untitled and dirty, Untitled when clean, filename when saved, and formatted word count', () => {
    const { props, rerender } = renderFooter({
      fileName: null,
      isDirty: true,
      wordCount: 1,
    });

    expect(screen.queryByText('Untitled')).not.toBeInTheDocument();
    expect(screen.getByText('Unsaved')).toBeInTheDocument();
    expect(screen.getByText('1 Word')).toBeInTheDocument();

    rerender(<Footer {...props} fileName={null} isDirty={false} wordCount={0} />);
    expect(screen.getByText('Untitled')).toBeInTheDocument();
    expect(screen.queryByText('Unsaved')).not.toBeInTheDocument();
    expect(screen.getByText('0 Words')).toBeInTheDocument();

    rerender(<Footer {...props} fileName="essay.md" isDirty={false} wordCount={412} />);

    expect(screen.getByText('essay.md')).toBeInTheDocument();
    expect(screen.queryByText('Unsaved')).not.toBeInTheDocument();
    expect(screen.getByText('412 Words')).toBeInTheDocument();
  });

  it('renders transient statusMessage in a status region only when present', () => {
    const { props, rerender } = renderFooter({ statusMessage: null });

    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    rerender(<Footer {...props} statusMessage="Config reloaded" />);
    expect(screen.getByRole('status')).toHaveTextContent('Config reloaded');
  });

  it('allows selecting a writing font from the Text style menu', async () => {
    const user = userEvent.setup();
    const onSelectFont = vi.fn();
    renderFooter({
      activeFont: "Inter, system-ui, sans-serif",
      onSelectFont,
    });

    await user.click(screen.getByRole('button', { name: 'Text style' }));

    const fontGroup = screen.getByRole('group', { name: /font/i });
    const sansBtn = within(fontGroup).getByRole('button', { name: 'Sans' });
    const serifBtn = within(fontGroup).getByRole('button', { name: 'Serif' });

    expect(sansBtn).toHaveAttribute('aria-pressed', 'true');
    expect(serifBtn).toHaveAttribute('aria-pressed', 'false');

    await user.click(serifBtn);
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
    expect(infoBtn).toHaveAttribute('aria-expanded', 'false');

    await user.click(infoBtn);
    expect(infoBtn).toHaveAttribute('aria-expanded', 'true');

    const dialog = screen.getByRole('dialog', { name: /keyboard shortcuts/i });
    expect(within(dialog).getByText('Heading 1')).toBeInTheDocument();
    expect(within(dialog).getByText('Ctrl+1')).toBeInTheDocument();
    expect(within(dialog).getByText('Toggle ToC')).toBeInTheDocument();
    expect(within(dialog).getByText('Ctrl+\\')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: /keyboard shortcuts/i })).not.toBeInTheDocument();
    expect(infoBtn).toHaveAttribute('aria-expanded', 'false');
  });
});
