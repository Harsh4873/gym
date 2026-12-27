import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import HomeView from './HomeView';
import { MobilityCard } from './MobilityRoutine';
import { MOBILITY_MOVES } from './mobility';

describe('morning mobility card', () => {
  it('shows the routine with every move and a start button', () => {
    const html = renderToStaticMarkup(<MobilityCard dateKey="2026-12-27" />);
    expect(html).toContain('Morning mobility');
    expect(html).toContain('5 min, 10 moves, 30s each');
    expect(html).toContain('Start');
    MOBILITY_MOVES.forEach((move) => expect(html).toContain(move.name.replace("'", '&#x27;')));
  });

  it('is on the home screen every day of the week', () => {
    for (const todayKey of ['2026-12-21', '2026-12-23', '2026-12-26', '2026-12-27']) {
      expect(renderToStaticMarkup(<HomeView todayKey={todayKey} />), todayKey).toContain('Morning mobility');
    }
  });
});
