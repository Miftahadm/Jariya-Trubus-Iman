import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  calculateFundAllocation,
  DEFAULT_CATEGORY_DESCRIPTIONS,
  generateReceiptCode,
  type DonationCategory,
  type VerificationStatus,
} from '../src/lib/philanthropy.ts';
import type {
  AppVersionEntry,
  BootstrapPayload,
  DonationProgram,
  DonationTransaction,
  DonorRecord,
  SiteSettings,
  SuperAppItem,
} from '../src/types.ts';
import { signReceiptPayload } from './auth.ts';

interface PersistedDatabase {
  donors: DonorRecord[];
  transactions: DonationTransaction[];
  programs: DonationProgram[];
  superApps: SuperAppItem[];
  versions: AppVersionEntry[];
  settings: SiteSettings & { adminPasscodeHash?: string | null };
  receiptSequence: number;
}

const IS_READONLY_FS = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const DATA_DIR = IS_READONLY_FS
  ? path.join(os.tmpdir(), 'jariya-trubus-iman')
  : path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'jariya-db.json');

declare global {
  var _jariyaMemoryDb: PersistedDatabase | undefined;
}

function createSeedDatabase(): PersistedDatabase {
  const now = new Date().toISOString();
  const tx1Alloc = calculateFundAllocation(15_000_000, 'WAQAF');
  const tx2Alloc = calculateFundAllocation(5_000_000, 'SHODAQOH');
  const tx3Alloc = calculateFundAllocation(2_500_000, 'INFAQ');
  const tx4Alloc = calculateFundAllocation(1_250_000, 'WAQAF');

  return {
    receiptSequence: 5,
    settings: {
      id: 'default',
      brandName: 'jariyamu',
      institutionSubtitle: 'Pondok Pesantren Trubus Iman · Kalimantan Timur',
      heroHeadline: 'Menjaga Amanah Waqaf & Infaq untuk Generasi Qur’ani',
      heroSubheadline:
        'jariyamu adalah platform filantropi digital resmi Pondok Pesantren Trubus Iman. Setiap rupiah teraudit otomatis dengan pembagian syariah transparan dan kuitansi digital terverifikasi.',
      heroImageUrl: '/src/assets/images/hero_pesantren_trubus_iman_1795944737160.jpg',
      announcementText:
        'Pembangunan Tahap II Masjid Jami’ & Asrama Tahfidz Trubus Iman sedang berjalan — laporan mutasi diperbarui setiap hari.',
      bankName: 'Bank Syariah Indonesia (BSI)',
      bankAccountNumber: '7192-011-004829',
      bankAccountHolder: 'Yayasan Pondok Pesantren Trubus Iman',
      contactWhatsapp: '+62 811-540-2011',
      footerTagline:
        'Dikelola oleh Lazis & Nazhir Resmi Pondok Pesantren Trubus Iman dengan standar pelaporan amanah dan audit berkala.',
      waqafDescription: DEFAULT_CATEGORY_DESCRIPTIONS.WAQAF,
      infaqDescription: DEFAULT_CATEGORY_DESCRIPTIONS.INFAQ,
      shodaqohDescription: DEFAULT_CATEGORY_DESCRIPTIONS.SHODAQOH,
      adminPasscodeHash: null,
      updatedAt: now,
    },
    programs: [
      {
        id: 'prog-masjid-waqaf',
        title: 'Waqaf Pembangunan Masjid Jami’ & Asrama Santri',
        category: 'WAQAF',
        summary:
          'Pembangunan ruang shalat utama berkapasitas 1.200 jamaah serta asrama terpadu berarsitektur kayu tropis untuk santri mukim.',
        targetIdr: 850_000_000,
        collectedBaseIdr: 412_000_000,
        imageUrl: '/src/assets/images/program_masjid_waqaf_1795944737275.jpg',
        locationLabel: 'Kompleks Utama Trubus Iman',
      },
      {
        id: 'prog-beasiswa-tahfidz',
        title: 'Shodaqoh Beasiswa Santri Penghafal Al-Qur’an',
        category: 'SHODAQOH',
        summary:
          'Kafalah pendidikan penuh, kebutuhan kitab, dan pembinaan intensif bagi 120 santri yatim dan dhuafa program tahfidz bersanad.',
        targetIdr: 320_000_000,
        collectedBaseIdr: 184_500_000,
        imageUrl: '/src/assets/images/program_beasiswa_santri_1795944737994.jpg',
        locationLabel: 'Ma’had Tahfidz Putra & Putri',
      },
      {
        id: 'prog-infaq-fasilitas',
        title: 'Infaq Perpustakaan Digital & Laboratorium Sains',
        category: 'INFAQ',
        summary:
          'Pengadaan perangkat laboratorium terapan, koleksi kitab turats, dan jaringan pembelajaran terpadu untuk santri Tsanawiyah dan Aliyah.',
        targetIdr: 240_000_000,
        collectedBaseIdr: 136_000_000,
        imageUrl: '/src/assets/images/superapp_pesantren_showcase_1795944736675.jpg',
        locationLabel: 'Gedung Akademik Terpadu',
      },
    ],
    donors: [
      {
        id: 'dnr-1',
        fullName: 'H. Rahmat Hidayatullah',
        email: 'rahmat.h@example.id',
        whatsapp: '08125501122',
        city: 'Balikpapan',
        isAnonymous: false,
        createdAt: '2026-11-24T08:15:00.000Z',
      },
      {
        id: 'dnr-2',
        fullName: 'Hj. Siti Aminah',
        email: 'siti.aminah@example.id',
        whatsapp: '081344990011',
        city: 'Samarinda',
        isAnonymous: false,
        createdAt: '2026-11-26T10:30:00.000Z',
      },
      {
        id: 'dnr-3',
        fullName: 'Keluarga Besar Ust. Ridwan',
        email: 'ridwan.keluarga@example.id',
        whatsapp: '081188223344',
        city: 'Tanah Grogot',
        isAnonymous: false,
        createdAt: '2026-11-27T14:20:00.000Z',
      },
      {
        id: 'dnr-4',
        fullName: 'Hamba Allah',
        email: 'dermawan@example.id',
        whatsapp: '085211998877',
        city: 'Jakarta',
        isAnonymous: true,
        createdAt: '2026-11-28T16:45:00.000Z',
      },
    ],
    transactions: [
      {
        id: 'tx-1001',
        receiptCode: 'JTI-202611-0001',
        donorId: 'dnr-1',
        donorName: 'H. Rahmat Hidayatullah',
        donorEmail: 'rahmat.h@example.id',
        donorWhatsapp: '08125501122',
        isAnonymous: false,
        category: 'WAQAF',
        programId: 'prog-masjid-waqaf',
        programTitle: 'Waqaf Pembangunan Masjid Jami’ & Asrama Santri',
        amountIdr: 15_000_000,
        primaryShareIdr: tx1Alloc.primaryShareIdr,
        nazhirOpsIdr: tx1Alloc.nazhirOpsIdr,
        paymentMethod: 'BSI Virtual Account',
        prayerNote: 'Semoga menjadi amal jariyah bagi kedua orang tua kami.',
        verificationStatus: 'VERIFIED',
        verifiedBy: 'Bendahara Pesantren',
        verifiedAt: '2026-11-24T09:00:00.000Z',
        signatureHash: signReceiptPayload('JTI-202611-0001', 15_000_000),
        createdAt: '2026-11-24T08:15:00.000Z',
        updatedAt: '2026-11-24T09:00:00.000Z',
      },
      {
        id: 'tx-1002',
        receiptCode: 'JTI-202611-0002',
        donorId: 'dnr-2',
        donorName: 'Hj. Siti Aminah',
        donorEmail: 'siti.aminah@example.id',
        donorWhatsapp: '081344990011',
        isAnonymous: false,
        category: 'SHODAQOH',
        programId: 'prog-beasiswa-tahfidz',
        programTitle: 'Shodaqoh Beasiswa Santri Penghafal Al-Qur’an',
        amountIdr: 5_000_000,
        primaryShareIdr: tx2Alloc.primaryShareIdr,
        nazhirOpsIdr: tx2Alloc.nazhirOpsIdr,
        paymentMethod: 'Transfer Bank Syariah Indonesia',
        prayerNote: 'Mohon doa untuk kelancaran hafalan para santri.',
        verificationStatus: 'VERIFIED',
        verifiedBy: 'Bendahara Pesantren',
        verifiedAt: '2026-11-26T11:10:00.000Z',
        signatureHash: signReceiptPayload('JTI-202611-0002', 5_000_000),
        createdAt: '2026-11-26T10:30:00.000Z',
        updatedAt: '2026-11-26T11:10:00.000Z',
      },
      {
        id: 'tx-1003',
        receiptCode: 'JTI-202611-0003',
        donorId: 'dnr-3',
        donorName: 'Keluarga Besar Ust. Ridwan',
        donorEmail: 'ridwan.keluarga@example.id',
        donorWhatsapp: '081188223344',
        isAnonymous: false,
        category: 'INFAQ',
        programId: 'prog-infaq-fasilitas',
        programTitle: 'Infaq Perpustakaan Digital & Laboratorium Sains',
        amountIdr: 2_500_000,
        primaryShareIdr: tx3Alloc.primaryShareIdr,
        nazhirOpsIdr: tx3Alloc.nazhirOpsIdr,
        paymentMethod: 'QRIS Trubus Iman',
        prayerNote: 'Semoga bermanfaat untuk literasi santri.',
        verificationStatus: 'VERIFIED',
        verifiedBy: 'Bendahara Pesantren',
        verifiedAt: '2026-11-27T15:05:00.000Z',
        signatureHash: signReceiptPayload('JTI-202611-0003', 2_500_000),
        createdAt: '2026-11-27T14:20:00.000Z',
        updatedAt: '2026-11-27T15:05:00.000Z',
      },
      {
        id: 'tx-1004',
        receiptCode: 'JTI-202611-0004',
        donorId: 'dnr-4',
        donorName: 'Hamba Allah',
        donorEmail: 'dermawan@example.id',
        donorWhatsapp: '085211998877',
        isAnonymous: true,
        category: 'WAQAF',
        programId: 'prog-masjid-waqaf',
        programTitle: 'Waqaf Pembangunan Masjid Jami’ & Asrama Santri',
        amountIdr: 1_250_000,
        primaryShareIdr: tx4Alloc.primaryShareIdr,
        nazhirOpsIdr: tx4Alloc.nazhirOpsIdr,
        paymentMethod: 'QRIS Trubus Iman',
        prayerNote: 'Titip doa keberkahan keluarga.',
        verificationStatus: 'PENDING',
        createdAt: '2026-11-28T16:45:00.000Z',
        updatedAt: '2026-11-28T16:45:00.000Z',
      },
    ],
    superApps: [
      {
        id: 'app-wali-santri',
        slug: 'trubus-wali-santri',
        name: 'Trubus Wali Santri',
        tagline: 'Pantau hafalan, presensi, dan tagihan syariah santri secara langsung',
        description:
          'Aplikasi pendamping resmi wali santri untuk melihat laporan setoran tahfidz mingguan, perizinan kepulangan, serta pembayaran infaq bulanan terintegrasi kuitansi digital.',
        version: 'v3.2.1',
        packageName: 'id.trubusiman.walisantri',
        apkUrl: '/api/superapps/app-wali-santri/package.apk',
        fileSizeMb: '24.8 MB',
        minAndroid: 'Android 9.0+',
        downloadCount: 1420,
        isActive: true,
        updatedAt: '2026-11-20T09:00:00.000Z',
      },
      {
        id: 'app-tahfidz-muhafidz',
        slug: 'trubus-tahfidz-tracker',
        name: 'Trubus Tahfidz Tracker',
        tagline: 'Pencatatan setoran Al-Qur’an & mutabaah yaumiyah musyrif',
        description:
          'Perangkat kerja internal asatidz dan musyrif asrama untuk merekam ziyadah, murojaah, serta capaian ujian juziyah santri secara offline-first.',
        version: 'v2.8.0',
        packageName: 'id.trubusiman.tahfidz',
        apkUrl: '/api/superapps/app-tahfidz-muhafidz/package.apk',
        fileSizeMb: '18.4 MB',
        minAndroid: 'Android 8.1+',
        downloadCount: 386,
        isActive: true,
        updatedAt: '2026-11-15T10:30:00.000Z',
      },
      {
        id: 'app-koperasi-cashless',
        slug: 'trubus-smart-koperasi',
        name: 'Trubus Smart Koperasi',
        tagline: 'Transaksi non-tunai kartu santri dan laporan jajan harian',
        description:
          'Sistem kasir koperasi pesantren tanpa uang tunai dengan batas belanja harian yang dapat diatur langsung oleh orang tua dari aplikasi Wali Santri.',
        version: 'v1.9.4',
        packageName: 'id.trubusiman.koperasi',
        apkUrl: '/api/superapps/app-koperasi-cashless/package.apk',
        fileSizeMb: '15.2 MB',
        minAndroid: 'Android 9.0+',
        downloadCount: 612,
        isActive: true,
        updatedAt: '2026-11-10T14:00:00.000Z',
      },
    ],
    versions: [
      {
        id: 'ver-240',
        versionTag: 'v2.4.0',
        title: 'Peluncuran Ekosistem Jariya 6 Lapis & Kuitansi PDF Resmi',
        changelog:
          'Integrasi pembagian dana syariah otomatis (Waqaf 95/5, Infaq 90/10, Shodaqoh 92.5/7.5), generator kuitansi JARIYA-TRUBUS-IMAN-[ID].pdf, ekspor ledger Excel, dan peringatan Telegram real-time.',
        environment: 'production',
        checksum: 'sha256:8f41c09b3e',
        releasedBy: 'Tim IT Pondok Pesantren Trubus Iman',
        releasedAt: '2026-11-28T07:00:00.000Z',
      },
      {
        id: 'ver-232',
        versionTag: 'v2.3.2',
        title: 'Pembaruan Distribusi APK SuperApp Wali Santri v3.2.1',
        changelog:
          'Penambahan tautan bagikan langsung APK untuk wali santri baru dan optimasi indeks verifikasi status transaksi pada database PostgreSQL.',
        environment: 'production',
        checksum: 'sha256:4a92d17c10',
        releasedBy: 'Tim IT Pondok Pesantren Trubus Iman',
        releasedAt: '2026-11-20T09:00:00.000Z',
      },
    ],
  };
}

