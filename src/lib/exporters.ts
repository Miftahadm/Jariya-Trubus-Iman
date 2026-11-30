import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import {
  calculateFundAllocation,
  formatDateID,
  formatIDR,
  formatReceiptFilename,
} from './philanthropy.ts';
import type { DonationTransaction, SiteSettings } from '../types.ts';

/**
 * Menghasilkan file kuitansi resmi PDF sesuai standar penamaan .cursorrules:
 * JARIYA-TRUBUS-IMAN-[ID].pdf
 */
export function downloadOfficialReceiptPdf(
  tx: DonationTransaction,
  settings: SiteSettings
): string {
  const filename = formatReceiptFilename(tx.receiptCode);
  const allocation = calculateFundAllocation(tx.amountIdr, tx.category);
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });

  // Latar header resmi bernuansa hijau pesantren
  doc.setFillColor(20, 83, 45);
  doc.rect(0, 0, 210, 36, 'F');

  // Emblem geometris jariyamu (lingkaran aksen emas & monogram J)
  doc.setDrawColor(212, 170, 90);
  doc.setLineWidth(0.6);
  doc.roundedRect(18, 9, 13, 13, 3, 3, 'S');
  doc.setTextColor(251, 249, 245);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('j', 24.5, 17.5, { align: 'center' });
  doc.setFillColor(212, 170, 90);
  doc.circle(26.8, 12.2, 1.1, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(settings.brandName, 35, 16.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(settings.institutionSubtitle, 35, 22.5);
  doc.text('KUITANSI RESMI PENERIMAAN DANA AMANAH', 18, 30.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(tx.receiptCode, 192, 20, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    tx.verificationStatus === 'VERIFIED'
      ? 'STATUS: TERVERIFIKASI'
      : tx.verificationStatus === 'REJECTED'
        ? 'STATUS: DITOLAK'
        : 'STATUS: MENUNGGU VERIFIKASI',
    192,
    27,
    { align: 'right' }
  );

  // Informasi Utama Transaksi
  doc.setTextColor(23, 26, 24);
  let y = 50;

  const drawRow = (label: string, value: string) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(100, 105, 100);
    doc.text(label, 18, y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(23, 26, 24);
    doc.text(value, 74, y, { maxWidth: 118 });
    y += 9;
  };

  drawRow('Nomor Kuitansi', tx.receiptCode);
  drawRow('Tanggal Pencatatan', formatDateID(tx.createdAt));
  drawRow('Nama Donatur', tx.isAnonymous ? 'Hamba Allah (Anonim)' : tx.donorName);
  drawRow('Kategori Syariah', `${tx.category} — ${allocation.primaryLabel}`);
  drawRow('Program Tujuan', tx.programTitle);
  drawRow('Metode Pembayaran', tx.paymentMethod);
  drawRow('Rekening Resmi', `${settings.bankName} · ${settings.bankAccountNumber}`);

  // Kotak Rincian Pembagian Dana Syariah
  y += 4;
  doc.setDrawColor(214, 206, 190);
  doc.setFillColor(247, 244, 238);
  doc.rect(18, y, 174, 42, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(20, 83, 45);
  doc.text('RINCIAN AKAD & PEMBAGIAN DANA SYARIAH', 24, y + 9);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(23, 26, 24);
  doc.text(`Total Amanah Disalurkan`, 24, y + 18);
  doc.setFont('helvetica', 'bold');
  doc.text(formatIDR(tx.amountIdr), 186, y + 18, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.text(`${allocation.primaryLabel} (${allocation.primaryPercentage}%)`, 24, y + 26);
  doc.text(formatIDR(tx.primaryShareIdr), 186, y + 26, { align: 'right' });

  doc.text(`${allocation.opsLabel} (${allocation.opsPercentage}%)`, 24, y + 34);
  doc.text(formatIDR(tx.nazhirOpsIdr), 186, y + 34, { align: 'right' });

  y += 52;

  if (tx.prayerNote) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(100, 105, 100);
    doc.text('Doa & Niat Donatur:', 18, y);
    y += 6;
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(10);
    doc.setTextColor(40, 45, 42);
    doc.text(`"${tx.prayerNote}"`, 18, y, { maxWidth: 174 });
    y += 16;
  }

  // Garis pemisah dan validasi digital
  doc.setDrawColor(220, 215, 205);
  doc.line(18, y, 192, y);
  y += 9;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 105, 100);
  doc.text(`Landasan Akad: ${allocation.shariaBasis}`, 18, y, { maxWidth: 174 });
  y += 7;
  doc.text(
    `Tanda Tangan Integritas Digital: ${tx.signatureHash || 'PENDING-VERIFICATION'}`,
    18,
    y
  );
  y += 6;
  doc.text(
    `Kontak Layanan Amanah: ${settings.contactWhatsapp} · ${settings.bankAccountHolder}`,
    18,
    y
  );

  doc.save(filename);
  return filename;
}

export function exportTransactionsExcel(
  transactions: DonationTransaction[],
  filename = 'Laporan-Jariya-Trubus-Iman.xlsx'
): void {
  const rows = transactions.map((tx) => ({
    'Kode Kuitansi': tx.receiptCode,
    'Nama File PDF': formatReceiptFilename(tx.receiptCode),
    'Tanggal Transaksi': formatDateID(tx.createdAt),
    'Nama Donatur': tx.isAnonymous ? 'Hamba Allah' : tx.donorName,
    Kategori: tx.category,
    Program: tx.programTitle,
    'Total Donasi (IDR)': tx.amountIdr,
    'Alokasi Pokok Program (IDR)': tx.primaryShareIdr,
    'Nazhir / Operasional (IDR)': tx.nazhirOpsIdr,
    'Metode Pembayaran': tx.paymentMethod,
    Status: tx.verificationStatus,
    'Diverifikasi Oleh': tx.verifiedBy || '-',
    'Hash Integritas': tx.signatureHash || '-',
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Mutasi Jariya');
  XLSX.writeFile(workbook, filename);
}
