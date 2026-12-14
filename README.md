# 🏆 Mundial FIFA — Plataforma Oficial de Torneos

Plataforma web integral diseñada para **Adrián, Julián y Jared** para organizar tanto el **Mundial FIFA de Selecciones (3 Días)** como la **Liga Habitual de Clubes (6 Partidos)** con ruletas ponderadas integradas, guía paso a paso e historial persistente.

## Características Principales

- **🏆 Mundial FIFA (3 Días):**
  - Sorteo inicial de letras **A, B, C** para rotación justa (`A vs B`, `B vs C`, `C vs A`).
  - Fase de Grupos de **4 vueltas** (Día 1: 6 partidos, Día 2: 6 partidos) con regla automática de **selección que sale, selección que se borra por el resto del día**.
  - Tabla de posiciones con desempates estrictos: **PTS → DG → GF → Enfrentamiento directo → Partido Extra**.
  - **Día 3 (Eliminación Directa BO3 sin empates):**
    - Semifinal (2.º vs 3.º) con **1 veto** por jugador.
    - **Gran Final (1.º vs Ganador Semifinal):** el **1.º lugar de la liga puede eliminar hasta 2 equipos** de su ruleta personal y el **2.º finalista solo 1 equipo** (tanto antes de girar como re-girando en vivo).
- **⚽ Liga Habitual (Clubes — 6 Partidos / 2 Vueltas):**
  - Pre-cargada con los 32 clubes ponderados (55 casillas exactas).
  - Flujo guiado de sorteos (Club → Jugador → Partido 1 → Sorteo Partido 2 y 3) en cada vuelta.
- **🎡 Editor de Ruletas en Vivo + Ruleta Libre:**
  - Agrega, quita o modifica las repeticiones de cualquier equipo en cualquier momento del torneo.
- **📊 Salón de la Fama, Cara a Cara y Respaldo JSON:**
  - Guardado automático en `localStorage` + exportación e importación de respaldos `.json`.

## Desarrollo Local

```bash
npm install
npm run dev
```

## Publicación Gratuita en GitHub Pages

El proyecto ya incluye el workflow `.github/workflows/deploy.yml` y `base: './'` en `vite.config.ts`.

1. Crea un repositorio nuevo en GitHub (por ejemplo `mundial-fifa`).
2. Conecta y sube este proyecto:
   ```bash
   git remote add origin https://github.com/<TU_USUARIO>/<TU_REPO>.git
   git push -u origin main
   ```
3. En GitHub, ve a **Settings → Pages → Build and deployment → Source** y selecciona **GitHub Actions**.
4. En ~1 minuto tu web quedará publicada gratis en `https://<TU_USUARIO>.github.io/<TU_REPO>/`.
