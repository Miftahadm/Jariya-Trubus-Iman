import * as Tabs from '@radix-ui/react-tabs';
import {
  Activity,
  Check,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Lock,
  LogOut,
  Pencil,
  Plus,
  Save,
  Share2,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { downloadOfficialReceiptPdf, exportTransactionsExcel } from '../lib/exporters.ts';
import {
  DEFAULT_CATEGORY_DESCRIPTIONS,
  DONATION_CATEGORIES,
  formatDateID,
  formatIDR,
  type DonationCategory,
  type VerificationStatus,
} from '../lib/philanthropy.ts';
import { BrandLogo } from './BrandLogo.tsx';
import { SafeImage } from './SafeImage.tsx';
import type {
  AppVersionEntry,
  BootstrapPayload,
  DonationProgram,
  DonationTransaction,
  MonitoringOverview,
  SiteSettings,
  SuperAppItem,
} from '../types.ts';

interface AdminDashboardProps {
  adminToken: string | null;
  brandName?: string;
  onTokenChange: (token: string | null) => void;
  onDataUpdated: () => Promise<void>;
}

const HERO_IMAGE_PRESETS = [
  {
    label: 'Halaman Utama Pesantren (Default)',
    url: '/src/assets/images/hero_pesantren_trubus_iman_1795944737160.jpg',
  },
  {
    label: 'Interior Masjid Jami’ Waqaf',
    url: '/src/assets/images/program_masjid_waqaf_1795944737275.jpg',
  },
  {
    label: 'Perpustakaan & Tahfidz Santri',
    url: '/src/assets/images/program_beasiswa_santri_1795944737994.jpg',
  },
  {
    label: 'Ekosistem & Fasilitas Digital',
    url: '/src/assets/images/superapp_pesantren_showcase_1795944736675.jpg',
  },
];

export function AdminDashboard({
  adminToken,
  brandName = 'jariyamu',
  onTokenChange,
  onDataUpdated,
}: AdminDashboardProps) {
  const [authStatus, setAuthStatus] = useState<{
    configured: boolean;
    canClaim: boolean;
  } | null>(null);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [newAdminPasscode, setNewAdminPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [overview, setOverview] = useState<
    (BootstrapPayload & { monitoring: MonitoringOverview }) | null
  >(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | VerificationStatus>('ALL');
  const [editingSettings, setEditingSettingsState] = useState<SiteSettings | null>(null);
  const settingsDirtyRef = useRef(false);
  const setEditingSettings = (next: SiteSettings) => {
    settingsDirtyRef.current = true;
    setEditingSettingsState(next);
  };
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedAppId, setCopiedAppId] = useState<string | null>(null);
  const [togglingAppId, setTogglingAppId] = useState<string | null>(null);

  // SuperApp form state
  const [newAppName, setNewAppName] = useState('');
  const [newAppSlug, setNewAppSlug] = useState('');
  const [newAppVersion, setNewAppVersion] = useState('v1.0.0');
  const [newAppTagline, setNewAppTagline] = useState('');
  const [newAppDesc, setNewAppDesc] = useState('');
  const [newAppUrl, setNewAppUrl] = useState('/api/superapps/custom-apk/package.apk');
  const [newAppSize, setNewAppSize] = useState('19.5 MB');
  const [newAppActive, setNewAppActive] = useState(true);

  // Program CRUD state
  const [editingProgramId, setEditingProgramId] = useState<string | null>(null);
  const [progTitle, setProgTitle] = useState('');
  const [progCategory, setProgCategory] = useState<DonationCategory>('WAQAF');
  const [progLocation, setProgLocation] = useState('Kompleks Utama Trubus Iman');
  const [progTargetIdr, setProgTargetIdr] = useState('250000000');
  const [progCollectedBaseIdr, setProgCollectedBaseIdr] = useState('0');
  const [progImageUrl, setProgImageUrl] = useState(
    '/src/assets/images/program_masjid_waqaf_1795944737275.jpg'
  );
  const [progSummary, setProgSummary] = useState('');
  const [progSaving, setProgSaving] = useState(false);

  // Version release form state
  const [verTag, setVerTag] = useState('');
  const [verTitle, setVerTitle] = useState('');
  const [verChangelog, setVerChangelog] = useState('');

  const showToast = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice((prev) => (prev === msg ? null : prev)), 3500);
  };

  useEffect(() => {
    fetch('/api/admin/status', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: { configured: boolean; canClaim: boolean }) => setAuthStatus(d))
      .catch(() => setAuthStatus({ configured: true, canClaim: false }));
  }, []);

  const loadOverview = useCallback(async () => {
    if (!adminToken) return;
    const res = await fetch('/api/admin/overview', {
      cache: 'no-store',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.status === 401) {
      onTokenChange(null);
      return;
    }
    if (res.ok) {
      const payload = (await res.json()) as BootstrapPayload & {
        monitoring: MonitoringOverview;
      };
      setOverview(payload);
      if (!settingsDirtyRef.current) {
        setEditingSettingsState(payload.settings);
      }
    }
  }, [adminToken, onTokenChange]);

  useEffect(() => {
    loadOverview();
    if (!adminToken) return;

    const syncWhenActive = () => {
      if (document.visibilityState === 'visible') {
        void loadOverview();
      }
    };

    window.addEventListener('focus', syncWhenActive);
    document.addEventListener('visibilitychange', syncWhenActive);
    const timer = window.setInterval(syncWhenActive, 15_000);

    return () => {
      window.removeEventListener('focus', syncWhenActive);
      document.removeEventListener('visibilitychange', syncWhenActive);
      window.clearInterval(timer);
    };
  }, [adminToken, loadOverview]);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const endpoint = authStatus?.canClaim ? '/api/admin/claim' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput }),
      });
      const payload = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !payload.token) {
        throw new Error(payload.error || 'Autentikasi gagal.');
      }
      setPasscodeInput('');
      setAuthStatus({ configured: true, canClaim: false });
      onTokenChange(payload.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal memverifikasi sandi.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleVerifyStatus = async (tx: DonationTransaction, nextStatus: VerificationStatus) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/transactions/${tx.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ verificationStatus: nextStatus }),
    });
    if (res.ok) {
      showToast(`Status ${tx.receiptCode} diperbarui menjadi ${nextStatus}.`);
      await loadOverview();
      await onDataUpdated();
    }
  };

  const handleDeleteTx = async (tx: DonationTransaction) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/transactions/${tx.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      showToast(`Transaksi ${tx.receiptCode} dihapus.`);
      await loadOverview();
      await onDataUpdated();
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken || !editingSettings) return;
    const res = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(editingSettings),
    });
    if (res.ok) {
      settingsDirtyRef.current = false;
      showToast('Pengaturan konten & visual aplikasi berhasil disimpan.');
      await loadOverview();
      await onDataUpdated();
    }
  };

  const resetProgramForm = () => {
    setEditingProgramId(null);
    setProgTitle('');
    setProgCategory('WAQAF');
    setProgLocation('Kompleks Utama Trubus Iman');
    setProgTargetIdr('250000000');
    setProgCollectedBaseIdr('0');
    setProgImageUrl('/src/assets/images/program_masjid_waqaf_1795944737275.jpg');
    setProgSummary('');
  };

  const handleStartEditProgram = (program: DonationProgram) => {
    setEditingProgramId(program.id);
    setProgTitle(program.title);
    setProgCategory(program.category);
    setProgLocation(program.locationLabel);
    setProgTargetIdr(String(program.targetIdr));
    setProgCollectedBaseIdr(String(program.collectedBaseIdr));
    setProgImageUrl(program.imageUrl);
    setProgSummary(program.summary);
  };

  const handleSaveProgram = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken || progSaving) return;
    setProgSaving(true);
    try {
      const endpoint = editingProgramId
        ? `/api/admin/programs/${editingProgramId}`
        : '/api/admin/programs';
      const method = editingProgramId ? 'PUT' : 'POST';
      const res = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          title: progTitle,
          category: progCategory,
          locationLabel: progLocation,
          targetIdr: Number.parseInt(progTargetIdr.replace(/\D/g, ''), 10) || 0,
          collectedBaseIdr: Number.parseInt(progCollectedBaseIdr.replace(/\D/g, ''), 10) || 0,
          imageUrl: progImageUrl,
          summary: progSummary,
        }),
      });
      const payload = (await res.json()) as { error?: string };
      if (res.ok) {
        showToast(
          editingProgramId
            ? 'Program penyaluran berhasil diperbarui.'
            : 'Program penyaluran baru berhasil ditambahkan.'
        );
        resetProgramForm();
        await loadOverview();
        await onDataUpdated();
      } else {
        showToast(payload.error || 'Gagal menyimpan program.');
      }
    } finally {
      setProgSaving(false);
    }
  };

  const handleDeleteProgram = async (program: DonationProgram) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/programs/${program.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      if (editingProgramId === program.id) {
        resetProgramForm();
      }
      showToast(`Program "${program.title}" dihapus.`);
      await loadOverview();
      await onDataUpdated();
    } else {
      const payload = (await res.json()) as { error?: string };
      showToast(payload.error || 'Gagal menghapus program.');
    }
  };

  const handleCreateSuperApp = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    const res = await fetch('/api/admin/superapps', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: newAppName,
        slug: newAppSlug,
        version: newAppVersion,
        tagline: newAppTagline,
        description: newAppDesc,
        apkUrl: newAppUrl,
        fileSizeMb: newAppSize,
        minAndroid: 'Android 9.0+',
        isActive: newAppActive,
      }),
    });
    if (res.ok) {
      setNewAppName('');
      setNewAppSlug('');
      setNewAppTagline('');
      setNewAppDesc('');
      setNewAppActive(true);
      showToast('Aplikasi SuperApp baru berhasil ditambahkan.');
      await loadOverview();
      await onDataUpdated();
    }
  };

  const handleToggleSuperAppVisibility = async (appItem: SuperAppItem) => {
    if (!adminToken || togglingAppId === appItem.id) return;
    const nextActive = !appItem.isActive;
    setTogglingAppId(appItem.id);
    try {
      const res = await fetch(`/api/admin/superapps/${appItem.id}/visibility`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ isActive: nextActive }),
      });
      if (res.ok) {
        showToast(
          nextActive
            ? `${appItem.name} sekarang ditampilkan (ON) di halaman publik.`
            : `${appItem.name} disembunyikan (OFF) dari halaman publik.`
        );
        await loadOverview();
        await onDataUpdated();
      } else {
        const errPayload = (await res.json()) as { error?: string };
        showToast(errPayload.error || 'Gagal mengubah visibilitas aplikasi.');
      }
    } finally {
      setTogglingAppId(null);
    }
  };

  const handleDeleteSuperApp = async (appItem: SuperAppItem) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/superapps/${appItem.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      showToast(`${appItem.name} dihapus.`);
      await loadOverview();
      await onDataUpdated();
    }
  };

  const handleCreateVersion = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    const res = await fetch('/api/admin/versions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        versionTag: verTag,
        title: verTitle,
        changelog: verChangelog,
        environment: 'production',
      }),
    });
    if (res.ok) {
      setVerTag('');
      setVerTitle('');
      setVerChangelog('');
      showToast('Laporan versi baru dipublikasikan.');
      await loadOverview();
      await onDataUpdated();
    }
  };

  const handleDeleteVersion = async (ver: AppVersionEntry) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/versions/${ver.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      await loadOverview();
      await onDataUpdated();
    }
  };

  const handleTestMonitoring = async () => {
    if (!adminToken) return;
    const res = await fetch('/api/admin/monitoring/test', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      showToast('Uji monitoring Sentry & Telegram telah dijalankan.');
      await loadOverview();
    }
  };

  const handleUpdatePasscode = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    const res = await fetch('/api/admin/passcode', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ newPasscode: newAdminPasscode }),
    });
    const payload = (await res.json()) as { error?: string };
    if (res.ok) {
      setNewAdminPasscode('');
      showToast('Sandi admin berhasil diperbarui.');
    } else {
      showToast(payload.error || 'Gagal memperbarui sandi admin.');
    }
  };

  if (!adminToken) {
    return (
      <section className="max-w-md mx-auto px-6 py-20">
        <div className="bg-white border border-[#E5E0D5] rounded-xl p-8 space-y-6">
          <div className="space-y-3">
            <BrandLogo brandName={brandName} size="sm" />
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#14532D]">
              <Lock className="w-4 h-4" />
              <span>Akses Pengurus Pesantren</span>
            </div>
            <h1 className="font-editorial text-3xl font-semibold text-[#171A18]">
              Masuk Dashboard Admin
            </h1>
            <p className="text-sm text-[#575A56]">
              {authStatus?.canClaim
                ? 'Masukkan sandi admin (gunakan 2011 untuk aktivasi & masuk pertama kali). Sandi akan langsung dienkripsi di server.'
                : 'Masukkan sandi admin Pondok Pesantren Trubus Iman untuk memverifikasi donasi, mengelola konten situs, dan merilis versi SuperApp.'}
            </p>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-passcode"
                className="block text-xs font-medium text-[#575A56] mb-1.5"
              >
                Sandi Admin
              </label>
              <div className="relative">
                <input
                  id="admin-passcode"
                  type={showPasscode ? 'text' : 'password'}
                  required
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder="Masukkan sandi admin (2011)..."
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm font-mono bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#14532D]"
                />
                <button
                  type="button"
                  onClick={() => setShowPasscode((prev) => !prev)}
                  aria-label={showPasscode ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#575A56] hover:text-[#171A18]"
                >
                  {showPasscode ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {authError && (
              <div className="p-3 text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-2.5 px-4 text-sm font-semibold bg-[#14532D] text-white rounded-lg hover:bg-[#114425] disabled:opacity-60 transition-colors"
            >
              {authLoading ? 'Memverifikasi...' : 'Masuk Dashboard'}
            </button>
          </form>
        </div>
      </section>
    );
  }

  if (!overview || !editingSettings) {
    return (
      <section className="max-w-[1200px] mx-auto px-6 py-16 text-sm text-[#575A56]">
        Memuat konsol pengelolaan jariyamu...
      </section>
    );
  }

  const visibleTxs =
    statusFilter === 'ALL'
      ? overview.transactions
      : overview.transactions.filter((t) => t.verificationStatus === statusFilter);

  return (
    <section className="max-w-[1200px] mx-auto px-6 py-10 space-y-8">
      {/* Top Admin Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E5E0D5]">
        <div>
          <div className="text-xs text-[#6B6E68]">Konsol Pengelola · Pondok Pesantren Trubus Iman</div>
          <h1 className="font-editorial text-3xl font-semibold text-[#171A18]">
            Dashboard Kontrol Penuh Admin
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => exportTransactionsExcel(overview.transactions)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-[#D6CEBE] rounded-lg hover:bg-[#F2EFE9] transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#14532D]" />
            Ekspor Semua Excel
          </button>
          <button
            type="button"
            onClick={() => onTokenChange(null)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#991B1B] bg-white border border-[#E5E0D5] rounded-lg hover:bg-[#FEF2F2] transition-colors whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            Keluar
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 text-sm text-[#14532D] bg-[#F0FDF4] border border-[#BBF7D0] rounded-lg">
          {notice}
        </div>
      )}

      <Tabs.Root defaultValue="transactions" className="space-y-6">
        <Tabs.List className="flex flex-wrap items-center gap-1 p-1 bg-[#EFEAE0] rounded-lg w-fit">
          <Tabs.Trigger
            value="transactions"
            className="px-4 py-2 text-xs font-semibold rounded-md text-[#575A56] data-[state=active]:bg-white data-[state=active]:text-[#14532D] data-[state=active]:shadow-xs transition-colors whitespace-nowrap"
          >
            Verifikasi Donasi &amp; Kuitansi
          </Tabs.Trigger>
          <Tabs.Trigger
            value="programs"
            className="px-4 py-2 text-xs font-semibold rounded-md text-[#575A56] data-[state=active]:bg-white data-[state=active]:text-[#14532D] data-[state=active]:shadow-xs transition-colors whitespace-nowrap"
          >
            Kelola Program
          </Tabs.Trigger>
          <Tabs.Trigger
            value="settings"
            className="px-4 py-2 text-xs font-semibold rounded-md text-[#575A56] data-[state=active]:bg-white data-[state=active]:text-[#14532D] data-[state=active]:shadow-xs transition-colors whitespace-nowrap"
          >
            Editor Konten &amp; Visual (SiteSettings)
          </Tabs.Trigger>
          <Tabs.Trigger
            value="superapps"
            className="px-4 py-2 text-xs font-semibold rounded-md text-[#575A56] data-[state=active]:bg-white data-[state=active]:text-[#14532D] data-[state=active]:shadow-xs transition-colors whitespace-nowrap"
          >
            Share APK &amp; SuperApp
          </Tabs.Trigger>
          <Tabs.Trigger
            value="monitoring"
            className="px-4 py-2 text-xs font-semibold rounded-md text-[#575A56] data-[state=active]:bg-white data-[state=active]:text-[#14532D] data-[state=active]:shadow-xs transition-colors whitespace-nowrap"
          >
            Versi &amp; Monitoring (Sentry/Telegram)
          </Tabs.Trigger>
        </Tabs.List>

        {/* Tab 1: Verifikasi Donasi */}
        <Tabs.Content value="transactions" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#EFEAE0] rounded-lg">
              {(['ALL', 'PENDING', 'VERIFIED', 'REJECTED'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    statusFilter === st
                      ? 'bg-white text-[#14532D] shadow-xs'
                      : 'text-[#575A56] hover:text-[#171A18]'
                  }`}
                >
                  {st === 'ALL' ? 'Semua Status' : st}
                </button>
              ))}
            </div>
            <div className="text-xs text-[#6B6E68] font-mono tabular-nums">
              Menampilkan {visibleTxs.length} transaksi
            </div>
          </div>

          <div className="bg-white border border-[#E5E0D5] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E5E0D5] bg-[#F7F4EE] text-xs text-[#575A56]">
                    <th className="py-3 px-4 font-medium">Kuitansi</th>
                    <th className="py-3 px-4 font-medium">Donatur &amp; Kontak</th>
                    <th className="py-3 px-4 font-medium">Akad</th>
                    <th className="py-3 px-4 font-medium text-right">Nominal</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Aksi Verifikasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE0]">
                  {visibleTxs.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#FBF9F5]">
                      <td className="py-3 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                        <div className="font-semibold text-[#171A18]">{tx.receiptCode}</div>
                        <div className="text-[11px] text-[#6B6E68]">
                          {formatDateID(tx.createdAt)}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#171A18]">{tx.donorName}</div>
                        <div className="text-xs text-[#6B6E68]">
                          {tx.donorEmail} · {tx.donorWhatsapp}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="font-semibold text-[#14532D]">{tx.category}</div>
                        <div className="text-[#575A56] max-w-[200px] truncate">
                          {tx.programTitle}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                        {formatIDR(tx.amountIdr)}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                        {tx.verificationStatus === 'VERIFIED' ? (
                          <span className="text-[#14532D]">Terverifikasi</span>
                        ) : tx.verificationStatus === 'REJECTED' ? (
                          <span className="text-[#991B1B]">Ditolak</span>
                        ) : (
                          <span className="text-[#926C2C]">Menunggu</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {tx.verificationStatus !== 'VERIFIED' && (
                            <button
                              type="button"
                              onClick={() => handleVerifyStatus(tx, 'VERIFIED')}
                              className="px-2.5 py-1.5 text-xs font-medium bg-[#14532D] text-white rounded-md hover:bg-[#114425] transition-colors"
                            >
                              Verifikasi
                            </button>
                          )}
                          {tx.verificationStatus !== 'REJECTED' && (
                            <button
                              type="button"
                              onClick={() => handleVerifyStatus(tx, 'REJECTED')}
                              className="px-2.5 py-1.5 text-xs font-medium border border-[#D6CEBE] bg-white text-[#575A56] rounded-md hover:text-[#991B1B] transition-colors"
                            >
                              Tolak
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => downloadOfficialReceiptPdf(tx, overview.settings)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-[#14532D]/30 text-[#14532D] rounded-md hover:bg-[#F2EFE9] transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                            PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTx(tx)}
                            aria-label={`Hapus transaksi ${tx.receiptCode}`}
                            className="p-1.5 text-[#6B6E68] hover:text-[#991B1B] rounded-md transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Tabs.Content>

        {/* Tab 2: SiteSettings Dynamic Editor */}
        <Tabs.Content value="settings">
          <form
            onSubmit={handleSaveSettings}
            className="bg-white border border-[#E5E0D5] rounded-xl p-6 md:p-8 space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#EFEAE0]">
              <div>
                <h2 className="font-editorial text-2xl font-semibold text-[#171A18]">
                  Kelola Konten Visual &amp; Teks Aplikasi
                </h2>
                <p className="text-xs text-[#575A56] mt-1">
                  Perubahan langsung memperbarui tampilan halaman publik donatur.
                </p>
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <BrandLogo brandName={editingSettings.brandName || 'jariyamu'} size="md" />
                <a
                  href="/logo-jariyamu.svg"
                  download="logo-jariyamu.svg"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#D6CEBE] bg-[#FBF9F5] text-[#171A18] rounded-lg hover:bg-[#F2EFE9] transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh SVG
                </a>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-medium text-[#575A56] mb-1.5">
                  Nama Brand / Lembaga
                </label>
                <input
                  type="text"
                  value={editingSettings.brandName}
                  onChange={(e) =>
                    setEditingSettings({ ...editingSettings, brandName: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#575A56] mb-1.5">
                  Subjudul Pondok Pesantren
                </label>
                <input
                  type="text"
                  value={editingSettings.institutionSubtitle}
                  onChange={(e) =>
                    setEditingSettings({
                      ...editingSettings,
                      institutionSubtitle: e.target.value,
                    })
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#575A56] mb-1.5">
                  Judul Utama Hero
                </label>
                <input
                  type="text"
                  value={editingSettings.heroHeadline}
                  onChange={(e) =>
                    setEditingSettings({ ...editingSettings, heroHeadline: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#575A56] mb-1.5">
                  Deskripsi Hero
                </label>
                <textarea
                  rows={3}
                  value={editingSettings.heroSubheadline}
                  onChange={(e) =>
                    setEditingSettings({
                      ...editingSettings,
                      heroSubheadline: e.target.value,
                    })
                  }
                  className="w-full px-3.5 py-2 text-sm bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#575A56] mb-1.5">
                  Pilih Banner Visual Hero
                </label>
                <select
                  value={editingSettings.heroImageUrl}
                  onChange={(e) =>
                    setEditingSettings({ ...editingSettings, heroImageUrl: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
                >
                  {HERO_IMAGE_PRESETS.map((preset) => (
                    <option key={preset.url} value={preset.url}>
                      {preset.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#575A56] mb-1.5">
                  Atau URL Gambar Kustom (https://)
                </label>
                <input
                  type="text"
                  value={editingSettings.heroImageUrl}
                  onChange={(e) =>
                    setEditingSettings({ ...editingSettings, heroImageUrl: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#575A56] mb-1.5">
                  Teks Pengumuman Pita Atas
                </label>
                <input
                  type="text"
                  value={editingSettings.announcementText}
                  onChange={(e) =>
                    setEditingSettings({
                      ...editingSettings,
                      announcementText: e.target.value,
                    })
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#575A56] mb-1.5">
                  Nama Bank Syariah
                </label>
                <input
                  type="text"
                  value={editingSettings.bankName}
                  onChange={(e) =>
                    setEditingSettings({ ...editingSettings, bankName: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#575A56] mb-1.5">
                  Nomor Rekening
                </label>
                <input
                  type="text"
                  value={editingSettings.bankAccountNumber}
                  onChange={(e) =>
                    setEditingSettings({
                      ...editingSettings,
                      bankAccountNumber: e.target.value,
                    })
                  }
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#575A56] mb-1.5">
                  Atas Nama Rekening
                </label>
                <input
                  type="text"
                  value={editingSettings.bankAccountHolder}
                  onChange={(e) =>
                    setEditingSettings({
                      ...editingSettings,
                      bankAccountHolder: e.target.value,
                    })
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#575A56] mb-1.5">
                  Kontak WhatsApp Layanan Amanah
                </label>
                <input
                  type="text"
                  value={editingSettings.contactWhatsapp}
                  onChange={(e) =>
                    setEditingSettings({
                      ...editingSettings,
                      contactWhatsapp: e.target.value,
                    })
                  }
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
                />
              </div>

              <div className="md:col-span-2 pt-4 border-t border-[#EFEAE0] space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-[#171A18]">
                    Penjelasan Pilihan Penyaluran Jariya (Waqaf, Infaq &amp; Shodaqoh)
                  </h3>
                  <p className="text-xs text-[#575A56] mt-0.5">
                    Deskripsi singkat perbedaan akad yang tampil di bagian Pilihan Penyaluran Jariya agar donatur mudah memilih program.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#575A56] mb-1.5">
                      Deskripsi Waqaf
                    </label>
                    <textarea
                      rows={4}
                      value={
                        editingSettings.waqafDescription ??
                        DEFAULT_CATEGORY_DESCRIPTIONS.WAQAF
                      }
                      onChange={(e) =>
                        setEditingSettings({
                          ...editingSettings,
                          waqafDescription: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg leading-relaxed"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#575A56] mb-1.5">
                      Deskripsi Infaq
                    </label>
                    <textarea
                      rows={4}
                      value={
                        editingSettings.infaqDescription ??
                        DEFAULT_CATEGORY_DESCRIPTIONS.INFAQ
                      }
                      onChange={(e) =>
                        setEditingSettings({
                          ...editingSettings,
                          infaqDescription: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg leading-relaxed"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#575A56] mb-1.5">
                      Deskripsi Shodaqoh
                    </label>
                    <textarea
                      rows={4}
                      value={
                        editingSettings.shodaqohDescription ??
                        DEFAULT_CATEGORY_DESCRIPTIONS.SHODAQOH
                      }
                      onChange={(e) =>
                        setEditingSettings({
                          ...editingSettings,
                          shodaqohDescription: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg leading-relaxed"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-[#E5E0D5]">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#14532D] text-white rounded-lg hover:bg-[#114425] transition-colors"
              >
                <Save className="w-4 h-4" />
                Simpan Perubahan Situs
              </button>
            </div>
          </form>
        </Tabs.Content>

        {/* Tab: Kelola Program Penyaluran */}
        <Tabs.Content value="programs" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveProgram}
            className="lg:col-span-5 bg-white border border-[#E5E0D5] rounded-xl p-6 space-y-4 h-fit"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-editorial text-2xl font-semibold text-[#171A18]">
                {editingProgramId ? 'Edit Program Penyaluran' : 'Tambah Program Baru'}
              </h2>
              {editingProgramId && (
                <button
                  type="button"
                  onClick={resetProgramForm}
                  className="text-xs font-medium text-[#575A56] hover:text-[#171A18] underline underline-offset-4 whitespace-nowrap"
                >
                  Batal Edit
                </button>
              )}
            </div>

            <div className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-medium text-[#575A56] mb-1">
                  Judul Program
                </label>
                <input
                  type="text"
                  required
                  placeholder="mis. Waqaf Sumur Bor & Sanitasi Asrama"
                  value={progTitle}
                  onChange={(e) => setProgTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#575A56] mb-1">
                    Kategori Akad
                  </label>
                  <select
                    value={progCategory}
                    onChange={(e) => setProgCategory(e.target.value as DonationCategory)}
                    className="w-full px-3 py-2 bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
                  >
                    {DONATION_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#575A56] mb-1">
                    Lokasi / Unit
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Kompleks Putra"
                    value={progLocation}
                    onChange={(e) => setProgLocation(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#575A56] mb-1">
                    Target Dana (IDR)
                  </label>
                  <input
                    type="number"
                    min={100000}
                    step={50000}
                    required
                    value={progTargetIdr}
                    onChange={(e) => setProgTargetIdr(e.target.value)}
                    className="w-full px-3 py-2 font-mono tabular-nums bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#575A56] mb-1">
                    Dana Awal Terkumpul (IDR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={50000}
                    required
                    value={progCollectedBaseIdr}
                    onChange={(e) => setProgCollectedBaseIdr(e.target.value)}
                    className="w-full px-3 py-2 font-mono tabular-nums bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#575A56] mb-1">
                  Pilih Gambar Preset atau URL Gambar
                </label>
                <select
                  value={
                    HERO_IMAGE_PRESETS.some((p) => p.url === progImageUrl) ? progImageUrl : ''
                  }
                  onChange={(e) => {
                    if (e.target.value) setProgImageUrl(e.target.value);
                  }}
                  className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg mb-2"
                >
                  <option value="">-- Gunakan URL Kustom di bawah --</option>
                  {HERO_IMAGE_PRESETS.map((preset) => (
                    <option key={preset.url} value={preset.url}>
                      {preset.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="https://... atau /src/assets/images/..."
                  value={progImageUrl}
                  onChange={(e) => setProgImageUrl(e.target.value)}
                  className="w-full px-3 py-2 font-mono text-xs bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#575A56] mb-1">
                  Ringkasan Program
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Penjelasan singkat tujuan dan manfaat penyaluran dana..."
                  value={progSummary}
                  onChange={(e) => setProgSummary(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={progSaving}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold bg-[#14532D] text-white rounded-lg hover:bg-[#114425] transition-colors disabled:opacity-50"
            >
              {editingProgramId ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {progSaving
                ? 'Menyimpan...'
                : editingProgramId
                  ? 'Simpan Perubahan Program'
                  : 'Tambah Program'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between px-1 text-xs text-[#575A56]">
              <span>Daftar Program Pilihan Penyaluran Jariya</span>
              <span className="font-mono tabular-nums">
                {overview.programs.length} program aktif
              </span>
            </div>

            {overview.programs.length === 0 ? (
              <div className="bg-white border border-[#E5E0D5] rounded-xl p-8 text-center text-sm text-[#575A56]">
                Belum ada program penyaluran. Tambahkan program baru melalui formulir di samping.
              </div>
            ) : (
              overview.programs.map((program) => (
                <div
                  key={program.id}
                  className={`bg-white border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                    editingProgramId === program.id
                      ? 'border-[#14532D] bg-[#F7F4EE]'
                      : 'border-[#E5E0D5]'
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <div className="w-20 h-16 rounded-lg overflow-hidden bg-[#EBE6DF] shrink-0 border border-[#E5E0D5]">
                      <SafeImage
                        src={program.imageUrl}
                        alt={program.title}
                        className="w-full h-full object-cover"
                        fallbackLabel={program.category}
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B6E68]">
                        <span className="font-semibold text-[#14532D]">{program.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{program.locationLabel}</span>
                      </div>
                      <div className="font-semibold text-[#171A18] leading-snug">
                        {program.title}
                      </div>
                      <div className="text-xs text-[#575A56] line-clamp-2">{program.summary}</div>
                      <div className="text-xs font-mono text-[#171A18] tabular-nums pt-0.5">
                        Basis: {formatIDR(program.collectedBaseIdr)} · Target:{' '}
                        {formatIDR(program.targetIdr)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => handleStartEditProgram(program)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D6CEBE] bg-[#FBF9F5] text-[#171A18] rounded-md hover:bg-[#F2EFE9] whitespace-nowrap"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteProgram(program)}
                      className="p-1.5 text-[#6B6E68] hover:text-[#991B1B]"
                      aria-label={`Hapus ${program.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </Tabs.Content>

        {/* Tab 3: SuperApp & Share APK */}
        <Tabs.Content value="superapps" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreateSuperApp}
            className="lg:col-span-5 bg-white border border-[#E5E0D5] rounded-xl p-6 space-y-4 h-fit"
          >
            <h2 className="font-editorial text-2xl font-semibold text-[#171A18]">
              Tambah / Perbarui Paket APK
            </h2>
            <div className="space-y-3 text-sm">
              <input
                type="text"
                required
                placeholder="Nama Aplikasi (mis. Trubus Alumni)"
                value={newAppName}
                onChange={(e) => setNewAppName(e.target.value)}
                className="w-full px-3 py-2 bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Slug (trubus-alumni)"
                  value={newAppSlug}
                  onChange={(e) => setNewAppSlug(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
                />
                <input
                  type="text"
                  required
                  placeholder="Versi (v1.0.0)"
                  value={newAppVersion}
                  onChange={(e) => setNewAppVersion(e.target.value)}
                  className="w-full px-3 py-2 font-mono bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <input
                type="text"
                required
                placeholder="Tagline singkat"
                value={newAppTagline}
                onChange={(e) => setNewAppTagline(e.target.value)}
                className="w-full px-3 py-2 bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
              />
              <textarea
                rows={2}
                required
                placeholder="Deskripsi fitur utama SuperApp..."
                value={newAppDesc}
                onChange={(e) => setNewAppDesc(e.target.value)}
                className="w-full px-3 py-2 bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="URL File APK"
                  value={newAppUrl}
                  onChange={(e) => setNewAppUrl(e.target.value)}
                  className="w-full px-3 py-2 font-mono text-xs bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
                />
                <input
                  type="text"
                  required
                  placeholder="Ukuran (19.5 MB)"
                  value={newAppSize}
                  onChange={(e) => setNewAppSize(e.target.value)}
                  className="w-full px-3 py-2 font-mono text-xs bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-[#575A56]">Langsung tampilkan di portal publik</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={newAppActive}
                  onClick={() => setNewAppActive((prev) => !prev)}
                  className="inline-flex items-center gap-2 shrink-0"
                >
                  <span
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      newAppActive ? 'bg-[#14532D]' : 'bg-[#D6CEBE]'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        newAppActive ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </span>
                  <span
                    className={`font-mono text-xs font-semibold w-7 text-left ${
                      newAppActive ? 'text-[#14532D]' : 'text-[#6B6E68]'
                    }`}
                  >
                    {newAppActive ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold bg-[#14532D] text-white rounded-lg hover:bg-[#114425] transition-colors"
            >
              <Plus className="w-4 h-4" />
              Publikasikan SuperApp
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between px-1 text-xs text-[#575A56]">
              <span>Daftar Aplikasi SuperApp Terdaftar</span>
              <span className="font-mono tabular-nums">
                {overview.superApps.filter((a) => a.isActive).length} dari{' '}
                {overview.superApps.length} tampil di publik
              </span>
            </div>

            {overview.superApps.map((appItem) => {
              const shareUrl = `${window.location.origin}${appItem.apkUrl}`;
              const isBusy = togglingAppId === appItem.id;
              return (
                <div
                  key={appItem.id}
                  className={`border rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                    appItem.isActive
                      ? 'bg-white border-[#E5E0D5]'
                      : 'bg-[#F7F4EE] border-[#E5E0D5] opacity-85'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B6E68]">
                      <span className="font-mono font-semibold text-[#14532D]">
                        {appItem.version}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {appItem.downloadCount} unduhan
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{appItem.fileSizeMb}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          appItem.isActive
                            ? 'font-medium text-[#14532D]'
                            : 'font-medium text-[#6B6E68]'
                        }
                      >
                        {appItem.isActive ? 'Tampil di Publik' : 'Disembunyikan'}
                      </span>
                    </div>
                    <div className="font-semibold text-[#171A18]">{appItem.name}</div>
                    <div className="text-xs text-[#575A56]">{appItem.tagline}</div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={appItem.isActive}
                      disabled={isBusy}
                      aria-label={`${appItem.isActive ? 'Sembunyikan' : 'Tampilkan'} ${appItem.name}`}
                      onClick={() => handleToggleSuperAppVisibility(appItem)}
                      className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] hover:bg-[#F2EFE9] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <span
                        className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                          appItem.isActive ? 'bg-[#14532D]' : 'bg-[#C4BCAE]'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                            appItem.isActive ? 'translate-x-[18px]' : 'translate-x-[3px]'
                          }`}
                        />
                      </span>
                      <span
                        className={`font-mono text-xs font-semibold w-7 text-left ${
                          appItem.isActive ? 'text-[#14532D]' : 'text-[#575A56]'
                        }`}
                      >
                        {appItem.isActive ? 'ON' : 'OFF'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(shareUrl);
                        setCopiedAppId(appItem.id);
                        setTimeout(() => setCopiedAppId(null), 2000);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D6CEBE] rounded-md hover:bg-[#F2EFE9] whitespace-nowrap shrink-0"
                    >
                      {copiedAppId === appItem.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#14532D]" />
                          Disalin
                        </>
                      ) : (
                        <>
                          <Share2 className="w-3.5 h-3.5" />
                          Salin Link APK
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSuperApp(appItem)}
                      className="p-1.5 text-[#6B6E68] hover:text-[#991B1B]"
                      aria-label={`Hapus ${appItem.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </Tabs.Content>

        {/* Tab 4: Pelaporan Versi & Monitoring Sentry/Telegram */}
        <Tabs.Content value="monitoring" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 space-y-6">
            <div className="bg-white border border-[#E5E0D5] rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-2xl font-semibold text-[#171A18]">
                  Status Lapisan Keandalan
                </h2>
                <button
                  type="button"
                  onClick={handleTestMonitoring}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#14532D] text-white rounded-lg hover:bg-[#114425] transition-colors whitespace-nowrap"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Uji Alert Critical
                </button>
              </div>

              <div className="divide-y divide-[#EFEAE0] text-sm">
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-[#575A56]">Sentry Error Tracking</span>
                  <span className="font-mono text-xs font-medium text-[#171A18]">
                    {overview.monitoring.sentryConfigured
                      ? 'Aktif (SENTRY_DSN terpasang)'
                      : 'Siap (Isi SENTRY_DSN di Secrets)'}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-[#575A56]">Telegram Webhook Notifikasi</span>
                  <span className="font-mono text-xs font-medium text-[#171A18]">
                    {overview.monitoring.telegramConfigured
                      ? 'Aktif (Bot & Chat ID terpasang)'
                      : 'Siap (Isi TELEGRAM_BOT_TOKEN)'}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-[#575A56]">Mode Penyimpanan Database</span>
                  <span className="font-mono text-xs font-medium text-[#14532D]">
                    {overview.monitoring.supabaseConfigured
                      ? 'Supabase PostgreSQL Terhubung'
                      : 'Penyimpanan Lokal Persisten'}
                  </span>
                </div>
              </div>

              <div className="pt-2 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#575A56]">
                  <Activity className="w-3.5 h-3.5" />
                  <span>Log Peristiwa Terbaru</span>
                </div>
                <div className="max-h-56 overflow-y-auto divide-y divide-[#EFEAE0] border border-[#EFEAE0] rounded-lg bg-[#FBF9F5]">
                  {overview.monitoring.recentEvents.length === 0 ? (
                    <div className="p-4 text-xs text-[#6B6E68]">
                      Belum ada peristiwa tercatat pada sesi server ini.
                    </div>
                  ) : (
                    overview.monitoring.recentEvents.map((ev) => (
                      <div key={ev.id} className="p-3 text-xs space-y-0.5">
                        <div className="flex items-center justify-between text-[#6B6E68]">
                          <span className="font-mono font-semibold text-[#171A18]">
                            {ev.channel} · {ev.level}
                          </span>
                          <span className="font-mono tabular-nums">
                            {formatDateID(ev.createdAt)}
                          </span>
                        </div>
                        <div className="text-[#3E423D]">{ev.message}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
            <div className="bg-white border border-[#E5E0D5] rounded-xl p-6 space-y-4">
              <h2 className="font-editorial text-2xl font-semibold text-[#171A18]">
                Ubah Sandi Admin
              </h2>
              <form onSubmit={handleUpdatePasscode} className="flex flex-col sm:flex-row gap-3">
                <input
                  type="password"
                  required
                  minLength={4}
                  value={newAdminPasscode}
                  onChange={(e) => setNewAdminPasscode(e.target.value)}
                  placeholder="Masukkan sandi baru (minimal 4 karakter)"
                  className="flex-1 px-3 py-2 text-sm font-mono bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
                />
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold bg-[#14532D] text-white rounded-lg hover:bg-[#114425] transition-colors whitespace-nowrap"
                >
                  Simpan Sandi
                </button>
              </form>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-6">
            <form
              onSubmit={handleCreateVersion}
              className="bg-white border border-[#E5E0D5] rounded-xl p-6 space-y-4"
            >
              <h2 className="font-editorial text-2xl font-semibold text-[#171A18]">
                Terbitkan Laporan Versi Aplikasi
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  placeholder="v2.5.0"
                  value={verTag}
                  onChange={(e) => setVerTag(e.target.value)}
                  className="px-3 py-2 text-sm font-mono bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
                />
                <input
                  type="text"
                  required
                  placeholder="Judul rilis pembaruan"
                  value={verTitle}
                  onChange={(e) => setVerTitle(e.target.value)}
                  className="sm:col-span-2 px-3 py-2 text-sm bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <textarea
                rows={3}
                required
                placeholder="Ringkasan perubahan fitur, perbaikan keamanan, atau pembaruan SuperApp..."
                value={verChangelog}
                onChange={(e) => setVerChangelog(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg"
              />
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold bg-[#14532D] text-white rounded-lg hover:bg-[#114425] transition-colors"
              >
                Catat Versi Baru
              </button>
            </form>

            <div className="bg-white border border-[#E5E0D5] rounded-xl p-6 space-y-3">
              <div className="text-sm font-semibold text-[#171A18]">Riwayat Versi Tercatat</div>
              <div className="divide-y divide-[#EFEAE0]">
                {overview.versions.map((ver) => (
                  <div key={ver.id} className="py-3 flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[#6B6E68]">
                        <span className="font-mono font-semibold text-[#14532D]">
                          {ver.versionTag}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDateID(ver.releasedAt)}</span>
                      </div>
                      <div className="text-sm font-medium text-[#171A18] mt-0.5">
                        {ver.title}
                      </div>
                      <p className="text-xs text-[#575A56] mt-0.5">{ver.changelog}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteVersion(ver)}
                      aria-label={`Hapus versi ${ver.versionTag}`}
                      className="p-1.5 text-[#6B6E68] hover:text-[#991B1B]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Tabs.Content>
      </Tabs.Root>
    </section>
  );
}
