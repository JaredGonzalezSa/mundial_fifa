import {
  KnockoutSeries,
  LeagueRoundSetup,
  Match,
  MatchResult,
  Player,
  StandingRow,
  TeamEntry,
  ThirdPlaceSanction,
  Tournament,
  WorldCupConfig,
} from '../types';
import { DEFAULT_WC_CONFIG } from '../data/defaultPools';

export function uid(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function cloneTeams(teams: TeamEntry[]): TeamEntry[] {
  return teams.map((t) => ({ ...t }));
}

export function createWorldCupTournament(
  name: string,
  players: Player[],
  teamPool: TeamEntry[],
  config: WorldCupConfig = DEFAULT_WC_CONFIG
): Tournament {
  return {
    id: uid('wc'),
    name: name.trim() || 'Mundial FIFA',
    mode: 'world_cup',
    createdAt: new Date().toISOString(),
    status: 'in_progress',
    players: players.map((p) => ({ ...p })),
    teamPool: cloneTeams(teamPool),
    wcConfig: { ...config },
    letterAssignment: {},
    wcPhase: 'setup_letters',
    usedTeamIdsDay1: [],
    usedTeamIdsDay2: [],
    usedTeamIdsDay3: [],
    groupMatches: [],
  };
}

export const DEFAULT_SANCTION_CLUB_IDS = [
  'club-psg',
  'club-barcelona',
  'club-real-madrid',
  'club-man-city',
  'club-bayern',
] as const;

function normalizeClubName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function isBigFiveSanctionClub(team: TeamEntry): boolean {
  if ((DEFAULT_SANCTION_CLUB_IDS as readonly string[]).includes(team.id)) {
    return true;
  }
  const n = normalizeClubName(team.name);
  return (
    n.includes('paris saint-germain') ||
    n === 'psg' ||
    n.includes('(psg)') ||
    n.includes('barcelona') ||
    n.includes('barca') ||
    n.includes('real madrid') ||
    n.includes('manchester city') ||
    n === 'city' ||
    n.includes('bayern')
  );
}

export function isTeamBannedBySanction(
  team: TeamEntry,
  sanction?: ThirdPlaceSanction
): boolean {
  if (!sanction) return false;
  if (sanction.bannedTeamIds.includes(team.id)) return true;
  const n = normalizeClubName(team.name);
  return sanction.bannedTeamNames.some((bName) => normalizeClubName(bName) === n);
}

export function resolveSanctionedClubsFromPool(clubPool: TeamEntry[]): TeamEntry[] {
  return clubPool.filter((t) => isBigFiveSanctionClub(t));
}

/**
 * Checks whether the NEXT new Regular League tournament should apply
 * the 3rd-place sanction (removing PSG, FC Barcelona, Real Madrid, Man City, Bayern Munich).
 *
 * Rules:
 * - Only applies starting from tournaments created WITH sanctionRuleEnabled === true
 *   (ignores all older historical tournaments).
 * - Only applies ONCE (for the very next tournament after the completed one).
 */
export function computePendingThirdPlaceSanction(
  existingTournaments: Tournament[],
  newPlayers: Player[],
  clubPool: TeamEntry[]
): ThirdPlaceSanction | undefined {
  const completedLeagues = existingTournaments
    .filter((t) => t.mode === 'regular_league' && t.status === 'completed')
    .sort((a, b) => {
      const timeA = new Date(a.completedAt ?? a.createdAt).getTime();
      const timeB = new Date(b.completedAt ?? b.createdAt).getTime();
      return timeB - timeA;
    });

  const latest = completedLeagues[0];
  if (!latest || !latest.sanctionRuleEnabled || !latest.thirdPlaceId) {
    return undefined;
  }

  // Ensure this sanction has NOT already been served in another tournament
  const alreadyServed = existingTournaments.some(
    (t) =>
      t.mode === 'regular_league' &&
      t.thirdPlaceSanction?.sourceTournamentId === latest.id
  );
  if (alreadyServed) {
    return undefined;
  }

  const prevThirdPlayer = latest.players.find((p) => p.id === latest.thirdPlaceId);
  if (!prevThirdPlayer) return undefined;

  // Match to current players (by ID first, then normalized name)
  const matchedPlayer =
    newPlayers.find((p) => p.id === prevThirdPlayer.id) ??
    newPlayers.find(
      (p) => normalizeClubName(p.name) === normalizeClubName(prevThirdPlayer.name)
    );
  if (!matchedPlayer) return undefined;

  const bannedClubs = resolveSanctionedClubsFromPool(clubPool);
  const bannedTeamIds =
    bannedClubs.length > 0
      ? bannedClubs.map((c) => c.id)
      : [...DEFAULT_SANCTION_CLUB_IDS];
  const bannedTeamNames =
    bannedClubs.length > 0
      ? bannedClubs.map((c) => c.name)
      : [
          'Paris Saint-Germain (PSG)',
          'FC Barcelona',
          'Real Madrid',
          'Manchester City',
          'Bayern Múnich',
        ];

  return {
    playerId: matchedPlayer.id,
    playerName: matchedPlayer.name,
    bannedTeamIds,
    bannedTeamNames,
    sourceTournamentId: latest.id,
    sourceTournamentName: latest.name,
  };
}

export function createRegularLeagueTournament(
  name: string,
  players: Player[],
  teamPool: TeamEntry[],
  options?: {
    sanctionRuleEnabled?: boolean;
    thirdPlaceSanction?: ThirdPlaceSanction;
  }
): Tournament {
  return {
    id: uid('lg'),
    name: name.trim() || 'Liga Habitual FIFA',
    mode: 'regular_league',
    createdAt: new Date().toISOString(),
    status: 'in_progress',
    players: players.map((p) => ({ ...p })),
    teamPool: cloneTeams(teamPool),
    leaguePhase: 'round1_draw',
    round1Setup: { round: 1, step: 'draw_t1' },
    round2Setup: { round: 2, step: 'draw_t1' },
    leagueMatches: [],
    sanctionRuleEnabled: options?.sanctionRuleEnabled ?? true,
    thirdPlaceSanction: options?.thirdPlaceSanction,
  };
}

/**
 * Generates the 12 World Cup Group Stage matches (4 rounds x 3 matches)
 * Rotation: A vs B, B vs C, C vs A (alternating Home/Away each round)
 * Day 1: Rounds 1 & 2 (6 matches)
 * Day 2: Rounds 3 & 4 (6 matches)
 */
export function generateWorldCupGroupMatches(A: string, B: string, C: string): Match[] {
  const schedule: Array<{
    day: 1 | 2;
    round: number;
    pairs: Array<[string, string]>;
  }> = [
    { day: 1, round: 1, pairs: [[A, B], [B, C], [C, A]] },
    { day: 1, round: 2, pairs: [[B, A], [C, B], [A, C]] },
    { day: 2, round: 3, pairs: [[A, B], [B, C], [C, A]] },
    { day: 2, round: 4, pairs: [[B, A], [C, B], [A, C]] },
  ];

  const matches: Match[] = [];
  let globalIdx = 1;
  for (const r of schedule) {
    r.pairs.forEach(([homeId, awayId], idx) => {
      matches.push({
        id: uid(`g-${r.round}-${idx + 1}`),
        label: `Día ${r.day} · Vuelta ${r.round} · Partido ${idx + 1} (#${globalIdx})`,
        stage: 'group',
        day: r.day,
        round: r.round,
        homePlayerId: homeId,
        awayPlayerId: awayId,
        allowDraw: true,
        status: 'pending_teams',
      });
      globalIdx++;
    });
  }
  return matches;
}

/**
 * Computes standings with strict tiebreaker order:
 * 1. Total points (3 win, 1 draw, 0 loss)
 * 2. Goal difference (DG)
 * 3. Goals for (GF)
 * 4. Head-to-head points between tied players
 */
export function computeStandings(players: Player[], matches: Match[]): StandingRow[] {
  const map = new Map<string, StandingRow>();
  for (const p of players) {
    map.set(p.id, {
      playerId: p.id,
      playerName: p.name,
      avatarColor: p.avatarColor,
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDiff: 0,
      points: 0,
      h2hPoints: 0,
    });
  }

  const completed = matches.filter((m) => m.status === 'completed' && m.result);

  for (const m of completed) {
    const res = m.result!;
    const home = map.get(m.homePlayerId);
    const away = map.get(m.awayPlayerId);
    if (!home || !away) continue;

    home.played++;
    away.played++;
    home.goalsFor += res.homeGoals;
    home.goalsAgainst += res.awayGoals;
    away.goalsFor += res.awayGoals;
    away.goalsAgainst += res.homeGoals;

    if (res.homeGoals > res.awayGoals) {
      home.wins++;
      home.points += 3;
      away.losses++;
    } else if (res.awayGoals > res.homeGoals) {
      away.wins++;
      away.points += 3;
      home.losses++;
    } else {
      home.draws++;
      away.draws++;
      home.points += 1;
      away.points += 1;
    }
  }

  for (const row of map.values()) {
    row.goalDiff = row.goalsFor - row.goalsAgainst;
  }

  const rows = Array.from(map.values());

  // Compute H2H points among any subset of players sharing the same (points, goalDiff, goalsFor)
  const getH2HPoints = (targetId: string, tiedIds: string[]): number => {
    let pts = 0;
    for (const m of completed) {
      if (!tiedIds.includes(m.homePlayerId) || !tiedIds.includes(m.awayPlayerId)) continue;
      const res = m.result!;
      if (m.homePlayerId === targetId) {
        if (res.homeGoals > res.awayGoals) pts += 3;
        else if (res.homeGoals === res.awayGoals) pts += 1;
      } else if (m.awayPlayerId === targetId) {
        if (res.awayGoals > res.homeGoals) pts += 3;
        else if (res.homeGoals === res.awayGoals) pts += 1;
      }
    }
    return pts;
  };

  // Group by primary criteria (points, goalDiff, goalsFor)
  const keyOf = (r: StandingRow) => `${r.points}|${r.goalDiff}|${r.goalsFor}`;
  const groups = new Map<string, StandingRow[]>();
  for (const r of rows) {
    const k = keyOf(r);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(r);
  }

  for (const group of groups.values()) {
    if (group.length > 1) {
      const ids = group.map((g) => g.playerId);
      for (const r of group) {
        r.h2hPoints = getH2HPoints(r.playerId, ids);
      }
    }
  }

  rows.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    const h2hA = a.h2hPoints ?? 0;
    const h2hB = b.h2hPoints ?? 0;
    if (h2hB !== h2hA) return h2hB - h2hA;
    return a.playerName.localeCompare(b.playerName);
  });

  // Mark exact ties
  for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[i];
    const b = rows[i + 1];
    if (
      a.points === b.points &&
      a.goalDiff === b.goalDiff &&
      a.goalsFor === b.goalsFor &&
      (a.h2hPoints ?? 0) === (b.h2hPoints ?? 0)
    ) {
      a.tiedWithNext = true;
    }
  }

  return rows;
}

