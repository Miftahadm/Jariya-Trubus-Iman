import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import dotenv from 'dotenv';
import {
  DONATION_CATEGORIES,
  formatIDR,
  type DonationCategory,
  type VerificationStatus,
} from '../src/lib/philanthropy.ts';
import {
  hashPasscode,
  requireAdminAuth,
  signAdminToken,
  verifyPasscodeHash,
} from './auth.ts';
import {
  createAppVersionAdmin,
  createDonation,
  deleteAppVersionAdmin,
  deleteProgramAdmin,
  deleteSuperAppAdmin,
  deleteTransactionAdmin,
  findTransactionByReceipt,
  getAdminPasscodeHashFromStore,
  getBootstrapData,
  incrementSuperAppDownload,
  isSupabaseEnabled,
  saveAdminPasscodeHashToStore,
  updateSiteSettingsAdmin,
  updateSuperAppVisibilityAdmin,
  updateTransactionAdmin,
  upsertProgramAdmin,
  upsertSuperAppAdmin,
} from './db.ts';
import {
  getMonitoringOverview,
  logAuditEvent,
  notifyTelegram,
  reportSentryError,
} from './monitoring.ts';

dotenv.config();

function isSafeMediaOrLinkUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function createApiApp(): Express {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Surrogate-Control', 'no-store');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'jariya-trubus-iman', timestamp: new Date().toISOString() });
  });

  app.get('/api/bootstrap', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await getBootstrapData(false);
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/donations', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as Record<string, unknown>;
      const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
      const email = typeof body.email === 'string' ? body.email.trim() : '';
      const whatsapp = typeof body.whatsapp === 'string' ? body.whatsapp.trim() : '';
      const city = typeof body.city === 'string' ? body.city.trim() : undefined;
      const isAnonymous = Boolean(body.isAnonymous);
      const category = body.category as DonationCategory;
      const programId = typeof body.programId === 'string' ? body.programId.trim() : '';
      const amountIdr = Number(body.amountIdr);
      const paymentMethod =
        typeof body.paymentMethod === 'string' && body.paymentMethod.trim()
          ? body.paymentMethod.trim()
          : 'BSI Virtual Account';
      const prayerNote =
        typeof body.prayerNote === 'string' ? body.prayerNote.trim().slice(0, 400) : undefined;

      if (fullName.length < 2 || fullName.length > 120) {
        res.status(400).json({ error: 'Nama lengkap donatur minimal 2 karakter.' });
        return;
      }
      if (!email.includes('@') || email.length > 120) {
        res.status(400).json({ error: 'Format email aktif tidak valid.' });
        return;
      }
      if (whatsapp.replace(/\D/g, '').length < 8) {
        res.status(400).json({ error: 'Nomor WhatsApp minimal 8 digit.' });
        return;
      }
      if (!DONATION_CATEGORIES.includes(category)) {
        res.status(400).json({ error: 'Kategori harus WAQAF, INFAQ, atau SHODAQOH.' });
        return;
      }
      if (!Number.isInteger(amountIdr) || amountIdr < 10_000) {
        res.status(400).json({ error: 'Nominal donasi minimal Rp 10.000 (bilangan bulat).' });
        return;
      }

      const tx = await createDonation({
        fullName,
        email,
        whatsapp,
        city,
        isAnonymous,
        category,
        programId,
        amountIdr,
        paymentMethod,
        prayerNote,
      });

      const donorLabel = isAnonymous ? 'Hamba Allah' : fullName;
      await notifyTelegram(
        `Kode: ${tx.receiptCode}\nDonatur: ${donorLabel}\nKategori: ${tx.category}\nNominal: ${formatIDR(tx.amountIdr)}\nProgram: ${tx.programTitle}\nStatus: MENUNGGU VERIFIKASI ADMIN`,
        'INFO'
      );

      res.status(201).json(tx);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/receipts/:receiptCode', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const code = String(req.params.receiptCode || '');
      const tx = await findTransactionByReceipt(code);
      if (!tx) {
        res.status(404).json({ error: 'Nomor kuitansi tidak ditemukan.' });
        return;
      }
      res.json(tx);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/superapps/:id/download', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await incrementSuperAppDownload(String(req.params.id || ''));
      if (!updated) {
        res.status(404).json({ error: 'Aplikasi SuperApp tidak ditemukan.' });
        return;
      }
      logAuditEvent(`Unduhan SuperApp ${updated.name} (${updated.version})`);
      res.json(updated);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/superapps/:id/package.apk', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await getBootstrapData(false);
      const item = data.superApps.find((a) => a.id === req.params.id);
      if (!item) {
        res.status(404).json({ error: 'Paket APK tidak ditemukan.' });
        return;
      }
      const manifestNote = [
        `PONDOK PESANTREN TRUBUS IMAN — PAKET DISTRIBUSI INTERNAL SUPERAPP`,
        `Aplikasi   : ${item.name}`,
        `Package ID : ${item.packageName}`,
        `Versi      : ${item.version}`,
        `Ukuran     : ${item.fileSizeMb}`,
        `Minimum OS : ${item.minAndroid}`,
        `Catatan    : Hubungkan storage APK produksi Anda di kolom APK URL pada Portal Admin untuk binary Android final.`,
      ].join('\n');

      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${item.slug}-${item.version}.apk"`
      );
      res.send(manifestNote);
    } catch (err) {
      next(err);
    }
  });

  const getConfiguredAdminToken = (): string | undefined => {
    const raw = process.env.ADMIN_AUTH_TOKEN?.trim();
    if (!raw || raw.startsWith('MY_')) return undefined;
    return raw;
  };

  app.get('/api/admin/status', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const envToken = getConfiguredAdminToken();
      const storedHash = await getAdminPasscodeHashFromStore();
      const configured = Boolean(envToken || storedHash);
      res.json({
        configured,
        canClaim: !configured,
        source: envToken ? 'env' : storedHash ? 'database' : 'unclaimed',
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/admin/claim', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const envToken = getConfiguredAdminToken();
      const storedHash = await getAdminPasscodeHashFromStore();
      if (envToken || storedHash) {
        res.status(409).json({
          error: 'Sandi admin sudah diaktifkan sebelumnya. Silakan masuk dengan sandi yang ada.',
        });
        return;
      }

      const body = req.body as { passcode?: unknown };
      const passcode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
      if (passcode.length < 4 || passcode.length > 64) {
        res.status(400).json({ error: 'Sandi admin minimal 4 karakter.' });
        return;
      }

      const hashed = hashPasscode(passcode);
      await saveAdminPasscodeHashToStore(hashed);
      logAuditEvent('Aktivasi awal sandi admin berhasil dilakukan.');
      const session = signAdminToken('admin-trubus-iman');
      res.status(201).json(session);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/admin/login', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as { passcode?: unknown };
      const passcode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
      if (!passcode) {
        res.status(400).json({ error: 'Masukkan sandi admin.' });
        return;
      }

      const envToken = getConfiguredAdminToken();
      const storedHash = await getAdminPasscodeHashFromStore();
      const expected = envToken || storedHash;

      if (!expected) {
        res.status(403).json({
          error: 'Sandi admin belum diaktivasi. Gunakan formulir aktivasi pertama kali.',
        });
        return;
      }

      if (!verifyPasscodeHash(passcode, expected)) {
        logAuditEvent('Percobaan masuk admin gagal (sandi tidak sesuai).');
        res.status(401).json({ error: 'Sandi admin salah.' });
        return;
      }

      logAuditEvent('Admin berhasil masuk ke dashboard pengelola.');
      const session = signAdminToken('admin-trubus-iman');
      res.json(session);
    } catch (err) {
      next(err);
    }
  });

  app.put(
    '/api/admin/passcode',
    requireAdminAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        if (getConfiguredAdminToken()) {
          res.status(400).json({
            error: 'Sandi dikontrol oleh variabel lingkungan ADMIN_AUTH_TOKEN di server.',
          });
          return;
        }
        const body = req.body as { newPasscode?: unknown };
        const nextPass =
          typeof body.newPasscode === 'string' ? body.newPasscode.trim() : '';
        if (nextPass.length < 4 || nextPass.length > 64) {
          res.status(400).json({ error: 'Sandi admin baru minimal 4 karakter.' });
          return;
        }
        await saveAdminPasscodeHashToStore(hashPasscode(nextPass));
        logAuditEvent('Sandi admin berhasil diperbarui oleh pengelola.');
        res.json({ updated: true });
      } catch (err) {
        next(err);
      }
    }
  );

  app.get(
    '/api/admin/overview',
    requireAdminAuth,
    async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const data = await getBootstrapData(true);
        const monitoring = getMonitoringOverview(isSupabaseEnabled());
        res.json({ ...data, monitoring });
      } catch (err) {
        next(err);
      }
    }
  );

  app.patch(
    '/api/admin/transactions/:id',
    requireAdminAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const id = String(req.params.id || '');
        const body = req.body as Record<string, unknown>;
        const verificationStatus = body.verificationStatus as VerificationStatus | undefined;
        const amountIdr = body.amountIdr !== undefined ? Number(body.amountIdr) : undefined;
        const category = body.category as DonationCategory | undefined;
        const prayerNote =
          typeof body.prayerNote === 'string' ? body.prayerNote.trim() : undefined;

        if (
          verificationStatus &&
          !['PENDING', 'VERIFIED', 'REJECTED'].includes(verificationStatus)
        ) {
          res.status(400).json({ error: 'Status verifikasi tidak valid.' });
          return;
        }
        if (amountIdr !== undefined && (!Number.isInteger(amountIdr) || amountIdr < 10_000)) {
          res.status(400).json({ error: 'Nominal harus bilangan bulat minimal Rp 10.000.' });
          return;
        }
        if (category && !DONATION_CATEGORIES.includes(category)) {
          res.status(400).json({ error: 'Kategori donasi tidak valid.' });
          return;
        }

        const updated = await updateTransactionAdmin(id, {
          verificationStatus,
          amountIdr,
          category,
          prayerNote,
        });
        if (!updated) {
          res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
          return;
        }

        logAuditEvent(
          `Transaksi ${updated.receiptCode} diperbarui ke status ${updated.verificationStatus}`
        );
        res.json(updated);
      } catch (err) {
        next(err);
      }
    }
  );

  app.delete(
    '/api/admin/transactions/:id',
    requireAdminAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const deleted = await deleteTransactionAdmin(String(req.params.id || ''));
        if (!deleted) {
          res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
          return;
        }
        logAuditEvent(`Transaksi ID ${String(req.params.id)} dihapus oleh admin.`);
        res.json({ deleted: true });
      } catch (err) {
        next(err);
      }
    }
  );

  app.put(
    '/api/admin/settings',
    requireAdminAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const body = req.body as Record<string, unknown>;
        const heroImageUrl =
          typeof body.heroImageUrl === 'string' ? body.heroImageUrl.trim() : undefined;
        if (heroImageUrl && !isSafeMediaOrLinkUrl(heroImageUrl)) {
          res.status(400).json({ error: 'URL gambar banner harus http/https atau path lokal.' });
          return;
        }

        const updated = await updateSiteSettingsAdmin({
          ...(typeof body.brandName === 'string' ? { brandName: body.brandName.trim() } : {}),
          ...(typeof body.institutionSubtitle === 'string'
            ? { institutionSubtitle: body.institutionSubtitle.trim() }
            : {}),
          ...(typeof body.heroHeadline === 'string'
            ? { heroHeadline: body.heroHeadline.trim() }
            : {}),
          ...(typeof body.heroSubheadline === 'string'
            ? { heroSubheadline: body.heroSubheadline.trim() }
            : {}),
          ...(heroImageUrl ? { heroImageUrl } : {}),
          ...(typeof body.announcementText === 'string'
            ? { announcementText: body.announcementText.trim() }
            : {}),
          ...(typeof body.bankName === 'string' ? { bankName: body.bankName.trim() } : {}),
          ...(typeof body.bankAccountNumber === 'string'
            ? { bankAccountNumber: body.bankAccountNumber.trim() }
            : {}),
          ...(typeof body.bankAccountHolder === 'string'
            ? { bankAccountHolder: body.bankAccountHolder.trim() }
            : {}),
          ...(typeof body.contactWhatsapp === 'string'
            ? { contactWhatsapp: body.contactWhatsapp.trim() }
            : {}),
          ...(typeof body.footerTagline === 'string'
            ? { footerTagline: body.footerTagline.trim() }
            : {}),
          ...(typeof body.waqafDescription === 'string'
            ? { waqafDescription: body.waqafDescription.trim() }
            : {}),
          ...(typeof body.infaqDescription === 'string'
            ? { infaqDescription: body.infaqDescription.trim() }
            : {}),
          ...(typeof body.shodaqohDescription === 'string'
            ? { shodaqohDescription: body.shodaqohDescription.trim() }
            : {}),
        });

        logAuditEvent('Pengaturan konten & visual (SiteSettings) diperbarui.');
        res.json(updated);
      } catch (err) {
        next(err);
      }
    }
  );

  app.post(
    '/api/admin/programs',
    requireAdminAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const body = req.body as Record<string, unknown>;
        const title = typeof body.title === 'string' ? body.title.trim() : '';
        const category = String(body.category || '').toUpperCase() as DonationCategory;
        const summary = typeof body.summary === 'string' ? body.summary.trim() : '';
        const locationLabel =
          typeof body.locationLabel === 'string' ? body.locationLabel.trim() : '';
        const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl.trim() : '';
        const targetIdr = Number(body.targetIdr);
        const collectedBaseIdr = Number(body.collectedBaseIdr ?? 0);

        if (!title || !summary || !locationLabel) {
          res.status(400).json({ error: 'Judul, ringkasan, dan lokasi program wajib diisi.' });
          return;
        }
        if (!DONATION_CATEGORIES.includes(category)) {
          res.status(400).json({ error: 'Kategori akad program tidak valid.' });
          return;
        }
        if (!Number.isFinite(targetIdr) || targetIdr < 100_000) {
          res.status(400).json({ error: 'Target dana program minimal Rp 100.000.' });
          return;
        }
        if (!Number.isFinite(collectedBaseIdr) || collectedBaseIdr < 0) {
          res.status(400).json({ error: 'Dana terkumpul awal tidak boleh negatif.' });
          return;
        }
        if (!isSafeMediaOrLinkUrl(imageUrl)) {
          res.status(400).json({ error: 'URL gambar program harus valid (http/https atau path lokal).' });
          return;
        }

        const saved = await upsertProgramAdmin({
          id: typeof body.id === 'string' && body.id.trim() ? body.id.trim() : undefined,
          title,
          category,
          summary,
          targetIdr: Math.round(targetIdr),
          collectedBaseIdr: Math.round(collectedBaseIdr),
          imageUrl,
          locationLabel,
        });

        logAuditEvent(`Program penyaluran "${saved.title}" (${saved.category}) disimpan.`);
        res.status(201).json(saved);
      } catch (err) {
        next(err);
      }
    }
  );

  app.put(
    '/api/admin/programs/:id',
    requireAdminAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const id = String(req.params.id || '').trim();
        const body = req.body as Record<string, unknown>;
        const title = typeof body.title === 'string' ? body.title.trim() : '';
        const category = String(body.category || '').toUpperCase() as DonationCategory;
        const summary = typeof body.summary === 'string' ? body.summary.trim() : '';
        const locationLabel =
          typeof body.locationLabel === 'string' ? body.locationLabel.trim() : '';
        const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl.trim() : '';
        const targetIdr = Number(body.targetIdr);
        const collectedBaseIdr = Number(body.collectedBaseIdr ?? 0);

        if (!id || !title || !summary || !locationLabel) {
          res.status(400).json({ error: 'ID, judul, ringkasan, dan lokasi program wajib diisi.' });
          return;
        }
        if (!DONATION_CATEGORIES.includes(category)) {
          res.status(400).json({ error: 'Kategori akad program tidak valid.' });
          return;
        }
        if (!Number.isFinite(targetIdr) || targetIdr < 100_000) {
          res.status(400).json({ error: 'Target dana program minimal Rp 100.000.' });
          return;
        }
        if (!Number.isFinite(collectedBaseIdr) || collectedBaseIdr < 0) {
          res.status(400).json({ error: 'Dana terkumpul awal tidak boleh negatif.' });
          return;
        }
        if (!isSafeMediaOrLinkUrl(imageUrl)) {
          res.status(400).json({ error: 'URL gambar program harus valid (http/https atau path lokal).' });
          return;
        }

        const updated = await upsertProgramAdmin({
          id,
          title,
          category,
          summary,
          targetIdr: Math.round(targetIdr),
          collectedBaseIdr: Math.round(collectedBaseIdr),
          imageUrl,
          locationLabel,
        });

        logAuditEvent(`Program penyaluran "${updated.title}" diperbarui.`);
        res.json(updated);
      } catch (err) {
        next(err);
      }
    }
  );

  app.delete(
    '/api/admin/programs/:id',
    requireAdminAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const deleted = await deleteProgramAdmin(String(req.params.id || ''));
        if (!deleted) {
          res.status(404).json({ error: 'Program tidak ditemukan.' });
          return;
        }
        logAuditEvent(`Program penyaluran ID ${String(req.params.id)} dihapus.`);
        res.json({ deleted: true });
      } catch (err) {
        next(err);
      }
    }
  );

  app.post(
    '/api/admin/superapps',
    requireAdminAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const body = req.body as Record<string, unknown>;
        const name = typeof body.name === 'string' ? body.name.trim() : '';
        const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
        const apkUrl = typeof body.apkUrl === 'string' ? body.apkUrl.trim() : '';
        if (!name || !slug || !isSafeMediaOrLinkUrl(apkUrl)) {
          res.status(400).json({ error: 'Nama, slug, dan URL APK valid wajib diisi.' });
          return;
        }

        const saved = await upsertSuperAppAdmin({
          id: typeof body.id === 'string' ? body.id.trim() : undefined,
          slug,
          name,
          tagline: typeof body.tagline === 'string' ? body.tagline.trim() : '',
          description: typeof body.description === 'string' ? body.description.trim() : '',
          version: typeof body.version === 'string' ? body.version.trim() : 'v1.0.0',
          packageName:
            typeof body.packageName === 'string'
              ? body.packageName.trim()
              : `id.trubusiman.${slug.replace(/[^a-z0-9]/gi, '')}`,
          apkUrl,
          fileSizeMb: typeof body.fileSizeMb === 'string' ? body.fileSizeMb.trim() : '18 MB',
          minAndroid:
            typeof body.minAndroid === 'string' ? body.minAndroid.trim() : 'Android 9.0+',
          isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
        });

        logAuditEvent(`SuperApp ${saved.name} (${saved.version}) disimpan.`);
        res.status(201).json(saved);
      } catch (err) {
        next(err);
      }
    }
  );

  app.patch(
    '/api/admin/superapps/:id/visibility',
    requireAdminAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const body = req.body as Record<string, unknown>;
        if (typeof body.isActive !== 'boolean') {
          res.status(400).json({ error: 'Nilai visibilitas (isActive) harus berupa boolean.' });
          return;
        }
        const updated = await updateSuperAppVisibilityAdmin(
          String(req.params.id || ''),
          body.isActive
        );
        if (!updated) {
          res.status(404).json({ error: 'SuperApp tidak ditemukan.' });
          return;
        }
        logAuditEvent(
          `SuperApp ${updated.name} diubah status tampilannya menjadi ${updated.isActive ? 'ON (Tampil)' : 'OFF (Tersembunyi)'}.`
        );
        res.json(updated);
      } catch (err) {
        next(err);
      }
    }
  );

  app.delete(
    '/api/admin/superapps/:id',
    requireAdminAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const deleted = await deleteSuperAppAdmin(String(req.params.id || ''));
        if (!deleted) {
          res.status(404).json({ error: 'SuperApp tidak ditemukan.' });
          return;
        }
        logAuditEvent(`SuperApp ID ${String(req.params.id)} dihapus.`);
        res.json({ deleted: true });
      } catch (err) {
        next(err);
      }
    }
  );

  app.post(
    '/api/admin/versions',
    requireAdminAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const body = req.body as Record<string, unknown>;
        const versionTag = typeof body.versionTag === 'string' ? body.versionTag.trim() : '';
        const title = typeof body.title === 'string' ? body.title.trim() : '';
        const changelog = typeof body.changelog === 'string' ? body.changelog.trim() : '';
        const environment =
          typeof body.environment === 'string' ? body.environment.trim() : 'production';

        if (!versionTag || !title || !changelog) {
          res.status(400).json({ error: 'Tag versi, judul, dan changelog wajib diisi.' });
          return;
        }

        const created = await createAppVersionAdmin({
          versionTag,
          title,
          changelog,
          environment,
        });
        logAuditEvent(`Rilis versi ${created.versionTag} dipublikasikan.`);
        res.status(201).json(created);
      } catch (err) {
        next(err);
      }
    }
  );

  app.delete(
    '/api/admin/versions/:id',
    requireAdminAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const deleted = await deleteAppVersionAdmin(String(req.params.id || ''));
        if (!deleted) {
          res.status(404).json({ error: 'Entri versi tidak ditemukan.' });
          return;
        }
        res.json({ deleted: true });
      } catch (err) {
        next(err);
      }
    }
  );

  app.post(
    '/api/admin/monitoring/test',
    requireAdminAuth,
    async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const telegramDelivered = await notifyTelegram(
          'Uji koneksi monitoring sistem Jariya di Trubus Iman berhasil dijalankan oleh Admin.',
          'CRITICAL'
        );
        const sentryDelivered = await reportSentryError(
          new Error('Uji Verifikasi Monitoring Critical Level (Non-Destructive Test)'),
          { trigger: 'admin_monitoring_test' },
          'fatal'
        );

        res.json({
          telegramDelivered,
          sentryDelivered,
          monitoring: getMonitoringOverview(isSupabaseEnabled()),
        });
      } catch (err) {
        next(err);
      }
    }
  );

  app.use(async (err: unknown, req: Request, res: Response, _next: NextFunction) => {
    console.error(`Critical Error on ${req.method} ${req.path}:`, err);
    const message = err instanceof Error ? err.message : 'Internal server error';
    await Promise.allSettled([
      reportSentryError(err, { path: req.path, method: req.method }, 'fatal'),
      notifyTelegram(`Kegagalan sistem pada ${req.method} ${req.path}: ${message}`, 'CRITICAL'),
    ]);
    res.status(500).json({ error: 'Terjadi kesalahan sistem. Tim teknis telah diberitahu.' });
  });

  return app;
}
