import React, { useEffect, useMemo, useState } from 'react';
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
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { AppState, Player, Tournament, TournamentMode, WorldCupConfig } from './types';
import { getInitialState, saveState } from './utils/storage';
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
  const [state, setState] = useState<AppState>(() => getInitialState());
  const [nav, setNav] = useState<NavTab>('home');
  const [createModalMode, setCreateModalMode] = useState<TournamentMode | null>(null);

  useEffect(() => {
    saveState(state);
  }, [state]);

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
  }: {
    mode: TournamentMode;
    name: string;
    players: Player[];
    wcConfig: WorldCupConfig;
  }) => {
    const newTournament =
      mode === 'world_cup'
        ? createWorldCupTournament(name, players, state.nationalPoolTemplate, wcConfig)
        : createRegularLeagueTournament(name, players, state.clubPoolTemplate);

    setState((prev) => ({
      ...prev,
      defaultPlayers: players,
      tournaments: [newTournament, ...prev.tournaments],
      activeTournamentId: newTournament.id,
    }));
    setCreateModalMode(null);
    setNav('active');
  };

  const handleUpdateTournament = (updated: Tournament) => {
    setState((prev) => ({
      ...prev,
      tournaments: prev.tournaments.map((t) => (t.id === updated.id ? updated : t)),
    }));
  };

  const handleOpenTournament = (id: string) => {
    setState((prev) => ({ ...prev, activeTournamentId: id }));
    setNav('active');
  };

  const handleDeleteTournament = (id: string) => {
    setState((prev) => {
      const remaining = prev.tournaments.filter((t) => t.id !== id);
      return {
        ...prev,
        tournaments: remaining,
        activeTournamentId:
          prev.activeTournamentId === id ? remaining[0]?.id ?? null : prev.activeTournamentId,
      };
    });
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-slate-950/85 backdrop-blur-md border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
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
              <div className="text-[11px] text-slate-400 leading-tight">
                Adrián · Julián · Jared
              </div>
            </div>
          </button>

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
          {/* Mobile sound toggle in header */}
          <button
            type="button"
            onClick={() =>
              setState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
            }
            title={state.soundEnabled ? 'Silenciar efectos de sonido' : 'Activar sonidos de ruleta'}
            className="sm:hidden p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-amber-300 cursor-pointer"
          >
            {state.soundEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-500" />
            )}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 py-5 sm:py-8 pb-24 sm:pb-8">
        {/* ================= HOME VIEW ================= */}
        {nav === 'home' && (
          <div className="space-y-8">
            {/* Hero */}
            <section className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900/95 to-emerald-950/40 border border-slate-800 p-6 sm:p-8 shadow-2xl relative overflow-hidden">
              <div className="max-w-3xl space-y-3 relative z-10">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-300 text-xs font-bold">
                  <Sparkles className="w-3.5 h-3.5" />
                  Plataforma Oficial · Ruletas Ponderadas + Guía Paso a Paso + Historial
                </div>
                <h1 className="font-display font-black text-3xl sm:text-5xl text-white tracking-tight">
                  Organiza el <span className="text-amber-400">Mundial FIFA</span> y la{' '}
                  <span className="text-violet-400">Liga Habitual</span> sin dilemas
                </h1>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  Todo automatizado para <strong>{state.defaultPlayers.map((p) => p.name).join(', ')}</strong>:
                  ruletas integradas con probabilidades exactas, calendario justo, tabla con desempates
                  estrictos, vetos en la Gran Final y estadísticas históricas guardadas automáticamente.
                </p>
              </div>

              {/* 2 Flagship Mode Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-7 relative z-10">
                {/* World Cup Card */}
                <div className="p-6 rounded-2xl bg-slate-950/80 border border-amber-500/35 hover:border-amber-400/70 transition flex flex-col justify-between gap-4 shadow-xl">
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
                <div className="p-6 rounded-2xl bg-slate-950/80 border border-violet-500/35 hover:border-violet-400/70 transition flex flex-col justify-between gap-4 shadow-xl">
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
              setState((prev) => ({ ...prev, nationalPoolTemplate: teams }))
            }
            onUpdateClubTemplate={(teams) =>
              setState((prev) => ({ ...prev, clubPoolTemplate: teams }))
            }
          />
        )}

        {/* ================= HISTORY & STATS VIEW ================= */}
        {nav === 'history' && (
          <HistoryStatsView
            state={state}
            onOpenTournament={handleOpenTournament}
            onDeleteTournament={handleDeleteTournament}
            onImportState={(imported) => {
              setState(imported);
              setNav('history');
            }}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/70 py-4 px-4 pb-24 sm:pb-4 text-center text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
          Plataforma Mundial FIFA · Optimizada para móvil y escritorio.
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
          initialMode={createModalMode}
          onClose={() => setCreateModalMode(null)}
          onCreate={handleCreateTournament}
        />
      )}
    </div>
  );
}
