import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import HomeView from './HomeView';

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
});
