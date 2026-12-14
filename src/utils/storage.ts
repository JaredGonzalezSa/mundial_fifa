import { AppState } from '../types';
import { DEFAULT_CLUB_TEAMS, DEFAULT_NATIONAL_TEAMS, DEFAULT_PLAYERS } from '../data/defaultPools';
import { cloneTeams } from './tournamentEngine';

export function getEmptyAppState(): AppState {
  return {
    tournaments: [],
    activeTournamentId: null,
    defaultPlayers: DEFAULT_PLAYERS.map((p) => ({ ...p })),
    nationalPoolTemplate: cloneTeams(DEFAULT_NATIONAL_TEAMS),
    clubPoolTemplate: cloneTeams(DEFAULT_CLUB_TEAMS),
    soundEnabled: true,
  };
}

export function exportStateAsJson(state: AppState): string {
  return JSON.stringify(
    {
      app: 'MundialFIFAPlatform',
      version: 2,
      exportedAt: new Date().toISOString(),
      data: state,
    },
    null,
    2
  );
}

export function parseImportedState(jsonText: string): AppState | null {
  try {
    const parsed = JSON.parse(jsonText);
    const data = parsed?.data ?? parsed;
    if (!data || !Array.isArray(data.tournaments)) return null;
    return {
      tournaments: data.tournaments,
      activeTournamentId: data.activeTournamentId ?? null,
      defaultPlayers:
        Array.isArray(data.defaultPlayers) && data.defaultPlayers.length === 3
          ? data.defaultPlayers
          : DEFAULT_PLAYERS.map((p) => ({ ...p })),
      nationalPoolTemplate:
        Array.isArray(data.nationalPoolTemplate) && data.nationalPoolTemplate.length > 0
          ? data.nationalPoolTemplate
          : cloneTeams(DEFAULT_NATIONAL_TEAMS),
      clubPoolTemplate:
        Array.isArray(data.clubPoolTemplate) && data.clubPoolTemplate.length > 0
          ? data.clubPoolTemplate
          : cloneTeams(DEFAULT_CLUB_TEAMS),
      soundEnabled: data.soundEnabled ?? true,
    };
  } catch {
    return null;
  }
}
