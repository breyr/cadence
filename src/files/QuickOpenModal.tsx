import { useEffect, useMemo, useRef, useState } from 'react';

export interface QuickOpenModalProps {
  isOpen: boolean;
  recentFiles: readonly string[];
  onSelect: (path: string) => void;
  onClose: () => void;
}

function splitPath(fullPath: string): { name: string; dir: string } {
  const normalized = fullPath.replace(/\\/g, '/');
  const idx = normalized.lastIndexOf('/');
  if (idx < 0) {
    return { name: normalized, dir: '' };
  }
  return {
    name: normalized.slice(idx + 1),
    dir: normalized.slice(0, idx),
  };
}

export function QuickOpenModal({
  isOpen,
  recentFiles,
  onSelect,
  onClose,
}: QuickOpenModalProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return recentFiles;
    return recentFiles.filter((filePath) => filePath.toLowerCase().includes(q));
  }, [recentFiles, query]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      inputRef.current?.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        setSelectedIndex((prev) => (filtered.length === 0 ? 0 : (prev + 1) % filtered.length));
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setSelectedIndex((prev) =>
          filtered.length === 0 ? 0 : (prev - 1 + filtered.length) % filtered.length,
        );
      } else if (event.key === 'Enter' && filtered.length > 0) {
        event.preventDefault();
        const chosen = filtered[Math.min(selectedIndex, filtered.length - 1)];
        if (chosen) {
          onSelect(chosen);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filtered, selectedIndex, onSelect, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="cadence-quickopen-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick open recent file"
        className="cadence-quickopen-dialog"
      >
        <input
          ref={inputRef}
          type="text"
          aria-label="Filter recent files"
          className="cadence-quickopen-input"
          placeholder="Open recent file..."
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setSelectedIndex(0);
          }}
        />
        <div className="cadence-quickopen-list">
          {filtered.length === 0 ? (
            <p className="cadence-quickopen-empty">
              {query.trim().length > 0 ? 'No matching files' : 'No recent files'}
            </p>
          ) : (
            filtered.map((filePath, index) => {
              const { name, dir } = splitPath(filePath);
              const isSelected = index === selectedIndex;
              return (
                <button
                  key={filePath}
                  type="button"
                  className="cadence-quickopen-item"
                  data-selected={isSelected ? 'true' : 'false'}
                  onMouseEnter={() => setSelectedIndex(index)}
                  onClick={() => onSelect(filePath)}
                >
                  <span className="cadence-quickopen-name">{name}</span>
                  {dir ? <span className="cadence-quickopen-dir">{dir}</span> : null}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
