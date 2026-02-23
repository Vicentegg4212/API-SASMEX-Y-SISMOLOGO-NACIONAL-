/**
 * Aplicación Express — rutas de la API SASMEX.
 */

import express, { type Request, type Response } from 'express';
import cors from 'cors';
import type { AlertaEnriquecida, ApiUltimaResponse, Intensidad } from './types.js';
import { calcularMercalliDesdeRss, extraerLugar } from './mercalli.js';
import { obtenerUltimaAlertaRss } from './rss.js';

const EMOJI_POR_INTENSIDAD: Readonly<Record<Intensidad, string>> = {
  MENOR: '🟢',
  MODERADA: '🟡',
  MAYOR: '🔴',
};

export interface AppConfig {
  port: number;
  sasmexRssUrl: string;
  fetchTimeoutMs: number;
}

function intensidadDesdeSeveridad(severidad: string): Intensidad {
  const sev = severidad.toLowerCase();
  if (sev.includes('menor')) return 'MENOR';
  if (sev.includes('mayor')) return 'MAYOR';
  return 'MODERADA';
}

export function createApp(config: AppConfig): express.Express {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/', (_req: Request, res: Response) => {
    res.json({
      nombre: 'API SASMEX',
      descripcion:
        'API REST TypeScript para alertas del Sistema de Alerta Sísmica Mexicano (SASMEX). Espacio independiente del bot WhatsApp.',
      version: '1.0.0',
      endpoints: {
        'GET /api/ultima': 'Última alerta SASMEX (desde RSS en tiempo real)',
        'GET /api/alertas/ultima': 'Alias de /api/ultima',
        'GET /health': 'Estado del servicio',
      },
      web: 'https://rss.sasmex.net',
      repo: 'https://github.com/Vicentegg4212/API-SASMEX-Y-SISMOLOGO-NACIONAL-',
    });
  });

  app.get('/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      servicio: 'api-sasmex',
      timestamp: new Date().toISOString(),
    });
  });

  const fetchFn = globalThis.fetch;

  async function handlerUltima(_req: Request, res: Response): Promise<void> {
    const result = await obtenerUltimaAlertaRss(
      {
        url: config.sasmexRssUrl,
        fetchTimeoutMs: config.fetchTimeoutMs,
      },
      fetchFn
    );

    if (!result.ok) {
      const body: ApiUltimaResponse = {
        success: false,
        error: result.error,
        fuente: 'SASMEX',
      };
      res.json(body);
      return;
    }

    const raw = result.data;
    const lugar = extraerLugar(raw.evento || raw.rssTitle) || raw.evento || 'N/A';
    const intensidad = intensidadDesdeSeveridad(raw.severidad);
    const mercalli = calcularMercalliDesdeRss(raw);
    const emoji = EMOJI_POR_INTENSIDAD[intensidad] ?? EMOJI_POR_INTENSIDAD.MODERADA;

    const data: AlertaEnriquecida = {
      ...raw,
      lugar,
      intensidad,
      mercalli,
      emoji,
    };

    const body: ApiUltimaResponse = {
      success: true,
      fuente: 'SASMEX',
      data,
    };
    res.json(body);
  }

  app.get('/api/ultima', handlerUltima);
  app.get('/api/alertas/ultima', handlerUltima);

  return app;
}