let cachedSupabase: SupabaseClient | null | undefined;

function isValidHttpUrl(value: string | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith('MY_')) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getSupabaseClient(): SupabaseClient | null {
  if (cachedSupabase !== undefined) return cachedSupabase;
  const url = process.env.SUPABASE_URL?.trim();
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || process.env.SUPABASE_ANON_KEY?.trim();

  if (!isValidHttpUrl(url) || !key || key.startsWith('MY_')) {
    cachedSupabase = null;
    return null;
  }

  try {
    cachedSupabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  } catch (err) {
    console.warn('Invalid Supabase client configuration, falling back to local store:', err);
    cachedSupabase = null;
  }
  return cachedSupabase;
}

export function isSupabaseEnabled(): boolean {
  return getSupabaseClient() !== null;
}

function readLocalDb(): PersistedDatabase {
  if (global._jariyaMemoryDb) {
    return global._jariyaMemoryDb;
  }
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DATA_FILE)) {
      const seed = createSeedDatabase();
      fs.writeFileSync(DATA_FILE, JSON.stringify(seed, null, 2), 'utf8');
      global._jariyaMemoryDb = seed;
      return seed;
    }
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as PersistedDatabase;
    parsed.settings.waqafDescription ||= DEFAULT_CATEGORY_DESCRIPTIONS.WAQAF;
    parsed.settings.infaqDescription ||= DEFAULT_CATEGORY_DESCRIPTIONS.INFAQ;
    parsed.settings.shodaqohDescription ||= DEFAULT_CATEGORY_DESCRIPTIONS.SHODAQOH;
    global._jariyaMemoryDb = parsed;
    return parsed;
  } catch (err) {
    console.warn('Filesystem read/write unavailable, using in-memory store:', err);
    const seed = createSeedDatabase();
    global._jariyaMemoryDb = seed;
    return seed;
  }
}