export function createKnockoutSeries(
  stage: 'semifinal' | 'final',
  player1Id: string,
  player2Id: string,
  p1Bans: number,
  p2Bans: number
): KnockoutSeries {
  const prefix = stage === 'semifinal' ? 'Semifinal' : 'Gran Final';
  const matches: Match[] = [
    {
      id: uid(`${stage}-1`),
      label: `${prefix} · Juego 1`,
      stage,
      day: 3,
      round: 1,
      homePlayerId: player1Id,
      awayPlayerId: player2Id,
      allowDraw: false,
      status: 'pending_teams',
    },
    {
      id: uid(`${stage}-2`),
      label: `${prefix} · Juego 2`,
      stage,
      day: 3,
      round: 2,
      homePlayerId: player2Id,
      awayPlayerId: player1Id,
      allowDraw: false,
      status: 'pending_teams',
    },
    {
      id: uid(`${stage}-3`),
      label: `${prefix} · Juego 3 (Decisivo)`,
      stage,
      day: 3,
      round: 3,
      homePlayerId: player1Id,
      awayPlayerId: player2Id,
      allowDraw: false,
      status: 'pending_teams',
    },
  ];

  return {
    stage,
    bestOf: 3,
    player1Id,
    player2Id,
    matches,
    player1BansTotal: p1Bans,
    player2BansTotal: p2Bans,
    player1BansRemaining: p1Bans,
    player2BansRemaining: p2Bans,
    player1BannedTeamIds: [],
    player2BannedTeamIds: [],
    preBanConfirmed: false,
  };
}

