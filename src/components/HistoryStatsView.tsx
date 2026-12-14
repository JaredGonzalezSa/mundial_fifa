import React, { useMemo, useRef, useState } from 'react';
import {
  Trophy,
  Download,
  Upload,
  Trash2,
  Play,
  Swords,
  Award,
  CheckCircle2,
  Clock,
  Shield,
} from 'lucide-react';
import { AppState, Tournament } from '../types';
import { computeHistoricalStats, getAllMatchesFromTournament } from '../utils/tournamentEngine';
import { exportStateAsJson, parseImportedState } from '../utils/storage';

interface HistoryStatsViewProps {
  state: AppState;
  onOpenTournament: (id: string) => void;
  onDeleteTournament: (id: string) => void;
  onImportState: (newState: AppState) => void;
}

export const HistoryStatsView: React.FC<HistoryStatsViewProps> = ({
  state,
  onOpenTournament,
  onDeleteTournament,
  onImportState,
}) => {
  const [filter, setFilter] = useState<'all' | 'world_cup' | 'regular_league'>('all');
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stats = useMemo(() => computeHistoricalStats(state.tournaments), [state.tournaments]);

  const filteredTournaments = useMemo(() => {
    return state.tournaments.filter((t) => filter === 'all' || t.mode === filter);
  }, [state.tournaments, filter]);

  const handleExport = () => {
    const json = exportStateAsJson(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `respaldo-mundial-fifa-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseImportedState(String(reader.result ?? ''));
      if (parsed) {
        onImportState(parsed);
        setImportMessage('¡Respaldo importado con éxito! Se cargaron todos los torneos e historiales.');
      } else {
        setImportMessage('El archivo seleccionado no es un respaldo válido.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString('es-ES', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return iso;
    }
  };

  const getWinnerName = (t: Tournament) =>
    t.players.find((p) => p.id === t.championId)?.name ?? 'En juego';

  return (
    <div className="space-y-6">
      {/* Header & Backup controls */}
      <div className="rounded-2xl bg-slate-900/85 border border-slate-800 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-black text-2xl text-white flex items-center gap-2">
            <Award className="w-6 h-6 text-amber-400" />
            Salón de la Fama e Historial
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Estadísticas acumuladas de todos los Mundiales y Ligas jugadas ·{' '}
            <strong className="text-slate-200">{state.tournaments.length}</strong> torneos ·{' '}
            <strong className="text-slate-200">{stats.totalMatches}</strong> partidos ·{' '}
            <strong className="text-slate-200">{stats.totalGoals}</strong> goles
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 flex items-center gap-1.5 cursor-pointer transition"
          >
            <Download className="w-4 h-4" />
            Exportar Respaldo (.json)
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-200 flex items-center gap-1.5 cursor-pointer transition"
          >
            <Upload className="w-4 h-4" />
            Importar Respaldo
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </div>

      {importMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-xs font-semibold">
          {importMessage}
        </div>
      )}

      {/* Career Leaderboard */}
      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 overflow-hidden shadow-xl">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-400" />
          <h3 className="font-display font-bold text-white">Tabla Histórica de Jugadores</h3>
        </div>
        {stats.careers.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            Aún no hay partidos registrados. ¡Crea tu primer Mundial o Liga para empezar el historial!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-800 bg-slate-950/40">
                  <th className="py-2.5 pl-5 pr-2">Jugador</th>
                  <th className="py-2.5 px-2 text-center">🏆 Mundiales</th>
                  <th className="py-2.5 px-2 text-center">⚽ Ligas</th>
                  <th className="py-2.5 px-2 text-center">PJ</th>
                  <th className="py-2.5 px-2 text-center">G-E-P</th>
                  <th className="py-2.5 px-2 text-center">% Vic</th>
                  <th className="py-2.5 px-2 text-center">GF/GC</th>
                  <th className="py-2.5 pl-2 pr-5 text-right text-amber-300">DG</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {stats.careers.map((c) => (
                  <tr key={c.name} className="hover:bg-slate-800/30">
                    <td className="py-3 pl-5 pr-2 font-bold text-white flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: c.avatarColor }}
                      />
                      {c.name}
                    </td>
                    <td className="py-3 px-2 text-center font-display font-black text-amber-300 text-base">
                      {c.worldCupTitles}
                    </td>
                    <td className="py-3 px-2 text-center font-display font-black text-violet-300 text-base">
                      {c.leagueTitles}
                    </td>
                    <td className="py-3 px-2 text-center text-slate-300">{c.played}</td>
                    <td className="py-3 px-2 text-center text-xs text-slate-300">
                      <span className="text-emerald-400 font-bold">{c.wins}</span>-
                      <span>{c.draws}</span>-
                      <span className="text-rose-400">{c.losses}</span>
                    </td>
                    <td className="py-3 px-2 text-center text-slate-300 font-semibold">
                      {c.winRate}%
                    </td>
                    <td className="py-3 px-2 text-center text-xs text-slate-400">
                      {c.goalsFor} / {c.goalsAgainst}
                    </td>
                    <td
                      className={`py-3 pl-2 pr-5 text-right font-bold ${
                        c.goalDiff > 0
                          ? 'text-emerald-400'
                          : c.goalDiff < 0
                          ? 'text-rose-400'
                          : 'text-slate-400'
                      }`}
                    >
                      {c.goalDiff > 0 ? `+${c.goalDiff}` : c.goalDiff}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Head-to-Head Rivalries */}
      {stats.h2h.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-display font-bold text-white flex items-center gap-2">
            <Swords className="w-4 h-4 text-sky-400" />
            Historial Cara a Cara (Duelos Directos)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {stats.h2h.map((rec) => (
              <div
                key={`${rec.playerA}-${rec.playerB}`}
                className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2"
              >
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>{rec.played} partidos</span>
                  <span>{rec.draws} empates</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="text-left">
                    <div className="font-display font-bold text-white">{rec.playerA}</div>
                    <div className="text-xs text-slate-400">{rec.goalsA} goles</div>
                  </div>
                  <div className="px-3 py-1 rounded-xl bg-slate-950 border border-slate-800 font-display font-black text-lg text-amber-300">
                    {rec.winsA} - {rec.winsB}
                  </div>
                  <div className="text-right">
                    <div className="font-display font-bold text-white">{rec.playerB}</div>
                    <div className="text-xs text-slate-400">{rec.goalsB} goles</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tournaments Archive */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display font-bold text-white">Archivo de Torneos</h3>
          <div className="flex gap-1.5">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'world_cup', label: '🏆 Mundiales' },
                { id: 'regular_league', label: '⚽ Ligas' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                  filter === tab.id
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredTournaments.length === 0 ? (
          <div className="p-8 rounded-2xl bg-slate-900/60 border border-slate-800 text-center text-sm text-slate-400">
            No hay torneos guardados en esta categoría todavía.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredTournaments.map((t) => {
              const allM = getAllMatchesFromTournament(t);
              const playedCount = allM.filter((m) => m.status === 'completed').length;
              return (
                <div
                  key={t.id}
                  className="p-4 rounded-2xl bg-slate-900/85 border border-slate-800 hover:border-slate-700 transition flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        {t.mode === 'world_cup' ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/35">
                            <Trophy className="w-3 h-3" /> Mundial
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-violet-500/20 text-violet-300 border border-violet-400/35">
                            <Shield className="w-3 h-3" /> Liga Habitual
                          </span>
                        )}
                        <span className="text-[11px] text-slate-500">{formatDate(t.createdAt)}</span>
                      </div>
                      <h4 className="font-display font-bold text-lg text-white mt-1">{t.name}</h4>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {t.players.map((p) => p.name).join(' · ')} · {playedCount} partidos jugados
                      </div>
                    </div>

                    {t.status === 'completed' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-xs font-bold shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {getWinnerName(t)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/35 text-amber-300 text-xs font-bold shrink-0">
                        <Clock className="w-3.5 h-3.5" />
                        En curso
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-800/70">
                    <button
                      type="button"
                      onClick={() => onOpenTournament(t.id)}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      {t.status === 'completed' ? 'Ver Resumen' : 'Continuar Torneo'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`¿Eliminar el torneo "${t.name}" del historial?`)) {
                          onDeleteTournament(t.id);
                        }
                      }}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                      title="Eliminar torneo"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
