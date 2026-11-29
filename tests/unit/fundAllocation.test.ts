import { describe, expect, it } from 'vitest';
import {
  calculateFundAllocation,
  formatIDR,
  formatReceiptFilename,
  generateReceiptCode,
  isValidStatusTransition,
} from '../../src/lib/philanthropy.ts';

describe('Logika Pembagian Dana Syariah (Waqaf, Infaq, Shodaqoh)', () => {
  it('membagi dana WAQAF dengan tepat 95% pokok abadi dan 5% nazhir tanpa selisih pembulatan', () => {
    const result = calculateFundAllocation(1_000_000, 'WAQAF');
    expect(result.primaryShareIdr).toBe(950_000);
    expect(result.nazhirOpsIdr).toBe(50_000);
    expect(result.primaryShareIdr + result.nazhirOpsIdr).toBe(result.totalAmountIdr);
  });

  it('membagi dana INFAQ 90% program dan 10% tata kelola amanah', () => {
    const result = calculateFundAllocation(250_000, 'INFAQ');
    expect(result.primaryShareIdr).toBe(225_000);
    expect(result.nazhirOpsIdr).toBe(25_000);
    expect(result.primaryShareIdr + result.nazhirOpsIdr).toBe(250_000);
  });

  it('membagi dana SHODAQOH 92.5% beasiswa santri dan 7.5% distribusi dengan konservasi angka ganjil', () => {
    const result = calculateFundAllocation(123_457, 'SHODAQOH');
    expect(result.primaryShareIdr + result.nazhirOpsIdr).toBe(123_457);
    expect(result.primaryShareIdr).toBeGreaterThan(result.nazhirOpsIdr);
  });

  it('menolak nominal tidak valid atau di bawah Rp 1.000', () => {
    expect(() => calculateFundAllocation(500, 'WAQAF')).toThrow();
    expect(() => calculateFundAllocation(10_000.5, 'INFAQ')).toThrow();
    expect(() => calculateFundAllocation(-50_000, 'SHODAQOH')).toThrow();
  });
});

describe('Standar Penamaan Kuitansi PDF & Kode Transaksi', () => {
  it('memenuhi standar penamaan JARIYA-TRUBUS-IMAN-[ID].pdf', () => {
    expect(formatReceiptFilename('JTI-202611-0001')).toBe('JARIYA-TRUBUS-IMAN-JTI-202611-0001.pdf');
    expect(formatReceiptFilename(' abc_99 ')).toBe('JARIYA-TRUBUS-IMAN-ABC_99.pdf');
  });

  it('menolak ID kuitansi kosong', () => {
    expect(() => formatReceiptFilename('   ')).toThrow();
  });

  it('menghasilkan kode transaksi terurut dan format IDR', () => {
    const code = generateReceiptCode(7, new Date('2026-11-29T00:00:00Z'));
    expect(code).toBe('JTI-202611-0007');
    expect(formatIDR(1500000)).toContain('1.500.000');
  });

  it('memvalidasi transisi status verifikasi transaksi', () => {
    expect(isValidStatusTransition('PENDING', 'VERIFIED')).toBe(true);
    expect(isValidStatusTransition('PENDING', 'REJECTED')).toBe(true);
    expect(isValidStatusTransition('VERIFIED', 'REJECTED')).toBe(true);
  });
});
