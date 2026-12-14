import React, { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Trophy,
  Settings2,
  BookOpen,
  CheckCircle2,
  Sparkles,
  ShieldBan,
  ArrowRight,
  Crown,
  Edit3,
  X,
  RefreshCw,
  Calendar,
  Swords,
  AlertTriangle,
} from 'lucide-react';
import {
  KnockoutSeries,
  Match,
  MatchResult,
  TeamEntry,
  Tournament,
} from '../types';
import {
  computeStandings,
  createKnockoutSeries,
  generateWorldCupGroupMatches,
  getSeriesScore,
  uid,
} from '../utils/tournamentEngine';
import { DEFAULT_NATIONAL_TEAMS, DEFAULT_WC_CONFIG, TIER_META } from '../data/defaultPools';
import { RouletteWheel, WheelItem } from './RouletteWheel';
import { StandingsTable } from './StandingsTable';
import { ScoreRecorder } from './ScoreRecorder';
import { PoolEditor } from './PoolEditor';
import { playChampionChord } from '../utils/sound';

interface WorldCupViewProps {
  tournament: Tournament;
  soundEnabled: boolean;
  onUpdate: (updated: Tournament) => void;
}

const PHASE_STEPS = [
  { key: 'setup_letters', label: '1. Sorteo A·B·C' },
  { key: 'day1', label: '2. Día 1 (V1-V2)' },
  { key: 'day2', label: '3. Día 2 (V3-V4)' },
  { key: 'day3_semi', label: '4. Semifinal' },
  { key: 'day3_final', label: '5. Gran Final' },
  { key: 'completed', label: '6. Campeón' },
];

