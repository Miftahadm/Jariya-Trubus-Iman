import {
  ArrowRight,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Search,
  Share2,
  Smartphone,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { downloadOfficialReceiptPdf, exportTransactionsExcel } from '../lib/exporters.ts';
import {
  ALLOCATION_RATIOS,
  DEFAULT_CATEGORY_DESCRIPTIONS,
  formatDateID,
  formatIDR,
  type DonationCategory,
} from '../lib/philanthropy.ts';
import type {
  BootstrapPayload,
  DonationProgram,
  DonationTransaction,
  SuperAppItem,
} from '../types.ts';
import { SafeImage } from './SafeImage.tsx';

interface PublicPortalProps {
  data: BootstrapPayload;
  onOpenDonate: (program?: DonationProgram) => void;
  onSuperAppDownloaded: (updated: SuperAppItem) => void;
}

export function PublicPortal({
  data,
  onOpenDonate,
  onSuperAppDownloaded,
}: PublicPortalProps) {
  const { settings, programs, transactions, superApps, versions, stats } = data;
  const [programFilter, setProgramFilter] = useState<'ALL' | DonationCategory>('ALL');
  const [ledgerCategory, setLedgerCategory] = useState<'ALL' | DonationCategory>('ALL');
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [downloadingAppId, setDownloadingAppId] = useState<string | null>(null);
  const [showAllVersions, setShowAllVersions] = useState(false);

  const filteredPrograms = useMemo(() => {
    if (programFilter === 'ALL') return programs;
    return programs.filter((p) => p.category === programFilter);
  }, [programs, programFilter]);

  const programTotals = useMemo(() => {
    const totals = new Map<string, number>();
    for (const prog of programs) {
      totals.set(prog.id, prog.collectedBaseIdr);
    }
    for (const tx of transactions) {
      if (tx.verificationStatus === 'VERIFIED') {
        totals.set(tx.programId, (totals.get(tx.programId) || 0) + tx.amountIdr);
      }
    }
    return totals;
  }, [programs, transactions]);

  const filteredTransactions = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (ledgerCategory !== 'ALL' && tx.category !== ledgerCategory) return false;
      if (!q) return true;
      return (
        tx.receiptCode.toLowerCase().includes(q) ||
        tx.donorName.toLowerCase().includes(q) ||
        tx.programTitle.toLowerCase().includes(q)
      );
    });
  }, [transactions, ledgerCategory, ledgerSearch]);

  const latestVersion = versions[0];

  const handleCopyLink = async (id: string, textToCopy: string) => {
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2200);
    } catch {
      // Fallback jika clipboard diblokir browser
    }
  };

  const handleDownloadApk = async (appItem: SuperAppItem) => {
    setDownloadingAppId(appItem.id);
    try {
      const res = await fetch(`/api/superapps/${appItem.id}/download`, {
        method: 'POST',
      });
      if (res.ok) {
        const updated = (await res.json()) as SuperAppItem;
        onSuperAppDownloaded(updated);
      }
      const link = document.createElement('a');
      link.href = appItem.apkUrl;
      link.download = `${appItem.slug}-${appItem.version}.apk`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloadingAppId(null);
    }
  };

  const renderStatusText = (status: DonationTransaction['verificationStatus']) => {
    if (status === 'VERIFIED') {
      return <span className="font-medium text-[#14532D]">Terverifikasi</span>;
    }
    if (status === 'REJECTED') {
      return <span className="font-medium text-[#991B1B]">Ditolak</span>;
    }
    return <span className="font-medium text-[#926C2C]">Menunggu Verifikasi</span>;
  };

  return (
    <div className="space-y-20 pb-20">
      {/* Operational Institutional Announcement Ribbon */}
      {settings.announcementText && (
        <div className="bg-[#F2EFE9] border-b border-[#E5E0D5]">
          <div className="max-w-[1200px] mx-auto px-6 py-2.5 flex flex-wrap items-center justify-between gap-4 text-xs text-[#3E423D]">
            <span>{settings.announcementText}</span>
            <span className="font-mono text-[#14532D] tabular-nums whitespace-nowrap">
              {settings.bankName} · {settings.bankAccountNumber}
            </span>
          </div>
        </div>
      )}

      {/* Hero Section: Two-column balanced editorial split */}
      <section className="max-w-[1200px] mx-auto px-6 pt-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between py-2 space-y-8">
            <div className="space-y-5">
              <div className="text-xs font-medium tracking-wider text-[#6B6E68]">
                {settings.institutionSubtitle}
              </div>
              <h1
                className="font-editorial text-4xl sm:text-5xl font-semibold text-[#171A18] leading-[1.12] tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                {settings.heroHeadline}
              </h1>
              <p className="text-base text-[#4A4D48] leading-relaxed max-w-xl">
                {settings.heroSubheadline}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onOpenDonate()}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold bg-[#14532D] text-white rounded-lg hover:bg-[#114425] transition-colors whitespace-nowrap shrink-0"
              >
                Tunaikan Waqaf &amp; Infaq
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#transparansi"
                className="px-5 py-3 text-sm font-medium text-[#171A18] border border-[#D6CEBE] bg-white rounded-lg hover:bg-[#F2EFE9] transition-colors whitespace-nowrap shrink-0"
              >
                Lihat Buku Mutasi
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[320px] lg:min-h-[420px] rounded-xl overflow-hidden border border-[#E5E0D5] bg-[#EBE6DF]">
              <SafeImage
                src={settings.heroImageUrl}
                alt="Kompleks Pondok Pesantren Trubus Iman"
                className="w-full h-full object-cover"
                fallbackLabel={settings.brandName}
              />
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Quantitative Trust Strip */}
        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 border border-[#E5E0D5] bg-white rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-[#E5E0D5]">
          <div className="p-5">
            <div className="text-xs text-[#6B6E68]">Dana Terverifikasi</div>
            <div className="mt-1.5 font-mono text-xl font-semibold text-[#14532D] tabular-nums">
              {formatIDR(stats.totalVerifiedIdr)}
            </div>
            <div className="mt-1 text-xs text-[#6B6E68]">Periode Berjalan</div>
          </div>
          <div className="p-5">
            <div className="text-xs text-[#6B6E68]">Menunggu Verifikasi</div>
            <div className="mt-1.5 font-mono text-xl font-semibold text-[#171A18] tabular-nums">
              {formatIDR(stats.totalPendingIdr)}
            </div>
            <div className="mt-1 text-xs text-[#6B6E68] tabular-nums">
              {stats.pendingCount} transaksi antrean
            </div>
          </div>
          <div className="p-5">
            <div className="text-xs text-[#6B6E68]">Donatur Terdaftar</div>
            <div className="mt-1.5 font-mono text-xl font-semibold text-[#171A18] tabular-nums">
              {data.donorsCount}
            </div>
            <div className="mt-1 text-xs text-[#6B6E68]">Muhsinin &amp; Wakif</div>
          </div>
          <div className="p-5">
            <div className="text-xs text-[#6B6E68]">Program Prioritas</div>
            <div className="mt-1.5 font-mono text-xl font-semibold text-[#171A18] tabular-nums">
              {stats.activeProgramsCount} Program
            </div>
            <div className="mt-1 text-xs text-[#6B6E68]">Waqaf · Infaq · Shodaqoh</div>
          </div>
        </div>
      </section>

      {/* Program Unggulan Section */}
      <section id="program" className="max-w-[1200px] mx-auto px-6 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#E5E0D5]">
          <div>
            <div className="text-xs text-[#6B6E68]">01. Program Amanah Pondok</div>
            <h2 className="font-editorial text-3xl font-semibold text-[#171A18] mt-1">
              Pilihan Penyaluran Jariya
            </h2>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#EFEAE0] rounded-lg self-start">
            {(['ALL', 'WAQAF', 'INFAQ', 'SHODAQOH'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setProgramFilter(tab)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  programFilter === tab
                    ? 'bg-white text-[#14532D] shadow-xs'
                    : 'text-[#575A56] hover:text-[#171A18]'
                }`}
              >
                {tab === 'ALL' ? 'Semua Program' : tab}
              </button>
            ))}
          </div>
        </div>

        {/* Penjelasan Perbedaan Waqaf, Infaq & Shodaqoh (dapat diedit Admin) */}
        <div className="grid grid-cols-1 md:grid-cols-3 border border-[#E5E0D5] bg-white rounded-xl divide-y md:divide-y-0 md:divide-x divide-[#E5E0D5]">
          {(
            [
              {
                category: 'WAQAF' as const,
                title: 'Waqaf',
                description:
                  settings.waqafDescription || DEFAULT_CATEGORY_DESCRIPTIONS.WAQAF,
              },
              {
                category: 'INFAQ' as const,
                title: 'Infaq',
                description:
                  settings.infaqDescription || DEFAULT_CATEGORY_DESCRIPTIONS.INFAQ,
              },
              {
                category: 'SHODAQOH' as const,
                title: 'Shodaqoh',
                description:
                  settings.shodaqohDescription || DEFAULT_CATEGORY_DESCRIPTIONS.SHODAQOH,
              },
            ] as const
          ).map((guide) => {
            const ratio = ALLOCATION_RATIOS[guide.category];
            const isSelected = programFilter === guide.category;
            const matchCount = programs.filter((p) => p.category === guide.category).length;

            return (
              <div
                key={guide.category}
                className={`p-5 flex flex-col justify-between gap-3 transition-colors ${
                  isSelected ? 'bg-[#F7F4EE]' : 'bg-white'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-editorial text-xl font-semibold text-[#171A18]">
                      {guide.title}
                    </h3>
                    <span className="font-mono text-[11px] text-[#6B6E68] tabular-nums whitespace-nowrap">
                      {Math.round(ratio.primaryRate * 1000) / 10}% Pokok ·{' '}
                      {Math.round(ratio.opsRate * 1000) / 10}% Kelola
                    </span>
                  </div>
                  <p className="text-xs text-[#4A4D48] leading-relaxed">{guide.description}</p>
                </div>

                <div className="flex items-center justify-between pt-1 text-xs">
                  <span className="text-[#6B6E68] font-mono tabular-nums">
                    {matchCount} program tersedia
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setProgramFilter(isSelected ? 'ALL' : guide.category)
                    }
                    className={`font-medium transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'text-[#14532D] underline underline-offset-4'
                        : 'text-[#14532D] hover:underline underline-offset-4'
                    }`}
                  >
                    {isSelected ? 'Tampilkan Semua' : `Pilih Program ${guide.title}`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {filteredPrograms.length === 0 ? (
          <div className="bg-white border border-[#E5E0D5] rounded-xl p-8 text-center space-y-3">
            <p className="text-sm text-[#575A56]">
              Belum ada program penyaluran untuk kategori {programFilter}.
            </p>
            {programFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setProgramFilter('ALL')}
                className="px-4 py-2 text-xs font-medium border border-[#D6CEBE] bg-[#FBF9F5] text-[#171A18] rounded-lg hover:bg-[#F2EFE9]"
              >
                Tampilkan Semua Program
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {filteredPrograms.map((program) => {
              const collected = programTotals.get(program.id) || program.collectedBaseIdr;
              const pct = Math.min(100, Math.round((collected / program.targetIdr) * 100));

              return (
                <article
                  key={program.id}
                  className="flex flex-col bg-white border border-[#E5E0D5] rounded-xl overflow-hidden"
                >
                  <div className="aspect-[4/3] bg-[#EBE6DF] overflow-hidden">
                    <SafeImage
                      src={program.imageUrl}
                      alt={program.title}
                      className="w-full h-full object-cover"
                      fallbackLabel={program.title}
                    />
                  </div>
                  <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-2 text-xs text-[#6B6E68]">
                        <span className="font-medium text-[#14532D]">{program.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{program.locationLabel}</span>
                      </div>
                      <h3 className="font-editorial text-2xl font-semibold text-[#171A18] leading-snug">
                        {program.title}
                      </h3>
                      <p className="text-sm text-[#575A56] leading-relaxed">{program.summary}</p>
                    </div>

                    <div className="space-y-3 pt-2">
                      <div className="h-1.5 w-full bg-[#EFEAE0] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#14532D] rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="font-mono font-semibold text-[#171A18] tabular-nums">
                          {formatIDR(collected)}
                        </span>
                        <span className="text-[#6B6E68] font-mono tabular-nums">
                          Target {formatIDR(program.targetIdr)} ({pct}%)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenDonate(program)}
                        className="w-full py-2.5 px-4 text-sm font-medium bg-[#14532D] text-white rounded-lg hover:bg-[#114425] transition-colors whitespace-nowrap"
                      >
                        Salurkan Dana
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Transparansi Publik & Unduh Kuitansi PDF/Excel */}
      <section id="transparansi" className="max-w-[1200px] mx-auto px-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#E5E0D5]">
          <div>
            <div className="text-xs text-[#6B6E68]">02. Audit &amp; Transparansi Real-Time</div>
            <h2 className="font-editorial text-3xl font-semibold text-[#171A18] mt-1">
              Buku Mutasi &amp; Kuitansi Digital
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#6B6E68] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                placeholder="Cari kode JTI atau donatur..."
                aria-label="Cari kode transaksi atau donatur"
                className="pl-9 pr-3 py-2 text-xs bg-white border border-[#D6CEBE] rounded-lg w-56 focus:outline-none focus:ring-2 focus:ring-[#14532D]"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#EFEAE0] rounded-lg">
              {(['ALL', 'WAQAF', 'INFAQ', 'SHODAQOH'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setLedgerCategory(cat)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    ledgerCategory === cat
                      ? 'bg-white text-[#14532D] shadow-xs'
                      : 'text-[#575A56] hover:text-[#171A18]'
                  }`}
                >
                  {cat === 'ALL' ? 'Semua' : cat}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => exportTransactionsExcel(filteredTransactions)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-[#D6CEBE] text-[#171A18] rounded-lg hover:bg-[#F2EFE9] transition-colors whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#14532D]" />
              Ekspor Excel
            </button>
          </div>
        </div>

        <div className="bg-white border border-[#E5E0D5] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E5E0D5] bg-[#F7F4EE] text-xs text-[#575A56]">
                  <th className="py-3 px-4 font-medium">Kode Kuitansi</th>
                  <th className="py-3 px-4 font-medium">Donatur</th>
                  <th className="py-3 px-4 font-medium">Akad &amp; Program</th>
                  <th className="py-3 px-4 font-medium text-right">Nominal</th>
                  <th className="py-3 px-4 font-medium text-right">Pokok Program</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Kuitansi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEAE0]">
                {filteredTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-sm text-[#6B6E68]">
                      Tidak ada transaksi yang cocok dengan filter pencarian Anda.
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#FBF9F5] transition-colors">
                      <td className="py-3.5 px-4 font-mono text-xs text-[#171A18] tabular-nums whitespace-nowrap">
                        <div>{tx.receiptCode}</div>
                        <div className="text-[11px] text-[#6B6E68]">
                          {formatDateID(tx.createdAt)}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[#171A18]">
                        <div className="font-medium">
                          {tx.isAnonymous ? 'Hamba Allah' : tx.donorName}
                        </div>
                        <div className="text-xs text-[#6B6E68]">{tx.paymentMethod}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-xs font-medium text-[#14532D]">{tx.category}</div>
                        <div className="text-xs text-[#4A4D48] max-w-xs truncate">
                          {tx.programTitle}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-[#171A18] tabular-nums whitespace-nowrap">
                        {formatIDR(tx.amountIdr)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs text-[#575A56] tabular-nums whitespace-nowrap">
                        {formatIDR(tx.primaryShareIdr)}
                      </td>
                      <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                        {renderStatusText(tx.verificationStatus)}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => downloadOfficialReceiptPdf(tx, settings)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#14532D] border border-[#14532D]/30 rounded-md hover:bg-[#14532D] hover:text-white transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                          PDF
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Rekening Resmi Lembaga */}
        <div className="p-6 bg-[#F2EFE9] border border-[#E2DACB] rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs text-[#6B6E68]">Rekening Resmi Penampungan Dana Amanah</div>
            <div className="text-base font-semibold text-[#171A18]">
              {settings.bankName} —{' '}
              <span className="font-mono tabular-nums">{settings.bankAccountNumber}</span>
            </div>
            <div className="text-xs text-[#575A56]">a.n. {settings.bankAccountHolder}</div>
          </div>
          <button
            type="button"
            onClick={() => handleCopyLink('bank-rek', settings.bankAccountNumber)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-white border border-[#D6CEBE] rounded-lg hover:bg-[#FBF9F5] transition-colors whitespace-nowrap self-start md:self-auto"
          >
            {copiedId === 'bank-rek' ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#14532D]" />
                Nomor Rekening Disalin
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Salin Nomor Rekening
              </>
            )}
          </button>
        </div>
      </section>

      {/* Ekosistem SuperApp Internal & Pelaporan Versi */}
      <section id="superapp" className="max-w-[1200px] mx-auto px-6 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#E5E0D5]">
          <div>
            <div className="text-xs text-[#6B6E68]">03. Ekosistem Digital Internal Pondok</div>
            <h2 className="font-editorial text-3xl font-semibold text-[#171A18] mt-1">
              Portal Unduh &amp; Bagikan APK SuperApp
            </h2>
          </div>

          {latestVersion && (
            <button
              type="button"
              onClick={() => setShowAllVersions((prev) => !prev)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-white border border-[#D6CEBE] rounded-lg hover:bg-[#F2EFE9] transition-colors self-start whitespace-nowrap"
            >
              <span>Rilis Sistem</span>
              <span className="font-mono font-semibold text-[#14532D]">
                {latestVersion.versionTag}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#575A56]">
                {showAllVersions ? 'Tutup Riwayat' : 'Riwayat Versi'}
              </span>
            </button>
          )}
        </div>

        {showAllVersions && (
          <div className="bg-white border border-[#E5E0D5] rounded-xl p-6 space-y-4">
            <div className="text-sm font-semibold text-[#171A18]">
              Catatan Pelaporan Versi Sistem
            </div>
            <div className="divide-y divide-[#EFEAE0]">
              {versions.map((ver) => (
                <div key={ver.id} className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-[#6B6E68]">
                      <span className="font-mono font-semibold text-[#14532D]">
                        {ver.versionTag}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{ver.environment}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDateID(ver.releasedAt)}</span>
                    </div>
                    <div className="text-sm font-medium text-[#171A18]">{ver.title}</div>
                    <p className="text-xs text-[#575A56] max-w-2xl">{ver.changelog}</p>
                  </div>
                  {ver.checksum && (
                    <span className="font-mono text-[11px] text-[#6B6E68] whitespace-nowrap">
                      {ver.checksum}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {superApps.filter((appItem) => appItem.isActive).length === 0 ? (
          <div className="bg-white border border-[#E5E0D5] rounded-xl p-8 text-center text-sm text-[#575A56]">
            Belum ada paket APK SuperApp yang sedang ditampilkan untuk publik saat ini.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {superApps
              .filter((appItem) => appItem.isActive)
              .map((appItem) => {
                const shareUrl = `${window.location.origin}${appItem.apkUrl}`;
                return (
                  <article
                    key={appItem.id}
                    className="bg-white border border-[#E5E0D5] rounded-xl p-6 flex flex-col justify-between space-y-6"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#6B6E68]">
                        <span className="font-mono font-medium text-[#14532D]">
                          {appItem.version}
                        </span>
                        <span className="font-mono tabular-nums">{appItem.fileSizeMb}</span>
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="p-2.5 bg-[#F2EFE9] rounded-lg text-[#14532D] shrink-0">
                          <Smartphone className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="font-editorial text-2xl font-semibold text-[#171A18] leading-tight">
                            {appItem.name}
                          </h3>
                          <p className="text-xs text-[#575A56] mt-1">{appItem.tagline}</p>
                        </div>
                      </div>
                      <p className="text-sm text-[#4A4D48] leading-relaxed">
                        {appItem.description}
                      </p>
                    </div>

                    <div className="space-y-3 pt-3 border-t border-[#F0ECE2]">
                      <div className="flex items-center justify-between text-xs text-[#6B6E68]">
                        <span>{appItem.minAndroid}</span>
                        <span className="font-mono tabular-nums">
                          {appItem.downloadCount} unduhan
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={downloadingAppId === appItem.id}
                          onClick={() => handleDownloadApk(appItem)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-semibold bg-[#14532D] text-white rounded-lg hover:bg-[#114425] transition-colors whitespace-nowrap"
                        >
                          <Download className="w-3.5 h-3.5" />
                          {downloadingAppId === appItem.id ? 'Menyiapkan...' : 'Unduh APK'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyLink(appItem.id, shareUrl)}
                          className="inline-flex items-center gap-1.5 py-2.5 px-3 text-xs font-medium border border-[#D6CEBE] bg-white text-[#171A18] rounded-lg hover:bg-[#F2EFE9] transition-colors whitespace-nowrap shrink-0"
                          title="Salin tautan APK untuk dibagikan ke wali santri"
                        >
                          {copiedId === appItem.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#14532D]" />
                              Disalin
                            </>
                          ) : (
                            <>
                              <Share2 className="w-3.5 h-3.5" />
                              Bagikan
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
          </div>
        )}
      </section>
    </div>
  );
}
