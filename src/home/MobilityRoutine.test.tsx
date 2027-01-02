import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import HomeView from './HomeView';
import { MobilityCard } from './MobilityRoutine';
import { MOBILITY_MOVES } from './mobility';

describe('mobility and stretch card', () => {
  it('shows the routine with every move and a start button', () => {
    const html = renderToStaticMarkup(<MobilityCard dateKey="2026-12-27" />);
    expect(html).toContain('Mobility and stretch');
    expect(html).toContain('12 min, 16 moves, 35–45s + 8s rest');
    expect(html).toContain('Start');
    expect(html).toContain('aria-label="Mobility this week"');
    MOBILITY_MOVES.forEach((move) => expect(html).toContain(move.name.replace("'", '&#x27;')));
  });

  it('comes before the home workout, and Sunday is a rest day with no second stretch', () => {
    const html = renderToStaticMarkup(<HomeView todayKey="2026-12-27" />);
    expect(html.indexOf('Mobility and stretch')).toBeLessThan(html.indexOf('Home workout'));
    expect(html).toContain('Rest day');
    expect(html).not.toContain('home-start"');
  });

  it('is on the home screen every day of the week', () => {
    for (const todayKey of ['2026-12-21', '2026-12-23', '2026-12-26', '2026-12-27']) {
      expect(renderToStaticMarkup(<HomeView todayKey={todayKey} />), todayKey).toContain('Mobility and stretch');
    }
  });
});