function writeLocalDb(db: PersistedDatabase): void {
  global._jariyaMemoryDb = db;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${DATA_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
    fs.renameSync(tmpFile, DATA_FILE);
  } catch (err) {
    console.warn('Filesystem persistence skipped (read-only environment):', err);
  }
}

async function ensureSupabaseSeeded(sb: SupabaseClient): Promise<void> {
  const { data: existingSettings, error } = await sb
    .from('site_settings')
    .select('id')
    .eq('id', 'default')
    .maybeSingle();

  if (error) {
    throw new Error(`Supabase query error: ${error.message}`);
  }
  if (existingSettings) return;

  const seed = createSeedDatabase();
  const baseSettingsRow = {
    id: seed.settings.id,
    brand_name: seed.settings.brandName,
    institution_subtitle: seed.settings.institutionSubtitle,
    hero_headline: seed.settings.heroHeadline,
    hero_subheadline: seed.settings.heroSubheadline,
    hero_image_url: seed.settings.heroImageUrl,
    announcement_text: seed.settings.announcementText,
    bank_name: seed.settings.bankName,
    bank_account_number: seed.settings.bankAccountNumber,
    bank_account_holder: seed.settings.bankAccountHolder,
    contact_whatsapp: seed.settings.contactWhatsapp,
    footer_tagline: seed.settings.footerTagline,
    admin_passcode_hash: seed.settings.adminPasscodeHash,
  };
  const { error: seedSettingsErr } = await sb.from('site_settings').upsert({
    ...baseSettingsRow,
    waqaf_description: seed.settings.waqafDescription,
    infaq_description: seed.settings.infaqDescription,
    shodaqoh_description: seed.settings.shodaqohDescription,
  });
  if (seedSettingsErr) {
    await sb.from('site_settings').upsert(baseSettingsRow);
  }

  // Seed donation_programs jika tabel sudah tersedia
  const { data: existingProg, error: progCheckErr } = await sb
    .from('donation_programs')
    .select('id')
    .limit(1);
  if (!progCheckErr && (!existingProg || existingProg.length === 0)) {
    for (const prog of seed.programs) {
      await sb.from('donation_programs').upsert({
        id: prog.id,
        title: prog.title,
        category: prog.category,
        summary: prog.summary,
        target_idr: prog.targetIdr,
        collected_base_idr: prog.collectedBaseIdr,
        image_url: prog.imageUrl,
        location_label: prog.locationLabel,
      });
    }
  }

  for (const donor of seed.donors) {
    await sb.from('donors').upsert({
      id: donor.id,
      full_name: donor.fullName,
      email: donor.email,
      whatsapp: donor.whatsapp,
      city: donor.city || null,
      is_anonymous: donor.isAnonymous,
      created_at: donor.createdAt,
    });
  }

  for (const tx of seed.transactions) {
    await sb.from('transactions').upsert({
      id: tx.id,
      receipt_code: tx.receiptCode,
      donor_id: tx.donorId,
      category: tx.category,
      program_id: tx.programId,
      program_title: tx.programTitle,
      amount_idr: tx.amountIdr,
      primary_share_idr: tx.primaryShareIdr,
      nazhir_ops_idr: tx.nazhirOpsIdr,
      payment_method: tx.paymentMethod,
      prayer_note: tx.prayerNote || null,
      verification_status: tx.verificationStatus,
      verified_by: tx.verifiedBy || null,
      verified_at: tx.verifiedAt || null,
      signature_hash: tx.signatureHash || null,
      created_at: tx.createdAt,
      updated_at: tx.updatedAt,
    });
  }

  for (const app of seed.superApps) {
    await sb.from('super_apps').upsert({
      id: app.id,
      slug: app.slug,
      name: app.name,
      tagline: app.tagline,
      description: app.description,
      version: app.version,
      package_name: app.packageName,
      apk_url: app.apkUrl,
      file_size_mb: app.fileSizeMb,
      min_android: app.minAndroid,
      download_count: app.downloadCount,
      is_active: app.isActive,
      updated_at: app.updatedAt,
    });
  }

  for (const ver of seed.versions) {
    await sb.from('app_versions').upsert({
      id: ver.id,
      version_tag: ver.versionTag,
      title: ver.title,
      changelog: ver.changelog,
      environment: ver.environment,
      checksum: ver.checksum || null,
      released_by: ver.releasedBy,
      released_at: ver.releasedAt,
    });
  }
}

