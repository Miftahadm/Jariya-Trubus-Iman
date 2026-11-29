import crypto from 'node:crypto';
import type { MonitoringEvent, MonitoringOverview } from '../src/types.ts';

const MAX_EVENTS = 30;
const recentEvents: MonitoringEvent[] = [];

function recordEvent(
  level: MonitoringEvent['level'],
  channel: MonitoringEvent['channel'],
  message: string,
  delivered: boolean
): void {
  recentEvents.unshift({
    id: crypto.randomUUID(),
    level,
    channel,
    message,
    delivered,
    createdAt: new Date().toISOString(),
  });
  if (recentEvents.length > MAX_EVENTS) {
    recentEvents.length = MAX_EVENTS;
  }
}

function parseSentryDsn(rawDsn: string | undefined): {
  endpoint: string;
  publicKey: string;
} | null {
  if (!rawDsn) return null;
  const trimmed = rawDsn.trim();
  if (!trimmed || trimmed.startsWith('MY_')) return null;
  try {
    const parsed = new URL(trimmed);
    const isHttp = parsed.protocol === 'https:' || parsed.protocol === 'http:';
    const publicKey = parsed.username;
    const projectId = parsed.pathname.replace(/^\/+/, '');
    if (!isHttp || !publicKey || !projectId) {
      return null;
    }
    return {
      endpoint: `${parsed.protocol}//${parsed.host}/api/${projectId}/envelope/`,
      publicKey,
    };
  } catch {
    return null;
  }
}

export function isSentryConfigured(): boolean {
  return parseSentryDsn(process.env.SENTRY_DSN) !== null;
}

export function isTelegramConfigured(): boolean {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  return Boolean(
    token &&
      !token.startsWith('MY_') &&
      chatId &&
      !chatId.startsWith('MY_')
  );
}

export async function notifyTelegram(
  message: string,
  level: 'INFO' | 'WARNING' | 'CRITICAL' = 'INFO'
): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();

  if (!token || token.startsWith('MY_') || !chatId || chatId.startsWith('MY_')) {
    recordEvent(level, 'TELEGRAM', `[Simulasi Lokal] ${message}`, false);
    return false;
  }

  const prefix =
    level === 'CRITICAL'
      ? '[CRITICAL ALERT - JARIYA TRUBUS IMAN]'
      : level === 'WARNING'
        ? '[PERINGATAN - JARIYA TRUBUS IMAN]'
        : '[DONASI BARU - JARIYA TRUBUS IMAN]';

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: `${prefix}\n\n${message}`,
      }),
    });
    const ok = response.ok;
    recordEvent(level, 'TELEGRAM', message, ok);
    return ok;
  } catch (err) {
    console.error('Telegram webhook delivery error:', err);
    recordEvent('WARNING', 'TELEGRAM', `Gagal kirim notifikasi Telegram: ${message}`, false);
    return false;
  }
}

export async function reportSentryError(
  error: unknown,
  context: Record<string, string> = {},
  level: 'error' | 'fatal' = 'error'
): Promise<boolean> {
  const parsedDsn = parseSentryDsn(process.env.SENTRY_DSN);
  const errMessage = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error ? error.stack || '' : '';

  if (!parsedDsn) {
    recordEvent(level === 'fatal' ? 'CRITICAL' : 'WARNING', 'SENTRY', `[Sentry Siap] ${errMessage}`, false);
    return false;
  }

  try {
    const { endpoint, publicKey } = parsedDsn;

    const eventId = crypto.randomUUID().replace(/-/g, '');
    const envelopeHeader = JSON.stringify({
      event_id: eventId,
      sent_at: new Date().toISOString(),
    });
    const itemHeader = JSON.stringify({ type: 'event' });
    const eventPayload = JSON.stringify({
      event_id: eventId,
      timestamp: Math.floor(Date.now() / 1000),
      platform: 'node',
      level,
      environment: process.env.NODE_ENV || 'development',
      message: errMessage,
      tags: context,
      extra: { stack },
    });

    const body = `${envelopeHeader}\n${itemHeader}\n${eventPayload}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-sentry-envelope',
        'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${publicKey}, sentry_client=jariya-monitor/1.0`,
      },
      body,
    });

    const ok = response.ok;
    recordEvent(level === 'fatal' ? 'CRITICAL' : 'WARNING', 'SENTRY', errMessage, ok);
    return ok;
  } catch (sendErr) {
    console.error('Sentry envelope transmission failed:', sendErr);
    recordEvent('CRITICAL', 'SENTRY', `Gagal kirim ke Sentry: ${errMessage}`, false);
    return false;
  }
}

export function logAuditEvent(message: string): void {
  recordEvent('INFO', 'AUDIT', message, true);
}

export function getMonitoringOverview(supabaseConfigured: boolean): MonitoringOverview {
  return {
    sentryConfigured: isSentryConfigured(),
    telegramConfigured: isTelegramConfigured(),
    supabaseConfigured,
    storageMode: supabaseConfigured ? 'supabase' : 'local-persistent',
    recentEvents: [...recentEvents],
  };
}
