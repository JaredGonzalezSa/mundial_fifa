import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Trophy,
  Shield,
  Home,
  History,
  Disc3,
  Volume2,
  VolumeX,
  Plus,
  Play,
  Crown,
  Sparkles,
  Clock,
  Cloud,
  CloudOff,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import {
  AppState,
  Player,
  TeamEntry,
  ThirdPlaceSanction,
  Tournament,
  TournamentMode,
  WorldCupConfig,
} from './types';
import { getEmptyAppState } from './utils/storage';
import {
  deleteTournamentCloud,
  fetchCloudState,
  importStateToCloud,
  saveSettingsCloud,
  subscribeToCloudChanges,
  upsertTournamentCloud,
} from './utils/cloudStorage';
import {
  computeHistoricalStats,
  createRegularLeagueTournament,
  createWorldCupTournament,
  getAllMatchesFromTournament,
} from './utils/tournamentEngine';
import { WorldCupView } from './components/WorldCupView';
import { RegularLeagueView } from './components/RegularLeagueView';
import { CreateTournamentModal } from './components/CreateTournamentModal';
import { HistoryStatsView } from './components/HistoryStatsView';
import { SandboxRouletteView } from './components/SandboxRouletteView';

type NavTab = 'home' | 'active' | 'roulettes' | 'history';

