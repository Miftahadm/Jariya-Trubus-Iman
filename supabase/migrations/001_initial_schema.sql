-- Supabase PostgreSQL Initial Migration for Jariya di Trubus Iman
-- Jalankan skrip ini di Supabase SQL Editor untuk project kaizura01@gmail.com

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

DO $$ BEGIN
  CREATE TYPE donation_category AS ENUM ('WAQAF', 'INFAQ', 'SHODAQOH');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE verification_status AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS donors (
  id TEXT PRIMARY KEY DEFAULT encode(gen_random_bytes(8), 'hex'),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  city TEXT,
  is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_donors_email ON donors (email);

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY DEFAULT encode(gen_random_bytes(8), 'hex'),
  receipt_code TEXT NOT NULL UNIQUE,
  donor_id TEXT NOT NULL REFERENCES donors(id) ON DELETE CASCADE,
  category donation_category NOT NULL,
  program_id TEXT NOT NULL,
  program_title TEXT NOT NULL,
  amount_idr INTEGER NOT NULL CHECK (amount_idr > 0),
  primary_share_idr INTEGER NOT NULL,
  nazhir_ops_idr INTEGER NOT NULL,
  payment_method TEXT NOT NULL,
  prayer_note TEXT,
  verification_status verification_status NOT NULL DEFAULT 'PENDING',
  verified_by TEXT,
  verified_at TIMESTAMPTZ,
  signature_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indeks wajib pada kolom status verifikasi sesuai arsitektur Lapisan 3
CREATE INDEX IF NOT EXISTS idx_transactions_verification_status ON transactions (verification_status);
CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions (category);
CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions (created_at DESC);

CREATE TABLE IF NOT EXISTS super_apps (
  id TEXT PRIMARY KEY DEFAULT encode(gen_random_bytes(6), 'hex'),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  tagline TEXT NOT NULL,
  description TEXT NOT NULL,
  version TEXT NOT NULL,
  package_name TEXT NOT NULL,
  apk_url TEXT NOT NULL,
  file_size_mb TEXT NOT NULL,
  min_android TEXT NOT NULL DEFAULT 'Android 9.0+',
  download_count INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS app_versions (
  id TEXT PRIMARY KEY DEFAULT encode(gen_random_bytes(6), 'hex'),
  version_tag TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  changelog TEXT NOT NULL,
  environment TEXT NOT NULL DEFAULT 'production',
  checksum TEXT,
  released_by TEXT NOT NULL DEFAULT 'Tim IT Pondok Pesantren Trubus Iman',
  released_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_app_versions_released_at ON app_versions (released_at DESC);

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

CREATE TABLE IF NOT EXISTS site_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  brand_name TEXT NOT NULL,
  institution_subtitle TEXT NOT NULL,
  hero_headline TEXT NOT NULL,
  hero_subheadline TEXT NOT NULL,
  hero_image_url TEXT NOT NULL,
  announcement_text TEXT NOT NULL,
  bank_name TEXT NOT NULL,
  bank_account_number TEXT NOT NULL,
  bank_account_holder TEXT NOT NULL,
  contact_whatsapp TEXT NOT NULL,
  footer_tagline TEXT NOT NULL,
  waqaf_description TEXT,
  infaq_description TEXT,
  shodaqoh_description TEXT,
  admin_passcode_hash TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security (Service role bypasses RLS; public read for verified transparency)
ALTER TABLE donors ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE super_apps ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE donation_programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_settings ENABLE ROW LEVEL SECURITY;
