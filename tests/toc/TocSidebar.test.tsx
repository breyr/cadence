import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { HeadingItem } from '../../src/toc/extractHeadings';
import { TocSidebar } from '../../src/toc/TocSidebar';

const sampleHeadings: HeadingItem[] = [
  { id: 'overview', level: 1, text: 'Overview', pos: 0 },
  { id: 'architecture', level: 2, text: 'Architecture', pos: 24 },
  { id: 'details', level: 3, text: 'Details', pos: 52 },
];

describe('TocSidebar', () => {
  it('renders nothing when isOpen is false', () => {
    render(
      <TocSidebar
        isOpen={false}
        headings={sampleHeadings}
        activeHeadingId="overview"
        onSelectHeading={vi.fn()}
      />,
    );

    expect(screen.queryByRole('complementary', { name: 'Table of Contents' })).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('renders an accessible sidebar with heading buttons carrying data-level attributes', () => {
    render(
      <TocSidebar
        isOpen={true}
        headings={sampleHeadings}
        activeHeadingId="architecture"
        onSelectHeading={vi.fn()}
      />,
    );

    expect(screen.getByRole('complementary', { name: 'Table of Contents' })).toBeInTheDocument();
    expect(screen.getByRole('navigation')).toBeInTheDocument();

    const overviewBtn = screen.getByRole('button', { name: 'Overview' });
    const archBtn = screen.getByRole('button', { name: 'Architecture' });
    const detailsBtn = screen.getByRole('button', { name: 'Details' });

    expect(overviewBtn).toHaveAttribute('data-level', '1');
    expect(archBtn).toHaveAttribute('data-level', '2');
    expect(detailsBtn).toHaveAttribute('data-level', '3');
  });

  it('marks only the active heading with aria-current="location"', () => {
    render(
      <TocSidebar
        isOpen={true}
        headings={sampleHeadings}
        activeHeadingId="architecture"
        onSelectHeading={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: 'Architecture' })).toHaveAttribute(
      'aria-current',
      'location',
    );
    expect(screen.getByRole('button', { name: 'Overview' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('button', { name: 'Details' })).not.toHaveAttribute('aria-current');
  });

  it('displays "Untitled heading" for headings with empty text', () => {
    const headings: HeadingItem[] = [{ id: 'heading', level: 2, text: '', pos: 0 }];

    render(
      <TocSidebar
        isOpen={true}
        headings={headings}
        activeHeadingId={null}
        onSelectHeading={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: 'Untitled heading' })).toBeInTheDocument();
  });

  it('renders an empty outline with no placeholder text when there are no headings', () => {
    render(
      <TocSidebar
        isOpen={true}
        headings={[]}
        activeHeadingId={null}
        onSelectHeading={vi.fn()}
      />,
    );

    expect(screen.getByRole('complementary', { name: 'Table of Contents' })).toBeInTheDocument();
    expect(screen.queryByText(/no headings/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('calls onSelectHeading with the clicked heading item', async () => {
    const user = userEvent.setup();
    const onSelectHeading = vi.fn<(heading: HeadingItem) => void>();

    render(
      <TocSidebar
        isOpen={true}
        headings={sampleHeadings}
        activeHeadingId="overview"
        onSelectHeading={onSelectHeading}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Details' }));

    expect(onSelectHeading).toHaveBeenCalledTimes(1);
    expect(onSelectHeading).toHaveBeenCalledWith(sampleHeadings[2]);
  });

  it('dims while typing when dimWhileTyping is enabled and restores on hover or when typing stops', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <TocSidebar
        isOpen={true}
        headings={sampleHeadings}
        activeHeadingId="overview"
        dimWhileTyping={true}
        isTyping={true}
        onSelectHeading={vi.fn()}
      />,
    );

    const sidebar = screen.getByRole('complementary', { name: 'Table of Contents' });
    expect(sidebar).toHaveAttribute('data-dimmed', 'true');

    await user.hover(sidebar);
    expect(sidebar).toHaveAttribute('data-dimmed', 'false');

    await user.unhover(sidebar);
    expect(sidebar).toHaveAttribute('data-dimmed', 'true');

    rerender(
      <TocSidebar
        isOpen={true}
        headings={sampleHeadings}
        activeHeadingId="overview"
        dimWhileTyping={true}
        isTyping={false}
        onSelectHeading={vi.fn()}
      />,
    );
    expect(sidebar).toHaveAttribute('data-dimmed', 'false');

    rerender(
      <TocSidebar
        isOpen={true}
        headings={sampleHeadings}
        activeHeadingId="overview"
        dimWhileTyping={false}
        isTyping={true}
        onSelectHeading={vi.fn()}
      />,
    );
    expect(sidebar).toHaveAttribute('data-dimmed', 'false');
  });
});