export function getSeriesScore(series: KnockoutSeries): {
  p1Wins: number;
  p2Wins: number;
  winnerId?: string;
} {
  let p1Wins = 0;
  let p2Wins = 0;
  for (const m of series.matches) {
    if (m.status === 'completed' && m.result) {
      if (m.result.winnerId === series.player1Id) p1Wins++;
      else if (m.result.winnerId === series.player2Id) p2Wins++;
    }
  }
  const winnerId = p1Wins >= 2 ? series.player1Id : p2Wins >= 2 ? series.player2Id : undefined;
  return { p1Wins, p2Wins, winnerId };
}

/**
 * Generates the 3 matches of a Regular League round after the guided draw completes.
 */
export function buildLeagueRoundMatches(setup: LeagueRoundSetup): Match[] {
  if (!setup.slot1 || !setup.slot2 || !setup.slot3 || !setup.match2StarterId) return [];
  const p1 = setup.slot1;
  const p2 = setup.slot2;
  const p3 = setup.slot3;

  const match2Home = setup.match2StarterId === p1.playerId ? p1 : p2;
  const match3Home = setup.match2StarterId === p1.playerId ? p2 : p1;

  return [
    {
      id: uid(`lg-r${setup.round}-m1`),
      label: `Vuelta ${setup.round} · Partido 1`,
      stage: 'league',
      round: setup.round,
      homePlayerId: p1.playerId,
      awayPlayerId: p2.playerId,
      homeTeam: p1.team,
      awayTeam: p2.team,
      allowDraw: true,
      status: 'ready',
    },
    {
      id: uid(`lg-r${setup.round}-m2`),
      label: `Vuelta ${setup.round} · Partido 2`,
      stage: 'league',
      round: setup.round,
      homePlayerId: match2Home.playerId,
      awayPlayerId: p3.playerId,
      homeTeam: match2Home.team,
      awayTeam: p3.team,
      allowDraw: true,
      status: 'ready',
    },
    {
      id: uid(`lg-r${setup.round}-m3`),
      label: `Vuelta ${setup.round} · Partido 3`,
      stage: 'league',
      round: setup.round,
      homePlayerId: match3Home.playerId,
      awayPlayerId: p3.playerId,
      homeTeam: match3Home.team,
      awayTeam: p3.team,
      allowDraw: true,
      status: 'ready',
    },
  ];
}