export const WorldCupView: React.FC<WorldCupViewProps> = ({
  tournament,
  soundEnabled,
  onUpdate,
}) => {
  const [showPoolModal, setShowPoolModal] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [editingMatchId, setEditingMatchId] = useState<string | null>(null);

  // Pending confirmation for knockout team spin (allows veto/re-spin before locking!)
  const [pendingKoTeam, setPendingKoTeam] = useState<{
    matchId: string;
    side: 'home' | 'away';
    playerId: string;
    team: TeamEntry;
  } | null>(null);

  const config = tournament.wcConfig ?? DEFAULT_WC_CONFIG;
  const phase = tournament.wcPhase ?? 'setup_letters';

  const getPlayer = (id?: string) => tournament.players.find((p) => p.id === id);

  const standings = useMemo(
    () => computeStandings(tournament.players, tournament.groupMatches ?? []),
    [tournament.players, tournament.groupMatches]
  );

  useEffect(() => {
    if (phase === 'completed' && tournament.championId) {
      confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 } });
    }
  }, [phase, tournament.championId]);

  const currentPhaseIndex = useMemo(() => {
    if (phase === 'tiebreaker') return 2;
    const idx = PHASE_STEPS.findIndex((s) => s.key === phase);
    return idx === -1 ? 0 : idx;
  }, [phase]);

  // --- PHASE 0: LETTER DRAW (A, B, C) ---
  const letters = tournament.letterAssignment ?? {};
  const remainingPlayersForLetters = tournament.players.filter(
    (p) => p.id !== letters.A && p.id !== letters.B && p.id !== letters.C
  );

  const handleLetterSpinResult = (item: WheelItem) => {
    const nextLetters = { ...letters };
    if (!nextLetters.A) {
      nextLetters.A = item.id;
    } else if (!nextLetters.B) {
      nextLetters.B = item.id;
      const last = tournament.players.find(
        (p) => p.id !== nextLetters.A && p.id !== nextLetters.B
      );
      if (last) nextLetters.C = last.id;
    }
    onUpdate({
      ...tournament,
      letterAssignment: nextLetters,
    });
  };

  const handleStartDay1 = () => {
    if (!letters.A || !letters.B || !letters.C) return;
    const matches = generateWorldCupGroupMatches(letters.A, letters.B, letters.C);
    onUpdate({
      ...tournament,
      groupMatches: matches,
      wcPhase: 'day1',
      usedTeamIdsDay1: [],
    });
  };

  // --- GROUP STAGE HELPERS (DAY 1 & DAY 2) ---
  const activeDayNumber: 1 | 2 | null = phase === 'day1' ? 1 : phase === 'day2' ? 2 : null;
  const dayMatches = useMemo(() => {
    if (!activeDayNumber) return [];
    return (tournament.groupMatches ?? []).filter((m) => m.day === activeDayNumber);
  }, [tournament.groupMatches, activeDayNumber]);

  const currentGroupMatch = useMemo(() => {
    return dayMatches.find((m) => m.status !== 'completed') ?? null;
  }, [dayMatches]);

  const dayAllCompleted = dayMatches.length > 0 && dayMatches.every((m) => m.status === 'completed');

  const usedIdsForCurrentDay =
    activeDayNumber === 1
      ? tournament.usedTeamIdsDay1 ?? []
      : activeDayNumber === 2
      ? tournament.usedTeamIdsDay2 ?? []
      : [];

  const getAvailableGroupTeams = (excludeTeamId?: string): TeamEntry[] => {
    const enabled = tournament.teamPool.filter((t) => t.enabled);
    const filtered = enabled.filter((t) => {
      if (excludeTeamId && t.id === excludeTeamId) return false;
      if (config.removeDrawnTeamPerDay && usedIdsForCurrentDay.includes(t.id)) return false;
      return true;
    });
    // Safety fallback if pool ran completely dry
    return filtered.length > 0 ? filtered : enabled.filter((t) => t.id !== excludeTeamId);
  };

  const handleGroupTeamSpin = (match: Match, side: 'home' | 'away', item: WheelItem) => {
    const team = tournament.teamPool.find((t) => t.id === item.id);
    if (!team) return;
    const updatedMatches = (tournament.groupMatches ?? []).map((m) => {
      if (m.id !== match.id) return m;
      const next: Match = {
        ...m,
        homeTeam: side === 'home' ? team : m.homeTeam,
        awayTeam: side === 'away' ? team : m.awayTeam,
      };
      if (next.homeTeam && next.awayTeam) {
        next.status = 'ready';
      }
      return next;
    });

    const usedKey = match.day === 1 ? 'usedTeamIdsDay1' : 'usedTeamIdsDay2';
    const currentUsed = tournament[usedKey] ?? [];
    const nextUsed = currentUsed.includes(team.id) ? currentUsed : [...currentUsed, team.id];

    onUpdate({
      ...tournament,
      groupMatches: updatedMatches,
      [usedKey]: nextUsed,
    });
  };

  const handleSaveGroupResult = (matchId: string, result: MatchResult) => {
    const updatedMatches = (tournament.groupMatches ?? []).map((m) =>
      m.id === matchId
        ? { ...m, status: 'completed' as const, result, completedAt: new Date().toISOString() }
        : m
    );
    setEditingMatchId(null);
    onUpdate({
      ...tournament,
      groupMatches: updatedMatches,
    });
  };

  const handleAdvanceFromDay1 = () => {
    onUpdate({
      ...tournament,
      wcPhase: 'day2',
      usedTeamIdsDay2: [],
    });
  };

  const handleFinishGroupStage = () => {
    // Check if there is an exact tie for 1st place (determines direct pass to Final!)
    if (standings.length === 3 && standings[0].tiedWithNext) {
      const p1 = standings[0].playerId;
      const p2 = standings[1].playerId;
      const tiebreaker: Match = {
        id: uid('tb'),
        label: 'Partido Extra de Desempate (Por el 1.º Lugar Directo a la Final)',
        stage: 'tiebreaker',
        day: 2,
        homePlayerId: p1,
        awayPlayerId: p2,
        allowDraw: false,
        status: 'pending_teams',
      };
      onUpdate({
        ...tournament,
        wcPhase: 'tiebreaker',
        tiebreakerMatch: tiebreaker,
        tiebreakerReason: `Empate absoluto en PTS, DG, GF y duelo directo entre ${standings[0].playerName} y ${standings[1].playerName} por el 1.º puesto.`,
        tiebreakerPair: [p1, p2],
        tiebreakerWinnerTakesRank: 1,
      });
      return;
    }

    // No tie for 1st -> launch Semifinal (2nd vs 3rd)
    const second = standings[1];
    const third = standings[2];
    const semi = createKnockoutSeries(
      'semifinal',
      second.playerId,
      third.playerId,
      config.semiVetoesPerPlayer,
      config.semiVetoesPerPlayer
    );
    onUpdate({
      ...tournament,
      wcPhase: 'day3_semi',
      usedTeamIdsDay3: [],
      semifinal: semi,
    });
  };

  // --- TIEBREAKER HANDLERS ---
  const handleTiebreakerSpin = (side: 'home' | 'away', item: WheelItem) => {
    const tb = tournament.tiebreakerMatch;
    if (!tb) return;
    const team = tournament.teamPool.find((t) => t.id === item.id);
    if (!team) return;
    const next: Match = {
      ...tb,
      homeTeam: side === 'home' ? team : tb.homeTeam,
      awayTeam: side === 'away' ? team : tb.awayTeam,
    };
    if (next.homeTeam && next.awayTeam) next.status = 'ready';
    onUpdate({ ...tournament, tiebreakerMatch: next });
  };

  const handleSaveTiebreaker = (_matchId: string, result: MatchResult) => {
    const tb = tournament.tiebreakerMatch;
    if (!tb) return;
    const winnerId = result.winnerId === 'draw' ? tb.homePlayerId : result.winnerId;
    const loserId = winnerId === tb.homePlayerId ? tb.awayPlayerId : tb.homePlayerId;
    const thirdPlayer = tournament.players.find((p) => p.id !== winnerId && p.id !== loserId)!;

    const semi = createKnockoutSeries(
      'semifinal',
      loserId,
      thirdPlayer.id,
      config.semiVetoesPerPlayer,
      config.semiVetoesPerPlayer
    );

    onUpdate({
      ...tournament,
      tiebreakerMatch: {
        ...tb,
        status: 'completed',
        result,
        completedAt: new Date().toISOString(),
      },
      wcPhase: 'day3_semi',
      usedTeamIdsDay3: [],
      semifinal: semi,
    });
  };

  // Determine who finished 1st in Group Stage (accounting for tiebreaker if played)
  const leagueWinnerId = useMemo(() => {
    if (tournament.tiebreakerMatch?.status === 'completed' && tournament.tiebreakerMatch.result) {
      return tournament.tiebreakerMatch.result.winnerId !== 'draw'
        ? tournament.tiebreakerMatch.result.winnerId
        : standings[0]?.playerId;
    }
    return standings[0]?.playerId;
  }, [tournament.tiebreakerMatch, standings]);

  // --- KNOCKOUT (SEMIFINAL & FINAL) HELPERS ---
  const activeSeries: KnockoutSeries | undefined =
    phase === 'day3_semi' ? tournament.semifinal : phase === 'day3_final' ? tournament.final : undefined;

  const getDay3BasePool = (): TeamEntry[] => {
    const enabled = tournament.teamPool.filter((t) => t.enabled);
    if (config.day3EliteOnly) {
      const eliteAndStrong = enabled.filter((t) => t.tier === 'elite' || t.tier === 'fuerte');
      if (eliteAndStrong.length >= 4) return eliteAndStrong;
    }
    return enabled;
  };

  const getPlayerDay3Pool = (series: KnockoutSeries, playerId: string, excludeTeamId?: string): TeamEntry[] => {
    const base = getDay3BasePool();
    const bannedIds =
      playerId === series.player1Id ? series.player1BannedTeamIds : series.player2BannedTeamIds;

    const filtered = base.filter(
      (t) => !bannedIds.includes(t.id) && (!excludeTeamId || t.id !== excludeTeamId)
    );
    return filtered.length > 0 ? filtered : base.filter((t) => t.id !== excludeTeamId);
  };

  const updateActiveSeries = (updatedSeries: KnockoutSeries, extraPatch?: Partial<Tournament>) => {
    const key = updatedSeries.stage === 'semifinal' ? 'semifinal' : 'final';
    onUpdate({
      ...tournament,
      [key]: updatedSeries,
      ...extraPatch,
    });
  };

  const handleTogglePreBan = (series: KnockoutSeries, which: 'p1' | 'p2', teamId: string) => {
    const bannedList = which === 'p1' ? series.player1BannedTeamIds : series.player2BannedTeamIds;
    const remaining = which === 'p1' ? series.player1BansRemaining : series.player2BansRemaining;

    if (bannedList.includes(teamId)) {
      // Unban
      const nextList = bannedList.filter((id) => id !== teamId);
      updateActiveSeries({
        ...series,
        player1BannedTeamIds: which === 'p1' ? nextList : series.player1BannedTeamIds,
        player2BannedTeamIds: which === 'p2' ? nextList : series.player2BannedTeamIds,
        player1BansRemaining: which === 'p1' ? remaining + 1 : series.player1BansRemaining,
        player2BansRemaining: which === 'p2' ? remaining + 1 : series.player2BansRemaining,
      });
    } else {
      if (remaining <= 0) return;
      const nextList = [...bannedList, teamId];
      updateActiveSeries({
        ...series,
        player1BannedTeamIds: which === 'p1' ? nextList : series.player1BannedTeamIds,
        player2BannedTeamIds: which === 'p2' ? nextList : series.player2BannedTeamIds,
        player1BansRemaining: which === 'p1' ? remaining - 1 : series.player1BansRemaining,
        player2BansRemaining: which === 'p2' ? remaining - 1 : series.player2BansRemaining,
      });
    }
  };

  const handleKoSpinResult = (
    series: KnockoutSeries,
    match: Match,
    side: 'home' | 'away',
    item: WheelItem
  ) => {
    const team = tournament.teamPool.find((t) => t.id === item.id);
    if (!team) return;
    const playerId = side === 'home' ? match.homePlayerId : match.awayPlayerId;
    const remainingBans =
      playerId === series.player1Id ? series.player1BansRemaining : series.player2BansRemaining;

    if (remainingBans > 0) {
      // Give the player the choice to keep it OR spend 1 ban/veto to eliminate it and re-spin!
      setPendingKoTeam({ matchId: match.id, side, playerId, team });
    } else {
      // Lock immediately
      lockKoTeam(series, match.id, side, team);
    }
  };

  const lockKoTeam = (
    series: KnockoutSeries,
    matchId: string,
    side: 'home' | 'away',
    team: TeamEntry
  ) => {
    const updatedMatches = series.matches.map((m) => {
      if (m.id !== matchId) return m;
      const next: Match = {
        ...m,
        homeTeam: side === 'home' ? team : m.homeTeam,
        awayTeam: side === 'away' ? team : m.awayTeam,
      };
      if (next.homeTeam && next.awayTeam) next.status = 'ready';
      return next;
    });
    setPendingKoTeam(null);
    updateActiveSeries({ ...series, matches: updatedMatches });
  };

  const handleSpendVetoOnPending = (series: KnockoutSeries) => {
    if (!pendingKoTeam) return;
    const isP1 = pendingKoTeam.playerId === series.player1Id;
    const remaining = isP1 ? series.player1BansRemaining : series.player2BansRemaining;
    if (remaining <= 0) return;

    const banned = isP1 ? series.player1BannedTeamIds : series.player2BannedTeamIds;
    const nextBanned = banned.includes(pendingKoTeam.team.id)
      ? banned
      : [...banned, pendingKoTeam.team.id];

    setPendingKoTeam(null);
    updateActiveSeries({
      ...series,
      player1BannedTeamIds: isP1 ? nextBanned : series.player1BannedTeamIds,
      player2BannedTeamIds: !isP1 ? nextBanned : series.player2BannedTeamIds,
      player1BansRemaining: isP1 ? remaining - 1 : series.player1BansRemaining,
      player2BansRemaining: !isP1 ? remaining - 1 : series.player2BansRemaining,
    });
  };

  const handleSaveKoResult = (series: KnockoutSeries, matchId: string, result: MatchResult) => {
    const updatedMatches = series.matches.map((m) =>
      m.id === matchId
        ? { ...m, status: 'completed' as const, result, completedAt: new Date().toISOString() }
        : m
    );
    const updatedSeries: KnockoutSeries = { ...series, matches: updatedMatches };
    const score = getSeriesScore(updatedSeries);
    updatedSeries.winnerId = score.winnerId;

    setEditingMatchId(null);

    if (series.stage === 'semifinal') {
      updateActiveSeries(updatedSeries);
    } else {
      // Gran Final
      if (score.winnerId) {
        const runnerUpId =
          score.winnerId === series.player1Id ? series.player2Id : series.player1Id;
        const thirdPlaceId = tournament.players.find(
          (p) => p.id !== score.winnerId && p.id !== runnerUpId
        )?.id;
        playChampionChord(soundEnabled);
        confetti({ particleCount: 140, spread: 90, origin: { y: 0.55 } });
        updateActiveSeries(updatedSeries, {
          wcPhase: 'completed',
          status: 'completed',
          completedAt: new Date().toISOString(),
          championId: score.winnerId,
          runnerUpId,
          thirdPlaceId,
        });
      } else {
        updateActiveSeries(updatedSeries);
      }
    }
  };

  const handleAdvanceToFinal = () => {
    if (!tournament.semifinal?.winnerId || !leagueWinnerId) return;
    const semiWinnerId = tournament.semifinal.winnerId;
    const finalSeries = createKnockoutSeries(
      'final',
      leagueWinnerId, // 1st place in league gets 2 bans!
      semiWinnerId,   // Semi winner (2nd finalist) gets 1 ban!
      config.finalFirstPlaceBans,
      config.finalSecondPlaceBans
    );
    onUpdate({
      ...tournament,
      wcPhase: 'day3_final',
      final: finalSeries,
    });
  };

  // Active match inside Knockout series
  const activeKoMatch = useMemo(() => {
    if (!activeSeries) return null;
    const score = getSeriesScore(activeSeries);
    if (score.winnerId) return null;
    return activeSeries.matches.find((m) => m.status !== 'completed') ?? null;
  }, [activeSeries]);

  return (
    <div className="space-y-6">
      {/* Top Header & Progress Stepper */}
      <div className="rounded-2xl bg-slate-900/85 border border-slate-800 p-4 sm:p-5 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-400/35">
                🏆 Mundial FIFA · 3 Días
              </span>
              {tournament.status === 'completed' && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/35">
                  Finalizado
                </span>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-display font-black text-white mt-1">
              {tournament.name}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPoolModal(true)}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-amber-200 border border-amber-500/30 flex items-center gap-1.5 cursor-pointer transition"
            >
              <Settings2 className="w-4 h-4 text-amber-400" />
              Editar Ruleta en Vivo
            </button>
            <button
              type="button"
              onClick={() => setShowRulesModal(true)}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1.5 cursor-pointer transition"
            >
              <BookOpen className="w-4 h-4 text-sky-400" />
              Reglas y Guía
            </button>
          </div>
        </div>

        {/* Stepper */}
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
          {PHASE_STEPS.map((st, idx) => {
            const done = idx < currentPhaseIndex || phase === 'completed';
            const current = idx === currentPhaseIndex && phase !== 'completed';
            return (
              <div
                key={st.key}
                className={`px-2.5 py-2 rounded-xl border text-xs font-bold text-center transition ${
                  current
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200 shadow-sm shadow-amber-500/20'
                    : done
                    ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                    : 'bg-slate-950/60 border-slate-800 text-slate-500'
                }`}
              >
                {st.label}
              </div>
            );
          })}
        </div>
      </div>

      {/* ================= PHASE 0: SETUP LETTERS ================= */}
      {phase === 'setup_letters' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl bg-slate-900/85 border border-amber-500/30 p-5 sm:p-6 shadow-xl">
            <div className="mb-4 p-3.5 rounded-xl bg-amber-500/10 border border-amber-400/25">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                Guía Paso a Paso · Preparación del Mundial
              </p>
              <p className="text-sm text-slate-200 mt-1">
                {!letters.A
                  ? 'Gira la Ruleta de Nombres para sortear quién será el Jugador A.'
                  : !letters.B
                  ? '¡Listo el Jugador A! Ahora gira de nuevo para sortear al Jugador B (el restante será C automáticamente).'
                  : '¡Orden A · B · C definido! Así se asegura la rotación justa (A vs B, B vs C, C vs A) sin que nadie juegue 3 partidos seguidos.'}
              </p>
            </div>

            {!letters.C ? (
              <RouletteWheel
                items={remainingPlayersForLetters.map((p) => ({
                  id: p.id,
                  label: p.name,
                  icon: '🎮',
                  color: p.avatarColor,
                  weight: 1,
                }))}
                title={!letters.A ? 'Sorteo de Letra A' : 'Sorteo de Letra B'}
                subtitle="Un único sorteo fija el calendario justo de los 2 días de fase de grupos"
                spinButtonLabel={!letters.A ? 'Sortear Jugador A' : 'Sortear Jugador B'}
                soundEnabled={soundEnabled}
                onResult={handleLetterSpinResult}
                size={320}
              />
            ) : (
              <div className="text-center py-6 space-y-5">
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-sm font-bold">
                  <CheckCircle2 className="w-4 h-4" /> Sorteo de Posiciones Completado
                </div>
                <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
                  {(['A', 'B', 'C'] as const).map((ltr) => {
                    const p = getPlayer(letters[ltr]);
                    return (
                      <div
                        key={ltr}
                        className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-center"
                      >
                        <div className="text-xs font-bold text-amber-400 mb-1">Letra {ltr}</div>
                        <div className="font-display font-black text-lg text-white">
                          {p?.name}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => onUpdate({ ...tournament, letterAssignment: {} })}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                  >
                    Repetir sorteo
                  </button>
                  <button
                    type="button"
                    onClick={handleStartDay1}
                    className="px-6 py-3 rounded-xl font-display font-bold text-base bg-gradient-to-r from-emerald-400 to-teal-500 text-slate-950 shadow-lg shadow-emerald-500/25 hover:brightness-110 transition flex items-center gap-2 cursor-pointer"
                  >
                    Comenzar Día 1 del Mundial
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right column: Agreed FIFA rules checklist */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-5 space-y-3">
              <h3 className="font-display font-bold text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-amber-400" />
                Asignación Actual (A · B · C)
              </h3>
              <div className="space-y-2">
                {(['A', 'B', 'C'] as const).map((ltr) => {
                  const p = getPlayer(letters[ltr]);
                  return (
                    <div
                      key={ltr}
                      className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-slate-800"
                    >
                      <span className="text-xs font-bold text-amber-400">Jugador {ltr}</span>
                      <span className="font-bold text-sm text-white">
                        {p ? p.name : 'Pendiente de sorteo...'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-5 space-y-3">
              <h3 className="font-display font-bold text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-emerald-400" />
                Ajustes Fijos FIFA ("Cero Dilemas")
              </h3>
              <ul className="text-xs text-slate-300 space-y-2">
                <li className="flex justify-between py-1 border-b border-slate-800/70">
                  <span className="text-slate-400">Duración del partido:</span>
                  <strong className="text-white">{config.fifaMatchMinutes} minutos</strong>
                </li>
                <li className="flex justify-between py-1 border-b border-slate-800/70">
                  <span className="text-slate-400">Velocidad / Clima:</span>
                  <strong className="text-white">
                    {config.gameSpeed} · {config.weather}
                  </strong>
                </li>
                <li className="flex justify-between py-1 border-b border-slate-800/70">
                  <span className="text-slate-400">Selección que sale se borra por día:</span>
                  <strong className="text-emerald-300">
                    {config.removeDrawnTeamPerDay ? 'Activado' : 'Desactivado'}
                  </strong>
                </li>
                <li className="flex justify-between py-1 border-b border-slate-800/70">
                  <span className="text-slate-400">Día 3 (Semi y Final):</span>
                  <strong className="text-amber-300">
                    {config.day3EliteOnly ? 'Ruleta Élite + Fuerte' : 'Todas las selecciones'}
                  </strong>
                </li>
                <li className="flex justify-between py-1">
                  <span className="text-slate-400">Ventaja en Gran Final:</span>
                  <strong className="text-amber-300">
                    1.º elimina {config.finalFirstPlaceBans} · 2.º elimina {config.finalSecondPlaceBans}
                  </strong>
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* ================= PHASE 1 & 2: GROUP STAGE (DAY 1 & DAY 2) ================= */}
      {(phase === 'day1' || phase === 'day2') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Guided Active Match Center */}
          <div className="lg:col-span-7 space-y-5">
            {currentGroupMatch ? (
              <div className="rounded-2xl bg-slate-900/90 border border-amber-500/35 p-5 sm:p-6 shadow-2xl">
                {/* Guide Banner */}
                <div className="p-3.5 rounded-xl bg-gradient-to-r from-amber-500/15 to-emerald-500/10 border border-amber-400/30 mb-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                      ¿Qué toca hacer ahora? · {currentGroupMatch.label}
                    </span>
                    <span className="text-[11px] text-slate-300 font-semibold">
                      {usedIdsForCurrentDay.length} selecciones ya usadas hoy
                    </span>
                  </div>
                  <p className="text-sm sm:text-base font-bold text-white mt-1">
                    {!currentGroupMatch.homeTeam
                      ? `Paso 1/3: Gira la ruleta para elegir la selección de ${
                          getPlayer(currentGroupMatch.homePlayerId)?.name
                        } (LOCAL).`
                      : !currentGroupMatch.awayTeam
                      ? `Paso 2/3: Gira la ruleta para elegir la selección de ${
                          getPlayer(currentGroupMatch.awayPlayerId)?.name
                        } (VISITANTE).`
                      : `Paso 3/3: ¡Jueguen el partido en FIFA (${config.fifaMatchMinutes} min) y anoten el marcador definitivo aquí abajo!`}
                  </p>
                </div>

                {/* Matchup Preview Header */}
                <div className="grid grid-cols-11 gap-2 items-center mb-5 p-3.5 rounded-xl bg-slate-950/75 border border-slate-800">
                  <div className="col-span-5 text-center">
                    <div className="text-[10px] uppercase tracking-wider text-amber-400 font-bold">
                      Local
                    </div>
                    <div className="font-display font-bold text-base sm:text-lg text-white">
                      {getPlayer(currentGroupMatch.homePlayerId)?.name}
                    </div>
                    <div className="mt-1">
                      {currentGroupMatch.homeTeam ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-xs font-bold">
                          {currentGroupMatch.homeTeam.icon} {currentGroupMatch.homeTeam.name}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-500 italic">Girando ruleta...</span>
                      )}
                    </div>
                  </div>
                  <div className="col-span-1 text-center font-display font-black text-slate-500">
                    VS
                  </div>
                  <div className="col-span-5 text-center">
                    <div className="text-[10px] uppercase tracking-wider text-sky-400 font-bold">
                      Visitante
                    </div>
                    <div className="font-display font-bold text-base sm:text-lg text-white">
                      {getPlayer(currentGroupMatch.awayPlayerId)?.name}
                    </div>
                    <div className="mt-1">
                      {currentGroupMatch.awayTeam ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/40 text-sky-200 text-xs font-bold">
                          {currentGroupMatch.awayTeam.icon} {currentGroupMatch.awayTeam.name}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-500 italic">Pendiente</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Step 1 or 2: Roulette */}
                {!currentGroupMatch.homeTeam ? (
                  <RouletteWheel
                    items={getAvailableGroupTeams().map((t) => ({
                      id: t.id,
                      label: t.name,
                      icon: t.icon,
                      color: t.color,
                      weight: t.weight,
                    }))}
                    spinButtonLabel={`Girar para ${getPlayer(currentGroupMatch.homePlayerId)?.name}`}
                    soundEnabled={soundEnabled}
                    onResult={(item) => handleGroupTeamSpin(currentGroupMatch, 'home', item)}
                  />
                ) : !currentGroupMatch.awayTeam ? (
                  <RouletteWheel
                    items={getAvailableGroupTeams(currentGroupMatch.homeTeam.id).map((t) => ({
                      id: t.id,
                      label: t.name,
                      icon: t.icon,
                      color: t.color,
                      weight: t.weight,
                    }))}
                    spinButtonLabel={`Girar para ${getPlayer(currentGroupMatch.awayPlayerId)?.name}`}
                    soundEnabled={soundEnabled}
                    onResult={(item) => handleGroupTeamSpin(currentGroupMatch, 'away', item)}
                  />
                ) : (
                  <ScoreRecorder
                    key={currentGroupMatch.id}
                    match={currentGroupMatch}
                    players={tournament.players}
                    onSaveResult={handleSaveGroupResult}
                    submitLabel="Guardar Marcador y Siguiente Partido"
                  />
                )}
              </div>
            ) : (
              dayAllCompleted && (
                <div className="rounded-2xl bg-gradient-to-br from-emerald-500/15 via-slate-900 to-amber-500/10 border border-emerald-400/40 p-6 text-center space-y-4 shadow-xl">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center">
                    <CheckCircle2 className="w-8 h-8 text-emerald-300" />
                  </div>
                  <h3 className="font-display font-black text-2xl text-white">
                    {phase === 'day1'
                      ? '¡Día 1 Completado (6/6 partidos)!'
                      : '¡Fase de Grupos Completada (12/12 partidos)!'}
                  </h3>
                  <p className="text-sm text-slate-300 max-w-lg mx-auto">
                    {phase === 'day1'
                      ? 'Excelente jornada. Al iniciar el Día 2, todas las selecciones que salieron hoy vuelven a estar disponibles en la ruleta para las Vueltas 3 y 4.'
                      : standings[0]?.tiedWithNext
                      ? `Hay un EMPATE EXACTO en el 1.º puesto entre ${standings[0].playerName} y ${standings[1].playerName}. Según las reglas Cero Dilemas, se jugará un Partido Extra de Desempate.`
                      : `${standings[0]?.playerName} terminó 1.º de la liga y clasifica DIRECTO a la Gran Final (con ventaja de ${config.finalFirstPlaceBans} eliminaciones de ruleta). ${standings[1]?.playerName} y ${standings[2]?.playerName} jugarán la Semifinal al mejor de 3.`}
                  </p>
                  <button
                    type="button"
                    onClick={phase === 'day1' ? handleAdvanceFromDay1 : handleFinishGroupStage}
                    className="px-7 py-3.5 rounded-xl font-display font-bold text-base bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-lg shadow-amber-500/25 hover:brightness-110 transition inline-flex items-center gap-2 cursor-pointer"
                  >
                    {phase === 'day1'
                      ? 'Iniciar Día 2 (Reiniciar Ruleta de Selecciones)'
                      : standings[0]?.tiedWithNext
                      ? 'Ir al Partido Extra de Desempate'
                      : 'Avanzar al Día 3: Semifinal'}
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </div>
              )
            )}

            {/* Used teams today chips */}
            {config.removeDrawnTeamPerDay && usedIdsForCurrentDay.length > 0 && (
              <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-300">
                    Selecciones bloqueadas hoy (ya salieron en el Día {activeDayNumber}):
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Se reinician automáticamente mañana
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {usedIdsForCurrentDay.map((id) => {
                    const t = tournament.teamPool.find((x) => x.id === id);
                    if (!t) return null;
                    return (
                      <span
                        key={id}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-400 line-through"
                      >
                        <span>{t.icon}</span>
                        <span>{t.name}</span>
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right: Live Standings + Day Schedule */}
          <div className="lg:col-span-5 space-y-5">
            <StandingsTable
              rows={standings}
              mode="world_cup"
              title="Tabla General del Mundial"
            />

            <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="font-display font-bold text-sm text-white">
                  Partidos del Día {activeDayNumber}
                </h4>
                <span className="text-xs text-slate-400">
                  {dayMatches.filter((m) => m.status === 'completed').length} / {dayMatches.length} jugados
                </span>
              </div>
              <div className="space-y-2">
                {dayMatches.map((m) => {
                  const isCurrent = currentGroupMatch?.id === m.id;
                  return (
                    <div
                      key={m.id}
                      className={`p-3 rounded-xl border transition ${
                        isCurrent
                          ? 'bg-amber-500/10 border-amber-400/50'
                          : m.status === 'completed'
                          ? 'bg-slate-950/60 border-slate-800/80'
                          : 'bg-slate-950/30 border-slate-800/50 opacity-70'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                        <span>{m.label}</span>
                        {m.status === 'completed' && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditingMatchId(editingMatchId === m.id ? null : m.id)
                            }
                            className="text-sky-400 hover:text-sky-300 flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" /> Editar
                          </button>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <div className="flex-1 text-right">
                          <span className="font-bold text-white">
                            {getPlayer(m.homePlayerId)?.name}
                          </span>
                          {m.homeTeam && (
                            <span className="block text-[11px] text-slate-400">
                              {m.homeTeam.icon} {m.homeTeam.name}
                            </span>
                          )}
                        </div>
                        <div className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 font-display font-black text-amber-300 min-w-[54px] text-center">
                          {m.result ? `${m.result.homeGoals} - ${m.result.awayGoals}` : 'vs'}
                        </div>
                        <div className="flex-1 text-left">
                          <span className="font-bold text-white">
                            {getPlayer(m.awayPlayerId)?.name}
                          </span>
                          {m.awayTeam && (
                            <span className="block text-[11px] text-slate-400">
                              {m.awayTeam.icon} {m.awayTeam.name}
                            </span>
                          )}
                        </div>
                      </div>

                      {editingMatchId === m.id && (
                        <div className="mt-3 pt-3 border-t border-slate-800">
                          <ScoreRecorder
                            match={m}
                            players={tournament.players}
                            onSaveResult={handleSaveGroupResult}
                            submitLabel="Actualizar Resultado"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= TIEBREAKER PHASE ================= */}
      {phase === 'tiebreaker' && tournament.tiebreakerMatch && (
        <div className="max-w-3xl mx-auto rounded-2xl bg-slate-900/90 border border-rose-500/40 p-6 space-y-5 shadow-2xl">
          <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-400/35 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-display font-bold text-white">
                Partido Extra de Desempate (Sin Empates)
              </h3>
              <p className="text-xs text-rose-200 mt-0.5">{tournament.tiebreakerReason}</p>
            </div>
          </div>

          {!tournament.tiebreakerMatch.homeTeam ? (
            <RouletteWheel
              items={tournament.teamPool
                .filter((t) => t.enabled)
                .map((t) => ({ id: t.id, label: t.name, icon: t.icon, color: t.color, weight: t.weight }))}
              title={`Selección para ${getPlayer(tournament.tiebreakerMatch.homePlayerId)?.name}`}
              soundEnabled={soundEnabled}
              onResult={(item) => handleTiebreakerSpin('home', item)}
            />
          ) : !tournament.tiebreakerMatch.awayTeam ? (
            <RouletteWheel
              items={tournament.teamPool
                .filter((t) => t.enabled && t.id !== tournament.tiebreakerMatch?.homeTeam?.id)
                .map((t) => ({ id: t.id, label: t.name, icon: t.icon, color: t.color, weight: t.weight }))}
              title={`Selección para ${getPlayer(tournament.tiebreakerMatch.awayPlayerId)?.name}`}
              soundEnabled={soundEnabled}
              onResult={(item) => handleTiebreakerSpin('away', item)}
            />
          ) : (
            <ScoreRecorder
              match={tournament.tiebreakerMatch}
              players={tournament.players}
              onSaveResult={handleSaveTiebreaker}
              submitLabel="Confirmar Ganador del 1.º Puesto"
            />
          )}
        </div>
      )}

      {/* ================= PHASE 3 & 4: DAY 3 (SEMIFINAL & GRAN FINAL) ================= */}
      {(phase === 'day3_semi' || phase === 'day3_final') && activeSeries && (
        <div className="space-y-6">
          {/* Series Scoreboard Header */}
          <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900 to-amber-950/30 border border-amber-500/35 p-5 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <Swords className="w-5 h-5 text-amber-400" />
                <h3 className="font-display font-black text-xl text-white">
                  {phase === 'day3_semi'
                    ? 'Día 3 · Semifinal (Al mejor de 3)'
                    : '🏆 Día 3 · GRAN FINAL DEL MUNDIAL (Al mejor de 3)'}
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdate({
                      ...tournament,
                      wcConfig: { ...config, day3EliteOnly: !config.day3EliteOnly },
                    })
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition ${
                    config.day3EliteOnly
                      ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                      : 'bg-slate-800 border-slate-700 text-slate-300'
                  }`}
                >
                  {config.day3EliteOnly ? 'Ruleta: Solo Élite + Fuerte' : 'Ruleta: Todas las selecciones'}
                </button>
              </div>
            </div>

            {phase === 'day3_semi' && leagueWinnerId && (
              <div className="mb-4 px-3.5 py-2 rounded-xl bg-amber-500/10 border border-amber-400/25 text-xs text-amber-200 flex items-center gap-2">
                <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  <strong>{getPlayer(leagueWinnerId)?.name}</strong> ganó la fase de grupos y descansa
                  esperando en la Gran Final (donde podrá eliminar{' '}
                  <strong>{config.finalFirstPlaceBans} equipos</strong> de su ruleta).
                </span>
              </div>
            )}

            {/* Big Series Score */}
            {(() => {
              const score = getSeriesScore(activeSeries);
              const p1 = getPlayer(activeSeries.player1Id);
              const p2 = getPlayer(activeSeries.player2Id);
              return (
                <div className="grid grid-cols-11 items-center gap-2 p-4 rounded-xl bg-slate-950/80 border border-slate-800">
                  <div className="col-span-5 text-center">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                      {phase === 'day3_final' ? '1.º de la Liga' : '2.º de la Liga'}
                    </span>
                    <div className="font-display font-black text-xl sm:text-2xl text-white">
                      {p1?.name}
                    </div>
                    <div className="mt-1 inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-200">
                      <ShieldBan className="w-3 h-3" />
                      Vetos/Eliminaciones disponibles: {activeSeries.player1BansRemaining}/
                      {activeSeries.player1BansTotal}
                    </div>
                  </div>
                  <div className="col-span-1 text-center">
                    <div className="font-display font-black text-3xl sm:text-4xl text-amber-400">
                      {score.p1Wins} - {score.p2Wins}
                    </div>
                    <div className="text-[10px] text-slate-400 uppercase font-bold">Serie BO3</div>
                  </div>
                  <div className="col-span-5 text-center">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-sky-400">
                      {phase === 'day3_final' ? 'Ganador Semifinal' : '3.º de la Liga'}
                    </span>
                    <div className="font-display font-black text-xl sm:text-2xl text-white">
                      {p2?.name}
                    </div>
                    <div className="mt-1 inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/30 text-sky-200">
                      <ShieldBan className="w-3 h-3" />
                      Vetos/Eliminaciones disponibles: {activeSeries.player2BansRemaining}/
                      {activeSeries.player2BansTotal}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* PRE-BAN STEP (Especially highlighted in the GRAN FINAL for the user's custom rule!) */}
          {!activeSeries.preBanConfirmed ? (
            <div className="rounded-2xl bg-slate-900/90 border border-amber-400/40 p-5 sm:p-6 space-y-5 shadow-2xl">
              <div className="p-4 rounded-xl bg-amber-500/15 border border-amber-400/35">
                <h4 className="font-display font-bold text-base text-amber-200 flex items-center gap-2">
                  <ShieldBan className="w-5 h-5 text-amber-400" />
                  {phase === 'day3_final'
                    ? 'Regla Especial de la Gran Final: Eliminación de Equipos de la Ruleta'
                    : 'Preparación de Vetos de Semifinal'}
                </h4>
                <p className="text-xs sm:text-sm text-slate-200 mt-1">
                  {phase === 'day3_final' ? (
                    <>
                      <strong>{getPlayer(activeSeries.player1Id)?.name}</strong> (1.º de la liga) puede{' '}
                      <strong>eliminar hasta {activeSeries.player1BansTotal} equipos</strong> que no le gusten de
                      su ruleta personal. <strong>{getPlayer(activeSeries.player2Id)?.name}</strong> (2.º
                      finalista) puede <strong>eliminar hasta {activeSeries.player2BansTotal} equipo</strong> de
                      su ruleta.{' '}
                      <span className="text-amber-200 font-semibold">
                        Tip: Pueden quitarlos ahora antes de girar, o guardar sus cupos para rechazar y re-girar
                        si les sale un equipo que no quieran durante la serie.
                      </span>
                    </>
                  ) : (
                    <>
                      Cada semifinalista cuenta con{' '}
                      <strong>{activeSeries.player1BansTotal} veto</strong> en toda la serie. Pueden
                      bloquear un equipo de su ruleta ahora mismo o guardar su veto para re-girar en vivo si les
                      toca una selección que no quieran.
                    </>
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Player 1 Ban selector */}
                {(['p1', 'p2'] as const).map((which) => {
                  const pId = which === 'p1' ? activeSeries.player1Id : activeSeries.player2Id;
                  const player = getPlayer(pId);
                  const bannedIds =
                    which === 'p1'
                      ? activeSeries.player1BannedTeamIds
                      : activeSeries.player2BannedTeamIds;
                  const rem =
                    which === 'p1'
                      ? activeSeries.player1BansRemaining
                      : activeSeries.player2BansRemaining;
                  const tot =
                    which === 'p1'
                      ? activeSeries.player1BansTotal
                      : activeSeries.player2BansTotal;

                  return (
                    <div
                      key={which}
                      className="p-4 rounded-xl bg-slate-950/75 border border-slate-800 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-display font-bold text-white">
                            Ruleta de {player?.name}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Clic en una selección para eliminarla de la ruleta de {player?.name}
                          </div>
                        </div>
                        <span
                          className={`text-xs font-bold px-2.5 py-1 rounded-lg border ${
                            which === 'p1'
                              ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                              : 'bg-sky-500/20 border-sky-400/40 text-sky-200'
                          }`}
                        >
                          Cupos: {rem}/{tot}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 max-h-[260px] overflow-y-auto pr-1">
                        {getDay3BasePool().map((team) => {
                          const isBanned = bannedIds.includes(team.id);
                          return (
                            <button
                              key={team.id}
                              type="button"
                              onClick={() => handleTogglePreBan(activeSeries, which, team.id)}
                              disabled={!isBanned && rem <= 0}
                              className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg border text-left text-xs font-semibold transition cursor-pointer ${
                                isBanned
                                  ? 'bg-rose-500/20 border-rose-500/60 text-rose-200 line-through'
                                  : rem <= 0
                                  ? 'bg-slate-900/50 border-slate-800 text-slate-500 cursor-not-allowed'
                                  : 'bg-slate-900 border-slate-800 text-slate-200 hover:border-amber-400/50'
                              }`}
                            >
                              <span className="truncate">
                                {team.icon} {team.name}
                              </span>
                              {isBanned && <X className="w-3.5 h-3.5 text-rose-400 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => updateActiveSeries({ ...activeSeries, preBanConfirmed: true })}
                  className="px-7 py-3 rounded-xl font-display font-bold text-base bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-lg shadow-amber-500/25 hover:brightness-110 transition flex items-center gap-2 cursor-pointer"
                >
                  Confirmar Ruletas y Comenzar Serie
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          ) : (
            /* ACTIVE KNOCKOUT GAMES */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7">
                {activeKoMatch ? (
                  <div className="rounded-2xl bg-slate-900/90 border border-amber-500/35 p-5 sm:p-6 shadow-2xl space-y-5">
                    <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-400/30">
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                        {activeKoMatch.label} · Sin empates (Tiempo Extra + Penales)
                      </div>
                      <p className="text-sm sm:text-base font-bold text-white mt-1">
                        {pendingKoTeam
                          ? `¡Salió ${pendingKoTeam.team.icon} ${pendingKoTeam.team.name} para ${
                              getPlayer(pendingKoTeam.playerId)?.name
                            }! ¿La aceptas o gastas 1 veto para eliminarla y re-girar?`
                          : !activeKoMatch.homeTeam
                          ? `Paso 1/3: Gira la ruleta personal de ${
                              getPlayer(activeKoMatch.homePlayerId)?.name
                            } (Local).`
                          : !activeKoMatch.awayTeam
                          ? `Paso 2/3: Gira la ruleta personal de ${
                              getPlayer(activeKoMatch.awayPlayerId)?.name
                            } (Visitante).`
                          : `Paso 3/3: ¡Jueguen este partido decisivo en FIFA y anoten el marcador (y penales si empatan)!`}
                      </p>
                    </div>

                    {/* Pending veto confirmation card */}
                    {pendingKoTeam ? (
                      <div className="p-6 rounded-2xl bg-slate-950 border border-amber-400/50 text-center space-y-4">
                        <div className="text-5xl">{pendingKoTeam.team.icon}</div>
                        <div>
                          <div className="text-xs text-slate-400 uppercase font-bold">
                            Selección sorteada para {getPlayer(pendingKoTeam.playerId)?.name}
                          </div>
                          <div className="font-display font-black text-2xl text-white mt-1">
                            {pendingKoTeam.team.name}
                          </div>
                          <span
                            className={`inline-block mt-1.5 text-xs font-bold px-2.5 py-0.5 rounded border ${
                              TIER_META[pendingKoTeam.team.tier].badgeClass
                            }`}
                          >
                            {TIER_META[pendingKoTeam.team.tier].label}
                          </span>
                        </div>

                        <div className="flex flex-wrap justify-center gap-3 pt-2">
                          <button
                            type="button"
                            onClick={() =>
                              lockKoTeam(
                                activeSeries,
                                pendingKoTeam.matchId,
                                pendingKoTeam.side,
                                pendingKoTeam.team
                              )
                            }
                            className="px-5 py-2.5 rounded-xl font-display font-bold text-sm bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center gap-2 cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            Aceptar {pendingKoTeam.team.name}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleSpendVetoOnPending(activeSeries)}
                            className="px-5 py-2.5 rounded-xl font-display font-bold text-sm bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-200 flex items-center gap-2 cursor-pointer"
                          >
                            <RefreshCw className="w-4 h-4" />
                            Eliminar y Volver a Girar (gasta 1 veto)
                          </button>
                        </div>
                      </div>
                    ) : !activeKoMatch.homeTeam ? (
                      <RouletteWheel
                        items={getPlayerDay3Pool(activeSeries, activeKoMatch.homePlayerId).map((t) => ({
                          id: t.id,
                          label: t.name,
                          icon: t.icon,
                          color: t.color,
                          weight: t.weight,
                        }))}
                        title={`Ruleta de ${getPlayer(activeKoMatch.homePlayerId)?.name}`}
                        subtitle={
                          (activeKoMatch.homePlayerId === activeSeries.player1Id
                            ? activeSeries.player1BannedTeamIds.length
                            : activeSeries.player2BannedTeamIds.length) > 0
                            ? 'Sus equipos eliminados ya fueron quitados de esta ruleta'
                            : undefined
                        }
                        spinButtonLabel={`Girar para ${getPlayer(activeKoMatch.homePlayerId)?.name}`}
                        soundEnabled={soundEnabled}
                        onResult={(item) =>
                          handleKoSpinResult(activeSeries, activeKoMatch, 'home', item)
                        }
                      />
                    ) : !activeKoMatch.awayTeam ? (
                      <RouletteWheel
                        items={getPlayerDay3Pool(
                          activeSeries,
                          activeKoMatch.awayPlayerId,
                          activeKoMatch.homeTeam.id
                        ).map((t) => ({
                          id: t.id,
                          label: t.name,
                          icon: t.icon,
                          color: t.color,
                          weight: t.weight,
                        }))}
                        title={`Ruleta de ${getPlayer(activeKoMatch.awayPlayerId)?.name}`}
                        subtitle="Sin partidos espejo: la selección del rival está excluida"
                        spinButtonLabel={`Girar para ${getPlayer(activeKoMatch.awayPlayerId)?.name}`}
                        soundEnabled={soundEnabled}
                        onResult={(item) =>
                          handleKoSpinResult(activeSeries, activeKoMatch, 'away', item)
                        }
                      />
                    ) : (
                      <ScoreRecorder
                        key={activeKoMatch.id}
                        match={activeKoMatch}
                        players={tournament.players}
                        onSaveResult={(mId, res) => handleSaveKoResult(activeSeries, mId, res)}
                        submitLabel="Confirmar Resultado de la Serie"
                      />
                    )}
                  </div>
                ) : (
                  /* Semifinal finished banner */
                  phase === 'day3_semi' &&
                  activeSeries.winnerId && (
                    <div className="rounded-2xl bg-gradient-to-br from-amber-500/20 via-slate-900 to-emerald-500/15 border border-amber-400/50 p-6 text-center space-y-4">
                      <Sparkles className="w-10 h-10 text-amber-400 mx-auto" />
                      <h3 className="font-display font-black text-2xl text-white">
                        ¡{getPlayer(activeSeries.winnerId)?.name} gana la Semifinal!
                      </h3>
                      <p className="text-sm text-slate-200 max-w-md mx-auto">
                        Todo listo para la <strong>GRAN FINAL DEL MUNDIAL</strong>:{' '}
                        <strong>{getPlayer(leagueWinnerId)?.name}</strong> (1.º de liga, con{' '}
                        {config.finalFirstPlaceBans} eliminaciones) vs{' '}
                        <strong>{getPlayer(activeSeries.winnerId)?.name}</strong> (con{' '}
                        {config.finalSecondPlaceBans} eliminación).
                      </p>
                      <button
                        type="button"
                        onClick={handleAdvanceToFinal}
                        className="px-7 py-3.5 rounded-xl font-display font-bold text-base bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 text-slate-950 shadow-xl shadow-amber-500/30 hover:brightness-110 transition inline-flex items-center gap-2 cursor-pointer"
                      >
                        ¡Ir a la Gran Final!
                        <Trophy className="w-5 h-5" />
                      </button>
                    </div>
                  )
                )}
              </div>

              {/* Series match list + Banned teams sidebar */}
              <div className="lg:col-span-5 space-y-4">
                <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-2.5">
                  <h4 className="font-display font-bold text-sm text-white">
                    Juegos de la Serie (Al mejor de 3)
                  </h4>
                  {activeSeries.matches.map((m) => {
                    const isUnneeded =
                      activeSeries.winnerId && m.status !== 'completed';
                    return (
                      <div
                        key={m.id}
                        className={`p-3 rounded-xl border ${
                          isUnneeded
                            ? 'bg-slate-950/30 border-slate-800/40 opacity-45'
                            : activeKoMatch?.id === m.id
                            ? 'bg-amber-500/10 border-amber-400/50'
                            : 'bg-slate-950/70 border-slate-800'
                        }`}
                      >
                        <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                          <span>{m.label}</span>
                          {isUnneeded && <span>No necesario</span>}
                          {m.result?.wentToPenalties && (
                            <span className="text-amber-300 font-bold">
                              Penales: {m.result.homePenalties}-{m.result.awayPenalties}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-sm">
                          <div className="flex-1 text-right">
                            <span className="font-bold text-white">
                              {getPlayer(m.homePlayerId)?.name}
                            </span>
                            {m.homeTeam && (
                              <span className="block text-[11px] text-slate-400">
                                {m.homeTeam.icon} {m.homeTeam.name}
                              </span>
                            )}
                          </div>
                          <div className="mx-3 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 font-display font-black text-amber-300">
                            {m.result ? `${m.result.homeGoals} - ${m.result.awayGoals}` : 'vs'}
                          </div>
                          <div className="flex-1 text-left">
                            <span className="font-bold text-white">
                              {getPlayer(m.awayPlayerId)?.name}
                            </span>
                            {m.awayTeam && (
                              <span className="block text-[11px] text-slate-400">
                                {m.awayTeam.icon} {m.awayTeam.name}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Banned teams summary */}
                <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-display font-bold text-sm text-white flex items-center gap-1.5">
                      <ShieldBan className="w-4 h-4 text-rose-400" />
                      Equipos Eliminados de cada Ruleta
                    </h4>
                    <button
                      type="button"
                      onClick={() =>
                        updateActiveSeries({ ...activeSeries, preBanConfirmed: false })
                      }
                      className="text-[11px] text-amber-300 hover:underline cursor-pointer"
                    >
                      Ajustar vetos
                    </button>
                  </div>
                  {(['p1', 'p2'] as const).map((which) => {
                    const p = getPlayer(
                      which === 'p1' ? activeSeries.player1Id : activeSeries.player2Id
                    );
                    const ids =
                      which === 'p1'
                        ? activeSeries.player1BannedTeamIds
                        : activeSeries.player2BannedTeamIds;
                    return (
                      <div key={which} className="text-xs">
                        <div className="font-bold text-slate-300 mb-1">{p?.name}:</div>
                        {ids.length === 0 ? (
                          <span className="text-slate-500 italic">
                            Ningún equipo eliminado aún (guarda sus vetos para re-girar).
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {ids.map((id) => {
                              const t = tournament.teamPool.find((x) => x.id === id);
                              return (
                                <span
                                  key={id}
                                  className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/35 text-rose-200 line-through"
                                >
                                  {t?.icon} {t?.name}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= PHASE 5: COMPLETED / CHAMPION ================= */}
      {phase === 'completed' && (
        <div className="space-y-6">
          <div className="rounded-3xl bg-gradient-to-br from-amber-500/20 via-slate-900 to-emerald-500/15 border-2 border-amber-400/60 p-8 text-center space-y-4 shadow-2xl animate-pulse-glow">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-gradient-to-br from-amber-300 to-orange-500 flex items-center justify-center shadow-xl">
              <Trophy className="w-11 h-11 text-slate-950" />
            </div>
            <div className="text-xs font-extrabold uppercase tracking-[0.25em] text-amber-300">
              Campeón Oficial del Mundial FIFA
            </div>
            <h2 className="font-display font-black text-4xl sm:text-5xl text-white">
              {getPlayer(tournament.championId)?.name}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl mx-auto pt-4">
              <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-400/40">
                <div className="text-xs text-amber-300 font-bold">🥇 1.º Campeón</div>
                <div className="font-display font-black text-xl text-white mt-1">
                  {getPlayer(tournament.championId)?.name}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-800/70 border border-slate-700">
                <div className="text-xs text-slate-300 font-bold">🥈 2.º Subcampeón</div>
                <div className="font-display font-black text-xl text-white mt-1">
                  {getPlayer(tournament.runnerUpId)?.name}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-amber-950/40 border border-amber-800/50">
                <div className="text-xs text-amber-400 font-bold">🥉 3.º Lugar</div>
                <div className="font-display font-black text-xl text-white mt-1">
                  {getPlayer(tournament.thirdPlaceId)?.name}
                </div>
              </div>
            </div>
          </div>

          <StandingsTable
            rows={standings}
            mode="world_cup"
            title="Tabla Final de la Fase de Grupos (12 Partidos)"
          />
        </div>
      )}

      {/* ================= MODAL: LIVE POOL EDITOR ================= */}
      {showPoolModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-3xl rounded-2xl bg-slate-900 border border-slate-700 p-5 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-bold text-lg text-white">
                Editar Ruleta del Mundial en Vivo
              </h3>
              <button
                type="button"
                onClick={() => setShowPoolModal(false)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <PoolEditor
              teams={tournament.teamPool}
              usedTeamIds={usedIdsForCurrentDay}
              mode="world_cup"
              onChange={(updatedPool) => onUpdate({ ...tournament, teamPool: updatedPool })}
              onResetDefault={() =>
                onUpdate({
                  ...tournament,
                  teamPool: DEFAULT_NATIONAL_TEAMS.map((t) => ({ ...t })),
                })
              }
            />
          </div>
        </div>
      )}

      {/* ================= MODAL: RULES & GUIDE ================= */}
      {showRulesModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-700 p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-black text-xl text-white flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-amber-400" />
                Reglas "Cero Dilemas" del Mundial FIFA
              </h3>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-sm text-slate-300">
              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800">
                <strong className="text-amber-300 block mb-1">1. Formato de 3 Días</strong>
                Día 1 (Vueltas 1 y 2 = 6 partidos) y Día 2 (Vueltas 3 y 4 = 6 partidos). Victoria = 3 pts,
                Empate = 1 pt. Día 3: Semifinal (2.º vs 3.º al mejor de 3) y Gran Final (1.º vs Ganador
                Semifinal al mejor de 3, sin empates).
              </div>
              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800">
                <strong className="text-amber-300 block mb-1">
                  2. Regla Especial de la Gran Final
                </strong>
                El 1.º lugar de la fase de grupos (campeón de liga) tiene derecho a{' '}
                <strong>eliminar {config.finalFirstPlaceBans} equipos</strong> de su ruleta si no le
                gustan en la Final. El segundo finalista solo puede{' '}
                <strong>eliminar {config.finalSecondPlaceBans} equipo</strong>.
              </div>
              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800">
                <strong className="text-amber-300 block mb-1">
                  3. Selección que sale, selección que se borra (por día)
                </strong>
                Cuando una selección sale en la ruleta, todas sus copias se quitan por el resto del día para
                evitar partidos espejo y dar variedad. Al empezar el Día 2 se reinicia limpia.
              </div>
              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800">
                <strong className="text-amber-300 block mb-1">4. Desempates estrictos</strong>
                1) Puntos totales → 2) Diferencia de goles (DG) → 3) Goles a favor (GF) → 4) Puntos en
                enfrentamientos directos → 5) Partido extra de desempate con tiempo extra y penales.
              </div>
              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800">
                <strong className="text-amber-300 block mb-1">5. Ajustes de juego acordados</strong>
                Partidos de {config.fifaMatchMinutes} min · Velocidad {config.gameSpeed} · Clima{' '}
                {config.weather}. {config.customNotes}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