export async function getAdminPasscodeHashFromStore(): Promise<string | null> {
  const sb = getSupabaseClient();
  if (sb) {
    try {
      await ensureSupabaseSeeded(sb);
      const { data, error } = await sb
        .from('site_settings')
        .select('admin_passcode_hash')
        .eq('id', 'default')
        .single();
      if (error) throw new Error(error.message);
      return (data?.admin_passcode_hash as string | null) ?? null;
    } catch (err) {
      console.warn('Supabase admin passcode read failed, using fallback store:', err);
    }
  }
  const db = readLocalDb();
  return db.settings.adminPasscodeHash ?? null;
}

export async function saveAdminPasscodeHashToStore(hash: string): Promise<void> {
  const sb = getSupabaseClient();
  if (sb) {
    await ensureSupabaseSeeded(sb);
    const { error } = await sb
      .from('site_settings')
      .update({ admin_passcode_hash: hash, updated_at: new Date().toISOString() })
      .eq('id', 'default');
    if (error) throw new Error(error.message);
    return;
  }
  const db = readLocalDb();
  db.settings.adminPasscodeHash = hash;
  db.settings.updatedAt = new Date().toISOString();
  writeLocalDb(db);
}

function stripSettingsSecret(
  settings: SiteSettings & { adminPasscodeHash?: string | null }
): SiteSettings {
  const { adminPasscodeHash: _omit, ...publicSettings } = settings;
  return publicSettings;
}

function maskPublicTransaction(tx: DonationTransaction): DonationTransaction {
  return {
    ...tx,
    donorName: tx.isAnonymous ? 'Hamba Allah' : tx.donorName,
    donorEmail: '',
    donorWhatsapp: '',
  };
}

const META_PROGRAMS_ID = '__programs_json';
const META_SHARIA_GUIDES_ID = '__sharia_guides_json';

async function readSupabaseMetaJson<T>(sb: SupabaseClient, id: string): Promise<T | null> {
  try {
    const { data, error } = await sb
      .from('site_settings')
      .select('hero_subheadline')
      .eq('id', id)
      .maybeSingle();
    if (error || !data?.hero_subheadline) return null;
    return JSON.parse(data.hero_subheadline as string) as T;
  } catch {
    return null;
  }
}

async function writeSupabaseMetaJson(
  sb: SupabaseClient,
  id: string,
  payload: unknown
): Promise<boolean> {
  try {
    const now = new Date().toISOString();
    const { error } = await sb.from('site_settings').upsert({
      id,
      brand_name: '__system_meta__',
      institution_subtitle: '__system_meta__',
      hero_headline: id,
      hero_subheadline: JSON.stringify(payload),
      hero_image_url: '/logo-jariyamu.svg',
      announcement_text: '__system_meta__',
      bank_name: '__system_meta__',
      bank_account_number: '0000',
      bank_account_holder: '__system_meta__',
      contact_whatsapp: '0000',
      footer_tagline: '__system_meta__',
      updated_at: now,
    });
    return !error;
  } catch {
    return false;
  }
}

