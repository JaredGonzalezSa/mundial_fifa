import React, { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Trophy,
  Settings2,
  BookOpen,
  ArrowRight,
  Edit3,
  X,
  CheckCircle2,
  AlertTriangle,
  Shuffle,
  ShieldBan,
  Ban,
} from 'lucide-react';
import { LeagueRoundSetup, Match, MatchResult, Tournament } from '../types';
import {
  buildLeagueRoundMatches,
  computeStandings,
  isTeamBannedBySanction,
  uid,
} from '../utils/tournamentEngine';
import { DEFAULT_CLUB_TEAMS } from '../data/defaultPools';
import { RouletteWheel, WheelItem } from './RouletteWheel';
import { StandingsTable } from './StandingsTable';
import { ScoreRecorder } from './ScoreRecorder';
import { PoolEditor } from './PoolEditor';
import { playChampionChord } from '../utils/sound';

interface RegularLeagueViewProps {
  tournament: Tournament;
  soundEnabled: boolean;
  onUpdate: (updated: Tournament) => void;
}

const LEAGUE_STEPS = [
  { key: 'round1_draw', label: '1. Sorteo Vuelta 1' },
  { key: 'round1_play', label: '2. Partidos Vuelta 1' },
  { key: 'round2_draw', label: '3. Sorteo Vuelta 2' },
  { key: 'round2_play', label: '4. Partidos Vuelta 2' },
  { key: 'completed', label: '5. Campeón' },
];

