import React, { useMemo, useState } from 'react';
import { Plus, Trash2, RotateCcw, Search, Eye, EyeOff, Minus } from 'lucide-react';
import { TeamEntry, TeamTier } from '../types';
import { TIER_META } from '../data/defaultPools';
import { uid } from '../utils/tournamentEngine';

interface PoolEditorProps {
  teams: TeamEntry[];
  onChange: (updated: TeamEntry[]) => void;
  onResetDefault?: () => void;
  title?: string;
  subtitle?: string;
  usedTeamIds?: string[];
  mode?: 'world_cup' | 'regular_league';
}

const PRESET_COLORS = [
  '#2563eb',
  '#dc2626',
  '#16a34a',
  '#eab308',
  '#9333ea',
  '#0891b2',
  '#ea580c',
  '#e11d48',
  '#475569',
  '#059669',
];

export const PoolEditor: React.FC<PoolEditorProps> = ({
  teams,
  onChange,
  onResetDefault,
  title = 'Editor de Ruleta de Equipos',
  subtitle = 'Agrega, quita o cambia la probabilidad (repeticiones) de cualquier equipo al instante.',
  usedTeamIds = [],
  mode = 'world_cup',
}) => {
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<string>('all');
  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState(mode === 'world_cup' ? '🏳️' : '⚽');
  const [newTier, setNewTier] = useState<TeamTier>(mode === 'world_cup' ? 'medio' : 'club');
  const [newWeight, setNewWeight] = useState<number>(2);

  const totalActiveWeight = useMemo(
    () =>
      teams
        .filter((t) => t.enabled && !usedTeamIds.includes(t.id))
        .reduce((acc, t) => acc + t.weight, 0),
    [teams, usedTeamIds]
  );

  const filtered = useMemo(() => {
    return teams.filter((t) => {
      const matchText = t.name.toLowerCase().includes(search.toLowerCase());
      const matchTier = tierFilter === 'all' || t.tier === tierFilter;
      return matchText && matchTier;
    });
  }, [teams, search, tierFilter]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const entry: TeamEntry = {
      id: uid('team'),
      name: newName.trim(),
      icon: newIcon.trim() || '⚽',
      tier: newTier,
      weight: Math.max(1, Math.min(10, newWeight)),
      color: PRESET_COLORS[teams.length % PRESET_COLORS.length],
      enabled: true,
    };
    onChange([entry, ...teams]);
    setNewName('');
  };

  const updateTeam = (id: string, patch: Partial<TeamEntry>) => {
    onChange(teams.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const removeTeam = (id: string) => {
    onChange(teams.filter((t) => t.id !== id));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-white font-display">{title}</h3>
          <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-300">
            Activos: <strong className="text-amber-300">{teams.filter((t) => t.enabled).length}</strong> equipos ·{' '}
            <strong className="text-emerald-300">{totalActiveWeight}</strong> casillas
          </span>
          {onResetDefault && (
            <button
              type="button"
              onClick={onResetDefault}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restaurar lista
            </button>
          )}
        </div>
      </div>

      {/* Add new team form */}
      <form
        onSubmit={handleAdd}
        className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
      >
        <div className="sm:col-span-2">
          <label className="block text-[11px] font-semibold text-slate-400 mb-1">Bandera / Icono</label>
          <input
            type="text"
            value={newIcon}
            onChange={(e) => setNewIcon(e.target.value)}
            maxLength={4}
            className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-center text-base text-white focus:outline-none focus:border-amber-400"
          />
        </div>
        <div className="sm:col-span-4">
          <label className="block text-[11px] font-semibold text-slate-400 mb-1">Nombre del equipo</label>
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Ej: Grecia, Boca Juniors..."
            className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-[11px] font-semibold text-slate-400 mb-1">Nivel</label>
          <select
            value={newTier}
            onChange={(e) => setNewTier(e.target.value as TeamTier)}
            className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
          >
            <option value="elite">Élite</option>
            <option value="fuerte">Fuerte</option>
            <option value="medio">Medio</option>
            <option value="reto">Reto</option>
            <option value="club">Club</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="block text-[11px] font-semibold text-slate-400 mb-1">Veces en ruleta</label>
          <input
            type="number"
            min={1}
            max={10}
            value={newWeight}
            onChange={(e) => setNewWeight(Number(e.target.value) || 1)}
            className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
          />
        </div>
        <div className="sm:col-span-2">
          <button
            type="submit"
            className="w-full py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer transition"
          >
            <Plus className="w-4 h-4" />
            Agregar
          </button>
        </div>
      </form>

      {/* Search & Filter */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar equipo o selección..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'elite', 'fuerte', 'medio', 'reto', 'club'] as const).map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => setTierFilter(tier)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                tierFilter === tier
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {tier === 'all' ? 'Todos' : TIER_META[tier].shortLabel}
            </button>
          ))}
        </div>
      </div>

      {/* Team rows */}
      <div className="max-h-[420px] overflow-y-auto pr-1 space-y-1.5">
        {filtered.map((team) => {
          const isUsedToday = usedTeamIds.includes(team.id);
          const prob =
            team.enabled && !isUsedToday && totalActiveWeight > 0
              ? ((team.weight / totalActiveWeight) * 100).toFixed(1)
              : '0.0';

          return (
            <div
              key={team.id}
              className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border transition ${
                !team.enabled || isUsedToday
                  ? 'bg-slate-900/40 border-slate-800/60 opacity-55'
                  : 'bg-slate-900/85 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-[180px]">
                <span className="text-lg leading-none">{team.icon}</span>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-white">{team.name}</span>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${TIER_META[team.tier].badgeClass}`}
                    >
                      {TIER_META[team.tier].shortLabel}
                    </span>
                    {isUsedToday && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30">
                        Ya salió hoy
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400">Probabilidad actual: {prob}%</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {/* Weight stepper */}
                <div className="flex items-center rounded-lg bg-slate-950 border border-slate-700 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => updateTeam(team.id, { weight: Math.max(1, team.weight - 1) })}
                    className="px-2 py-1 text-slate-300 hover:bg-slate-800 cursor-pointer"
                    title="Reducir repeticiones"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-2.5 text-xs font-bold text-amber-300 min-w-[34px] text-center">
                    ×{team.weight}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateTeam(team.id, { weight: Math.min(10, team.weight + 1) })}
                    className="px-2 py-1 text-slate-300 hover:bg-slate-800 cursor-pointer"
                    title="Aumentar repeticiones"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Tier quick selector */}
                <select
                  value={team.tier}
                  onChange={(e) => updateTeam(team.id, { tier: e.target.value as TeamTier })}
                  className="px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-300"
                >
                  <option value="elite">Élite</option>
                  <option value="fuerte">Fuerte</option>
                  <option value="medio">Medio</option>
                  <option value="reto">Reto</option>
                  <option value="club">Club</option>
                </select>

                {/* Enable/Disable toggle */}
                <button
                  type="button"
                  onClick={() => updateTeam(team.id, { enabled: !team.enabled })}
                  title={team.enabled ? 'Ocultar temporalmente de la ruleta' : 'Reactivar en la ruleta'}
                  className={`p-1.5 rounded-lg border cursor-pointer ${
                    team.enabled
                      ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25'
                      : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
                  }`}
                >
                  {team.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>

                {/* Delete */}
                <button
                  type="button"
                  onClick={() => removeTeam(team.id)}
                  title="Eliminar equipo"
                  className="p-1.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="text-center py-8 text-sm text-slate-500">
            No se encontraron equipos con ese filtro.
          </div>
        )}
      </div>
    </div>
  );
};
