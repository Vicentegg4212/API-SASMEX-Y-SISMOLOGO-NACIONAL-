# API SASMEX

API REST **independiente** del bot de WhatsApp. Expone la última alerta del Sistema de Alerta Sísmica Mexicano (SASMEX) en JSON.

Compatible con el proyecto: [API-SASMEX-Y-SISMOLOGO-NACIONAL-](https://github.com/Vicentegg4212/API-SASMEX-Y-SISMOLOGO-NACIONAL-).

## Instalación

```bash
cd api-sasmex
npm install
```

## Uso

```bash
npm start
```

Por defecto escucha en el puerto **3000**. Para otro puerto:

```bash
PORT=4000 npm start
# o
API_PORT=4000 npm start
```

## Variables de entorno

| Variable         | Descripción                          | Por defecto                                      |
|-----------------|--------------------------------------|--------------------------------------------------|
| `PORT` / `API_PORT` | Puerto del servidor HTTP            | `3000`                                           |
| `SASMEX_RSS_URL`    | URL del feed RSS SASMEX (CAP)        | `https://rss.sasmex.net/api/v1/alerts/latest/cap/` |

## Endpoints

| Método | Ruta                   | Descripción                    |
|--------|------------------------|--------------------------------|
| GET    | `/`                    | Info de la API y lista de rutas |
| GET    | `/health`              | Estado del servicio           |
| GET    | `/api/ultima`          | Última alerta SASMEX (RSS)    |
| GET    | `/api/alertas/ultima`  | Alias de `/api/ultima`        |

## Ejemplo de respuesta `/api/ultima`

```json
{
  "success": true,
  "fuente": "SASMEX",
  "data": {
    "fecha": "2026-02-23T10:22:33.000Z",
    "fechaCorta": "23/02/2026 04:22:33",
    "evento": "Sismo Menor en Petatlan Gro",
    "severidad": "Severidad: Menor",
    "lugar": "Petatlan Gro",
    "intensidad": "MENOR",
    "mercalli": "III-IV",
    "emoji": "🟢",
    "identifier": "...",
    "magnitud": null,
    "distanciaKm": null
  }
}
```

## Notas

- La API **no** usa el bot ni comparte proceso con él.
- Los datos se obtienen en tiempo real del RSS oficial de SASMEX en cada petición.
- Escala Mercalli e intensidad se calculan con la misma lógica que el bot (fórmula de atenuación cuando hay magnitud/distancia).


## Feeds RSS Alternativos / Alternative RSS Feeds

### 🇪🇸 Español
Se han localizado variantes no listadas públicamente dentro del directorio `sasmex.net/rss/`. Estas URLs se pueden asignar a la variable de entorno `SASMEX_RSS_URL`:
*   **Feed de Prueba:** `https://sasmex.net` (Contiene eventos de prueba; ideal para depurar y probar el script en TypeScript sin esperar un sismo real).
*   **Feed Histórico/Archivo:** `https://sasmex.net`

### 🇬🇧 English
Unlisted feed variants discovered within the `sasmex.net/rss/` directory. These can be configured using the `SASMEX_RSS_URL` variable:
*   **Test Feed URL:** `https://sasmex.net` (Contains mock test data; perfect for debugging the TypeScript logic without waiting for real alerts).
*   **Archive/Legacy Feed URL:** `https://sasmex.net`

