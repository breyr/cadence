import { useState } from 'react';
import type { HeadingItem } from './extractHeadings';

/**
 * Props for the collapsible Table of Contents sidebar.
 */
export interface TocSidebarProps {
  /** Controls whether the sidebar is mounted and visible. */
  isOpen: boolean;
  /** Ordered list of headings extracted from the current document. */
  headings: readonly HeadingItem[];
  /** Anchor ID of the currently active heading, or `null` when none is active. */
  activeHeadingId: string | null;
  /** Whether the sidebar should dim while the user is actively typing. */
  dimWhileTyping?: boolean;
  /** Whether the user is currently typing in the editor. */
  isTyping?: boolean;
  /** Invoked when the user selects a heading to jump to it. */
  onSelectHeading: (heading: HeadingItem) => void;
}

const UNTITLED_HEADING_LABEL = 'Untitled heading';
const EMPTY_STATE_LABEL = 'No headings yet';

interface TocSidebarContentProps {
  headings: readonly HeadingItem[];
  activeHeadingId: string | null;
  dimWhileTyping: boolean;
  isTyping: boolean;
  onSelectHeading: (heading: HeadingItem) => void;
}

function TocSidebarContent({
  headings,
  activeHeadingId,
  dimWhileTyping,
  isTyping,
  onSelectHeading,
}: TocSidebarContentProps) {
  const [isHovered, setIsHovered] = useState(false);
  const isDimmed = dimWhileTyping && isTyping && !isHovered;

  return (
    <aside
      aria-label="Table of Contents"
      className="cadence-toc"
      data-dimmed={isDimmed ? 'true' : 'false'}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <nav aria-label="Document outline" className="cadence-toc-nav">
        {headings.length === 0 ? (
          <p className="cadence-toc-empty">{EMPTY_STATE_LABEL}</p>
        ) : (
          <ul className="cadence-toc-list">
            {headings.map((heading) => {
              const trimmedText = heading.text.trim();
              const isEmpty = trimmedText.length === 0;
              const isActive = heading.id === activeHeadingId;

              return (
                <li key={heading.id} className="cadence-toc-item">
                  <button
                    type="button"
                    className="cadence-toc-button"
                    data-level={heading.level}
                    data-empty={isEmpty ? 'true' : undefined}
                    aria-current={isActive ? 'location' : undefined}
                    style={{ paddingLeft: `${(heading.level - 1) * 12 + 8}px` }}
                    onClick={() => onSelectHeading(heading)}
                  >
                    {isEmpty ? UNTITLED_HEADING_LABEL : trimmedText}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </nav>
    </aside>
  );
}

/**
 * Collapsible Table of Contents sidenav displaying nested H1-H6 headings,
 * active section tracking, jump-to-section buttons, and optional dim-while-typing.
 */
export function TocSidebar({
  isOpen,
  headings,
  activeHeadingId,
  dimWhileTyping = false,
  isTyping = false,
  onSelectHeading,
}: TocSidebarProps) {
  if (!isOpen) {
    return null;
  }

  return (
    <TocSidebarContent
      headings={headings}
      activeHeadingId={activeHeadingId}
      dimWhileTyping={dimWhileTyping}
      isTyping={isTyping}
      onSelectHeading={onSelectHeading}
    />
  );
}
