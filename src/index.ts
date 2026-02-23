/**
 * Punto de entrada — API SASMEX (TypeScript).
 * Espacio independiente del bot WhatsApp. Fuente: https://rss.sasmex.net
 */

import { createApp } from './app.js';

const PORT = parseInt(
  process.env.PORT ?? process.env.API_PORT ?? '3000',
  10
);
const SASMEX_RSS_URL =
  process.env.SASMEX_RSS_URL ??
  'https://rss.sasmex.net/api/v1/alerts/latest/cap/';
const FETCH_TIMEOUT_MS = 15_000;

const app = createApp({
  port: PORT,
  sasmexRssUrl: SASMEX_RSS_URL,
  fetchTimeoutMs: FETCH_TIMEOUT_MS,
});

app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════════════════════════╗
║   🌐 API SASMEX (TypeScript — espacio independiente del bot)   ║
║   http://localhost:${PORT}                                        ║
║   GET /api/ultima   → última alerta SASMEX                    ║
║   GET /health       → estado del servicio                      ║
╚════════════════════════════════════════════════════════════════╝
`);
});