export default function App() {
  const [state, setState] = useState<AppState>(() => getEmptyAppState());
  const [nav, setNav] = useState<NavTab>('home');
  const [createModalMode, setCreateModalMode] = useState<TournamentMode | null>(null);

  // Cloud sync UI state
  const [loadingCloud, setLoadingCloud] = useState<boolean>(true);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [syncingCount, setSyncingCount] = useState<number>(0);
  const [realtimeConnected, setRealtimeConnected] = useState<boolean>(false);

  const loadFromCloud = useCallback(async () => {
    setLoadingCloud(true);
    setCloudError(null);
    try {
      const cloudState = await fetchCloudState();
      setState((prev) => ({ ...cloudState, soundEnabled: prev.soundEnabled }));
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'No se pudo conectar con la nube.');
    } finally {
      setLoadingCloud(false);
    }
  }, []);

  useEffect(() => {
    loadFromCloud();
  }, [loadFromCloud]);

  // Subscribe to live Realtime updates across all 3 devices
  useEffect(() => {
    const unsubscribe = subscribeToCloudChanges({
      onTournamentUpsert: (incoming) => {
        setState((prev) => {
          const exists = prev.tournaments.some((t) => t.id === incoming.id);
          const nextTournaments = exists
            ? prev.tournaments.map((t) => (t.id === incoming.id ? incoming : t))
            : [incoming, ...prev.tournaments];
          return { ...prev, tournaments: nextTournaments };
        });
      },
      onTournamentDelete: (deletedId) => {
        setState((prev) => {
          const remaining = prev.tournaments.filter((t) => t.id !== deletedId);
          return {
            ...prev,
            tournaments: remaining,
            activeTournamentId:
              prev.activeTournamentId === deletedId
                ? remaining[0]?.id ?? null
                : prev.activeTournamentId,
          };
        });
      },
      onSettingsUpdate: (settings) => {
        setState((prev) => ({
          ...prev,
          defaultPlayers:
            Array.isArray(settings.defaultPlayers) && settings.defaultPlayers.length === 3
              ? settings.defaultPlayers
              : prev.defaultPlayers,
          nationalPoolTemplate:
            Array.isArray(settings.nationalPoolTemplate) && settings.nationalPoolTemplate.length > 0
              ? settings.nationalPoolTemplate
              : prev.nationalPoolTemplate,
          clubPoolTemplate:
            Array.isArray(settings.clubPoolTemplate) && settings.clubPoolTemplate.length > 0
              ? settings.clubPoolTemplate
              : prev.clubPoolTemplate,
        }));
      },
      onStatusChange: (connected) => setRealtimeConnected(connected),
    });

    return unsubscribe;
  }, []);

  const runCloudWrite = useCallback(async (fn: () => Promise<void>) => {
    setSyncingCount((c) => c + 1);
    setCloudError(null);
    try {
      await fn();
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'Error sincronizando con la nube');
    } finally {
      setSyncingCount((c) => Math.max(0, c - 1));
    }
  }, []);

  const activeTournament = useMemo(
    () => state.tournaments.find((t) => t.id === state.activeTournamentId) ?? null,
    [state.tournaments, state.activeTournamentId]
  );

  const inProgressTournaments = useMemo(
    () => state.tournaments.filter((t) => t.status === 'in_progress'),
    [state.tournaments]
  );

  const historicalStats = useMemo(
    () => computeHistoricalStats(state.tournaments),
    [state.tournaments]
  );

  const handleCreateTournament = ({
    mode,
    name,
    players,
    wcConfig,
    sanctionRuleEnabled,
    thirdPlaceSanction,
  }: {
    mode: TournamentMode;
    name: string;
    players: Player[];
    wcConfig: WorldCupConfig;
    sanctionRuleEnabled: boolean;
    thirdPlaceSanction?: ThirdPlaceSanction;
  }) => {
    const newTournament =
      mode === 'world_cup'
        ? createWorldCupTournament(name, players, state.nationalPoolTemplate, wcConfig)
        : createRegularLeagueTournament(name, players, state.clubPoolTemplate, {
            sanctionRuleEnabled,
            thirdPlaceSanction,
          });

    const nextSettings = {
      defaultPlayers: players,
      nationalPoolTemplate: state.nationalPoolTemplate,
      clubPoolTemplate: state.clubPoolTemplate,
      activeTournamentId: newTournament.id,
    };

    setState((prev) => ({
      ...prev,
      defaultPlayers: players,
      tournaments: [newTournament, ...prev.tournaments],
      activeTournamentId: newTournament.id,
    }));
    setCreateModalMode(null);
    setNav('active');

    runCloudWrite(async () => {
      await Promise.all([
        upsertTournamentCloud(newTournament),
        saveSettingsCloud(nextSettings),
      ]);
    });
  };

  const handleUpdateTournament = (updated: Tournament) => {
    setState((prev) => ({
      ...prev,
      tournaments: prev.tournaments.map((t) => (t.id === updated.id ? updated : t)),
    }));
    runCloudWrite(() => upsertTournamentCloud(updated));
  };

  const handleOpenTournament = (id: string) => {
    setState((prev) => ({ ...prev, activeTournamentId: id }));
    setNav('active');
    runCloudWrite(() =>
      saveSettingsCloud({
        defaultPlayers: state.defaultPlayers,
        nationalPoolTemplate: state.nationalPoolTemplate,
        clubPoolTemplate: state.clubPoolTemplate,
        activeTournamentId: id,
      })
    );
  };

  const handleDeleteTournament = (id: string) => {
    const remaining = state.tournaments.filter((t) => t.id !== id);
    const nextActiveId =
      state.activeTournamentId === id ? remaining[0]?.id ?? null : state.activeTournamentId;

    setState((prev) => ({
      ...prev,
      tournaments: remaining,
      activeTournamentId: nextActiveId,
    }));

    runCloudWrite(async () => {
      await deleteTournamentCloud(id);
      if (nextActiveId !== state.activeTournamentId) {
        await saveSettingsCloud({
          defaultPlayers: state.defaultPlayers,
          nationalPoolTemplate: state.nationalPoolTemplate,
          clubPoolTemplate: state.clubPoolTemplate,
          activeTournamentId: nextActiveId,
        });
      }
    });
  };

  const handleUpdateTemplates = (patch: {
    nationalPoolTemplate?: TeamEntry[];
    clubPoolTemplate?: TeamEntry[];
  }) => {
    const nextNational = patch.nationalPoolTemplate ?? state.nationalPoolTemplate;
    const nextClubs = patch.clubPoolTemplate ?? state.clubPoolTemplate;
    setState((prev) => ({
      ...prev,
      nationalPoolTemplate: nextNational,
      clubPoolTemplate: nextClubs,
    }));
    runCloudWrite(() =>
      saveSettingsCloud({
        defaultPlayers: state.defaultPlayers,
        nationalPoolTemplate: nextNational,
        clubPoolTemplate: nextClubs,
        activeTournamentId: state.activeTournamentId,
      })
    );
  };

  const handleImportState = (imported: AppState) => {
    setState(imported);
    setNav('history');
    runCloudWrite(() => importStateToCloud(imported));
  };

  if (loadingCloud) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-4 text-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-xl shadow-amber-500/25">
          <Trophy className="w-9 h-9 text-slate-950" />
        </div>
        <div className="flex items-center gap-2 text-amber-200 font-display font-bold text-lg">
          <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
          Conectando con la base de datos en la nube…
        </div>
        <p className="text-xs text-slate-400 max-w-xs">
          Cargando torneos, ruletas e historial oficial de Adrián, Julián y Jared.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-slate-950/85 backdrop-blur-md border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setNav('home')}
            className="flex items-center gap-2.5 text-left cursor-pointer group"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-lg shadow-amber-500/20 group-hover:scale-105 transition">
              <Trophy className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <div className="font-display font-black text-base sm:text-lg leading-tight text-white">
                Mundial FIFA
              </div>
              <div className="text-[11px] text-slate-400 leading-tight flex items-center gap-1.5">
                <span>Adrián · Julián · Jared</span>
              </div>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden sm:flex items-center gap-1.5">
            {(
              [
                { id: 'home', label: 'Inicio', icon: Home },
                {
                  id: 'active',
                  label: activeTournament ? 'Torneo Activo' : 'Torneo',
                  icon: Play,
                  badge: activeTournament?.status === 'in_progress',
                },
                { id: 'roulettes', label: 'Ruletas', icon: Disc3 },
                { id: 'history', label: 'Historial', icon: History },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const isSelected = nav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setNav(item.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                    isSelected
                      ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                      : 'text-slate-300 hover:bg-slate-800/80 border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                  {'badge' in item && item.badge && (
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  )}
                </button>
              );
            })}

            {/* Cloud sync status pill */}
            <button
              type="button"
              onClick={loadFromCloud}
              title="Recargar datos desde la nube"
              className={`ml-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border flex items-center gap-1.5 cursor-pointer transition ${
                cloudError
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                  : syncingCount > 0
                  ? 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                  : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
              }`}
            >
              {syncingCount > 0 ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Guardando…
                </>
              ) : cloudError ? (
                <>
                  <CloudOff className="w-3.5 h-3.5" />
                  Reintentar
                </>
              ) : (
                <>
                  <Cloud className="w-3.5 h-3.5" />
                  {realtimeConnected ? 'En vivo' : 'Nube OK'}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                setState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
              }
              title={state.soundEnabled ? 'Silenciar efectos de sonido' : 'Activar sonidos de ruleta'}
              className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-amber-300 cursor-pointer"
            >
              {state.soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-500" />
              )}
            </button>
          </nav>

          {/* Mobile right controls */}
          <div className="sm:hidden flex items-center gap-1.5">
            <button
              type="button"
              onClick={loadFromCloud}
              title="Sincronizar nube"
              className={`px-2 py-1.5 rounded-xl text-[11px] font-bold border flex items-center gap-1 cursor-pointer ${
                cloudError
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                  : syncingCount > 0
                  ? 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                  : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
              }`}
            >
              {syncingCount > 0 ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : cloudError ? (
                <CloudOff className="w-3.5 h-3.5" />
              ) : (
                <Cloud className="w-3.5 h-3.5" />
              )}
              <span>{syncingCount > 0 ? '…' : realtimeConnected ? 'En vivo' : 'Nube'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
              }
              className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-amber-300 cursor-pointer"
            >
              {state.soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-500" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Cloud error banner if offline */}
      {cloudError && (
        <div className="bg-rose-500/15 border-b border-rose-500/30 px-4 py-2.5">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-rose-200">
            <span className="flex items-center gap-2 font-semibold">
              <CloudOff className="w-4 h-4 text-rose-400 shrink-0" />
              {cloudError}
            </span>
            <button
              type="button"
              onClick={loadFromCloud}
              className="px-3 py-1 rounded-lg bg-rose-500/25 hover:bg-rose-500/35 font-bold flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Reintentar conexión
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 py-5 sm:py-8 pb-24 sm:pb-8">
        {/* ================= HOME VIEW ================= */}
        {nav === 'home' && (
          <div className="space-y-8">
            {/* Hero */}
            <section className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900/95 to-emerald-950/40 border border-slate-800 p-5 sm:p-8 shadow-2xl relative overflow-hidden">
              <div className="max-w-3xl space-y-3 relative z-10">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-300 text-xs font-bold">
                  <Sparkles className="w-3.5 h-3.5" />
                  Base de Datos en la Nube · Sincronización en Tiempo Real
                </div>
                <h1 className="font-display font-black text-3xl sm:text-5xl text-white tracking-tight">
                  Organiza el <span className="text-amber-400">Mundial FIFA</span> y la{' '}
                  <span className="text-violet-400">Liga Habitual</span> sin dilemas
                </h1>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  Todo automatizado y sincronizado en vivo para{' '}
                  <strong>{state.defaultPlayers.map((p) => p.name).join(', ')}</strong>: ruletas
                  ponderadas, calendario justo, tabla con desempates estrictos, ventaja de eliminaciones
                  en la Gran Final e historial guardado en la nube.
                </p>
              </div>

              {/* 2 Flagship Mode Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-7 relative z-10">
                {/* World Cup Card */}
                <div className="p-5 sm:p-6 rounded-2xl bg-slate-950/80 border border-amber-500/35 hover:border-amber-400/70 transition flex flex-col justify-between gap-4 shadow-xl">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-400/40">
                        NUEVO · 3 DÍAS · 14-18 PARTIDOS
                      </span>
                      <Trophy className="w-7 h-7 text-amber-400" />
                    </div>
                    <h2 className="font-display font-black text-2xl text-white">
                      Mundial FIFA de Selecciones
                    </h2>
                    <ul className="text-xs text-slate-300 space-y-1.5">
                      <li>• Día 1 y Día 2: Fase de Grupos (4 vueltas, 12 partidos, rotación A-B-C).</li>
                      <li>• Selección que sale se borra automáticamente por el resto del día.</li>
                      <li>• Día 3: Semifinal (2.º vs 3.º BO3) y Gran Final (1.º vs Ganador Semi BO3).</li>
                      <li className="text-amber-200 font-semibold">
                        • Ventaja del 1.º de liga: elimina 2 equipos de su ruleta en la Final (2.º elimina 1).
                      </li>
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => setCreateModalMode('world_cup')}
                    className="w-full py-3 px-4 rounded-xl font-display font-bold text-sm bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-lg shadow-amber-500/20 hover:brightness-110 transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Crear Nuevo Mundial FIFA
                  </button>
                </div>

                {/* Regular League Card */}
                <div className="p-5 sm:p-6 rounded-2xl bg-slate-950/80 border border-violet-500/35 hover:border-violet-400/70 transition flex flex-col justify-between gap-4 shadow-xl">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-violet-500/20 text-violet-300 border border-violet-400/40">
                        CLÁSICO · 6 PARTIDOS · 2 VUELTAS
                      </span>
                      <Shield className="w-7 h-7 text-violet-400" />
                    </div>
                    <h2 className="font-display font-black text-2xl text-white">
                      Liga Habitual de Clubes
                    </h2>
                    <ul className="text-xs text-slate-300 space-y-1.5">
                      <li>• Pre-cargada con su lista exacta de 32 clubes (55 casillas ponderadas).</li>
                      <li>• Sorteo guiado en cada vuelta: Club → Jugador → Encuentros aleatorios.</li>
                      <li>• Victoria = 3 pts, Empate = 1 pt (se permiten empates en ida y vuelta).</li>
                      <li>• Editable en vivo si quieren meter o quitar cualquier club al vuelo.</li>
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => setCreateModalMode('regular_league')}
                    className="w-full py-3 px-4 rounded-xl font-display font-bold text-sm bg-gradient-to-r from-violet-400 to-fuchsia-500 text-slate-950 shadow-lg shadow-violet-500/20 hover:brightness-110 transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Crear Liga Habitual (Clubes)
                  </button>
                </div>
              </div>
            </section>

            {/* In Progress Tournaments */}
            {inProgressTournaments.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-bold text-lg text-white flex items-center gap-2">
                    <Clock className="w-5 h-5 text-emerald-400" />
                    Torneos en Curso ({inProgressTournaments.length})
                  </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {inProgressTournaments.map((t) => {
                    const played = getAllMatchesFromTournament(t).filter(
                      (m) => m.status === 'completed'
                    ).length;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleOpenTournament(t.id)}
                        className="p-5 rounded-2xl bg-slate-900/85 border border-slate-800 hover:border-amber-400/50 text-left transition group cursor-pointer space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${
                              t.mode === 'world_cup'
                                ? 'bg-amber-500/15 text-amber-300 border-amber-400/35'
                                : 'bg-violet-500/15 text-violet-300 border-violet-400/35'
                            }`}
                          >
                            {t.mode === 'world_cup' ? '🏆 Mundial' : '⚽ Liga Habitual'}
                          </span>
                          <span className="text-xs text-emerald-400 font-bold flex items-center gap-1 group-hover:translate-x-0.5 transition">
                            Continuar <Play className="w-3.5 h-3.5" />
                          </span>
                        </div>
                        <div>
                          <div className="font-display font-bold text-lg text-white">{t.name}</div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            {t.players.map((p) => p.name).join(' · ')} · {played} partidos jugados
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Quick Hall of Fame Preview */}
            {historicalStats.careers.length > 0 && (
              <section className="rounded-2xl bg-slate-900/75 border border-slate-800 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-bold text-lg text-white flex items-center gap-2">
                    <Crown className="w-5 h-5 text-amber-400" />
                    Palmarés Histórico
                  </h3>
                  <button
                    type="button"
                    onClick={() => setNav('history')}
                    className="text-xs font-bold text-amber-300 hover:underline cursor-pointer"
                  >
                    Ver historial completo →
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {historicalStats.careers.slice(0, 3).map((c) => (
                    <div
                      key={c.name}
                      className="p-4 rounded-xl bg-slate-950/75 border border-slate-800 flex items-center justify-between"
                    >
                      <div>
                        <div className="font-display font-bold text-white flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: c.avatarColor }}
                          />
                          {c.name}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          {c.wins}G - {c.draws}E - {c.losses}P ({c.winRate}% vic)
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-black text-amber-300">
                          🏆 {c.worldCupTitles}
                        </div>
                        <div className="text-xs font-bold text-violet-300">
                          ⚽ {c.leagueTitles}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {/* ================= ACTIVE TOURNAMENT VIEW ================= */}
        {nav === 'active' && (
          <>
            {activeTournament ? (
              activeTournament.mode === 'world_cup' ? (
                <WorldCupView
                  tournament={activeTournament}
                  soundEnabled={state.soundEnabled}
                  onUpdate={handleUpdateTournament}
                />
              ) : (
                <RegularLeagueView
                  tournament={activeTournament}
                  soundEnabled={state.soundEnabled}
                  onUpdate={handleUpdateTournament}
                />
              )
            ) : (
              <div className="max-w-xl mx-auto text-center py-16 space-y-4">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center">
                  <Trophy className="w-8 h-8 text-amber-400" />
                </div>
                <h2 className="font-display font-black text-2xl text-white">
                  No tienes ningún torneo abierto
                </h2>
                <p className="text-sm text-slate-400">
                  Crea un Mundial FIFA de 3 días o una Liga Habitual de 6 partidos para empezar ahora
                  mismo.
                </p>
                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setCreateModalMode('world_cup')}
                    className="px-5 py-2.5 rounded-xl font-display font-bold text-sm bg-amber-400 text-slate-950 cursor-pointer"
                  >
                    🏆 Nuevo Mundial
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateModalMode('regular_league')}
                    className="px-5 py-2.5 rounded-xl font-display font-bold text-sm bg-violet-400 text-slate-950 cursor-pointer"
                  >
                    ⚽ Nueva Liga Habitual
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {/* ================= ROULETTES LAB VIEW ================= */}
        {nav === 'roulettes' && (
          <SandboxRouletteView
            nationalTemplate={state.nationalPoolTemplate}
            clubTemplate={state.clubPoolTemplate}
            defaultPlayers={state.defaultPlayers}
            soundEnabled={state.soundEnabled}
            onUpdateNationalTemplate={(teams) =>
              handleUpdateTemplates({ nationalPoolTemplate: teams })
            }
            onUpdateClubTemplate={(teams) =>
              handleUpdateTemplates({ clubPoolTemplate: teams })
            }
          />
        )}

        {/* ================= HISTORY & STATS VIEW ================= */}
        {nav === 'history' && (
          <HistoryStatsView
            state={state}
            onOpenTournament={handleOpenTournament}
            onDeleteTournament={handleDeleteTournament}
            onImportState={handleImportState}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/70 py-4 px-4 pb-24 sm:pb-4 text-center text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <Cloud className="w-3.5 h-3.5 text-emerald-500" />
          Datos guardados 100% en la nube (Supabase Postgres) con sincronización en tiempo real.
        </span>
      </footer>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-slate-950/95 backdrop-blur-md border-t border-slate-800 px-2 py-1.5 grid grid-cols-4 gap-1">
        {(
          [
            { id: 'home', label: 'Inicio', icon: Home },
            {
              id: 'active',
              label: 'Torneo',
              icon: Play,
              badge: activeTournament?.status === 'in_progress',
            },
            { id: 'roulettes', label: 'Ruletas', icon: Disc3 },
            { id: 'history', label: 'Historial', icon: History },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const isSelected = nav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setNav(item.id)}
              className={`relative py-2 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition cursor-pointer ${
                isSelected
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'text-slate-400 active:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
              {'badge' in item && item.badge && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 absolute top-1.5 right-4" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Create Tournament Modal */}
      {createModalMode && (
        <CreateTournamentModal
          defaultPlayers={state.defaultPlayers}
          existingTournaments={state.tournaments}
          clubPoolTemplate={state.clubPoolTemplate}
          initialMode={createModalMode}
          onClose={() => setCreateModalMode(null)}
          onCreate={handleCreateTournament}
        />
      )}
    </div>
  );
}
