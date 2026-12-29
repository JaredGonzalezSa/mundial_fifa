export type TeamTier = 'elite' | 'fuerte' | 'medio' | 'reto' | 'club';

export interface TeamEntry {
  id: string;
  name: string;
  icon: string;
  tier: TeamTier;
  weight: number; // Number of slices in the roulette
  color: string;
  enabled: boolean;
}

export interface Player {
  id: string;
  name: string;
  avatarColor: string;
}

export interface MatchResult {
  homeGoals: number;
  awayGoals: number;
  wentToPenalties?: boolean;
  homePenalties?: number;
  awayPenalties?: number;
  winnerId: string | 'draw';
}

export type MatchStage = 'group' | 'tiebreaker' | 'semifinal' | 'final' | 'league';

export interface Match {
  id: string;
  label: string;
  stage: MatchStage;
  day?: 1 | 2 | 3;
  round?: number;
  homePlayerId: string;
  awayPlayerId: string;
  homeTeam?: TeamEntry;
  awayTeam?: TeamEntry;
  allowDraw: boolean;
  status: 'pending_teams' | 'ready' | 'completed';
  result?: MatchResult;
  completedAt?: string;
}

export interface KnockoutSeries {
  stage: 'semifinal' | 'final';
  bestOf: 3;
  player1Id: string; // Semi: 2nd place | Final: 1st place (League Winner)
  player2Id: string; // Semi: 3rd place | Final: Semi Winner
  matches: Match[];
  winnerId?: string;
  player1BansTotal: number;
  player2BansTotal: number;
  player1BansRemaining: number;
  player2BansRemaining: number;
  player1BannedTeamIds: string[];
  player2BannedTeamIds: string[];
  preBanConfirmed: boolean;
}

export type LeagueDrawStep =
  | 'draw_t1'
  | 'draw_p1'
  | 'draw_t2'
  | 'draw_p2'
  | 'draw_t3'
  | 'draw_match2_starter'
  | 'done';

export interface LeagueRoundSetup {
  round: 1 | 2;
  step: LeagueDrawStep;
  tempTeam?: TeamEntry;
  slot1?: { playerId: string; team: TeamEntry };
  slot2?: { playerId: string; team: TeamEntry };
  slot3?: { playerId: string; team: TeamEntry };
  match2StarterId?: string; // Drawn from slot1/slot2 to play vs slot3 in Match 2
}

export interface WorldCupConfig {
  fifaMatchMinutes: number;
  gameSpeed: string;
  weather: string;
  tacticalPausesAllowed: boolean;
  day3EliteOnly: boolean;
  semiVetoesPerPlayer: number;
  finalFirstPlaceBans: number;
  finalSecondPlaceBans: number;
  removeDrawnTeamPerDay: boolean;
  customNotes: string;
}

export type WorldCupPhase =
  | 'setup_letters'
  | 'day1'
  | 'day2'
  | 'tiebreaker'
  | 'day3_semi'
  | 'day3_final'
  | 'completed';

export type LeaguePhase =
  | 'round1_draw'
  | 'round1_play'
  | 'round2_draw'
  | 'round2_play'
  | 'tiebreaker'
  | 'completed';

export interface ThirdPlaceSanction {
  playerId: string;
  playerName: string;
  bannedTeamIds: string[];
  bannedTeamNames: string[];
  sourceTournamentId: string;
  sourceTournamentName: string;
}

export type TournamentMode = 'world_cup' | 'regular_league';

export interface Tournament {
  id: string;
  name: string;
  mode: TournamentMode;
  createdAt: string;
  completedAt?: string;
  status: 'in_progress' | 'completed';
  players: Player[];
  teamPool: TeamEntry[];
  championId?: string;
  runnerUpId?: string;
  thirdPlaceId?: string;

  // World Cup fields
  wcConfig?: WorldCupConfig;
  letterAssignment?: {
    A?: string;
    B?: string;
    C?: string;
  };
  wcPhase?: WorldCupPhase;
  usedTeamIdsDay1?: string[];
  usedTeamIdsDay2?: string[];
  usedTeamIdsDay3?: string[];
  groupMatches?: Match[];
  tiebreakerMatch?: Match;
  tiebreakerReason?: string;
  tiebreakerPair?: [string, string];
  tiebreakerWinnerTakesRank?: 1 | 2;
  semifinal?: KnockoutSeries;
  final?: KnockoutSeries;

  // Regular League fields
  leaguePhase?: LeaguePhase;
  round1Setup?: LeagueRoundSetup;
  round2Setup?: LeagueRoundSetup;
  leagueMatches?: Match[];
  leagueTiebreaker?: Match;
  sanctionRuleEnabled?: boolean;
  thirdPlaceSanction?: ThirdPlaceSanction;
}

export interface StandingRow {
  playerId: string;
  playerName: string;
  avatarColor: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
  h2hPoints?: number;
  tiedWithNext?: boolean;
}

export interface AppState {
  tournaments: Tournament[];
  activeTournamentId: string | null;
  defaultPlayers: Player[];
  nationalPoolTemplate: TeamEntry[];
  clubPoolTemplate: TeamEntry[];
  soundEnabled: boolean;
}
