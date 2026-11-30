export type DonationCategory = 'WAQAF' | 'INFAQ' | 'SHODAQOH';
export type VerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';

export const DONATION_CATEGORIES: readonly DonationCategory[] = [
  'WAQAF',
  'INFAQ',
  'SHODAQOH',
] as const;

export const ALLOCATION_RATIOS: Record<
  DonationCategory,
  {
    label: string;
    primaryLabel: string;
    opsLabel: string;
    primaryRate: number;
    opsRate: number;
    shariaBasis: string;
  }
> = {
  WAQAF: {
    label: 'Waqaf Produktif & Aset Abadi',
    primaryLabel: 'Pokok Aset Waqaf Abadi',
    opsLabel: 'Pemeliharaan & Nazhir (Maks. 5%)',
    primaryRate: 0.95,
    opsRate: 0.05,
    shariaBasis: 'UU No. 41 Tahun 2004 tentang Wakaf — pokok aset terjaga abadi.',
  },
  INFAQ: {
    label: 'Infaq Pendidikan & Fasilitas',
    primaryLabel: 'Program Pembangunan & Sarana',
    opsLabel: 'Tata Kelola & Pelaporan Amanah (10%)',
    primaryRate: 0.9,
    opsRate: 0.1,
    shariaBasis: 'Dialokasikan langsung ke sarana belajar dan operasional pesantren.',
  },
  SHODAQOH: {
    label: 'Shodaqoh Beasiswa Santri',
    primaryLabel: 'Beasiswa & Kafalah Santri Tahfidz',
    opsLabel: 'Distribusi & Pendampingan (7.5%)',
    primaryRate: 0.925,
    opsRate: 0.075,
    shariaBasis: 'Penyaluran langsung untuk santri yatim, dhuafa, dan penghafal Al-Qur’an.',
  },
};

export const DEFAULT_CATEGORY_DESCRIPTIONS: Record<DonationCategory, string> = {
  WAQAF:
    'Menahan pokok harta agar asetnya abadi dan manfaatnya terus mengalir lintas generasi seperti pembangunan masjid, asrama, dan lahan produktif pesantren.',
  INFAQ:
    'Mengeluarkan sebagian harta secara sukarela untuk kepentingan umum, fasilitas belajar, perpustakaan digital, serta operasional sarana pesantren.',
  SHODAQOH:
    'Pemberian tulus bagi penerima manfaat langsung seperti beasiswa santri tahfidz, yatim, dan dhuafa tanpa batasan waktu atau bentuk tertentu.',
};

export interface FundAllocationResult {
  category: DonationCategory;
  totalAmountIdr: number;
  primaryShareIdr: number;
  nazhirOpsIdr: number;
  primaryPercentage: number;
  opsPercentage: number;
  primaryLabel: string;
  opsLabel: string;
  shariaBasis: string;
}

/**
 * Menghitung pembagian dana syariah secara presisi tanpa kehilangan pembulatan (zero-loss rounding).
 * Total primaryShareIdr + nazhirOpsIdr selalu sama persis dengan amountIdr.
 */
export function calculateFundAllocation(
  amountIdr: number,
  category: DonationCategory
): FundAllocationResult {
  if (!Number.isFinite(amountIdr) || amountIdr < 1000 || !Number.isInteger(amountIdr)) {
    throw new Error('Nominal donasi harus berupa bilangan bulat minimal Rp 1.000.');
  }

  const rule = ALLOCATION_RATIOS[category];
  if (!rule) {
    throw new Error(`Kategori donasi tidak valid: ${String(category)}`);
  }

  const primaryShareIdr = Math.round(amountIdr * rule.primaryRate);
  const nazhirOpsIdr = amountIdr - primaryShareIdr;

  return {
    category,
    totalAmountIdr: amountIdr,
    primaryShareIdr,
    nazhirOpsIdr,
    primaryPercentage: Math.round(rule.primaryRate * 1000) / 10,
    opsPercentage: Math.round(rule.opsRate * 1000) / 10,
    primaryLabel: rule.primaryLabel,
    opsLabel: rule.opsLabel,
    shariaBasis: rule.shariaBasis,
  };
}

/**
 * Standar penamaan file kuitansi resmi sesuai .cursorrules:
 * JARIYA-TRUBUS-IMAN-[ID].pdf
 */
export function formatReceiptFilename(receiptId: string): string {
  const cleanId = receiptId.trim().replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase();
  if (!cleanId) {
    throw new Error('ID kuitansi tidak boleh kosong.');
  }
  return `JARIYA-TRUBUS-IMAN-${cleanId}.pdf`;
}

export function generateReceiptCode(sequenceNum: number, date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const padded = String(Math.max(1, sequenceNum)).padStart(4, '0');
  return `JTI-${year}${month}-${padded}`;
}

export function formatIDR(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateID(isoDate: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(isoDate));
  } catch {
    return isoDate;
  }
}

export function isValidStatusTransition(
  current: VerificationStatus,
  next: VerificationStatus
): boolean {
  if (current === next) return true;
  if (current === 'PENDING') return next === 'VERIFIED' || next === 'REJECTED';
  if (current === 'REJECTED') return next === 'PENDING' || next === 'VERIFIED';
  if (current === 'VERIFIED') return next === 'PENDING' || next === 'REJECTED';
  return false;
}