export function buildMatchResult(
  homePlayerId: string,
  awayPlayerId: string,
  homeGoals: number,
  awayGoals: number,
  allowDraw: boolean,
  homePenalties?: number,
  awayPenalties?: number
): MatchResult {
  if (homeGoals > awayGoals) {
    return { homeGoals, awayGoals, winnerId: homePlayerId };
  }
  if (awayGoals > homeGoals) {
    return { homeGoals, awayGoals, winnerId: awayPlayerId };
  }
  if (allowDraw) {
    return { homeGoals, awayGoals, winnerId: 'draw' };
  }
  const hp = homePenalties ?? 0;
  const ap = awayPenalties ?? 0;
  return {
    homeGoals,
    awayGoals,
    wentToPenalties: true,
    homePenalties: hp,
    awayPenalties: ap,
    winnerId: hp >= ap ? homePlayerId : awayPlayerId,
  };
}

export function getAllMatchesFromTournament(t: Tournament): Match[] {
  const list: Match[] = [];
  if (t.groupMatches) list.push(...t.groupMatches);
  if (t.tiebreakerMatch) list.push(t.tiebreakerMatch);
  if (t.semifinal) list.push(...t.semifinal.matches);
  if (t.final) list.push(...t.final.matches);
  if (t.leagueMatches) list.push(...t.leagueMatches);
  if (t.leagueTiebreaker) list.push(t.leagueTiebreaker);
  return list;
}

export interface CareerPlayerStats {
  name: string;
  avatarColor: string;
  worldCupTitles: number;
  leagueTitles: number;
  runnerUps: number;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  winRate: number;
  points: number;
}

export interface HeadToHeadRecord {
  playerA: string;
  playerB: string;
  played: number;
  winsA: number;
  winsB: number;
  draws: number;
  goalsA: number;
  goalsB: number;
}

