/**
 * Fórmula de Mercalli y utilidades — matemáticas en código.
 * MMI = a + b·M - c·log₁₀(R) — atenuación tipo Wald et al.
 */

import type { MercalliRango } from './types.js';

/** Coeficientes de atenuación (contexto México/CIRES). */
const MERCALLI_ATENUACION = {
  a: 3.3,
  b: 1.66,
  c: 3.49,
} as const;

const MMI_RANGOS: readonly { hasta: number; rango: MercalliRango }[] = [
  { hasta: 2, rango: 'I-II' },
  { hasta: 4, rango: 'III-IV' },
  { hasta: 5, rango: 'V' },
  { hasta: 7, rango: 'VI-VII' },
  { hasta: 8, rango: 'VIII' },
  { hasta: 9, rango: 'IX' },
  { hasta: 10, rango: 'X' },
  { hasta: 11, rango: 'XI' },
  { hasta: 12, rango: 'XII' },
];

/** Convierte MMI numérico (1–12) a rango Mercalli Modificado. */
export function mmiARangoMercalli(mmi: number): MercalliRango {
  const m = Math.max(1, Math.min(12, Number(mmi)));
  const entry = MMI_RANGOS.find(({ hasta }) => m <= hasta);
  return entry?.rango ?? 'XII';
}

/**
 * Estima MMI con fórmula de atenuación: MMI = a + b·M - c·log₁₀(R).
 * R en km; se usa max(R, 1) para evitar log(0).
 */
export function calcularMMIDesdeMagnitudDistancia(
  magnitud: number | null,
  distanciaKm: number | null
): number | null {
  if (
    magnitud == null ||
    distanciaKm == null ||
    Number.isNaN(magnitud) ||
    Number.isNaN(distanciaKm)
  )
    return null;
  const M = Number(magnitud);
  const R = Math.max(1, Number(distanciaKm));
  const { a, b, c } = MERCALLI_ATENUACION;
  const mmi = a + b * M - c * Math.log10(R);
  return Math.max(1, Math.min(12, mmi));
}

/** Extrae magnitud (Richter) y distancia (km) del texto del RSS. */
export function extraerMagnitudYDistancia(texto: string): {
  magnitud: number | null;
  distanciaKm: number | null;
} {
  const t = (texto ?? '').trim();
  let magnitud: number | null = null;
  let distanciaKm: number | null = null;

  const magMatch =
    t.match(/(?:magnitud|mag\.?|M\s*[=:]?)\s*([0-9]+[.,][0-9]+|[0-9]+)/i) ??
    t.match(/\b([0-9]+[.,][0-9]+)\s*(?:richter|M\s*[wl]?)/i);
  if (magMatch?.[1]) {
    const v = parseFloat(magMatch[1].replace(',', '.'));
    if (!Number.isNaN(v) && v >= 0 && v <= 10) magnitud = v;
  }

  const distMatch =
    t.match(/(?:distancia|a\s+|a\s*)\s*([0-9]+)\s*km/i) ?? t.match(/\b([0-9]+)\s*km\b/i);
  if (distMatch?.[1]) {
    const d = parseInt(distMatch[1], 10);
    if (!Number.isNaN(d) && d >= 1 && d <= 2000) distanciaKm = d;
  }

  return { magnitud, distanciaKm };
}

/** MMI nominal por severidad cuando no hay M/R en el RSS. */
const MMI_NOMINAL = {
  menor: 3.5,
  moderada: 4,
  mayor: 6.5,
} as const;

/**
 * Calcula el rango Mercalli para la alerta: usa fórmula si hay M y R, si no nominal por severidad.
 */
export function calcularMercalliDesdeRss(data: {
  rawText?: string;
  evento?: string;
  rssTitle?: string;
  severidad?: string;
  magnitud?: number | null;
  distanciaKm?: number | null;
}): MercalliRango {
  const raw = `${data.rawText ?? ''} ${data.evento ?? ''} ${data.rssTitle ?? ''}`;
  const magnitud = data.magnitud ?? null;
  const distanciaKm = data.distanciaKm ?? null;

  const mmiCalculado = calcularMMIDesdeMagnitudDistancia(magnitud, distanciaKm);
  if (mmiCalculado != null) return mmiARangoMercalli(mmiCalculado);

  const sev = (data.severidad ?? '').toLowerCase();
  const nominal = sev.includes('mayor')
    ? MMI_NOMINAL.mayor
    : sev.includes('menor')
      ? MMI_NOMINAL.menor
      : MMI_NOMINAL.moderada;
  return mmiARangoMercalli(nominal);
}

/** Extrae el lugar del evento desde el título/evento. */
export function extraerLugar(eventoOTitulo: string): string {
  const s = (eventoOTitulo ?? '').trim();
  const match =
    s.match(/\bSismo\s+(?:Moderado|Menor|Mayor|Fuerte)?\s*en\s+(.+?)(?:\s*,\s*|$)/i) ??
    s.match(/\ben\s+([A-Za-zÀ-ú0-9\s\-]+?)(?:\s*,\s*|\s*a\s+\d|\s*$)/i);
  if (match?.[1]) return match[1].trim();
  return s || 'N/A';
}
