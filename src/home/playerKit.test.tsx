import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CueSteps, PhaseBanner, cueLines, phaseText } from './playerKit';

describe('player phase banner', () => {
  it('says rest and names the next move during rest', () => {
    expect(phaseText('rest', { name: 'Push-ups' })).toEqual({ title: 'Rest', detail: 'Next: Push-ups' });
  });

  it('says go during work, with reps or a hold', () => {
    expect(phaseText('work', { name: 'Squats' })).toEqual({ title: 'Go', detail: 'As many reps as you can' });
    expect(phaseText('work', { name: 'Side plank, left', hold: true })).toEqual({ title: 'Go', detail: 'Hold it' });
    expect(phaseText('work', { name: 'Twists' }, '30 seconds').detail).toBe('30 seconds');
  });

  it('says get ready before the first move', () => {
    expect(phaseText('ready', { name: 'Twists' })).toEqual({ title: 'Get ready', detail: 'First up: Twists' });
  });

  it('colors the band by phase', () => {
    const html = renderToStaticMarkup(<PhaseBanner phase="rest" text={phaseText('rest', { name: 'Push-ups' })} />);
    expect(html).toContain('circuit-phase tone-rest');
    expect(html).toContain('Rest');
  });

  it('splits a cue into one sentence a line', () => {
    expect(cueLines('Feet shoulder width, knees soft. Turn side to side. Loosens the spine.'))
      .toEqual(['Feet shoulder width, knees soft.', 'Turn side to side.', 'Loosens the spine.']);
    expect(cueLines('Hands on the chair edge, lower until elbows reach 90°, press up.'))
      .toEqual(['Hands on the chair edge, lower until elbows reach 90°, press up.']);
    expect(cueLines('Elbow to opposite knee, other leg straight, alternate'))
      .toEqual(['Elbow to opposite knee, other leg straight, alternate']);
    expect(renderToStaticMarkup(<CueSteps cue="Sit back. Breathe." />)).toBe('<ul class="circuit-steps"><li>Sit back.</li><li>Breathe.</li></ul>');
  });
});
