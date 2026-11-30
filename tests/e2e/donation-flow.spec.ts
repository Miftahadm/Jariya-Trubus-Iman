import { expect, test } from '@playwright/test';

test.describe('Alur End-to-End Donasi Jariya di Trubus Iman', () => {
  test('Donatur mengirim donasi, admin memverifikasi dengan sandi 2011, dan kuitansi resmi tersedia', async ({
    page,
  }) => {
    await page.goto('/');

    // 1. Pastikan brand dan program unggulan tampil
    await expect(page.getByRole('banner')).toContainText(/jariyamu/i);

    // 2. Buka modal donasi
    await page.getByRole('button', { name: 'Tunaikan Jariya' }).click();
    await page.getByLabel('Nama Lengkap Donatur').fill('H. Ahmad Fauzan');
    await page.getByLabel('Email Aktif').fill('ahmad.fauzan@example.com');
    await page.getByLabel('Nomor WhatsApp').fill('081234567890');
    await page.getByLabel('Nominal Donasi (IDR)').fill('500000');

    await page.getByRole('button', { name: 'Konfirmasi & Kirim Amanah' }).click();

    // 3. Pastikan kode transaksi muncul setelah submit
    await expect(page.getByText(/JTI-\d{6}-\d{4}/)).toBeVisible();
    await page.getByRole('button', { name: 'Tutup' }).click();

    // 4. Masuk ke Dashboard Admin melalui klik logo aplikasi
    await page.getByRole('banner').getByRole('link').first().click();
    await page.getByLabel(/Sandi Admin/i).fill('2011');
    await page.getByRole('button', { name: 'Masuk Dashboard' }).click();

    // 5. Verifikasi donasi yang baru masuk
    await expect(page.getByText('H. Ahmad Fauzan')).toBeVisible();
    const verifyButtons = page.getByRole('button', { name: 'Verifikasi' });
    await verifyButtons.first().click();

    // 6. Pastikan tombol unduh PDF kuitansi tersedia
    await expect(page.getByRole('button', { name: /PDF/i }).first()).toBeVisible();
  });
});
