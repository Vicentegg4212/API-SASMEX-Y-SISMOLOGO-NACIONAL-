/**
 * Obtención y parseo del RSS SASMEX (CAP). Fuente: https://rss.sasmex.net
 */

import { XMLParser } from 'fast-xml-parser';
import type { SasmexRawData, SeveridadRss } from './types.js';
import { extraerMagnitudYDistancia } from './mercalli.js';

const LINK_REGEX =
  /Consulta:\s*https?:\/\/cires\.org\.mx\/reportes_sasmex\/[^\s\]\)\"']*/gi;

function strip(t: string): string {
  if (!t || typeof t !== 'string') return '';
  return t.replace(LINK_REGEX, '').replace(/\s{2,}/g, ' ').trim();
}

function formatDateCorta(isoString: string): string {
  try {
    const d = new Date(isoString);
    const s = d.toLocaleString('es-MX', {
      timeZone: 'America/Mexico_City',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    return s.replace(/\s*,\s*/, ' ').trim();
  } catch {
    return isoString || 'N/A';
  }
}

function normalizarSeveridad(
  severity: string,
  textLower: string
): SeveridadRss {
  if (/no ameritó|sismo\s+finalizado|evento\s+concluido/i.test(textLower))
    return 'Severidad: Menor';
  const sev = severity.toLowerCase();
  if (sev.includes('minor') || sev.includes('menor')) return 'Severidad: Menor';
  if (
    sev.includes('severe') ||
    sev.includes('extreme') ||
    sev.includes('major') ||
    sev.includes('mayor')
  )
    return 'Severidad: Mayor';
  return 'Severidad: Moderada';
}

/** Tipo mínimo del entry/item del feed para parseo. */
interface FeedEntry {
  id?: string;
  guid?: string;
  link?: string;
  title?: string;
  updated?: string;
  pubDate?: string;
  content?: string | { alert?: { info?: unknown }; _?: string };
  description?: string | { _?: string };
  summary?: string | { _?: string };
}

export interface RssConfig {
  url: string;
  fetchTimeoutMs: number;
}

/**
 * Obtiene la última alerta desde el RSS SASMEX.
 * @param fetchFn - Función fetch (global o node-fetch)
 */
export async function obtenerUltimaAlertaRss(
  config: RssConfig,
  fetchFn: typeof fetch
): Promise<{ ok: true; data: SasmexRawData } | { ok: false; error: string }> {
  const controller = new AbortController();
  const to = setTimeout(() => controller.abort(), config.fetchTimeoutMs);

  try {
    const res = await fetchFn(config.url, {
      headers: { 'User-Agent': 'API-SASMEX/1.0', Accept: 'application/xml' },
      signal: controller.signal,
    });
    clearTimeout(to);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const xmlText = await res.text();
    if (!xmlText?.trim()) throw new Error('RSS vacío');

    const parser = new XMLParser({
      removeNSPrefix: true,
      ignoreAttributes: false,
      trimValues: true,
      isArray: (name) => name === 'entry' || name === 'item' || name === 'info',
    });
    const result = parser.parse(xmlText) as {
      feed?: { entry?: FeedEntry | FeedEntry[] };
      rss?: { channel?: { item?: FeedEntry | FeedEntry[] } };
    };
    if (!result) throw new Error('Error parseando XML');

    let entry: FeedEntry | null = null;
    if (result.feed?.entry) {
      const entries = result.feed.entry;
      entry = Array.isArray(entries) ? entries[0] ?? null : entries;
    } else if (result.rss?.channel?.item) {
      const items = result.rss.channel.item;
      entry = Array.isArray(items) ? items[0] ?? null : items;
    }
    if (!entry) throw new Error('Sin entrada en el feed');

    const id = entry.id ?? entry.guid ?? entry.link ?? '';
    const title = entry.title ?? 'Alerta Sísmica';
    const updated = entry.updated ?? entry.pubDate ?? new Date().toISOString();
    let rssDateStr = updated;

    const content = entry.content;
    let info: { sent?: string; effective?: string; onset?: string; headline?: string; description?: string; severity?: string; responseType?: string; parameter?: Array<{ valueName?: string; name?: string; value?: string }> } | undefined;
    if (content && typeof content === 'object' && content.alert?.info) {
      const infos = Array.isArray(content.alert.info)
        ? content.alert.info[0]
        : content.alert.info;
      info = infos as typeof info;
      if (info?.sent ?? info?.effective ?? info?.onset)
        rssDateStr = info.sent ?? info.effective ?? info.onset ?? rssDateStr;
    }

    let description = '';
    let headline = title;
    let severity = 'Unknown';

    if (content) {
      if (typeof content === 'string') {
        description = content;
      } else if (info) {
        headline = info.headline ?? title;
        description = info.description ? String(info.description) : '';
        severity = info.severity ? String(info.severity) : 'Unknown';
        if (
          severity === 'Unknown' &&
          String(info.responseType ?? '').toLowerCase() === 'monitor'
        )
          severity = 'Minor';
      } else if ('_' in content && content._) {
        description = String(content._);
      }
    } else if (entry.description) {
      description =
        typeof entry.description === 'string'
          ? entry.description
          : entry.description._ ?? '';
    } else if (entry.summary) {
      description =
        typeof entry.summary === 'string'
          ? entry.summary
          : entry.summary._ ?? '';
    }
    description = strip(description);

    const textLower = [description, headline, title].join(' ').toLowerCase();
    if (
      severity === 'Unknown' &&
      /severidad\s*:?\s*menor|severidad\s+menor/i.test(textLower)
    )
      severity = 'Minor';
    const severidad = normalizarSeveridad(severity, textLower);

    let eventoTexto = strip((headline ?? title ?? '').trim());

    let magnitud: number | null = null;
    let distanciaKm: number | null = null;
    if (info?.parameter) {
      const params = Array.isArray(info.parameter) ? info.parameter : [info.parameter];
      for (const p of params) {
        const name = String(p.valueName ?? p.name ?? '').toLowerCase();
        const val = (p.value ?? '').toString().trim();
        if (name.includes('magnitud') || name === 'magnitude') {
          const v = parseFloat(val.replace(',', '.'));
          if (!Number.isNaN(v) && v >= 0 && v <= 10) magnitud = v;
        } else if (
          name.includes('distancia') ||
          name.includes('distance') ||
          name === 'radius'
        ) {
          const d = parseInt(val, 10);
          if (!Number.isNaN(d) && d >= 1 && d <= 2000) distanciaKm = d;
        }
      }
    }
    if (magnitud == null || distanciaKm == null) {
      const ext = extraerMagnitudYDistancia(
        `${description} ${headline} ${title}`
      );
      if (magnitud == null) magnitud = ext.magnitud;
      if (distanciaKm == null) distanciaKm = ext.distanciaKm;
    }

    const data: SasmexRawData = {
      fecha: rssDateStr,
      fechaCorta: formatDateCorta(rssDateStr),
      evento: eventoTexto || headline || title,
      severidad,
      rssTitle: title,
      rawText: description,
      identifier: id,
      magnitud,
      distanciaKm,
    };
    return { ok: true, data };
  } catch (err) {
    clearTimeout(to);
    const message =
      err instanceof Error ? err.message : String(err);
    return { ok: false, error: message };
  }
}
