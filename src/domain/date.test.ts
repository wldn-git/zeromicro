import { describe, expect, it } from 'vitest';
import {
  addDaysWib,
  getDayIndexMonday0,
  getWeekDaysWib,
  getWeekStartMondayWib,
  toWibDateString,
} from './date';

describe('date helpers (WIB Asia/Jakarta)', () => {
  it('menghitung tanggal WIB benar pada jam 00:00–06:59 WIB (saat UTC masih hari kemarin)', () => {
    // 2026-11-29T18:30:00Z = 2026-11-30 01:30 WIB
    const utcEvening = new Date('2026-11-29T18:30:00.000Z');
    expect(toWibDateString(utcEvening)).toBe('2026-11-30');
  });

  it('menambah dan mengurangi hari secara presisi melintasi akhir bulan', () => {
    expect(addDaysWib('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDaysWib('2026-12-01', -1)).toBe('2026-11-30');
  });

  it('menghitung awal minggu Senin dan daftar 7 hari Sen–Min', () => {
    // 2026-11-30 adalah hari Senin
    expect(getDayIndexMonday0('2026-11-30')).toBe(0);
    expect(getDayIndexMonday0('2026-12-06')).toBe(6); // Minggu

    expect(getWeekStartMondayWib('2026-12-03')).toBe('2026-11-30');
    expect(getWeekDaysWib('2026-11-30')).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
  });
});
