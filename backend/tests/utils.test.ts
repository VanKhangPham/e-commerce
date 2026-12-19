import { describe, expect, it } from 'vitest';
import { toCsv, slugify } from '../src/services/backoffice.service.js';
import { durationToMs } from '../src/services/auth.service.js';

describe('toCsv', () => {
  it('thêm BOM UTF-8 và dùng CRLF', () => {
    const csv = toCsv(['A', 'B'], [[1, 'x']]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.slice(1)).toBe('A,B\r\n1,x');
  });

  it('escape dấu phẩy, ngoặc kép và xuống dòng', () => {
    const csv = toCsv(['c'], [['a,b'], ['say "hi"'], ['line1\nline2']]);
    expect(csv).toContain('"a,b"');
    expect(csv).toContain('"say ""hi"""');
    expect(csv).toContain('"line1\nline2"');
  });

  it('chặn CSV injection', () => {
    const csv = toCsv(['c'], [['=HYPERLINK("http://evil")'], ['+1'], ['-2'], ['@x']]);
    expect(csv).not.toMatch(/\r\n=/);
    expect(csv).toContain(`"'=HYPERLINK(""http://evil"")"`);
    expect(csv).toContain("'+1");
  });

  it('ô rỗng cho null/undefined, ISO cho Date', () => {
    const d = new Date('2026-01-02T03:04:05.000Z');
    expect(toCsv(['a', 'b', 'c'], [[null, undefined, d]]).slice(1)).toBe('a,b,c\r\n,,2026-01-02T03:04:05.000Z');
  });
});

describe('slugify', () => {
  it('bỏ dấu tiếng Việt', () => {
    expect(slugify('Đánh giá iPhone 17 Pro Max: Có đáng mua?')).toBe('danh-gia-iphone-17-pro-max-co-dang-mua');
    expect(slugify('  --Xin chào--  ')).toBe('xin-chao');
  });
});

describe('durationToMs', () => {
  it('đổi đơn vị thời gian', () => {
    expect(durationToMs('30s')).toBe(30_000);
    expect(durationToMs('15m')).toBe(900_000);
    expect(durationToMs('12h')).toBe(43_200_000);
    expect(durationToMs('7d')).toBe(604_800_000);
  });
  it('giá trị sai thì mặc định 7 ngày', () => {
    expect(durationToMs('abc')).toBe(604_800_000);
  });
});
