import { useState } from 'react';
import type { HeadingItem } from './extractHeadings';

/**
 * Props for the Notion-style right-edge Table of Contents minimap.
 */
export interface TocSidebarProps {
  /** Controls whether the minimap is mounted and visible. */
  isOpen: boolean;
  /** Ordered list of headings extracted from the current document. */
  headings: readonly HeadingItem[];
  /** Anchor ID of the currently active heading, or `null` when none is active. */
  activeHeadingId: string | null;
  /** Whether the minimap should dim while the user is actively typing. */
  dimWhileTyping?: boolean;
  /** Whether the user is currently typing in the editor. */
  isTyping?: boolean;
  /** Invoked when the user selects a heading to jump to it. */
  onSelectHeading: (heading: HeadingItem) => void;
}

const UNTITLED_HEADING_LABEL = 'Untitled heading';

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
  const [isFocusWithin, setIsFocusWithin] = useState(false);
  const isExpanded = isHovered || isFocusWithin;
  const isDimmed = dimWhileTyping && isTyping && !isExpanded;

  return (
    <aside
      aria-label="Table of Contents"
      className="cadence-toc"
      data-expanded={isExpanded ? 'true' : 'false'}
      data-dimmed={isDimmed ? 'true' : 'false'}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsFocusWithin(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setIsFocusWithin(false);
        }
      }}
    >
      {headings.length > 0 && (
        <>
          <div className="cadence-toc-ticks" aria-hidden="true">
            {headings.map((heading) => {
              const isActive = heading.id === activeHeadingId;
              return (
                <span
                  key={heading.id}
                  className="cadence-toc-tick"
                  data-level={heading.level}
                  data-active={isActive ? 'true' : undefined}
                />
              );
            })}
          </div>

          <nav aria-label="Document outline" className="cadence-toc-panel">
            <ul className="cadence-toc-list">
              {headings.map((heading) => {
                const trimmedText = heading.text.trim();
                const isEmpty = trimmedText.length === 0;
                const isActive = heading.id === activeHeadingId;
                const labelText = isEmpty ? UNTITLED_HEADING_LABEL : trimmedText;

                return (
                  <li key={heading.id} className="cadence-toc-item">
                    <button
                      type="button"
                      className="cadence-toc-button"
                      data-level={heading.level}
                      data-empty={isEmpty ? 'true' : undefined}
                      aria-current={isActive ? 'location' : undefined}
                      style={{ paddingLeft: `${(heading.level - 1) * 12 + 10}px` }}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => onSelectHeading(heading)}
                    >
                      <span className="cadence-toc-label">{labelText}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        </>
      )}
    </aside>
  );
}

/**
 * Notion-style right-edge minimap: quiet indented lines at rest,
 * expanding into a boxy floating outline of all headings on hover or focus.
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