export async function getBootstrapData(includeSensitive = false): Promise<BootstrapPayload> {
  const localDbFallback = readLocalDb();
  const sb = getSupabaseClient();

  if (sb) {
    try {
      await ensureSupabaseSeeded(sb);
      const [settingsRes, donorsRes, txRes, appsRes, verRes, progRes, metaProg, metaGuides] =
        await Promise.all([
          sb.from('site_settings').select('*').eq('id', 'default').single(),
          sb.from('donors').select('*'),
          sb.from('transactions').select('*').order('created_at', { ascending: false }),
          sb.from('super_apps').select('*').order('updated_at', { ascending: false }),
          sb.from('app_versions').select('*').order('released_at', { ascending: false }),
          sb.from('donation_programs').select('*').order('created_at', { ascending: true }),
          readSupabaseMetaJson<DonationProgram[]>(sb, META_PROGRAMS_ID),
          readSupabaseMetaJson<{
            waqafDescription?: string;
            infaqDescription?: string;
            shodaqohDescription?: string;
          }>(sb, META_SHARIA_GUIDES_ID),
        ]);

      if (settingsRes.error) throw new Error(settingsRes.error.message);
      if (donorsRes.error) throw new Error(donorsRes.error.message);
      if (txRes.error) throw new Error(txRes.error.message);
      if (appsRes.error) throw new Error(appsRes.error.message);
      if (verRes.error) throw new Error(verRes.error.message);

      let programs: DonationProgram[] =
        Array.isArray(metaProg) ? metaProg : localDbFallback.programs;

      if (!progRes.error && progRes.data) {
        if (progRes.data.length === 0) {
          const seedPrograms =
            Array.isArray(metaProg) && metaProg.length > 0
              ? metaProg
              : createSeedDatabase().programs;
          for (const prog of seedPrograms) {
            await sb.from('donation_programs').upsert({
              id: prog.id,
              title: prog.title,
              category: prog.category,
              summary: prog.summary,
              target_idr: prog.targetIdr,
              collected_base_idr: prog.collectedBaseIdr,
              image_url: prog.imageUrl,
              location_label: prog.locationLabel,
            });
          }
          programs = seedPrograms;
        } else {
          programs = progRes.data.map((p) => ({
            id: p.id as string,
            title: p.title as string,
            category: p.category as DonationCategory,
            summary: p.summary as string,
            targetIdr: Number(p.target_idr),
            collectedBaseIdr: Number(p.collected_base_idr),
            imageUrl: p.image_url as string,
            locationLabel: p.location_label as string,
          }));
        }
      }

      const donorMap = new Map<string, DonorRecord>();
      for (const d of donorsRes.data) {
        donorMap.set(d.id as string, {
          id: d.id as string,
          fullName: d.full_name as string,
          email: d.email as string,
          whatsapp: d.whatsapp as string,
          city: (d.city as string | null) ?? undefined,
          isAnonymous: Boolean(d.is_anonymous),
          createdAt: d.created_at as string,
        });
      }

      const transactions: DonationTransaction[] = txRes.data.map((row) => {
        const donor = donorMap.get(row.donor_id as string);
        const tx: DonationTransaction = {
          id: row.id as string,
          receiptCode: row.receipt_code as string,
          donorId: row.donor_id as string,
          donorName: donor?.fullName || 'Donatur Trubus Iman',
          donorEmail: donor?.email || '',
          donorWhatsapp: donor?.whatsapp || '',
          isAnonymous: donor?.isAnonymous ?? false,
          category: row.category as DonationCategory,
          programId: row.program_id as string,
          programTitle: row.program_title as string,
          amountIdr: Number(row.amount_idr),
          primaryShareIdr: Number(row.primary_share_idr),
          nazhirOpsIdr: Number(row.nazhir_ops_idr),
          paymentMethod: row.payment_method as string,
          prayerNote: (row.prayer_note as string | null) ?? undefined,
          verificationStatus: row.verification_status as VerificationStatus,
          verifiedBy: (row.verified_by as string | null) ?? undefined,
          verifiedAt: (row.verified_at as string | null) ?? undefined,
          signatureHash: (row.signature_hash as string | null) ?? undefined,
          createdAt: row.created_at as string,
          updatedAt: row.updated_at as string,
        };
        return includeSensitive ? tx : maskPublicTransaction(tx);
      });

      const s = settingsRes.data;
      const settings: SiteSettings = {
        id: s.id as string,
        brandName: s.brand_name as string,
        institutionSubtitle: s.institution_subtitle as string,
        heroHeadline: s.hero_headline as string,
        heroSubheadline: s.hero_subheadline as string,
        heroImageUrl: s.hero_image_url as string,
        announcementText: s.announcement_text as string,
        bankName: s.bank_name as string,
        bankAccountNumber: s.bank_account_number as string,
        bankAccountHolder: s.bank_account_holder as string,
        contactWhatsapp: s.contact_whatsapp as string,
        footerTagline: s.footer_tagline as string,
        waqafDescription:
          (s.waqaf_description as string | null) ||
          metaGuides?.waqafDescription ||
          localDbFallback.settings.waqafDescription ||
          DEFAULT_CATEGORY_DESCRIPTIONS.WAQAF,
        infaqDescription:
          (s.infaq_description as string | null) ||
          metaGuides?.infaqDescription ||
          localDbFallback.settings.infaqDescription ||
          DEFAULT_CATEGORY_DESCRIPTIONS.INFAQ,
        shodaqohDescription:
          (s.shodaqoh_description as string | null) ||
          metaGuides?.shodaqohDescription ||
          localDbFallback.settings.shodaqohDescription ||
          DEFAULT_CATEGORY_DESCRIPTIONS.SHODAQOH,
        updatedAt: s.updated_at as string,
      };

      const superApps: SuperAppItem[] = appsRes.data.map((a) => ({
        id: a.id as string,
        slug: a.slug as string,
        name: a.name as string,
        tagline: a.tagline as string,
        description: a.description as string,
        version: a.version as string,
        packageName: a.package_name as string,
        apkUrl: a.apk_url as string,
        fileSizeMb: a.file_size_mb as string,
        minAndroid: a.min_android as string,
        downloadCount: Number(a.download_count),
        isActive: Boolean(a.is_active),
        updatedAt: a.updated_at as string,
      }));

      const versions: AppVersionEntry[] = verRes.data.map((v) => ({
        id: v.id as string,
        versionTag: v.version_tag as string,
        title: v.title as string,
        changelog: v.changelog as string,
        environment: v.environment as string,
        checksum: (v.checksum as string | null) ?? undefined,
        releasedBy: v.released_by as string,
        releasedAt: v.released_at as string,
      }));

      const stats = computeStats(transactions, programs.length);
      return {
        settings,
        programs,
        transactions,
        donorsCount: donorMap.size,
        superApps,
        versions,
        stats,
      };
    } catch (err) {
      console.warn('Supabase bootstrap failed (run 001_initial_schema.sql?), using fallback store:', err);
    }
  }

  const db = readLocalDb();
  const sortedTx = [...db.transactions].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const txs = includeSensitive ? sortedTx : sortedTx.map(maskPublicTransaction);
  return {
    settings: stripSettingsSecret(db.settings),
    programs: db.programs,
    transactions: txs,
    donorsCount: db.donors.length,
    superApps: db.superApps,
    versions: [...db.versions].sort(
      (a, b) => new Date(b.releasedAt).getTime() - new Date(a.releasedAt).getTime()
    ),
    stats: computeStats(sortedTx, db.programs.length),
  };
}

function computeStats(transactions: DonationTransaction[], programsCount: number) {
  let totalVerifiedIdr = 0;
  let totalPendingIdr = 0;
  let verifiedCount = 0;
  let pendingCount = 0;

  for (const tx of transactions) {
    if (tx.verificationStatus === 'VERIFIED') {
      totalVerifiedIdr += tx.amountIdr;
      verifiedCount += 1;
    } else if (tx.verificationStatus === 'PENDING') {
      totalPendingIdr += tx.amountIdr;
      pendingCount += 1;
    }
  }

  return {
    totalVerifiedIdr,
    totalPendingIdr,
    verifiedCount,
    pendingCount,
    activeProgramsCount: programsCount,
  };
}

export interface CreateDonationInput {
  fullName: string;
  email: string;
  whatsapp: string;
  city?: string;
  isAnonymous?: boolean;
  category: DonationCategory;
  programId: string;
  amountIdr: number;
  paymentMethod: string;
  prayerNote?: string;
}

