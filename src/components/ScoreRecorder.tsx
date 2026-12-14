import React, { useState } from 'react';
import { CheckCircle2, Minus, Plus, ShieldAlert } from 'lucide-react';
import { Match, Player } from '../types';
import { buildMatchResult } from '../utils/tournamentEngine';

interface ScoreRecorderProps {
  match: Match;
  players: Player[];
  onSaveResult: (matchId: string, result: ReturnType<typeof buildMatchResult>) => void;
  submitLabel?: string;
}

export const ScoreRecorder: React.FC<ScoreRecorderProps> = ({
  match,
  players,
  onSaveResult,
  submitLabel = 'Confirmar Resultado',
}) => {
  const homePlayer = players.find((p) => p.id === match.homePlayerId);
  const awayPlayer = players.find((p) => p.id === match.awayPlayerId);

  const [homeGoals, setHomeGoals] = useState<number>(match.result?.homeGoals ?? 0);
  const [awayGoals, setAwayGoals] = useState<number>(match.result?.awayGoals ?? 0);
  const [homePen, setHomePen] = useState<number>(match.result?.homePenalties ?? 4);
  const [awayPen, setAwayPen] = useState<number>(match.result?.awayPenalties ?? 3);

  const isTied = homeGoals === awayGoals;
  const needsPenalties = !match.allowDraw && isTied;
  const invalidPenalties = needsPenalties && homePen === awayPen;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (invalidPenalties) return;
    const res = buildMatchResult(
      match.homePlayerId,
      match.awayPlayerId,
      homeGoals,
      awayGoals,
      match.allowDraw,
      needsPenalties ? homePen : undefined,
      needsPenalties ? awayPen : undefined
    );
    onSaveResult(match.id, res);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-11 gap-3 items-center">
        {/* Home */}
        <div className="sm:col-span-5 p-4 rounded-xl bg-slate-950/80 border border-slate-800 text-center">
          <div className="text-[11px] uppercase tracking-wider text-amber-400 font-bold mb-1">
            Local
          </div>
          <div className="font-display font-bold text-lg text-white">
            {homePlayer?.name ?? 'Local'}
          </div>
          {match.homeTeam && (
            <div className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-800 text-xs font-semibold text-slate-200">
              <span>{match.homeTeam.icon}</span>
              <span>{match.homeTeam.name}</span>
            </div>
          )}

          <div className="mt-4 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setHomeGoals((g) => Math.max(0, g - 1))}
              className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="font-display font-black text-4xl text-white min-w-[44px]">
              {homeGoals}
            </span>
            <button
              type="button"
              onClick={() => setHomeGoals((g) => Math.min(25, g + 1))}
              className="w-10 h-10 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-300 flex items-center justify-center cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* VS */}
        <div className="sm:col-span-1 text-center font-display font-black text-slate-500 text-xl">
          VS
        </div>

        {/* Away */}
        <div className="sm:col-span-5 p-4 rounded-xl bg-slate-950/80 border border-slate-800 text-center">
          <div className="text-[11px] uppercase tracking-wider text-sky-400 font-bold mb-1">
            Visitante
          </div>
          <div className="font-display font-bold text-lg text-white">
            {awayPlayer?.name ?? 'Visitante'}
          </div>
          {match.awayTeam && (
            <div className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-800 text-xs font-semibold text-slate-200">
              <span>{match.awayTeam.icon}</span>
              <span>{match.awayTeam.name}</span>
            </div>
          )}

          <div className="mt-4 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setAwayGoals((g) => Math.max(0, g - 1))}
              className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="font-display font-black text-4xl text-white min-w-[44px]">
              {awayGoals}
            </span>
            <button
              type="button"
              onClick={() => setAwayGoals((g) => Math.min(25, g + 1))}
              className="w-10 h-10 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-300 flex items-center justify-center cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Penalty shootout selector if draw not allowed */}
      {needsPenalties && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-400/35 space-y-3">
          <div className="flex items-center gap-2 text-amber-200 text-xs font-bold">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
            En eliminación directa no valen los empates. Ingresa el marcador de Penales tras tiempo extra:
          </div>
          <div className="flex flex-wrap items-center justify-center gap-6">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-300">{homePlayer?.name}:</span>
              <button
                type="button"
                onClick={() => setHomePen((p) => Math.max(0, p - 1))}
                className="w-7 h-7 rounded-lg bg-slate-800 text-white flex items-center justify-center cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="font-display font-bold text-xl text-amber-300 min-w-[26px] text-center">
                {homePen}
              </span>
              <button
                type="button"
                onClick={() => setHomePen((p) => Math.min(20, p + 1))}
                className="w-7 h-7 rounded-lg bg-slate-800 text-white flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <span className="text-slate-500 font-bold">-</span>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-300">{awayPlayer?.name}:</span>
              <button
                type="button"
                onClick={() => setAwayPen((p) => Math.max(0, p - 1))}
                className="w-7 h-7 rounded-lg bg-slate-800 text-white flex items-center justify-center cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="font-display font-bold text-xl text-amber-300 min-w-[26px] text-center">
                {awayPen}
              </span>
              <button
                type="button"
                onClick={() => setAwayPen((p) => Math.min(20, p + 1))}
                className="w-7 h-7 rounded-lg bg-slate-800 text-white flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          {invalidPenalties && (
            <p className="text-center text-xs text-rose-300 font-semibold">
              Los penales no pueden quedar empatados. Ajusta al ganador.
            </p>
          )}
        </div>
      )}

      <div className="flex justify-center">
        <button
          type="submit"
          disabled={invalidPenalties}
          className="px-6 py-3 rounded-xl font-display font-bold text-sm sm:text-base bg-gradient-to-r from-emerald-400 to-teal-500 text-slate-950 shadow-lg shadow-emerald-500/25 hover:brightness-110 active:scale-[0.98] disabled:opacity-45 transition flex items-center gap-2 cursor-pointer"
        >
          <CheckCircle2 className="w-5 h-5" />
          {submitLabel}
        </button>
      </div>
    </form>
  );
};
