import { ArrowRight } from 'lucide-react';
import { VERSIONS } from '../shared/usePreview';
import './picker.css';

const LOOKS: Record<string, { bg: string; card: string; accent: string; ink: string }> = {
  v1: { bg: '#000', card: '#1c1c1e', accent: '#3b8cff', ink: '#fff' },
  v2: { bg: '#f2f4f7', card: '#fff', accent: '#0b66e4', ink: '#101828' },
  v3: { bg: '#0c0d10', card: '#17191e', accent: '#c8f53c', ink: '#f4f5f7' },
};

function Sketch({ id }: { id: string }) {
  const look = LOOKS[id];
  return (
    <svg viewBox="0 0 120 200" className="pk-sketch" aria-hidden="true" style={{ background: look.bg }}>
      {id === 'v1' && (
        <>
          <rect x="10" y="14" width="70" height="8" rx="3" fill={look.ink} opacity="0.9" />
          {[0, 1].map((card) => (
            <g key={card} transform={`translate(0 ${34 + card * 80})`}>
              <rect x="8" y="0" width="104" height="72" rx="8" fill={look.card} />
              <rect x="16" y="8" width="50" height="6" rx="3" fill={look.accent} />
              {[0, 1, 2].map((row) => (
                <g key={row} transform={`translate(0 ${22 + row * 15})`}>
                  <rect x="16" y="0" width="88" height="11" rx="3" fill={row === 0 ? '#1f3d2a' : '#2c2c2e'} />
                  <circle cx="98" cy="5.5" r="3.5" fill={row === 0 ? '#30d158' : '#48484a'} />
                </g>
              ))}
            </g>
          ))}
        </>
      )}
      {id === 'v2' && (
        <>
          <rect x="8" y="12" width="104" height="40" rx="8" fill={look.card} />
          <rect x="16" y="20" width="22" height="10" rx="2" fill={look.ink} opacity="0.8" />
          <rect x="49" y="20" width="22" height="10" rx="2" fill={look.ink} opacity="0.5" />
          <rect x="82" y="20" width="22" height="10" rx="2" fill={look.accent} />
          <rect x="16" y="38" width="88" height="5" rx="2.5" fill="#e4e7ec" />
          <rect x="16" y="38" width="40" height="5" rx="2.5" fill={look.accent} />
          {[0, 1].map((card) => (
            <g key={card} transform={`translate(0 ${62 + card * 62})`}>
              <rect x="8" y="0" width="104" height="54" rx="8" fill={look.card} />
              {[0, 1, 2].map((row) => (
                <g key={row} transform={`translate(0 ${8 + row * 14})`}>
                  <rect x="16" y="0" width="10" height="10" rx="2" fill="#d0d5dd" />
                  <rect x="30" y="2" width="44" height="6" rx="3" fill={look.ink} opacity="0.6" />
                  <rect x="88" y="1" width="16" height="8" rx="4" fill={row === 0 ? look.accent : '#e4e7ec'} />
                </g>
              ))}
            </g>
          ))}
          <circle cx="60" cy="188" r="9" fill={look.accent} />
        </>
      )}
      {id === 'v3' && (
        <>
          <g>
            {[0, 1, 2, 3, 4, 5].map((seg) => (
              <rect key={seg} x={10 + seg * 17} y="10" width="14" height="3" rx="1.5" fill={seg < 2 ? look.accent : '#2a2d34'} />
            ))}
          </g>
          <rect x="8" y="20" width="104" height="70" rx="12" fill="#2a2f3a" />
          <rect x="16" y="70" width="60" height="8" rx="3" fill={look.ink} />
          <rect x="8" y="98" width="50" height="50" rx="10" fill={look.card} />
          <rect x="62" y="98" width="50" height="50" rx="10" fill={look.card} />
          <rect x="20" y="112" width="26" height="14" rx="3" fill={look.ink} />
          <rect x="74" y="112" width="26" height="14" rx="3" fill={look.ink} />
          <rect x="8" y="158" width="104" height="22" rx="10" fill={look.accent} />
        </>
      )}
    </svg>
  );
}

export default function PickerApp() {
  return (
    <main className="pk">
      <header>
        <p className="pk-kicker">Gym · design versions</p>
        <h1>Pick the one that feels right</h1>
        <p>Each one is built on how a popular logging app works. They all show your real plan. Anything you log in them stays in the preview, so your real log book doesn't change.</p>
      </header>
      <ul className="pk-list">
        {VERSIONS.map((version, index) => (
          <li key={version.id}>
            <a href={`/gym/${version.id}/`}>
              <Sketch id={version.id} />
              <span className="pk-text">
                <small>Version {index + 1}</small>
                <strong>{version.name}</strong>
                <em>Like {version.like}</em>
                <span>{version.blurb}</span>
              </span>
              <ArrowRight aria-hidden="true" className="pk-arrow" />
            </a>
          </li>
        ))}
      </ul>
      <a className="pk-current" href="/gym/">Back to the current app</a>
    </main>
  );
}