export async function createDonation(input: CreateDonationInput): Promise<DonationTransaction> {
  const allocation = calculateFundAllocation(input.amountIdr, input.category);
  const now = new Date().toISOString();
  const donorId = `dnr-${crypto.randomBytes(5).toString('hex')}`;
  const txId = `tx-${crypto.randomBytes(5).toString('hex')}`;
  const sb = getSupabaseClient();
  const localDb = readLocalDb();
  let availablePrograms = localDb.programs;

  if (sb) {
    const { data: progRows, error: progErr } = await sb
      .from('donation_programs')
      .select('*');
    if (!progErr && progRows && progRows.length > 0) {
      availablePrograms = progRows.map((p) => ({
        id: p.id as string,
        title: p.title as string,
        category: p.category as DonationCategory,
        summary: p.summary as string,
        targetIdr: Number(p.target_idr),
        collectedBaseIdr: Number(p.collected_base_idr),
        imageUrl: p.image_url as string,
        locationLabel: p.location_label as string,
      }));
    } else if (progErr) {
      const metaProg = await readSupabaseMetaJson<DonationProgram[]>(sb, META_PROGRAMS_ID);
      if (Array.isArray(metaProg) && metaProg.length > 0) {
        availablePrograms = metaProg;
      }
    }
  }

  const program =
    availablePrograms.find((p) => p.id === input.programId) ||
    availablePrograms[0] ||
    createSeedDatabase().programs[0];

  if (sb) {
    await ensureSupabaseSeeded(sb);
    const { count } = await sb
      .from('transactions')
      .select('id', { count: 'exact', head: true });
    const seq = (count || 0) + 1;
    const receiptCode = generateReceiptCode(seq);
    const signatureHash = signReceiptPayload(receiptCode, input.amountIdr);

    const { error: donorErr } = await sb.from('donors').insert({
      id: donorId,
      full_name: input.fullName,
      email: input.email,
      whatsapp: input.whatsapp,
      city: input.city || null,
      is_anonymous: Boolean(input.isAnonymous),
      created_at: now,
    });
    if (donorErr) throw new Error(donorErr.message);

    const { error: txErr } = await sb.from('transactions').insert({
      id: txId,
      receipt_code: receiptCode,
      donor_id: donorId,
      category: input.category,
      program_id: program.id,
      program_title: program.title,
      amount_idr: input.amountIdr,
      primary_share_idr: allocation.primaryShareIdr,
      nazhir_ops_idr: allocation.nazhirOpsIdr,
      payment_method: input.paymentMethod,
      prayer_note: input.prayerNote || null,
      verification_status: 'PENDING',
      signature_hash: signatureHash,
      created_at: now,
      updated_at: now,
    });
    if (txErr) throw new Error(txErr.message);

    return {
      id: txId,
      receiptCode,
      donorId,
      donorName: input.isAnonymous ? 'Hamba Allah' : input.fullName,
      donorEmail: input.email,
      donorWhatsapp: input.whatsapp,
      isAnonymous: Boolean(input.isAnonymous),
      category: input.category,
      programId: program.id,
      programTitle: program.title,
      amountIdr: input.amountIdr,
      primaryShareIdr: allocation.primaryShareIdr,
      nazhirOpsIdr: allocation.nazhirOpsIdr,
      paymentMethod: input.paymentMethod,
      prayerNote: input.prayerNote,
      verificationStatus: 'PENDING',
      signatureHash,
      createdAt: now,
      updatedAt: now,
    };
  }

  const db = readLocalDb();
  const receiptCode = generateReceiptCode(db.receiptSequence);
  db.receiptSequence += 1;

  const newDonor: DonorRecord = {
    id: donorId,
    fullName: input.fullName,
    email: input.email,
    whatsapp: input.whatsapp,
    city: input.city,
    isAnonymous: Boolean(input.isAnonymous),
    createdAt: now,
  };
  db.donors.push(newDonor);

  const signatureHash = signReceiptPayload(receiptCode, input.amountIdr);
  const newTx: DonationTransaction = {
    id: txId,
    receiptCode,
    donorId,
    donorName: input.fullName,
    donorEmail: input.email,
    donorWhatsapp: input.whatsapp,
    isAnonymous: Boolean(input.isAnonymous),
    category: input.category,
    programId: program.id,
    programTitle: program.title,
    amountIdr: input.amountIdr,
    primaryShareIdr: allocation.primaryShareIdr,
    nazhirOpsIdr: allocation.nazhirOpsIdr,
    paymentMethod: input.paymentMethod,
    prayerNote: input.prayerNote,
    verificationStatus: 'PENDING',
    signatureHash,
    createdAt: now,
    updatedAt: now,
  };

  db.transactions.unshift(newTx);
  writeLocalDb(db);
  return maskPublicTransaction(newTx);
}

export async function findTransactionByReceipt(
  receiptCode: string
): Promise<DonationTransaction | null> {
  const payload = await getBootstrapData(false);
  return (
    payload.transactions.find(
      (tx) => tx.receiptCode.toLowerCase() === receiptCode.trim().toLowerCase()
    ) || null
  );
}

export async function updateTransactionAdmin(
  id: string,
  updates: {
    verificationStatus?: VerificationStatus;
    amountIdr?: number;
    category?: DonationCategory;
    prayerNote?: string;
    verifiedBy?: string;
  }
): Promise<DonationTransaction | null> {
  const now = new Date().toISOString();
  const sb = getSupabaseClient();

  if (sb) {
    const { data: existing, error } = await sb
      .from('transactions')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!existing) return null;

    const nextAmount = updates.amountIdr ?? Number(existing.amount_idr);
    const nextCategory = (updates.category ?? existing.category) as DonationCategory;
    const alloc = calculateFundAllocation(nextAmount, nextCategory);
    const nextStatus = (updates.verificationStatus ??
      existing.verification_status) as VerificationStatus;
    const signatureHash = signReceiptPayload(existing.receipt_code as string, nextAmount);

    const { error: updateErr } = await sb
      .from('transactions')
      .update({
        amount_idr: nextAmount,
        category: nextCategory,
        primary_share_idr: alloc.primaryShareIdr,
        nazhir_ops_idr: alloc.nazhirOpsIdr,
        prayer_note:
          updates.prayerNote !== undefined ? updates.prayerNote : existing.prayer_note,
        verification_status: nextStatus,
        verified_by:
          nextStatus === 'VERIFIED' ? updates.verifiedBy || 'Admin Trubus Iman' : null,
        verified_at: nextStatus === 'VERIFIED' ? now : null,
        signature_hash: signatureHash,
        updated_at: now,
      })
      .eq('id', id);

    if (updateErr) throw new Error(updateErr.message);

    const full = await getBootstrapData(true);
    return full.transactions.find((t) => t.id === id) || null;
  }

  const db = readLocalDb();
  const idx = db.transactions.findIndex((t) => t.id === id);
  if (idx === -1) return null;

  const current = db.transactions[idx];
  const nextAmount = updates.amountIdr ?? current.amountIdr;
  const nextCategory = updates.category ?? current.category;
  const alloc = calculateFundAllocation(nextAmount, nextCategory);
  const nextStatus = updates.verificationStatus ?? current.verificationStatus;

  const updated: DonationTransaction = {
    ...current,
    amountIdr: nextAmount,
    category: nextCategory,
    primaryShareIdr: alloc.primaryShareIdr,
    nazhirOpsIdr: alloc.nazhirOpsIdr,
    prayerNote: updates.prayerNote !== undefined ? updates.prayerNote : current.prayerNote,
    verificationStatus: nextStatus,
    verifiedBy:
      nextStatus === 'VERIFIED' ? updates.verifiedBy || 'Admin Trubus Iman' : undefined,
    verifiedAt: nextStatus === 'VERIFIED' ? now : undefined,
    signatureHash: signReceiptPayload(current.receiptCode, nextAmount),
    updatedAt: now,
  };

  db.transactions[idx] = updated;
  writeLocalDb(db);
  return updated;
}

