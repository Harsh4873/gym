import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import HomeView from './HomeView';
import { HOME_ROUND_CHOICES, HOME_ROUNDS_STORAGE_KEY } from './homePlan';

function stubRounds(stored: string) {
  const data = new Map<string, string>([[HOME_ROUNDS_STORAGE_KEY, stored]]);
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => { data.set(key, value); },
      removeItem: (key: string) => { data.delete(key); },
      clear: () => { data.clear(); },
      key: (index: number) => [...data.keys()][index] ?? null,
      get length() { return data.size; },
    } satisfies Storage,
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('home round picker', () => {
  it('defaults to three rounds and offers two, three, and four', () => {
    const html = renderToStaticMarkup(<HomeView todayKey="2026-12-21" />);
    expect(html).toContain('id="home-rounds-label"');
    expect(html).toContain('aria-label="2 rounds"');
    expect(html).toContain('aria-label="3 rounds"');
    expect(html).toContain('aria-label="4 rounds"');
    expect(html).toMatch(/aria-label="2 rounds" aria-pressed="false"/);
    expect(html).toMatch(/aria-label="3 rounds" aria-pressed="true"/);
    expect(html).toMatch(/aria-label="4 rounds" aria-pressed="false"/);
    expect(html).toContain(', 3 rounds,');
  });

  it('hides the rounds picker on Saturday and Sunday for the default and stored counts', () => {
    for (const stored of [undefined, ...HOME_ROUND_CHOICES] as const) {
      if (stored === undefined) vi.unstubAllGlobals();
      else stubRounds(String(stored));
      for (const todayKey of ['2026-12-19', '2026-12-20'] as const) {
        const html = renderToStaticMarkup(<HomeView todayKey={todayKey} />);
        expect(html, `${todayKey} stored ${stored ?? 'default'}`).not.toContain('id="home-rounds-label"');
        expect(html).not.toContain(', 2 rounds,');
        expect(html).not.toContain(', 3 rounds,');
        expect(html).not.toContain(', 4 rounds,');
      }
    }
  });
});
