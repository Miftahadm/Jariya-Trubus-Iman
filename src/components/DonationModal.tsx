import * as Dialog from '@radix-ui/react-dialog';
import { CheckCircle2, Download, X } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { downloadOfficialReceiptPdf } from '../lib/exporters.ts';
import {
  calculateFundAllocation,
  DONATION_CATEGORIES,
  formatIDR,
  type DonationCategory,
} from '../lib/philanthropy.ts';
import type { DonationProgram, DonationTransaction, SiteSettings } from '../types.ts';

interface DonationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  programs: DonationProgram[];
  settings: SiteSettings;
  initialProgramId?: string;
  initialCategory?: DonationCategory;
  onDonationCreated: (tx: DonationTransaction) => void;
}

const PRESET_AMOUNTS = [100_000, 250_000, 500_000, 1_000_000, 5_000_000];
const PAYMENT_METHODS = [
  'BSI Virtual Account',
  'QRIS Trubus Iman',
  'Transfer Bank Syariah Indonesia',
  'Transfer Bank Muamalat',
];

export function DonationModal({
  open,
  onOpenChange,
  programs,
  settings,
  initialProgramId,
  initialCategory,
  onDonationCreated,
}: DonationModalProps) {
  const [category, setCategory] = useState<DonationCategory>(initialCategory || 'WAQAF');
  const [programId, setProgramId] = useState<string>(
    initialProgramId || programs[0]?.id || ''
  );
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [city, setCity] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [amountInput, setAmountInput] = useState('500000');
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0]);
  const [prayerNote, setPrayerNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdTx, setCreatedTx] = useState<DonationTransaction | null>(null);

  useEffect(() => {
    if (open) {
      if (initialCategory) setCategory(initialCategory);
      if (initialProgramId) {
        setProgramId(initialProgramId);
      } else if (!programs.some((p) => p.id === programId) && programs[0]) {
        setProgramId(programs[0].id);
      }
      setErrorMsg(null);
    }
  }, [open, initialCategory, initialProgramId, programs, programId]);

  const numericAmount = useMemo(() => {
    const parsed = Number.parseInt(amountInput.replace(/\D/g, ''), 10);
    return Number.isFinite(parsed) ? parsed : 0;
  }, [amountInput]);

  const allocationPreview = useMemo(() => {
    if (numericAmount < 1000) return null;
    try {
      return calculateFundAllocation(numericAmount, category);
    } catch {
      return null;
    }
  }, [numericAmount, category]);

  const handleClose = () => {
    setCreatedTx(null);
    setErrorMsg(null);
    onOpenChange(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const response = await fetch('/api/donations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          email,
          whatsapp,
          city,
          isAnonymous,
          category,
          programId,
          amountIdr: numericAmount,
          paymentMethod,
          prayerNote,
        }),
      });
      const payload = (await response.json()) as DonationTransaction & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || 'Gagal mencatat donasi.');
      }

      setCreatedTx(payload);
      onDonationCreated(payload);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Terjadi kendala saat mengirim data.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={(next) => (!next ? handleClose() : onOpenChange(true))}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[94vw] max-w-2xl max-h-[90vh] overflow-y-auto -translate-x-1/2 -translate-y-1/2 bg-[#FBF9F5] border border-[#DFD8CA] rounded-xl p-6 md:p-8 shadow-xl focus:outline-none">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E5E0D5]">
            <div>
              <Dialog.Title className="font-editorial text-2xl font-semibold text-[#171A18]">
                {createdTx ? 'Amanah Donasi Tercatat' : 'Formulir Penyaluran Jariya'}
              </Dialog.Title>
              <Dialog.Description className="text-sm text-[#575A56] mt-1">
                {createdTx
                  ? 'Notifikasi pengelola telah dikirim. Admin pesantren akan memverifikasi mutasi Anda.'
                  : settings.institutionSubtitle}
              </Dialog.Description>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Tutup dialog"
              className="p-2 text-[#575A56] hover:text-[#171A18] rounded-md transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {createdTx ? (
            <div className="pt-6 space-y-5">
              <div className="p-5 bg-white border border-[#E5E0D5] rounded-lg space-y-3">
                <div className="flex items-center gap-2 text-[#14532D] font-semibold">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span>Menunggu Verifikasi Mutasi Bank</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm pt-2 border-t border-[#F0ECE2]">
                  <div>
                    <div className="text-xs text-[#6B6E68]">Nomor Kuitansi</div>
                    <div className="font-mono font-semibold text-[#171A18] tabular-nums">
                      {createdTx.receiptCode}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#6B6E68]">Total Amanah</div>
                    <div className="font-mono font-semibold text-[#14532D] tabular-nums">
                      {formatIDR(createdTx.amountIdr)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#6B6E68]">Akad & Kategori</div>
                    <div className="text-[#171A18]">{createdTx.category}</div>
                  </div>
                  <div>
                    <div className="text-xs text-[#6B6E68]">Tujuan Rekening</div>
                    <div className="text-[#171A18] tabular-nums">
                      {settings.bankName} · {settings.bankAccountNumber}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => downloadOfficialReceiptPdf(createdTx, settings)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#14532D] text-white rounded-lg hover:bg-[#114425] transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-4 h-4" />
                  Unduh Kuitansi PDF
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2.5 text-sm font-medium border border-[#D6CEBE] bg-white text-[#171A18] rounded-lg hover:bg-[#F2EFE9] transition-colors whitespace-nowrap shrink-0"
                >
                  Tutup
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="pt-6 space-y-5">
              <div>
                <span className="block text-xs font-medium text-[#575A56] mb-2">
                  Pilih Akad Filantropi Syariah
                </span>
                <div className="grid grid-cols-3 gap-2 p-1 bg-[#EFEAE0] rounded-lg">
                  {DONATION_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                        category === cat
                          ? 'bg-white text-[#14532D] shadow-xs'
                          : 'text-[#575A56] hover:text-[#171A18]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="donation-program"
                  className="block text-xs font-medium text-[#575A56] mb-1.5"
                >
                  Program Penyaluran
                </label>
                <select
                  id="donation-program"
                  value={programId}
                  onChange={(e) => setProgramId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6CEBE] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#14532D]"
                >
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="donation-amount"
                  className="block text-xs font-medium text-[#575A56] mb-1.5"
                >
                  Nominal Donasi (IDR)
                </label>
                <div className="flex flex-wrap gap-2 mb-2.5">
                  {PRESET_AMOUNTS.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setAmountInput(String(amt))}
                      className={`px-3 py-1.5 text-xs font-mono tabular-nums rounded-md border transition-colors whitespace-nowrap ${
                        numericAmount === amt
                          ? 'bg-[#14532D] text-white border-[#14532D]'
                          : 'bg-white text-[#171A18] border-[#D6CEBE] hover:border-[#14532D]'
                      }`}
                    >
                      {formatIDR(amt)}
                    </button>
                  ))}
                </div>
                <input
                  id="donation-amount"
                  type="number"
                  min={10000}
                  step={1000}
                  required
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-[#D6CEBE] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#14532D]"
                />
              </div>

              {allocationPreview && (
                <div className="p-4 bg-[#F2EFE9] border border-[#E2DACB] rounded-lg text-xs space-y-1.5">
                  <div className="font-semibold text-[#171A18]">
                    Simulasi Pembagian Dana Otomatis ({allocationPreview.category})
                  </div>
                  <div className="flex items-center justify-between text-[#3E423D]">
                    <span>
                      {allocationPreview.primaryLabel} ({allocationPreview.primaryPercentage}%)
                    </span>
                    <span className="font-mono font-medium tabular-nums">
                      {formatIDR(allocationPreview.primaryShareIdr)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[#575A56]">
                    <span>
                      {allocationPreview.opsLabel} ({allocationPreview.opsPercentage}%)
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatIDR(allocationPreview.nazhirOpsIdr)}
                    </span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="donor-fullname"
                    className="block text-xs font-medium text-[#575A56] mb-1.5"
                  >
                    Nama Lengkap Donatur
                  </label>
                  <input
                    id="donor-fullname"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Contoh: H. Ahmad Fauzan"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6CEBE] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#14532D]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="donor-email"
                    className="block text-xs font-medium text-[#575A56] mb-1.5"
                  >
                    Email Aktif
                  </label>
                  <input
                    id="donor-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6CEBE] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#14532D]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="donor-whatsapp"
                    className="block text-xs font-medium text-[#575A56] mb-1.5"
                  >
                    Nomor WhatsApp
                  </label>
                  <input
                    id="donor-whatsapp"
                    type="tel"
                    required
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6CEBE] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#14532D]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="donation-method"
                    className="block text-xs font-medium text-[#575A56] mb-1.5"
                  >
                    Metode Pembayaran
                  </label>
                  <select
                    id="donation-method"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6CEBE] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#14532D]"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div>
                  <label
                    htmlFor="donor-city"
                    className="block text-xs font-medium text-[#575A56] mb-1.5"
                  >
                    Kota / Domisili (Opsional)
                  </label>
                  <input
                    id="donor-city"
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Balikpapan / Samarinda"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6CEBE] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#14532D]"
                  />
                </div>
                <label className="flex items-center gap-2.5 pt-5 text-sm text-[#171A18] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAnonymous}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                    className="w-4 h-4 accent-[#14532D]"
                  />
                  Tampilkan sebagai Hamba Allah di buku publik
                </label>
              </div>

              <div>
                <label
                  htmlFor="donor-prayer"
                  className="block text-xs font-medium text-[#575A56] mb-1.5"
                >
                  Doa / Niat Khusus (Opsional)
                </label>
                <textarea
                  id="donor-prayer"
                  rows={2}
                  value={prayerNote}
                  onChange={(e) => setPrayerNote(e.target.value)}
                  placeholder="Mohon doakan keberkahan keluarga dan kelancaran usaha..."
                  className="w-full px-3.5 py-2 text-sm bg-white border border-[#D6CEBE] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#14532D]"
                />
              </div>

              {errorMsg && (
                <div className="p-3 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg">
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center justify-between gap-4 pt-2 border-t border-[#E5E0D5]">
                <div className="text-xs text-[#575A56]">
                  Rekening resmi: <span className="font-medium">{settings.bankName}</span> ·{' '}
                  <span className="font-mono">{settings.bankAccountNumber}</span>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 text-sm font-semibold bg-[#14532D] text-white rounded-lg hover:bg-[#114425] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  {submitting ? 'Memproses...' : 'Konfirmasi & Kirim Amanah'}
                </button>
              </div>
            </form>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
