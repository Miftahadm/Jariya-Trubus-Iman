import { useCallback, useEffect, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { BrandLogo } from './components/BrandLogo.tsx';
import { DonationModal } from './components/DonationModal.tsx';
import { PublicPortal } from './components/PublicPortal.tsx';
import type { DonationCategory } from './lib/philanthropy.ts';
import type {
  BootstrapPayload,
  DonationProgram,
  DonationTransaction,
  SuperAppItem,
} from './types.ts';

type ActiveRoute = 'public' | 'admin';

export default function App() {
  const [route, setRoute] = useState<ActiveRoute>('public');
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);

  const [donateOpen, setDonateOpen] = useState(false);
  const [selectedProgramId, setSelectedProgramId] = useState<string | undefined>(undefined);
  const [selectedCategory, setSelectedCategory] = useState<DonationCategory | undefined>(
    undefined
  );

  const fetchBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/bootstrap', { cache: 'no-store' });
      if (!res.ok) {
        throw new Error('Gagal memuat data jariyamu.');
      }
      const payload = (await res.json()) as BootstrapPayload;
      setData(payload);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Koneksi server terputus.');
    }
  }, []);

  useEffect(() => {
    fetchBootstrap();

    const syncWhenActive = () => {
      if (document.visibilityState === 'visible') {
        void fetchBootstrap();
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
  }, [fetchBootstrap]);

  useEffect(() => {
    if (data?.settings.brandName) {
      document.title = `${data.settings.brandName} — Filantropi Digital Pondok Pesantren Trubus Iman`;
    }
  }, [data?.settings.brandName]);

  const handleOpenDonate = (program?: DonationProgram) => {
    setSelectedProgramId(program?.id);
    setSelectedCategory(program?.category);
    setDonateOpen(true);
  };

  const handleDonationCreated = (tx: DonationTransaction) => {
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        transactions: [tx, ...prev.transactions],
        donorsCount: prev.donorsCount + 1,
        stats: {
          ...prev.stats,
          totalPendingIdr: prev.stats.totalPendingIdr + tx.amountIdr,
          pendingCount: prev.stats.pendingCount + 1,
        },
      };
    });
  };

  const handleSuperAppDownloaded = (updated: SuperAppItem) => {
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        superApps: prev.superApps.map((item) => (item.id === updated.id ? updated : item)),
      };
    });
  };

  const navigateToSection = (sectionId: string) => {
    setRoute('public');
    setTimeout(() => {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 40);
  };

  if (loadError && !data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center space-y-4">
        <p className="text-sm text-[#991B1B]">{loadError}</p>
        <button
          type="button"
          onClick={fetchBootstrap}
          className="px-4 py-2 text-xs font-semibold bg-[#14532D] text-white rounded-lg"
        >
          Muat Ulang Halaman
        </button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 p-6 text-sm text-[#575A56]">
        <BrandLogo brandName="jariyamu" size="md" />
        <span>Menyiapkan platform jariyamu...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] text-[#171A18]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#FBF9F5]/95 backdrop-blur-sm border-b border-[#E5E0D5]">
        <div className="max-w-[1200px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Mark + Wordmark (klik membuka Masuk Dashboard Admin) */}
          <a
            href="#admin"
            onClick={(e) => {
              e.preventDefault();
              setRoute('admin');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BrandLogo brandName={data.settings.brandName} size="md" />
          </a>

          {/* Zone 2: 4 Single-line Navigation Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4A4D48]">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                setRoute('public');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`hover:text-[#14532D] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 ${
                route === 'public' ? 'text-[#14532D] font-semibold' : ''
              }`}
            >
              Beranda
            </a>
            <a
              href="#program"
              onClick={(e) => {
                e.preventDefault();
                navigateToSection('program');
              }}
              className="hover:text-[#14532D] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Program
            </a>
            <a
              href="#transparansi"
              onClick={(e) => {
                e.preventDefault();
                navigateToSection('transparansi');
              }}
              className="hover:text-[#14532D] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Transparansi
            </a>
            <a
              href="#superapp"
              onClick={(e) => {
                e.preventDefault();
                navigateToSection('superapp');
              }}
              className="hover:text-[#14532D] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              SuperApp
            </a>
          </nav>

          {/* Zone 3: 1 Primary CTA Action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleOpenDonate()}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#114425] transition-colors whitespace-nowrap shrink-0"
            >
              Tunaikan Jariya
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {route === 'admin' ? (
          <AdminDashboard
            adminToken={adminToken}
            brandName={data.settings.brandName}
            onTokenChange={setAdminToken}
            onDataUpdated={fetchBootstrap}
          />
        ) : (
          <PublicPortal
            data={data}
            onOpenDonate={handleOpenDonate}
            onSuperAppDownloaded={handleSuperAppDownloaded}
          />
        )}
      </main>

      <footer className="border-t border-[#E5E0D5] bg-[#F2EFE9] mt-auto">
        <div className="max-w-[1200px] mx-auto px-6 py-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-lg">
            <button
              type="button"
              onClick={() => {
                setRoute('admin');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center text-left cursor-pointer"
            >
              <BrandLogo brandName={data.settings.brandName} size="sm" />
            </button>
            <p className="text-xs text-[#575A56] leading-relaxed">
              {data.settings.footerTagline}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-[#4A4D48]">
            <span>Layanan Amanah: {data.settings.contactWhatsapp}</span>
            {route === 'admin' && (
              <button
                type="button"
                onClick={() => {
                  setRoute('public');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="font-medium text-[#14532D] hover:underline underline-offset-4 whitespace-nowrap"
              >
                Kembali ke Halaman Donatur
              </button>
            )}
          </div>
        </div>
      </footer>

      <DonationModal
        open={donateOpen}
        onOpenChange={setDonateOpen}
        programs={data.programs}
        settings={data.settings}
        initialProgramId={selectedProgramId}
        initialCategory={selectedCategory}
        onDonationCreated={handleDonationCreated}
      />
    </div>
  );
}
