import { describe, expect, it } from 'vitest';
import { firstName, rankTemplates, scheduleError, scheduleFor, suggestedArea, workMinutes } from './onboarding';

const T = [
  { key: 'income', area: 'work' as const },
  { key: 'weight', area: 'personal' as const },
  { key: 'savings', area: 'personal' as const },
  { key: 'launch', area: 'work' as const },
  { key: 'reading', area: 'personal' as const },
  { key: 'skill', area: 'personal' as const },
];

describe('programe de lucru', () => {
  it('programul cu pauză are pauză de masă, celelalte nu', () => {
    expect(scheduleFor('split').lunchStart).toBe('12:00');
    expect(scheduleFor('fixed').lunchStart).toBeNull();
    expect(scheduleFor('fixed').workDays).toEqual([1, 2, 3, 4, 5]);
  });
  it('copiază zilele (modificarea nu strică presetul)', () => {
    const a = scheduleFor('fixed');
    a.workDays.push(6);
    expect(scheduleFor('fixed').workDays).toEqual([1, 2, 3, 4, 5]);
  });
  it('calculează orele de lucru, inclusiv ture de noapte și pauza', () => {
    expect(workMinutes(scheduleFor('fixed'))).toBe(480);
    expect(workMinutes(scheduleFor('split'))).toBe(480);
    expect(workMinutes({ ...scheduleFor('shifts'), workStart: '22:00', workEnd: '06:00' })).toBe(480);
  });
  it('validează programul', () => {
    expect(scheduleError(scheduleFor('split'))).toBeNull();
    expect(scheduleError({ ...scheduleFor('fixed'), workDays: [] })).toMatch(/zi/);
    expect(scheduleError({ ...scheduleFor('split'), lunchStart: '18:00', lunchEnd: '19:00' })).toMatch(/interiorul/);
    expect(scheduleError({ ...scheduleFor('fixed'), workEnd: '09:00' })).toMatch(/aceeași/);
    expect(scheduleError({ ...scheduleFor('shifts'), workStart: '22:00', workEnd: '06:00' })).toBeNull();
  });
});

describe('sugestii', () => {
  it('pune primele șabloanele potrivite cu alegerile', () => {
    expect(rankTemplates(T, 'personal', ['fitness'])[0].key).toBe('weight');
    expect(rankTemplates(T, 'work', ['business'])[0].key).toBe('launch');
    expect(rankTemplates(T, 'both', ['money'])[0].key).toBe('savings');
    expect(rankTemplates(T, 'both', []).map((t) => t.key)).toEqual(T.map((t) => t.key));
  });
  it('alege zona după focus și cazuri de folosire', () => {
    expect(suggestedArea('work', [])).toBe('work');
    expect(suggestedArea('both', ['job', 'clients', 'fitness'])).toBe('work');
    expect(suggestedArea('both', ['fitness'])).toBe('personal');
  });
  it('prenumele', () => {
    expect(firstName('  Thomas Alexe ')).toBe('Thomas');
    expect(firstName('')).toBe('');
  });
});
