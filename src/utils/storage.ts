import { AppState } from '../types';
import { DEFAULT_CLUB_TEAMS, DEFAULT_NATIONAL_TEAMS, DEFAULT_PLAYERS } from '../data/defaultPools';
import { cloneTeams } from './tournamentEngine';

const STORAGE_KEY = 'mundial_fifa_platform_v1';

export function getInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppState>;
      return {
        tournaments: Array.isArray(parsed.tournaments) ? parsed.tournaments : [],
        activeTournamentId: parsed.activeTournamentId ?? null,
        defaultPlayers:
          Array.isArray(parsed.defaultPlayers) && parsed.defaultPlayers.length === 3
            ? parsed.defaultPlayers
            : DEFAULT_PLAYERS.map((p) => ({ ...p })),
        nationalPoolTemplate:
          Array.isArray(parsed.nationalPoolTemplate) && parsed.nationalPoolTemplate.length > 0
            ? parsed.nationalPoolTemplate
            : cloneTeams(DEFAULT_NATIONAL_TEAMS),
        clubPoolTemplate:
          Array.isArray(parsed.clubPoolTemplate) && parsed.clubPoolTemplate.length > 0
            ? parsed.clubPoolTemplate
            : cloneTeams(DEFAULT_CLUB_TEAMS),
        soundEnabled: parsed.soundEnabled ?? true,
      };
    }
  } catch (err) {
    console.error('Error loading saved state:', err);
  }

  return {
    tournaments: [],
    activeTournamentId: null,
    defaultPlayers: DEFAULT_PLAYERS.map((p) => ({ ...p })),
    nationalPoolTemplate: cloneTeams(DEFAULT_NATIONAL_TEAMS),
    clubPoolTemplate: cloneTeams(DEFAULT_CLUB_TEAMS),
    soundEnabled: true,
  };
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Error saving state:', err);
  }
}

export function exportStateAsJson(state: AppState): string {
  return JSON.stringify(
    {
      app: 'MundialFIFAPlatform',
      version: 1,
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