export async function deleteTransactionAdmin(id: string): Promise<boolean> {
  const sb = getSupabaseClient();
  if (sb) {
    const { error, count } = await sb
      .from('transactions')
      .delete({ count: 'exact' })
      .eq('id', id);
    if (error) throw new Error(error.message);
    return (count ?? 0) > 0;
  }

  const db = readLocalDb();
  const initialLen = db.transactions.length;
  db.transactions = db.transactions.filter((t) => t.id !== id);
  if (db.transactions.length === initialLen) return false;
  writeLocalDb(db);
  return true;
}

export async function updateSiteSettingsAdmin(
  patch: Partial<SiteSettings>
): Promise<SiteSettings> {
  const now = new Date().toISOString();
  const sb = getSupabaseClient();

  // Selalu simpan ke fallback store juga agar kolom deskripsi Syariah tetap bertahan meski migrasi 002 belum dijalankan
  const localDb = readLocalDb();
  localDb.settings = {
    ...localDb.settings,
    ...patch,
    id: 'default',
    updatedAt: now,
  };
  writeLocalDb(localDb);

  if (sb) {
    await ensureSupabaseSeeded(sb);
    const corePayload = {
      ...(patch.brandName !== undefined ? { brand_name: patch.brandName } : {}),
      ...(patch.institutionSubtitle !== undefined
        ? { institution_subtitle: patch.institutionSubtitle }
        : {}),
      ...(patch.heroHeadline !== undefined ? { hero_headline: patch.heroHeadline } : {}),
      ...(patch.heroSubheadline !== undefined
        ? { hero_subheadline: patch.heroSubheadline }
        : {}),
      ...(patch.heroImageUrl !== undefined ? { hero_image_url: patch.heroImageUrl } : {}),
      ...(patch.announcementText !== undefined
        ? { announcement_text: patch.announcementText }
        : {}),
      ...(patch.bankName !== undefined ? { bank_name: patch.bankName } : {}),
      ...(patch.bankAccountNumber !== undefined
        ? { bank_account_number: patch.bankAccountNumber }
        : {}),
      ...(patch.bankAccountHolder !== undefined
        ? { bank_account_holder: patch.bankAccountHolder }
        : {}),
      ...(patch.contactWhatsapp !== undefined
        ? { contact_whatsapp: patch.contactWhatsapp }
        : {}),
      ...(patch.footerTagline !== undefined ? { footer_tagline: patch.footerTagline } : {}),
      updated_at: now,
    };

    const extendedPayload = {
      ...corePayload,
      ...(patch.waqafDescription !== undefined
        ? { waqaf_description: patch.waqafDescription }
        : {}),
      ...(patch.infaqDescription !== undefined
        ? { infaq_description: patch.infaqDescription }
        : {}),
      ...(patch.shodaqohDescription !== undefined
        ? { shodaqoh_description: patch.shodaqohDescription }
        : {}),
    };

    const { error } = await sb
      .from('site_settings')
      .update(extendedPayload)
      .eq('id', 'default');

    if (error) {
      // Fallback bila kolom waqaf_description/infaq_description/shodaqoh_description belum dimigrasi di Supabase
      const { error: coreErr } = await sb
        .from('site_settings')
        .update(corePayload)
        .eq('id', 'default');
      if (coreErr) throw new Error(coreErr.message);

      if (
        patch.waqafDescription !== undefined ||
        patch.infaqDescription !== undefined ||
        patch.shodaqohDescription !== undefined
      ) {
        const existingGuides =
          (await readSupabaseMetaJson<{
            waqafDescription?: string;
            infaqDescription?: string;
            shodaqohDescription?: string;
          }>(sb, META_SHARIA_GUIDES_ID)) || {};
        await writeSupabaseMetaJson(sb, META_SHARIA_GUIDES_ID, {
          waqafDescription:
            patch.waqafDescription ??
            existingGuides.waqafDescription ??
            localDb.settings.waqafDescription,
          infaqDescription:
            patch.infaqDescription ??
            existingGuides.infaqDescription ??
            localDb.settings.infaqDescription,
          shodaqohDescription:
            patch.shodaqohDescription ??
            existingGuides.shodaqohDescription ??
            localDb.settings.shodaqohDescription,
        });
      }
    }

    const full = await getBootstrapData(true);
    return full.settings;
  }

  return stripSettingsSecret(localDb.settings);
}

export async function upsertProgramAdmin(
  input: Omit<DonationProgram, 'id'> & { id?: string }
): Promise<DonationProgram> {
  const now = new Date().toISOString();
  const id = input.id?.trim() || `prog-${crypto.randomBytes(4).toString('hex')}`;
  const program: DonationProgram = {
    id,
    title: input.title,
    category: input.category,
    summary: input.summary,
    targetIdr: input.targetIdr,
    collectedBaseIdr: input.collectedBaseIdr,
    imageUrl: input.imageUrl,
    locationLabel: input.locationLabel,
  };

  const sb = getSupabaseClient();
  if (sb) {
    const { error } = await sb.from('donation_programs').upsert({
      id: program.id,
      title: program.title,
      category: program.category,
      summary: program.summary,
      target_idr: program.targetIdr,
      collected_base_idr: program.collectedBaseIdr,
      image_url: program.imageUrl,
      location_label: program.locationLabel,
      updated_at: now,
    });
    if (!error) {
      return program;
    }
    console.warn('Supabase donation_programs upsert using site_settings meta store:', error.message);
    const current =
      (await readSupabaseMetaJson<DonationProgram[]>(sb, META_PROGRAMS_ID)) ||
      readLocalDb().programs;
    const idx = current.findIndex((p) => p.id === id);
    const nextPrograms = [...current];
    if (idx >= 0) {
      nextPrograms[idx] = program;
    } else {
      nextPrograms.push(program);
    }
    await writeSupabaseMetaJson(sb, META_PROGRAMS_ID, nextPrograms);
    return program;
  }

  const db = readLocalDb();
  const idx = db.programs.findIndex((p) => p.id === id);
  if (idx >= 0) {
    db.programs[idx] = program;
  } else {
    db.programs.push(program);
  }
  writeLocalDb(db);
  return program;
}

