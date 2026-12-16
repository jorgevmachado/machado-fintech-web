import { TransactionFrequencyUnitMap } from '../enum';
import {
  buildSchedulePreview,
  EMPTY_SCHEDULE_PREVIEW,
  firstOccurrence,
  formatDateOnly,
  isoWeekDay,
} from '../components/form/schedule-preview';

import type { TScheduleRule } from '../components/form/schedule-preview';

function rule(overrides: Partial<TScheduleRule> = {}): TScheduleRule {
  return {
    start_date: '2026-11-28',
    frequency_unit: TransactionFrequencyUnitMap.MONTH,
    frequency_interval: 1,
    ...overrides,
  };
}

describe('formatDateOnly', () => {
  it('formats a date-only value as dd/mm/yyyy', () => {
    expect(formatDateOnly('2026-11-28')).toBe('28/11/2026');
  });

  it('returns the value untouched when it is not a date-only string', () => {
    expect(formatDateOnly('amanhã')).toBe('amanhã');
    expect(formatDateOnly('2026-11')).toBe('2026-11');
  });
});

describe('isoWeekDay', () => {
  it('numbers Monday as 1 and Sunday as 7', () => {
    expect(isoWeekDay('2026-11-23')).toBe(1);
    expect(isoWeekDay('2026-11-28')).toBe(6);
    expect(isoWeekDay('2026-11-29')).toBe(7);
  });
});

describe('firstOccurrence', () => {
  it('returns the start date when the rule has no anchor', () => {
    expect(firstOccurrence(rule())).toBe('2026-11-28');
  });

  it('moves to the next chosen week day', () => {
    expect(firstOccurrence(rule({
      frequency_unit: TransactionFrequencyUnitMap.WEEK,
      week_day: 1,
    }))).toBe('2026-11-30');
  });

  it('keeps the start date when it already falls on the chosen week day', () => {
    expect(firstOccurrence(rule({
      frequency_unit: TransactionFrequencyUnitMap.WEEK,
      week_day: 6,
    }))).toBe('2026-11-28');
  });

  it('clamps the day of the month to the length of the month', () => {
    expect(firstOccurrence(rule({
      start_date: '2026-02-01',
      day_of_month: 31,
    }))).toBe('2026-02-28');
  });

  it('rolls to the next month when the anchored day already passed', () => {
    expect(firstOccurrence(rule({
      start_date: '2026-11-28',
      day_of_month: 5,
    }))).toBe('2026-12-05');
  });

  it('anchors the yearly rule on the chosen month and day', () => {
    expect(firstOccurrence(rule({
      start_date: '2026-11-28',
      frequency_unit: TransactionFrequencyUnitMap.YEAR,
      month: 3,
      day_of_month: 10,
    }))).toBe('2027-03-10');
  });

  it('keeps the current year when the yearly anchor is still ahead', () => {
    expect(firstOccurrence(rule({
      start_date: '2026-01-05',
      frequency_unit: TransactionFrequencyUnitMap.YEAR,
      month: 3,
      day_of_month: 10,
    }))).toBe('2026-03-10');
  });
});

describe('buildSchedulePreview', () => {
  it('previews the next three monthly occurrences', () => {
    expect(buildSchedulePreview(rule())).toEqual({
      occurrences: ['28/11/2026', '28/12/2026', '28/01/2027'],
      last_occurrence: null,
    });
  });

  it('honours the frequency interval', () => {
    expect(buildSchedulePreview(rule({ frequency_interval: 2 })).occurrences).toEqual([
      '28/11/2026',
      '28/01/2027',
      '28/03/2027',
    ]);
  });

  it('previews the weekly occurrences', () => {
    expect(buildSchedulePreview(rule({
      frequency_unit: TransactionFrequencyUnitMap.WEEK,
      week_day: 1,
    })).occurrences).toEqual(['30/11/2026', '07/12/2026', '14/12/2026']);
  });

  it('previews the yearly occurrences', () => {
    expect(buildSchedulePreview(rule({
      frequency_unit: TransactionFrequencyUnitMap.YEAR,
    })).occurrences).toEqual(['28/11/2026', '28/11/2027', '28/11/2028']);
  });

  it('stops at the end date', () => {
    const preview = buildSchedulePreview(rule({ end_date: '2026-12-31' }));

    expect(preview.occurrences).toEqual(['28/11/2026', '28/12/2026']);
    expect(preview.last_occurrence).toBe('31/12/2026');
  });

  it('reports the last installment of a closed series', () => {
    const preview = buildSchedulePreview(rule({ installments: 3 }));

    expect(preview.last_occurrence).toBe('28/01/2027');
  });

  it('clamps the last installment on a short month', () => {
    const preview = buildSchedulePreview(rule({
      start_date: '2026-01-31',
      installments: 2,
    }));

    expect(preview.last_occurrence).toBe('28/02/2026');
  });

  it('returns an empty preview for an incomplete rule', () => {
    expect(buildSchedulePreview(rule({ start_date: '' }))).toEqual(EMPTY_SCHEDULE_PREVIEW);
    expect(buildSchedulePreview(rule({ frequency_interval: 0 }))).toEqual(EMPTY_SCHEDULE_PREVIEW);
    expect(buildSchedulePreview(rule({ frequency_interval: 1.5 }))).toEqual(EMPTY_SCHEDULE_PREVIEW);
  });

  it('has no last occurrence for a closed series without installments', () => {
    expect(buildSchedulePreview(rule({ installments: 0 })).last_occurrence).toBeNull();
  });

  it('has no last occurrence when the rule has neither installments nor an end date', () => {
    expect(buildSchedulePreview(rule()).last_occurrence).toBeNull();
  });

  it('uses the end date as the last occurrence of an open series', () => {
    expect(buildSchedulePreview(rule({ end_date: '2026-12-28' })).last_occurrence).toBe('28/12/2026');
  });
});