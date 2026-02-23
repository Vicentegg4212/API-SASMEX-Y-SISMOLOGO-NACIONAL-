/**
 * Tipos de la API SASMEX — dominio y contratos HTTP.
 */

/** Intensidad SASMEX (clasificación operativa). */
export type Intensidad = 'MENOR' | 'MODERADA' | 'MAYOR';

/** Rango de la Escala Mercalli Modificada (MM). */
export type MercalliRango =
  | 'I-II'
  | 'III-IV'
  | 'V'
  | 'VI-VII'
  | 'VIII'
  | 'IX'
  | 'X'
  | 'XI'
  | 'XII';

/** Severidad tal como la reporta el RSS (label). */
export type SeveridadRss = 'Severidad: Menor' | 'Severidad: Moderada' | 'Severidad: Mayor';

/** Fuente de la alerta (extensible a Sismólogo Nacional, etc.). */
export type FuenteAlerta = 'SASMEX';

/** Datos crudos parseados del RSS antes de enriquecer con Mercalli/lugar. */
export interface SasmexRawData {
  readonly fecha: string;
  readonly fechaCorta: string;
  readonly evento: string;
  readonly severidad: SeveridadRss;
  readonly rssTitle: string;
  readonly rawText: string;
  readonly identifier: string;
  readonly magnitud: number | null;
  readonly distanciaKm: number | null;
}

/** Alerta enriquecida para la API (con lugar, intensidad, Mercalli, emoji). */
export interface AlertaEnriquecida extends SasmexRawData {
  readonly lugar: string;
  readonly intensidad: Intensidad;
  readonly mercalli: MercalliRango;
  readonly emoji: string;
}

/** Respuesta exitosa de /api/ultima. */
export interface ApiUltimaOk {
  readonly success: true;
  readonly fuente: FuenteAlerta;
  readonly data: AlertaEnriquecida;
}

/** Respuesta de error de /api/ultima. */
export interface ApiUltimaError {
  readonly success: false;
  readonly error: string;
  readonly fuente: FuenteAlerta;
}

export type ApiUltimaResponse = ApiUltimaOk | ApiUltimaError;

/** Par magnitud (M) y distancia (R) para fórmula de atenuación. */
export interface MagnitudDistancia {
  readonly magnitud: number | null;
  readonly distanciaKm: number | null;
}