export async function deleteProgramAdmin(id: string): Promise<boolean> {
  const sb = getSupabaseClient();
  if (sb) {
    const { error, count } = await sb
      .from('donation_programs')
      .delete({ count: 'exact' })
      .eq('id', id);
    if (!error) {
      return (count ?? 0) > 0;
    }
    console.warn('Supabase donation_programs delete using site_settings meta store:', error.message);
    const current =
      (await readSupabaseMetaJson<DonationProgram[]>(sb, META_PROGRAMS_ID)) ||
      readLocalDb().programs;
    const nextPrograms = current.filter((p) => p.id !== id);
    if (nextPrograms.length === current.length) return false;
    await writeSupabaseMetaJson(sb, META_PROGRAMS_ID, nextPrograms);
    return true;
  }

  const db = readLocalDb();
  const before = db.programs.length;
  db.programs = db.programs.filter((p) => p.id !== id);
  if (db.programs.length === before) return false;
  writeLocalDb(db);
  return true;
}

export async function incrementSuperAppDownload(id: string): Promise<SuperAppItem | null> {
  const sb = getSupabaseClient();
  if (sb) {
    const { data: app, error } = await sb
      .from('super_apps')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!app) return null;

    const nextCount = Number(app.download_count) + 1;
    const { error: updErr } = await sb
      .from('super_apps')
      .update({ download_count: nextCount })
      .eq('id', id);
    if (updErr) throw new Error(updErr.message);

    return {
      id: app.id as string,
      slug: app.slug as string,
      name: app.name as string,
      tagline: app.tagline as string,
      description: app.description as string,
      version: app.version as string,
      packageName: app.package_name as string,
      apkUrl: app.apk_url as string,
      fileSizeMb: app.file_size_mb as string,
      minAndroid: app.min_android as string,
      downloadCount: nextCount,
      isActive: Boolean(app.is_active),
      updatedAt: app.updated_at as string,
    };
  }

  const db = readLocalDb();
  const app = db.superApps.find((item) => item.id === id);
  if (!app) return null;
  app.downloadCount += 1;
  writeLocalDb(db);
  return app;
}

export async function upsertSuperAppAdmin(
  input: Omit<SuperAppItem, 'id' | 'downloadCount' | 'updatedAt'> & { id?: string }
): Promise<SuperAppItem> {
  const now = new Date().toISOString();
  const id = input.id || `app-${crypto.randomBytes(4).toString('hex')}`;
  const sb = getSupabaseClient();

  if (sb) {
    const { data: existing } = await sb
      .from('super_apps')
      .select('download_count')
      .eq('id', id)
      .maybeSingle();

    const downloadCount = existing ? Number(existing.download_count) : 0;
    const { error } = await sb.from('super_apps').upsert({
      id,
      slug: input.slug,
      name: input.name,
      tagline: input.tagline,
      description: input.description,
      version: input.version,
      package_name: input.packageName,
      apk_url: input.apkUrl,
      file_size_mb: input.fileSizeMb,
      min_android: input.minAndroid,
      download_count: downloadCount,
      is_active: input.isActive,
      updated_at: now,
    });
    if (error) throw new Error(error.message);

    return { ...input, id, downloadCount, updatedAt: now };
  }

  const db = readLocalDb();
  const idx = db.superApps.findIndex((a) => a.id === id);
  const record: SuperAppItem = {
    ...input,
    id,
    downloadCount: idx >= 0 ? db.superApps[idx].downloadCount : 0,
    updatedAt: now,
  };
  if (idx >= 0) {
    db.superApps[idx] = record;
  } else {
    db.superApps.unshift(record);
  }
  writeLocalDb(db);
  return record;
}

export async function updateSuperAppVisibilityAdmin(
  id: string,
  isActive: boolean
): Promise<SuperAppItem | null> {
  const now = new Date().toISOString();
  const sb = getSupabaseClient();

  if (sb) {
    const { data: updated, error } = await sb
      .from('super_apps')
      .update({ is_active: isActive, updated_at: now })
      .eq('id', id)
      .select('*')
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!updated) return null;

    return {
      id: updated.id as string,
      slug: updated.slug as string,
      name: updated.name as string,
      tagline: updated.tagline as string,
      description: updated.description as string,
      version: updated.version as string,
      packageName: updated.package_name as string,
      apkUrl: updated.apk_url as string,
      fileSizeMb: updated.file_size_mb as string,
      minAndroid: updated.min_android as string,
      downloadCount: Number(updated.download_count),
      isActive: Boolean(updated.is_active),
      updatedAt: updated.updated_at as string,
    };
  }

  const db = readLocalDb();
  const app = db.superApps.find((item) => item.id === id);
  if (!app) return null;
  app.isActive = isActive;
  app.updatedAt = now;
  writeLocalDb(db);
  return app;
}

export async function deleteSuperAppAdmin(id: string): Promise<boolean> {
  const sb = getSupabaseClient();
  if (sb) {
    const { error, count } = await sb
      .from('super_apps')
      .delete({ count: 'exact' })
      .eq('id', id);
    if (error) throw new Error(error.message);
    return (count ?? 0) > 0;
  }

  const db = readLocalDb();
  const before = db.superApps.length;
  db.superApps = db.superApps.filter((a) => a.id !== id);
  if (db.superApps.length === before) return false;
  writeLocalDb(db);
  return true;
}

export async function createAppVersionAdmin(input: {
  versionTag: string;
  title: string;
  changelog: string;
  environment: string;
  releasedBy?: string;
}): Promise<AppVersionEntry> {
  const now = new Date().toISOString();
  const id = `ver-${crypto.randomBytes(4).toString('hex')}`;
  const checksum = `sha256:${crypto
    .createHash('sha256')
    .update(`${input.versionTag}:${now}`)
    .digest('hex')
    .slice(0, 10)}`;

  const entry: AppVersionEntry = {
    id,
    versionTag: input.versionTag,
    title: input.title,
    changelog: input.changelog,
    environment: input.environment || 'production',
    checksum,
    releasedBy: input.releasedBy || 'Tim IT Pondok Pesantren Trubus Iman',
    releasedAt: now,
  };

  const sb = getSupabaseClient();
  if (sb) {
    const { error } = await sb.from('app_versions').insert({
      id: entry.id,
      version_tag: entry.versionTag,
      title: entry.title,
      changelog: entry.changelog,
      environment: entry.environment,
      checksum: entry.checksum,
      released_by: entry.releasedBy,
      released_at: entry.releasedAt,
    });
    if (error) throw new Error(error.message);
    return entry;
  }

  const db = readLocalDb();
  db.versions.unshift(entry);
  writeLocalDb(db);
  return entry;
}

export async function deleteAppVersionAdmin(id: string): Promise<boolean> {
  const sb = getSupabaseClient();
  if (sb) {
    const { error, count } = await sb
      .from('app_versions')
      .delete({ count: 'exact' })
      .eq('id', id);
    if (error) throw new Error(error.message);
    return (count ?? 0) > 0;
  }

  const db = readLocalDb();
  const before = db.versions.length;
  db.versions = db.versions.filter((v) => v.id !== id);
  if (db.versions.length === before) return false;
  writeLocalDb(db);
  return true;
}
