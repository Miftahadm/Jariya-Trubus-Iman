import type { DonationCategory, VerificationStatus } from './lib/philanthropy.ts';

export interface DonorRecord {
  id: string;
  fullName: string;
  email: string;
  whatsapp: string;
  city?: string;
  isAnonymous: boolean;
  createdAt: string;
}

export interface DonationTransaction {
  id: string;
  receiptCode: string;
  donorId: string;
  donorName: string;
  donorEmail: string;
  donorWhatsapp: string;
  isAnonymous: boolean;
  category: DonationCategory;
  programId: string;
  programTitle: string;
  amountIdr: number;
  primaryShareIdr: number;
  nazhirOpsIdr: number;
  paymentMethod: string;
  prayerNote?: string;
  verificationStatus: VerificationStatus;
  verifiedBy?: string;
  verifiedAt?: string;
  signatureHash?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DonationProgram {
  id: string;
  title: string;
  category: DonationCategory;
  summary: string;
  targetIdr: number;
  collectedBaseIdr: number;
  imageUrl: string;
  locationLabel: string;
}

export interface SuperAppItem {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  version: string;
  packageName: string;
  apkUrl: string;
  fileSizeMb: string;
  minAndroid: string;
  downloadCount: number;
  isActive: boolean;
  updatedAt: string;
}

export interface AppVersionEntry {
  id: string;
  versionTag: string;
  title: string;
  changelog: string;
  environment: string;
  checksum?: string;
  releasedBy: string;
  releasedAt: string;
}

export interface SiteSettings {
  id: string;
  brandName: string;
  institutionSubtitle: string;
  heroHeadline: string;
  heroSubheadline: string;
  heroImageUrl: string;
  announcementText: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  contactWhatsapp: string;
  footerTagline: string;
  waqafDescription: string;
  infaqDescription: string;
  shodaqohDescription: string;
  updatedAt: string;
}

export interface MonitoringEvent {
  id: string;
  level: 'INFO' | 'WARNING' | 'CRITICAL';
  channel: 'SENTRY' | 'TELEGRAM' | 'AUDIT';
  message: string;
  delivered: boolean;
  createdAt: string;
}

export interface MonitoringOverview {
  sentryConfigured: boolean;
  telegramConfigured: boolean;
  supabaseConfigured: boolean;
  storageMode: 'supabase' | 'local-persistent';
  recentEvents: MonitoringEvent[];
}

export interface BootstrapPayload {
  settings: SiteSettings;
  programs: DonationProgram[];
  transactions: DonationTransaction[];
  donorsCount: number;
  superApps: SuperAppItem[];
  versions: AppVersionEntry[];
  stats: {
    totalVerifiedIdr: number;
    totalPendingIdr: number;
    verifiedCount: number;
    pendingCount: number;
    activeProgramsCount: number;
  };
}
