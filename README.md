# 🏆 Mundial FIFA — Plataforma Oficial de Torneos

Plataforma web 100% en línea diseñada para **Adrián, Julián y Jared** para organizar tanto el **Mundial FIFA de Selecciones (3 Días)** como la **Liga Habitual de Clubes (6 Partidos)** con ruletas ponderadas integradas, guía paso a paso y **base de datos Postgres en la nube con sincronización en tiempo real (Supabase)**.

🌐 **Web en vivo:** https://jaredgonzalezsa.github.io/mundial_fifa/

## Características Principales

- **☁️ Base de datos en la nube + Tiempo Real (Supabase):**
  - Cero almacenamiento local: todos los torneos, plantillas y resultados se guardan en Supabase Postgres (`tournaments` y `app_settings`).
  - Los 3 amigos pueden abrir el link desde sus celulares o PCs al mismo tiempo y ver cada giro, gol y tabla sincronizados al instante.
- **🏆 Mundial FIFA (3 Días):**
  - Sorteo inicial de letras **A, B, C** para rotación justa (`A vs B`, `B vs C`, `C vs A`).
  - Fase de Grupos de **4 vueltas** (Día 1: 6 partidos, Día 2: 6 partidos) con regla automática de **selección que sale, selección que se borra por el resto del día**.
  - Tabla de posiciones con desempates estrictos: **PTS → DG → GF → Enfrentamiento directo → Partido Extra**.
  - **Día 3 (Eliminación Directa BO3 sin empates):**
    - Semifinal (2.º vs 3.º) con **1 veto** por jugador.
    - **Gran Final (1.º vs Ganador Semifinal):** el **1.º lugar de la liga puede eliminar hasta 2 equipos** de su ruleta personal y el **2.º finalista solo 1 equipo**.
- **⚽ Liga Habitual (Clubes — 6 Partidos / 2 Vueltas):**
  - Pre-cargada con los 32 clubes ponderados (55 casillas exactas).
  - Flujo guiado de sorteos en cada vuelta.
- **🎡 Editor de Ruletas en Vivo + Ruleta Libre + Optimizado para Móvil**
- **📊 Salón de la Fama, Cara a Cara y Respaldo JSON**

## Desarrollo Local

```bash
npm install
npm run dev
```