export const RegularLeagueView: React.FC<RegularLeagueViewProps> = ({
  tournament,
  soundEnabled,
  onUpdate,
}) => {
  const [showPoolModal, setShowPoolModal] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [editingMatchId, setEditingMatchId] = useState<string | null>(null);

  const phase = tournament.leaguePhase ?? 'round1_draw';
  const getPlayer = (id?: string) => tournament.players.find((p) => p.id === id);

  const standings = useMemo(
    () => computeStandings(tournament.players, tournament.leagueMatches ?? []),
    [tournament.players, tournament.leagueMatches]
  );

  useEffect(() => {
    if (phase === 'completed' && tournament.championId) {
      confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 } });
    }
  }, [phase, tournament.championId]);

  const currentStepIdx = useMemo(() => {
    if (phase === 'tiebreaker') return 3;
    const idx = LEAGUE_STEPS.findIndex((s) => s.key === phase);
    return idx === -1 ? 0 : idx;
  }, [phase]);

  // --- ROUND DRAW LOGIC ---
  const activeRoundNum: 1 | 2 = phase.startsWith('round1') ? 1 : 2;
  const activeSetup: LeagueRoundSetup =
    activeRoundNum === 1
      ? tournament.round1Setup ?? { round: 1, step: 'draw_t1' }
      : tournament.round2Setup ?? { round: 2, step: 'draw_t1' };

  const updateSetup = (nextSetup: LeagueRoundSetup, extra?: Partial<Tournament>) => {
    const key = activeRoundNum === 1 ? 'round1Setup' : 'round2Setup';
    onUpdate({
      ...tournament,
      [key]: nextSetup,
      ...extra,
    });
  };

  const sanction = tournament.thirdPlaceSanction;

  // Collect ALL club IDs already drawn across Vuelta 1, Vuelta 2, matches, and tiebreaker
  const usedClubIdsAcrossTournament = useMemo(() => {
    const ids = new Set<string>();
    const setups = [tournament.round1Setup, tournament.round2Setup];
    for (const s of setups) {
      if (s?.slot1?.team.id) ids.add(s.slot1.team.id);
      if (s?.slot2?.team.id) ids.add(s.slot2.team.id);
      if (s?.slot3?.team.id) ids.add(s.slot3.team.id);
    }
    for (const m of tournament.leagueMatches ?? []) {
      if (m.homeTeam?.id) ids.add(m.homeTeam.id);
      if (m.awayTeam?.id) ids.add(m.awayTeam.id);
    }
    if (tournament.leagueTiebreaker?.homeTeam?.id) {
      ids.add(tournament.leagueTiebreaker.homeTeam.id);
    }
    if (tournament.leagueTiebreaker?.awayTeam?.id) {
      ids.add(tournament.leagueTiebreaker.awayTeam.id);
    }
    return Array.from(ids);
  }, [
    tournament.round1Setup,
    tournament.round2Setup,
    tournament.leagueMatches,
    tournament.leagueTiebreaker,
  ]);

  const getAvailableClubsForSetup = (
    setup: LeagueRoundSetup,
    targetPlayerId?: string
  ) => {
    const usedIds = new Set<string>(usedClubIdsAcrossTournament);
    if (setup.slot1?.team.id) usedIds.add(setup.slot1.team.id);
    if (setup.slot2?.team.id) usedIds.add(setup.slot2.team.id);
    if (setup.slot3?.team.id) usedIds.add(setup.slot3.team.id);

    const isTargetSanctioned =
      Boolean(targetPlayerId && sanction && sanction.playerId === targetPlayerId);

    const enabled = tournament.teamPool.filter((t) => t.enabled);
    const filtered = enabled.filter((t) => {
      if (usedIds.has(t.id)) return false;
      if (isTargetSanctioned && isTeamBannedBySanction(t, sanction)) return false;
      return true;
    });

    if (filtered.length > 0) return filtered;
    // Fallback if pool somehow ran dry: still respect sanction for target player
    const fallback = enabled.filter(
      (t) => !(isTargetSanctioned && isTeamBannedBySanction(t, sanction))
    );
    return fallback.length > 0 ? fallback : enabled;
  };

  const handleDrawSpinResult = (item: WheelItem) => {
    const s = activeSetup;
    if (s.step === 'draw_t1') {
      const team = tournament.teamPool.find((t) => t.id === item.id);
      if (!team) return;
      updateSetup({ ...s, tempTeam: team, step: 'draw_p1' });
    } else if (s.step === 'draw_p1') {
      if (!s.tempTeam) return;
      updateSetup({
        ...s,
        slot1: { playerId: item.id, team: s.tempTeam },
        tempTeam: undefined,
        step: 'draw_t2',
      });
    } else if (s.step === 'draw_t2') {
      const team = tournament.teamPool.find((t) => t.id === item.id);
      if (!team) return;
      updateSetup({ ...s, tempTeam: team, step: 'draw_p2' });
    } else if (s.step === 'draw_p2') {
      if (!s.tempTeam) return;
      updateSetup({
        ...s,
        slot2: { playerId: item.id, team: s.tempTeam },
        tempTeam: undefined,
        step: 'draw_t3',
      });
    } else if (s.step === 'draw_t3') {
      const team = tournament.teamPool.find((t) => t.id === item.id);
      if (!team || !s.slot1 || !s.slot2) return;
      const thirdPlayer = tournament.players.find(
        (p) => p.id !== s.slot1!.playerId && p.id !== s.slot2!.playerId
      );
      if (!thirdPlayer) return;
      updateSetup({
        ...s,
        slot3: { playerId: thirdPlayer.id, team },
        step: 'draw_match2_starter',
      });
    } else if (s.step === 'draw_match2_starter') {
      const completedSetup: LeagueRoundSetup = {
        ...s,
        match2StarterId: item.id,
        step: 'done',
      };
      const newMatches = buildLeagueRoundMatches(completedSetup);
      const existing = (tournament.leagueMatches ?? []).filter(
        (m) => m.round !== activeRoundNum
      );
      updateSetup(completedSetup, {
        leagueMatches: [...existing, ...newMatches],
        leaguePhase: activeRoundNum === 1 ? 'round1_play' : 'round2_play',
      });
    }
  };

  // --- PLAY PHASE LOGIC ---
  const roundMatches = useMemo(() => {
    return (tournament.leagueMatches ?? []).filter((m) => m.round === activeRoundNum);
  }, [tournament.leagueMatches, activeRoundNum]);

  const currentMatch = useMemo(() => {
    return roundMatches.find((m) => m.status !== 'completed') ?? null;
  }, [roundMatches]);

  const roundAllDone = roundMatches.length === 3 && roundMatches.every((m) => m.status === 'completed');

  const handleSaveMatchResult = (matchId: string, result: MatchResult) => {
    const updated = (tournament.leagueMatches ?? []).map((m) =>
      m.id === matchId
        ? { ...m, status: 'completed' as const, result, completedAt: new Date().toISOString() }
        : m
    );
    setEditingMatchId(null);
    onUpdate({
      ...tournament,
      leagueMatches: updated,
    });
  };

  const handleStartRound2 = () => {
    onUpdate({
      ...tournament,
      leaguePhase: 'round2_draw',
      round2Setup: { round: 2, step: 'draw_t1' },
    });
  };

  const handleFinishLeague = () => {
    if (standings.length === 3 && standings[0].tiedWithNext) {
      const tb: Match = {
        id: uid('lg-tb'),
        label: 'Partido Extra de Desempate (Por el Título de Liga)',
        stage: 'tiebreaker',
        homePlayerId: standings[0].playerId,
        awayPlayerId: standings[1].playerId,
        allowDraw: false,
        status: 'pending_teams',
      };
      onUpdate({
        ...tournament,
        leaguePhase: 'tiebreaker',
        leagueTiebreaker: tb,
      });
      return;
    }

    playChampionChord(soundEnabled);
    confetti({ particleCount: 130, spread: 85, origin: { y: 0.55 } });
    onUpdate({
      ...tournament,
      leaguePhase: 'completed',
      status: 'completed',
      completedAt: new Date().toISOString(),
      championId: standings[0]?.playerId,
      runnerUpId: standings[1]?.playerId,
      thirdPlaceId: standings[2]?.playerId,
    });
  };

  // --- TIEBREAKER ---
  const handleTbSpin = (side: 'home' | 'away', item: WheelItem) => {
    const tb = tournament.leagueTiebreaker;
    if (!tb) return;
    const team = tournament.teamPool.find((t) => t.id === item.id);
    if (!team) return;
    const next: Match = {
      ...tb,
      homeTeam: side === 'home' ? team : tb.homeTeam,
      awayTeam: side === 'away' ? team : tb.awayTeam,
    };
    if (next.homeTeam && next.awayTeam) next.status = 'ready';
    onUpdate({ ...tournament, leagueTiebreaker: next });
  };

  const handleSaveTb = (_id: string, result: MatchResult) => {
    const tb = tournament.leagueTiebreaker;
    if (!tb) return;
    const champId = result.winnerId === 'draw' ? tb.homePlayerId : result.winnerId;
    const ruId = champId === tb.homePlayerId ? tb.awayPlayerId : tb.homePlayerId;
    const thirdId = tournament.players.find((p) => p.id !== champId && p.id !== ruId)?.id;
    playChampionChord(soundEnabled);
    confetti({ particleCount: 130, spread: 85, origin: { y: 0.55 } });
    onUpdate({
      ...tournament,
      leagueTiebreaker: { ...tb, status: 'completed', result, completedAt: new Date().toISOString() },
      leaguePhase: 'completed',
      status: 'completed',
      completedAt: new Date().toISOString(),
      championId: champId,
      runnerUpId: ruId,
      thirdPlaceId: thirdId,
    });
  };

  // Step prompt description for draw phase
  const getDrawGuide = (s: LeagueRoundSetup) => {
    switch (s.step) {
      case 'draw_t1':
        return {
          title: `Paso 1/6 · Equipo #1 (Vuelta ${s.round})`,
          desc: 'Gira la ruleta de clubes para sacar el primer equipo de esta vuelta.',
          wheelType: 'club' as const,
          btnLabel: 'Girar Ruleta de Clubes (Equipo 1)',
        };
      case 'draw_p1':
        return {
          title: `Paso 2/6 · ¿A quién le toca ${s.tempTeam?.icon} ${s.tempTeam?.name}?`,
          desc: 'Gira la ruleta de nombres. Quien salga se queda con este club y jugará el Partido 1.',
          wheelType: 'name' as const,
          btnLabel: 'Sortear Jugador #1',
        };
      case 'draw_t2':
        return {
          title: `Paso 3/6 · Equipo #2 (Vuelta ${s.round})`,
          desc: 'Gira la ruleta de clubes para obtener el segundo equipo (rival del Partido 1).',
          wheelType: 'club' as const,
          btnLabel: 'Girar Ruleta de Clubes (Equipo 2)',
        };
      case 'draw_p2':
        return {
          title: `Paso 4/6 · ¿A quién le toca ${s.tempTeam?.icon} ${s.tempTeam?.name}?`,
          desc: 'Gira entre los 2 jugadores restantes. Quien salga enfrenta al Jugador #1 en el Partido 1.',
          wheelType: 'name' as const,
          btnLabel: 'Sortear Jugador #2',
        };
      case 'draw_t3': {
        const thirdP = tournament.players.find(
          (p) => p.id !== s.slot1?.playerId && p.id !== s.slot2?.playerId
        );
        return {
          title: `Paso 5/6 · Equipo #3 para ${thirdP?.name}`,
          desc: `Gira la ruleta de clubes para asignar el equipo de ${thirdP?.name}.`,
          wheelType: 'club' as const,
          btnLabel: `Girar Club para ${thirdP?.name}`,
        };
      }
      case 'draw_match2_starter':
        return {
          title: `Paso 6/6 · Sorteo del Partido 2`,
          desc: `Gira la ruleta entre ${getPlayer(s.slot1?.playerId)?.name} y ${
            getPlayer(s.slot2?.playerId)?.name
          } para saber quién enfrenta primero a ${getPlayer(s.slot3?.playerId)?.name} en el Partido 2.`,
          wheelType: 'match2' as const,
          btnLabel: 'Sortear Rival del Partido 2',
        };
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Stepper */}
      <div className="rounded-2xl bg-slate-900/85 border border-slate-800 p-4 sm:p-5 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-violet-500/20 text-violet-300 border border-violet-400/35">
                ⚽ Liga Habitual · Clubes (6 Partidos)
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
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-violet-200 border border-violet-500/30 flex items-center gap-1.5 cursor-pointer transition"
            >
              <Settings2 className="w-4 h-4 text-violet-400" />
              Editar Ruleta de Clubes
            </button>
            <button
              type="button"
              onClick={() => setShowRulesModal(true)}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1.5 cursor-pointer transition"
            >
              <BookOpen className="w-4 h-4 text-sky-400" />
              Cómo funciona
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {LEAGUE_STEPS.map((st, idx) => {
            const done = idx < currentStepIdx || phase === 'completed';
            const current = idx === currentStepIdx && phase !== 'completed';
            return (
              <div
                key={st.key}
                className={`px-2.5 py-2 rounded-xl border text-xs font-bold text-center transition ${
                  current
                    ? 'bg-violet-500/20 border-violet-400 text-violet-200'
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

        {/* Active 3rd-Place Sanction Banner */}
        {sanction && (
          <div className="mt-4 p-3.5 rounded-xl bg-rose-500/12 border border-rose-500/35 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <ShieldBan className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="text-xs text-rose-100">
                <strong className="text-rose-300">Sanción de 3.º lugar activa (solo este torneo):</strong>{' '}
                <strong>{sanction.playerName}</strong> (3.º en «{sanction.sourceTournamentName}») tiene
                vetados estos 5 clubes de su ruleta:
              </div>
            </div>
            <div className="flex flex-wrap gap-1">
              {sanction.bannedTeamNames.map((bName) => (
                <span
                  key={bName}
                  className="px-2 py-0.5 rounded bg-rose-950/80 border border-rose-500/35 text-[11px] font-bold text-rose-200 line-through"
                >
                  {bName}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ================= DRAW PHASE (ROUND 1 OR ROUND 2) ================= */}
      {(phase === 'round1_draw' || phase === 'round2_draw') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl bg-slate-900/90 border border-violet-500/35 p-5 sm:p-6 shadow-2xl">
            {(() => {
              const guide = getDrawGuide(activeSetup);
              if (!guide) return null;

              const thirdRemainingPlayer = tournament.players.find(
                (p) => p.id !== activeSetup.slot1?.playerId && p.id !== activeSetup.slot2?.playerId
              );

              const isTempTeamBannedForSanctioned = Boolean(
                sanction &&
                  activeSetup.tempTeam &&
                  isTeamBannedBySanction(activeSetup.tempTeam, sanction)
              );

              let wheelItems: WheelItem[] = [];
              let sanctionNotice: string | null = null;
              let autoAssignCandidate: { id: string; name: string } | null = null;

              if (guide.wheelType === 'club') {
                const targetPlayerId =
                  activeSetup.step === 'draw_t3' ? thirdRemainingPlayer?.id : undefined;
                if (targetPlayerId && sanction && targetPlayerId === sanction.playerId) {
                  sanctionNotice = `Sanción activa para ${sanction.playerName}: los 5 clubes vetados (PSG, Barça, Real Madrid, Man City y Bayern Múnich) fueron removidos de esta ruleta.`;
                }
                wheelItems = getAvailableClubsForSetup(activeSetup, targetPlayerId).map((t) => ({
                  id: t.id,
                  label: t.name,
                  icon: t.icon,
                  color: t.color,
                  weight: t.weight,
                }));
              } else if (guide.wheelType === 'name') {
                const alreadyAssigned = [activeSetup.slot1?.playerId, activeSetup.slot2?.playerId].filter(
                  Boolean
                );
                let eligiblePlayers = tournament.players.filter(
                  (p) => !alreadyAssigned.includes(p.id)
                );

                if (
                  isTempTeamBannedForSanctioned &&
                  sanction &&
                  eligiblePlayers.some((p) => p.id === sanction.playerId)
                ) {
                  eligiblePlayers = eligiblePlayers.filter((p) => p.id !== sanction.playerId);
                  sanctionNotice = `Sanción aplicada: ${sanction.playerName} tiene vetado a ${activeSetup.tempTeam?.icon} ${activeSetup.tempTeam?.name} en este torneo y queda excluido de este giro.`;
                }

                if (eligiblePlayers.length === 1) {
                  autoAssignCandidate = {
                    id: eligiblePlayers[0].id,
                    name: eligiblePlayers[0].name,
                  };
                }

                wheelItems = eligiblePlayers.map((p) => ({
                  id: p.id,
                  label: p.name,
                  icon: '🎮',
                  color: p.avatarColor,
                  weight: 1,
                }));
              } else {
                const candidates = [activeSetup.slot1?.playerId, activeSetup.slot2?.playerId].filter(
                  Boolean
                ) as string[];
                wheelItems = tournament.players
                  .filter((p) => candidates.includes(p.id))
                  .map((p) => ({
                    id: p.id,
                    label: p.name,
                    icon: '⚔️',
                    color: p.avatarColor,
                    weight: 1,
                  }));
              }

              return (
                <>
                  <div className="mb-4 p-3.5 rounded-xl bg-violet-500/15 border border-violet-400/30">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-violet-300 flex items-center gap-1.5">
                      <Shuffle className="w-3.5 h-3.5" />
                      {guide.title}
                    </div>
                    <p className="text-sm font-bold text-white mt-1">{guide.desc}</p>
                  </div>

                  {sanctionNotice && (
                    <div className="mb-4 p-3 rounded-xl bg-rose-500/15 border border-rose-400/40 text-xs text-rose-200 flex items-start gap-2">
                      <ShieldBan className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <span>{sanctionNotice}</span>
                    </div>
                  )}

                  {autoAssignCandidate && activeSetup.tempTeam ? (
                    <div className="p-6 rounded-2xl bg-slate-950/90 border border-amber-400/45 text-center space-y-4">
                      <div className="text-5xl">{activeSetup.tempTeam.icon}</div>
                      <div>
                        <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                          Asignación Automática por Sanción
                        </div>
                        <div className="font-display font-black text-2xl text-white mt-1">
                          {activeSetup.tempTeam.name} → {autoAssignCandidate.name}
                        </div>
                        <p className="text-xs text-slate-300 mt-1 max-w-md mx-auto">
                          Como {sanction?.playerName} no puede recibir este club, el único jugador
                          disponible para recibirlo es <strong>{autoAssignCandidate.name}</strong>.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleDrawSpinResult({
                            id: autoAssignCandidate!.id,
                            label: autoAssignCandidate!.name,
                            color: '#8b5cf6',
                            weight: 1,
                          })
                        }
                        className="px-6 py-3 rounded-xl font-display font-bold text-sm bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-lg hover:brightness-110 transition inline-flex items-center gap-2 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Confirmar {activeSetup.tempTeam.name} para {autoAssignCandidate.name}
                      </button>
                    </div>
                  ) : (
                    <RouletteWheel
                      items={wheelItems}
                      spinButtonLabel={guide.btnLabel}
                      soundEnabled={soundEnabled}
                      onResult={handleDrawSpinResult}
                    />
                  )}
                </>
              );
            })()}
          </div>

          {/* Right: Live Draft Board for this round */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-5 space-y-3">
              <h3 className="font-display font-bold text-white text-base">
                Equipos Sorteados · Vuelta {activeRoundNum}
              </h3>
              <div className="space-y-2.5">
                {[
                  { label: 'Jugador #1 (Juega Partido 1)', slot: activeSetup.slot1 },
                  { label: 'Jugador #2 (Rival Partido 1)', slot: activeSetup.slot2 },
                  { label: 'Jugador #3 (Espera Partido 2 y 3)', slot: activeSetup.slot3 },
                ].map((row, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-[11px] text-slate-400 font-semibold">{row.label}</div>
                      <div className="font-display font-bold text-white mt-0.5">
                        {row.slot ? getPlayer(row.slot.playerId)?.name : 'Por sortear...'}
                      </div>
                    </div>
                    {row.slot ? (
                      <span className="px-2.5 py-1 rounded-lg bg-violet-500/20 border border-violet-400/40 text-violet-200 text-xs font-bold">
                        {row.slot.team.icon} {row.slot.team.name}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-600">—</span>
                    )}
                  </div>
                ))}
              </div>
              {activeSetup.tempTeam && (
                <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/35 text-xs text-amber-200">
                  Equipo listo para asignar:{' '}
                  <strong>
                    {activeSetup.tempTeam.icon} {activeSetup.tempTeam.name}
                  </strong>
                </div>
              )}
            </div>

            {activeRoundNum === 2 && (
              <StandingsTable rows={standings} mode="regular_league" title="Tabla tras Vuelta 1" />
            )}

            {/* Clubs already drawn and locked for the whole tournament */}
            {usedClubIdsAcrossTournament.length > 0 && (
              <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                    <Ban className="w-3.5 h-3.5 text-rose-400" />
                    Clubes ya salidos (bloqueados todo el torneo):
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {usedClubIdsAcrossTournament.length} usados
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {usedClubIdsAcrossTournament.map((id) => {
                    const t = tournament.teamPool.find((x) => x.id === id);
                    if (!t) return null;
                    return (
                      <span
                        key={id}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-400 line-through"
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
        </div>
      )}

      {/* ================= PLAY PHASE (ROUND 1 OR ROUND 2) ================= */}
      {(phase === 'round1_play' || phase === 'round2_play') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-5">
            {currentMatch ? (
              <div className="rounded-2xl bg-slate-900/90 border border-violet-500/35 p-5 sm:p-6 shadow-2xl space-y-5">
                <div className="p-3.5 rounded-xl bg-violet-500/15 border border-violet-400/30">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-violet-300">
                    Partido en Curso · {currentMatch.label}
                  </div>
                  <p className="text-sm sm:text-base font-bold text-white mt-1">
                    Jueguen en FIFA con estos clubes y registren el resultado final (se permiten empates:
                    3 pts victoria, 1 pt empate).
                  </p>
                </div>

                <ScoreRecorder
                  key={currentMatch.id}
                  match={currentMatch}
                  players={tournament.players}
                  onSaveResult={handleSaveMatchResult}
                  submitLabel="Guardar Resultado y Siguiente"
                />
              </div>
            ) : (
              roundAllDone && (
                <div className="rounded-2xl bg-gradient-to-br from-violet-500/15 via-slate-900 to-emerald-500/15 border border-emerald-400/40 p-6 text-center space-y-4">
                  <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
                  <h3 className="font-display font-black text-2xl text-white">
                    {activeRoundNum === 1
                      ? '¡Vuelta 1 Completada (3/3 partidos)!'
                      : '¡Los 6 Partidos de la Liga Completados!'}
                  </h3>
                  <p className="text-sm text-slate-300 max-w-md mx-auto">
                    {activeRoundNum === 1
                      ? 'Ahora repetimos el sorteo de clubes y enfrentamientos para la Vuelta 2. Los puntos se acumulan y los marcadores no se arrastran.'
                      : standings[0]?.tiedWithNext
                      ? `Hay un empate exacto en el 1.º puesto entre ${standings[0].playerName} y ${standings[1].playerName}. ¡Se jugará partido extra de desempate!`
                      : `¡${standings[0]?.playerName} lideró la tabla con ${standings[0]?.points} puntos! Presiona el botón para coronar al campeón y guardar en el historial.`}
                  </p>
                  <button
                    type="button"
                    onClick={activeRoundNum === 1 ? handleStartRound2 : handleFinishLeague}
                    className="px-7 py-3.5 rounded-xl font-display font-bold text-base bg-gradient-to-r from-violet-400 to-fuchsia-500 text-slate-950 shadow-lg hover:brightness-110 transition inline-flex items-center gap-2 cursor-pointer"
                  >
                    {activeRoundNum === 1
                      ? 'Ir al Sorteo de la Vuelta 2'
                      : standings[0]?.tiedWithNext
                      ? 'Jugar Partido de Desempate'
                      : 'Coronar al Campeón de Liga'}
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </div>
              )
            )}
          </div>

          {/* Right: Standings + Round matches */}
          <div className="lg:col-span-5 space-y-5">
            <StandingsTable rows={standings} mode="regular_league" title="Tabla de la Liga" />

            <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-2.5">
              <h4 className="font-display font-bold text-sm text-white">
                Encuentros de la Vuelta {activeRoundNum}
              </h4>
              {roundMatches.map((m) => (
                <div
                  key={m.id}
                  className={`p-3 rounded-xl border ${
                    currentMatch?.id === m.id
                      ? 'bg-violet-500/10 border-violet-400/50'
                      : 'bg-slate-950/70 border-slate-800'
                  }`}
                >
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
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
                      <span className="block text-[11px] text-slate-400">
                        {m.homeTeam?.icon} {m.homeTeam?.name}
                      </span>
                    </div>
                    <div className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 font-display font-black text-amber-300 min-w-[54px] text-center">
                      {m.result ? `${m.result.homeGoals} - ${m.result.awayGoals}` : 'vs'}
                    </div>
                    <div className="flex-1 text-left">
                      <span className="font-bold text-white">
                        {getPlayer(m.awayPlayerId)?.name}
                      </span>
                      <span className="block text-[11px] text-slate-400">
                        {m.awayTeam?.icon} {m.awayTeam?.name}
                      </span>
                    </div>
                  </div>
                  {editingMatchId === m.id && (
                    <div className="mt-3 pt-3 border-t border-slate-800">
                      <ScoreRecorder
                        match={m}
                        players={tournament.players}
                        onSaveResult={handleSaveMatchResult}
                        submitLabel="Actualizar Resultado"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================= TIEBREAKER ================= */}
      {phase === 'tiebreaker' && tournament.leagueTiebreaker && (
        <div className="max-w-3xl mx-auto rounded-2xl bg-slate-900/90 border border-rose-500/40 p-6 space-y-5 shadow-2xl">
          <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-400/35 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-display font-bold text-white">
                Partido de Desempate por el Título
              </h3>
              <p className="text-xs text-rose-200 mt-0.5">
                Empate exacto en puntos, diferencia de goles, goles a favor y duelos directos. Se sortean
                clubes al azar y se define sin empate (penales si igualan).
              </p>
            </div>
          </div>

          {!tournament.leagueTiebreaker.homeTeam ? (
            <RouletteWheel
              items={getAvailableClubsForSetup(
                { round: 2, step: 'done' },
                tournament.leagueTiebreaker.homePlayerId
              ).map((t) => ({ id: t.id, label: t.name, icon: t.icon, color: t.color, weight: t.weight }))}
              title={`Club para ${getPlayer(tournament.leagueTiebreaker.homePlayerId)?.name}`}
              soundEnabled={soundEnabled}
              onResult={(item) => handleTbSpin('home', item)}
            />
          ) : !tournament.leagueTiebreaker.awayTeam ? (
            <RouletteWheel
              items={getAvailableClubsForSetup(
                { round: 2, step: 'done' },
                tournament.leagueTiebreaker.awayPlayerId
              )
                .filter((t) => t.id !== tournament.leagueTiebreaker?.homeTeam?.id)
                .map((t) => ({ id: t.id, label: t.name, icon: t.icon, color: t.color, weight: t.weight }))}
              title={`Club para ${getPlayer(tournament.leagueTiebreaker.awayPlayerId)?.name}`}
              soundEnabled={soundEnabled}
              onResult={(item) => handleTbSpin('away', item)}
            />
          ) : (
            <ScoreRecorder
              match={tournament.leagueTiebreaker}
              players={tournament.players}
              onSaveResult={handleSaveTb}
              submitLabel="Coronar al Campeón"
            />
          )}
        </div>
      )}

      {/* ================= COMPLETED ================= */}
      {phase === 'completed' && (
        <div className="space-y-6">
          <div className="rounded-3xl bg-gradient-to-br from-violet-500/20 via-slate-900 to-amber-500/15 border-2 border-violet-400/60 p-8 text-center space-y-4 shadow-2xl">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-gradient-to-br from-violet-400 to-amber-400 flex items-center justify-center shadow-xl">
              <Trophy className="w-11 h-11 text-slate-950" />
            </div>
            <div className="text-xs font-extrabold uppercase tracking-[0.25em] text-violet-300">
              Campeón de la Liga Habitual FIFA
            </div>
            <h2 className="font-display font-black text-4xl sm:text-5xl text-white">
              {getPlayer(tournament.championId)?.name}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl mx-auto pt-3">
              <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-400/40">
                <div className="text-xs text-amber-300 font-bold">🥇 1.º Campeón</div>
                <div className="font-display font-black text-xl text-white mt-1">
                  {getPlayer(tournament.championId)?.name}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-800/70 border border-slate-700">
                <div className="text-xs text-slate-300 font-bold">🥈 2.º Lugar</div>
                <div className="font-display font-black text-xl text-white mt-1">
                  {getPlayer(tournament.runnerUpId)?.name}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
                <div className="text-xs text-slate-400 font-bold">🥉 3.º Lugar</div>
                <div className="font-display font-black text-xl text-white mt-1">
                  {getPlayer(tournament.thirdPlaceId)?.name}
                </div>
              </div>
            </div>

            {tournament.sanctionRuleEnabled && tournament.thirdPlaceId && (
              <div className="max-w-2xl mx-auto mt-4 p-4 rounded-2xl bg-rose-500/15 border border-rose-400/40 text-left flex items-start gap-3">
                <ShieldBan className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm text-rose-100">
                  <strong className="text-rose-300 block mb-0.5">
                    Sanción para la próxima Liga Habitual:
                  </strong>
                  <strong>{getPlayer(tournament.thirdPlaceId)?.name}</strong> quedó en 3.º puesto. En
                  la próxima Liga Habitual que creen (y solo en esa), se le quitarán de su ruleta:{' '}
                  <strong>PSG, FC Barcelona, Real Madrid, Manchester City y Bayern Múnich</strong>.
                </div>
              </div>
            )}
          </div>

          <StandingsTable rows={standings} mode="regular_league" title="Tabla Final (6 Partidos)" />
        </div>
      )}

      {/* ================= MODAL: LIVE CLUB POOL EDITOR ================= */}
      {showPoolModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-3xl rounded-2xl bg-slate-900 border border-slate-700 p-5 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-bold text-lg text-white">
                Editar Ruleta de Clubes en Vivo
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
              usedTeamIds={usedClubIdsAcrossTournament}
              mode="regular_league"
              onChange={(updatedPool) => onUpdate({ ...tournament, teamPool: updatedPool })}
              onResetDefault={() =>
                onUpdate({
                  ...tournament,
                  teamPool: DEFAULT_CLUB_TEAMS.map((t) => ({ ...t })),
                })
              }
            />
          </div>
        </div>
      )}

      {/* ================= MODAL: RULES ================= */}
      {showRulesModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-2xl bg-slate-900 border border-slate-700 p-6 shadow-2xl space-y-3 text-sm text-slate-300">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-black text-xl text-white">
                Reglas de la Liga Habitual (6 Partidos)
              </h3>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p>
              • Se juegan <strong>2 vueltas</strong> de 3 partidos cada una (6 partidos en total).
            </p>
            <p>
              • En cada vuelta: se sortea Club 1 + Jugador 1, luego Club 2 + Jugador 2 (juegan Partido 1),
              luego Club 3 para el Jugador 3, y finalmente una ruleta de nombres define quién del Partido 1
              juega contra el Jugador 3 en el Partido 2.
            </p>
            <p>
              • <strong>Club que sale, club que se quita:</strong> Una vez que un equipo sale en la
              Vuelta 1 o Vuelta 2, queda eliminado de la ruleta por el resto del torneo completo (6
              partidos).
            </p>
            <p>
              • <strong>Sanción al 3.º lugar (solo próximo torneo):</strong> Quien termine en 3.º lugar
              en una nueva Liga Habitual tendrá eliminados de su ruleta en el siguiente torneo a{' '}
              <strong>PSG, FC Barcelona, Real Madrid, Manchester City y Bayern Múnich</strong> (en el
              sorteo Club → Nombre, queda excluido si sale alguno de esos 5 clubes, y si sortea de
              último se remueven de su ruleta).
            </p>
            <p>
              • <strong>Victoria = 3 pts, Empate = 1 pt</strong>. Se permite empatar y los marcadores son
              definitivos (no se conservan entre vueltas).
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
