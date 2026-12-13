import {
  addHours,
  countdownSeconds,
  formatDate,
  formatDateTime,
  formatNumber,
  formatTime,
  formatVnd,
  isEmptyDate,
  parseAmount,
  parseCalendarDate,
  secondsBetween,
  toCalendarDate,
} from '@/lib/format';

describe('formatVnd', () => {
  it('groups thousands with dots and appends the dong sign', () => {
    expect(formatVnd(10000)).toBe('10.000 đ');
    expect(formatVnd(1000000)).toBe('1.000.000 đ');
    expect(formatVnd(1234567)).toBe('1.234.567 đ');
    expect(formatVnd(0)).toBe('0 đ');
  });

  it('rounds before grouping, so a fraction never leaks into the UI', () => {
    expect(formatVnd(50000.6)).toBe('50.001 đ');
  });

  it('keeps the minus sign outside the groups', () => {
    expect(formatVnd(-250000)).toBe('-250.000 đ');
  });

  it('treats null and undefined as zero instead of printing "null đ"', () => {
    expect(formatVnd(null)).toBe('0 đ');
    expect(formatVnd(undefined)).toBe('0 đ');
  });
});

describe('formatNumber / parseAmount', () => {
  it('formats a count without the currency suffix', () => {
    expect(formatNumber(24)).toBe('24');
    expect(formatNumber(1500000)).toBe('1.500.000');
    expect(formatNumber(null)).toBe('0');
  });

  it('reads back what the amount fields are typed as', () => {
    expect(parseAmount('12.000')).toBe(12000);
    expect(parseAmount('50 000 đ')).toBe(50000);
    expect(parseAmount('abc')).toBe(0);
    expect(parseAmount('')).toBe(0);
  });
});

describe('dates', () => {
  it('prints the day before the month, the way the Vietnamese screens read it', () => {
    expect(formatDate('2026-11-02T14:30:00')).toBe('02/11/2026');
    expect(formatDateTime('2026-11-02T14:30:00')).toBe('14:30 02/11/2026');
    expect(formatTime('2026-11-02T04:05:00')).toBe('04:05');
  });

  it('returns an empty string for nothing and the raw text for garbage', () => {
    expect(formatDateTime(null)).toBe('');
    expect(formatDate(undefined)).toBe('');
    expect(formatDateTime('chưa rõ')).toBe('chưa rõ');
  });

  it('recognises the zero date the .NET-era API used for "never"', () => {
    expect(isEmptyDate('0001-01-01T00:00:00Z')).toBe(true);
    expect(isEmptyDate(null)).toBe(true);
    expect(isEmptyDate('2026-11-02T14:30:00Z')).toBe(false);
  });

  it('does the arithmetic the complaint window and countdowns depend on', () => {
    expect(secondsBetween('2026-11-02T14:00:00Z', '2026-11-02T14:01:30Z')).toBe(90);
    expect(secondsBetween('2026-11-02T14:00:00Z', 'not a date')).toBe(0);
    expect(addHours('2026-11-02T14:00:00.000Z', 6)).toBe('2026-11-02T20:00:00.000Z');
  });
});

describe('countdowns', () => {
  const target = '2026-11-02T14:01:30.000Z';
  const start = new Date('2026-11-02T14:00:00.000Z').getTime();

  it('counts down to a terminal zero instead of wrapping negative time', () => {
    expect(countdownSeconds(target, start)).toBe(90);
    expect(countdownSeconds(target, start + 89_999)).toBe(0);
    expect(countdownSeconds(target, start + 90_000)).toBe(0);
    expect(countdownSeconds(target, start + 120_000)).toBe(0);
  });

  it('treats missing and invalid targets as terminal', () => {
    expect(countdownSeconds(null, start)).toBe(0);
    expect(countdownSeconds('not a date', start)).toBe(0);
  });
});

describe('calendar dates', () => {
  it('writes the day the picker showed, not the UTC day it maps to', () => {
    expect(toCalendarDate(new Date(2000, 0, 1))).toBe('2000-01-01');
    expect(toCalendarDate(new Date(2026, 10, 2))).toBe('2026-11-02');
    expect(toCalendarDate(new Date(1999, 8, 9))).toBe('1999-09-09');
  });

  it('round-trips a stored birthday back to the same calendar day', () => {
    for (const value of ['1999-12-31', '2000-01-01', '2026-11-02', '1970-02-28']) {
      const parsed = parseCalendarDate(value);
      expect(parsed).not.toBeNull();
      expect(toCalendarDate(parsed!)).toBe(value);
    }
  });

  it('parses a stored birthday as local midnight', () => {
    const parsed = parseCalendarDate('1999-12-31')!;
    expect(parsed.getFullYear()).toBe(1999);
    expect(parsed.getMonth()).toBe(11);
    expect(parsed.getDate()).toBe(31);
  });

  it('still reads full timestamps and rejects anything unparseable', () => {
    expect(toCalendarDate(parseCalendarDate('2026-11-02T14:30:00Z')!)).toBe(
      toCalendarDate(new Date('2026-11-02T14:30:00Z')),
    );
    expect(parseCalendarDate(null)).toBeNull();
    expect(parseCalendarDate('')).toBeNull();
    expect(parseCalendarDate('chưa rõ')).toBeNull();
  });
});
