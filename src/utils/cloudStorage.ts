import { supabase } from '../lib/supabase';
import { AppState, Player, TeamEntry, Tournament } from '../types';
import { DEFAULT_CLUB_TEAMS, DEFAULT_NATIONAL_TEAMS, DEFAULT_PLAYERS } from '../data/defaultPools';
import { cloneTeams } from './tournamentEngine';

interface TournamentRow {
  id: string;
  name: string;
  mode: string;
  status: string;
  champion_id: string | null;
  data: Tournament;
  created_at: string;
  updated_at: string;
}

interface AppSettingsRow {
  id: string;
  default_players: Player[];
  national_pool_template: TeamEntry[];
  club_pool_template: TeamEntry[];
  active_tournament_id: string | null;
  updated_at: string;
}

export async function fetchCloudState(): Promise<AppState> {
  const [tournamentsRes, settingsRes] = await Promise.all([
    supabase
      .from('tournaments')
      .select('id, data, created_at')
      .order('created_at', { ascending: false }),
    supabase.from('app_settings').select('*').eq('id', 'main').maybeSingle(),
  ]);

  if (tournamentsRes.error) {
    throw new Error(`Error cargando torneos: ${tournamentsRes.error.message}`);
  }
  if (settingsRes.error) {
    throw new Error(`Error cargando configuración: ${settingsRes.error.message}`);
  }

  const tournaments: Tournament[] = (tournamentsRes.data ?? []).map(
    (row) => (row as unknown as TournamentRow).data
  );

  let settings = settingsRes.data as AppSettingsRow | null;

  if (!settings) {
    const initialSettings = {
      id: 'main',
      default_players: DEFAULT_PLAYERS.map((p) => ({ ...p })),
      national_pool_template: cloneTeams(DEFAULT_NATIONAL_TEAMS),
      club_pool_template: cloneTeams(DEFAULT_CLUB_TEAMS),
      active_tournament_id: tournaments[0]?.id ?? null,
    };

    const { data: inserted, error: insertErr } = await supabase
      .from('app_settings')
      .upsert(initialSettings, { onConflict: 'id' })
      .select('*')
      .single();

    if (!insertErr && inserted) {
      settings = inserted as AppSettingsRow;
    } else {
      settings = {
        ...initialSettings,
        updated_at: new Date().toISOString(),
      };
    }
  }

  return {
    tournaments,
    activeTournamentId: settings.active_tournament_id ?? tournaments[0]?.id ?? null,
    defaultPlayers:
      Array.isArray(settings.default_players) && settings.default_players.length === 3
        ? settings.default_players
        : DEFAULT_PLAYERS.map((p) => ({ ...p })),
    nationalPoolTemplate:
      Array.isArray(settings.national_pool_template) && settings.national_pool_template.length > 0
        ? settings.national_pool_template
        : cloneTeams(DEFAULT_NATIONAL_TEAMS),
    clubPoolTemplate:
      Array.isArray(settings.club_pool_template) && settings.club_pool_template.length > 0
        ? settings.club_pool_template
        : cloneTeams(DEFAULT_CLUB_TEAMS),
    soundEnabled: true,
  };
}

export async function upsertTournamentCloud(tournament: Tournament): Promise<void> {
  const { error } = await supabase.from('tournaments').upsert(
    {
      id: tournament.id,
      name: tournament.name,
      mode: tournament.mode,
      status: tournament.status,
      champion_id: tournament.championId ?? null,
      data: tournament,
      created_at: tournament.createdAt,
    },
    { onConflict: 'id' }
  );

  if (error) {
    throw new Error(`Error guardando torneo en la nube: ${error.message}`);
  }
}

export async function deleteTournamentCloud(id: string): Promise<void> {
  const { error } = await supabase.from('tournaments').delete().eq('id', id);
  if (error) {
    throw new Error(`Error eliminando torneo: ${error.message}`);
  }
}

export async function saveSettingsCloud(settings: {
  defaultPlayers: Player[];
  nationalPoolTemplate: TeamEntry[];
  clubPoolTemplate: TeamEntry[];
  activeTournamentId: string | null;
}): Promise<void> {
  const { error } = await supabase.from('app_settings').upsert(
    {
      id: 'main',
      default_players: settings.defaultPlayers,
      national_pool_template: settings.nationalPoolTemplate,
      club_pool_template: settings.clubPoolTemplate,
      active_tournament_id: settings.activeTournamentId,
    },
    { onConflict: 'id' }
  );

  if (error) {
    throw new Error(`Error guardando plantillas: ${error.message}`);
  }
}

export async function importStateToCloud(state: AppState): Promise<void> {
  if (state.tournaments.length > 0) {
    const rows = state.tournaments.map((t) => ({
      id: t.id,
      name: t.name,
      mode: t.mode,
      status: t.status,
      champion_id: t.championId ?? null,
      data: t,
      created_at: t.createdAt,
    }));
    const { error } = await supabase.from('tournaments').upsert(rows, { onConflict: 'id' });
    if (error) throw new Error(`Error importando torneos: ${error.message}`);
  }

  await saveSettingsCloud({
    defaultPlayers: state.defaultPlayers,
    nationalPoolTemplate: state.nationalPoolTemplate,
    clubPoolTemplate: state.clubPoolTemplate,
    activeTournamentId: state.activeTournamentId,
  });
}

export function subscribeToCloudChanges(handlers: {
  onTournamentUpsert: (tournament: Tournament) => void;
  onTournamentDelete: (id: string) => void;
  onSettingsUpdate: (settings: {
    defaultPlayers: Player[];
    nationalPoolTemplate: TeamEntry[];
    clubPoolTemplate: TeamEntry[];
    activeTournamentId: string | null;
  }) => void;
  onStatusChange?: (connected: boolean) => void;
}) {
  const channel = supabase
    .channel('mundial-fifa-realtime')
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'tournaments' },
      (payload) => {
        const row = payload.new as TournamentRow;
        if (row?.data) handlers.onTournamentUpsert(row.data);
      }
    )
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'tournaments' },
      (payload) => {
        const row = payload.new as TournamentRow;
        if (row?.data) handlers.onTournamentUpsert(row.data);
      }
    )
    .on(
      'postgres_changes',
      { event: 'DELETE', schema: 'public', table: 'tournaments' },
      (payload) => {
        const oldRow = payload.old as { id?: string };
        if (oldRow?.id) handlers.onTournamentDelete(oldRow.id);
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'app_settings' },
      (payload) => {
        const row = payload.new as AppSettingsRow;
        if (row?.id === 'main') {
          handlers.onSettingsUpdate({
            defaultPlayers: row.default_players,
            nationalPoolTemplate: row.national_pool_template,
            clubPoolTemplate: row.club_pool_template,
            activeTournamentId: row.active_tournament_id,
          });
        }
      }
    )
    .subscribe((status) => {
      handlers.onStatusChange?.(status === 'SUBSCRIBED');
    });

  return () => {
    supabase.removeChannel(channel);
  };
}