export function computeHistoricalStats(tournaments: Tournament[]): {
  careers: CareerPlayerStats[];
  h2h: HeadToHeadRecord[];
  totalMatches: number;
  totalGoals: number;
} {
  const careerMap = new Map<string, CareerPlayerStats>();

  const ensure = (name: string, color: string) => {
    const key = name.trim().toLowerCase();
    if (!careerMap.has(key)) {
      careerMap.set(key, {
        name: name.trim(),
        avatarColor: color,
        worldCupTitles: 0,
        leagueTitles: 0,
        runnerUps: 0,
        played: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        goalDiff: 0,
        winRate: 0,
        points: 0,
      });
    }
    return careerMap.get(key)!;
  };

  const h2hMap = new Map<string, HeadToHeadRecord>();
  let totalMatches = 0;
  let totalGoals = 0;

  for (const t of tournaments) {
    const idToPlayer = new Map<string, Player>();
    for (const p of t.players) {
      idToPlayer.set(p.id, p);
      ensure(p.name, p.avatarColor);
    }

    if (t.status === 'completed' && t.championId) {
      const champ = idToPlayer.get(t.championId);
      if (champ) {
        const stat = ensure(champ.name, champ.avatarColor);
        if (t.mode === 'world_cup') stat.worldCupTitles++;
        else stat.leagueTitles++;
      }
      if (t.runnerUpId) {
        const ru = idToPlayer.get(t.runnerUpId);
        if (ru) ensure(ru.name, ru.avatarColor).runnerUps++;
      }
    }

    const matches = getAllMatchesFromTournament(t).filter((m) => m.status === 'completed' && m.result);
    for (const m of matches) {
      const homeP = idToPlayer.get(m.homePlayerId);
      const awayP = idToPlayer.get(m.awayPlayerId);
      if (!homeP || !awayP || !m.result) continue;

      totalMatches++;
      totalGoals += m.result.homeGoals + m.result.awayGoals;

      const sH = ensure(homeP.name, homeP.avatarColor);
      const sA = ensure(awayP.name, awayP.avatarColor);

      sH.played++;
      sA.played++;
      sH.goalsFor += m.result.homeGoals;
      sH.goalsAgainst += m.result.awayGoals;
      sA.goalsFor += m.result.awayGoals;
      sA.goalsAgainst += m.result.homeGoals;

      if (m.result.winnerId === homeP.id) {
        sH.wins++;
        sH.points += 3;
        sA.losses++;
      } else if (m.result.winnerId === awayP.id) {
        sA.wins++;
        sA.points += 3;
        sH.losses++;
      } else {
        sH.draws++;
        sA.draws++;
        sH.points += 1;
        sA.points += 1;
      }

      // H2H
      const pair = [homeP.name.trim(), awayP.name.trim()].sort((a, b) => a.localeCompare(b));
      const hKey = `${pair[0].toLowerCase()}|${pair[1].toLowerCase()}`;
      if (!h2hMap.has(hKey)) {
        h2hMap.set(hKey, {
          playerA: pair[0],
          playerB: pair[1],
          played: 0,
          winsA: 0,
          winsB: 0,
          draws: 0,
          goalsA: 0,
          goalsB: 0,
        });
      }
      const rec = h2hMap.get(hKey)!;
      rec.played++;
      const homeIsA = homeP.name.trim().toLowerCase() === rec.playerA.toLowerCase();
      if (homeIsA) {
        rec.goalsA += m.result.homeGoals;
        rec.goalsB += m.result.awayGoals;
      } else {
        rec.goalsA += m.result.awayGoals;
        rec.goalsB += m.result.homeGoals;
      }
      if (m.result.winnerId === 'draw') {
        rec.draws++;
      } else if (
        (m.result.winnerId === homeP.id && homeIsA) ||
        (m.result.winnerId === awayP.id && !homeIsA)
      ) {
        rec.winsA++;
      } else {
        rec.winsB++;
      }
    }
  }

  const careers = Array.from(careerMap.values()).map((c) => ({
    ...c,
    goalDiff: c.goalsFor - c.goalsAgainst,
    winRate: c.played > 0 ? Math.round((c.wins / c.played) * 100) : 0,
  }));

  careers.sort((a, b) => {
    if (b.worldCupTitles !== a.worldCupTitles) return b.worldCupTitles - a.worldCupTitles;
    if (b.leagueTitles !== a.leagueTitles) return b.leagueTitles - a.leagueTitles;
    if (b.points !== a.points) return b.points - a.points;
    return b.goalDiff - a.goalDiff;
  });

  return {
    careers,
    h2h: Array.from(h2hMap.values()),
    totalMatches,
    totalGoals,
  };
}
