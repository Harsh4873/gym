import { useState } from 'react';
import { VERSIONS } from './usePreview';
import './preview-bar.css';

/** A thin strip that says this is a preview, switches versions and clears preview-only logs. */
export function PreviewBar({ current, hasEdits, onReset }: { current: string; hasEdits: boolean; onReset: () => void }) {
  const [open, setOpen] = useState(false);
  const active = VERSIONS.find((version) => version.id === current);
  return (
    <div className="pv-bar" role="region" aria-label="Design preview">
      <button type="button" className="pv-bar-main" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        <span className="pv-dot" aria-hidden="true" />
        <span>
          Preview <b>{active?.name}</b>
        </span>
        <span className="pv-caret" aria-hidden="true">{open ? '▴' : '▾'}</span>
      </button>
      {open && (
        <div className="pv-menu">
          <p>Your real log book isn't changed here. Sets you log stay in this preview.</p>
          <nav aria-label="Other versions">
            {VERSIONS.map((version) => (
              <a key={version.id} href={`/gym/${version.id}/`} aria-current={version.id === current ? 'page' : undefined}>
                <strong>{version.name}</strong>
                <span>like {version.like}</span>
              </a>
            ))}
            <a href="/gym/versions/">
              <strong>All versions</strong>
              <span>compare side by side</span>
            </a>
            <a href="/gym/">
              <strong>Current app</strong>
              <span>your real log book</span>
            </a>
          </nav>
          {hasEdits && (
            <button
              type="button"
              className="pv-reset"
              onClick={() => {
                if (window.confirm('Clear everything logged in the previews?')) {
                  onReset();
                  setOpen(false);
                }
              }}
            >
              Clear preview logs
            </button>
          )}
        </div>
      )}
    </div>
  );
}
