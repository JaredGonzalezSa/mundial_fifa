import React from 'react';
import { Trophy, AlertTriangle } from 'lucide-react';
import { StandingRow } from '../types';

interface StandingsTableProps {
  rows: StandingRow[];
  mode: 'world_cup' | 'regular_league';
  title?: string;
}

export const StandingsTable: React.FC<StandingsTableProps> = ({
  rows,
  mode,
  title = 'Tabla de Posiciones',
}) => {
  return (
    <div className="rounded-2xl bg-slate-900/80 border border-slate-800 overflow-hidden shadow-xl">
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-400" />
          <h3 className="font-display font-bold text-white text-sm sm:text-base">{title}</h3>
        </div>
        <span className="text-[11px] text-slate-400">
          Desempate: PTS → DG → GF → Duelo Directo
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-800/80 bg-slate-950/40">
              <th className="py-2.5 pl-4 pr-2">#</th>
              <th className="py-2.5 px-2">Jugador</th>
              <th className="py-2.5 px-2 text-center">PJ</th>
              <th className="py-2.5 px-2 text-center">G</th>
              <th className="py-2.5 px-2 text-center">E</th>
              <th className="py-2.5 px-2 text-center">P</th>
              <th className="py-2.5 px-2 text-center">GF</th>
              <th className="py-2.5 px-2 text-center">GC</th>
              <th className="py-2.5 px-2 text-center">DG</th>
              <th className="py-2.5 pl-2 pr-4 text-right text-amber-300">PTS</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 text-sm">
            {rows.map((row, idx) => {
              const rank = idx + 1;
              const badge =
                mode === 'world_cup'
                  ? rank === 1
                    ? { text: 'Directo a Final (+2 vetos)', cls: 'bg-amber-500/20 text-amber-300 border-amber-400/40' }
                    : { text: 'Semifinal', cls: 'bg-sky-500/15 text-sky-300 border-sky-400/30' }
                  : rank === 1
                  ? { text: 'Líder', cls: 'bg-amber-500/20 text-amber-300 border-amber-400/40' }
                  : null;

              return (
                <tr
                  key={row.playerId}
                  className={rank === 1 ? 'bg-amber-500/[0.04]' : 'hover:bg-slate-800/30'}
                >
                  <td className="py-3 pl-4 pr-2 font-display font-bold">
                    <span
                      className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs ${
                        rank === 1
                          ? 'bg-amber-400 text-slate-950'
                          : rank === 2
                          ? 'bg-slate-300 text-slate-950'
                          : 'bg-amber-800/80 text-amber-100'
                      }`}
                    >
                      {rank}
                    </span>
                  </td>
                  <td className="py-3 px-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: row.avatarColor }}
                      />
                      <span className="font-bold text-white">{row.playerName}</span>
                      {badge && (
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${badge.cls}`}
                        >
                          {badge.text}
                        </span>
                      )}
                      {row.tiedWithNext && (
                        <span
                          title="Empate exacto en todos los criterios con el siguiente puesto"
                          className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40"
                        >
                          <AlertTriangle className="w-3 h-3" /> Empate exacto
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-2 text-center text-slate-300">{row.played}</td>
                  <td className="py-3 px-2 text-center text-emerald-400 font-semibold">{row.wins}</td>
                  <td className="py-3 px-2 text-center text-slate-300">{row.draws}</td>
                  <td className="py-3 px-2 text-center text-rose-400">{row.losses}</td>
                  <td className="py-3 px-2 text-center text-slate-300">{row.goalsFor}</td>
                  <td className="py-3 px-2 text-center text-slate-400">{row.goalsAgainst}</td>
                  <td
                    className={`py-3 px-2 text-center font-semibold ${
                      row.goalDiff > 0
                        ? 'text-emerald-400'
                        : row.goalDiff < 0
                        ? 'text-rose-400'
                        : 'text-slate-400'
                    }`}
                  >
                    {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                  </td>
                  <td className="py-3 pl-2 pr-4 text-right font-display font-extrabold text-base text-amber-300">
                    {row.points}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
