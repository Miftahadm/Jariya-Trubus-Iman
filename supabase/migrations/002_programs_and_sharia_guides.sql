-- Incremental Migration: Program CRUD & Penjelasan Waqaf / Infaq / Shodaqoh
-- Jalankan skrip ini di Supabase SQL Editor bila tabel awal sudah dibuat sebelumnya.

CREATE TABLE IF NOT EXISTS donation_programs (
  id TEXT PRIMARY KEY DEFAULT encode(gen_random_bytes(6), 'hex'),
  title TEXT NOT NULL,
  category donation_category NOT NULL,
  summary TEXT NOT NULL,
  target_idr INTEGER NOT NULL CHECK (target_idr > 0),
  collected_base_idr INTEGER NOT NULL DEFAULT 0,
  image_url TEXT NOT NULL,
  location_label TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_donation_programs_category ON donation_programs (category);
ALTER TABLE donation_programs ENABLE ROW LEVEL SECURITY;

ALTER TABLE site_settings
  ADD COLUMN IF NOT EXISTS waqaf_description TEXT,
  ADD COLUMN IF NOT EXISTS infaq_description TEXT,
  ADD COLUMN IF NOT EXISTS shodaqoh_description TEXT;
