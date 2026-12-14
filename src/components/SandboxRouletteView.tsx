import React, { useState } from 'react';
import { Sliders, Plus, Trash2, Sparkles } from 'lucide-react';
import { Player, TeamEntry } from '../types';
import { DEFAULT_CLUB_TEAMS, DEFAULT_NATIONAL_TEAMS } from '../data/defaultPools';
import { RouletteWheel, WheelItem } from './RouletteWheel';
import { PoolEditor } from './PoolEditor';

interface SandboxRouletteViewProps {
  nationalTemplate: TeamEntry[];
  clubTemplate: TeamEntry[];
  defaultPlayers: Player[];
  soundEnabled: boolean;
  onUpdateNationalTemplate: (teams: TeamEntry[]) => void;
  onUpdateClubTemplate: (teams: TeamEntry[]) => void;
}

type LabTab = 'spin_free' | 'edit_national' | 'edit_clubs';
type WheelSource = 'national' | 'clubs' | 'players' | 'custom';

export const SandboxRouletteView: React.FC<SandboxRouletteViewProps> = ({
  nationalTemplate,
  clubTemplate,
  defaultPlayers,
  soundEnabled,
  onUpdateNationalTemplate,
  onUpdateClubTemplate,
}) => {
  const [tab, setTab] = useState<LabTab>('spin_free');
  const [source, setSource] = useState<WheelSource>('national');
  const [customEntries, setCustomEntries] = useState<string[]>([
    'Tiempo extra directo',
    'Solo tiros fuera del área',
    'Cambio de control',
    'Equipo al azar 3 estrellas',
  ]);
  const [newCustom, setNewCustom] = useState('');
  const [spinHistory, setSpinHistory] = useState<string[]>([]);

  const wheelItems: WheelItem[] = (() => {
    if (source === 'national') {
      return nationalTemplate
        .filter((t) => t.enabled)
        .map((t) => ({ id: t.id, label: t.name, icon: t.icon, color: t.color, weight: t.weight }));
    }
    if (source === 'clubs') {
      return clubTemplate
        .filter((t) => t.enabled)
        .map((t) => ({ id: t.id, label: t.name, icon: t.icon, color: t.color, weight: t.weight }));
    }
    if (source === 'players') {
      return defaultPlayers.map((p) => ({
        id: p.id,
        label: p.name,
        icon: '🎮',
        color: p.avatarColor,
        weight: 1,
      }));
    }
    const colors = ['#2563eb', '#16a34a', '#d97706', '#dc2626', '#7c3aed', '#0891b2'];
    return customEntries.map((text, idx) => ({
      id: `custom-${idx}`,
      label: text,
      icon: '🎲',
      color: colors[idx % colors.length],
      weight: 1,
    }));
  })();

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustom.trim()) return;
    setCustomEntries((prev) => [...prev, newCustom.trim()]);
    setNewCustom('');
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-slate-900/85 border border-slate-800 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-black text-2xl text-white flex items-center gap-2">
            <Sliders className="w-6 h-6 text-amber-400" />
            Laboratorio de Ruletas y Plantillas
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Personaliza las ruletas base para futuros torneos o gira una ruleta libre para cualquier regla
            que se inventen.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'spin_free', label: '🎡 Ruleta Libre' },
              { id: 'edit_national', label: '🌍 Plantilla Selecciones' },
              { id: 'edit_clubs', label: '⚽ Plantilla Clubes' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                tab === t.id
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'spin_free' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl bg-slate-900/85 border border-slate-800 p-6 flex flex-col items-center">
            <div className="flex flex-wrap justify-center gap-2 mb-5">
              {(
                [
                  { id: 'national', label: '🌍 Selecciones Mundial' },
                  { id: 'clubs', label: '⚽ Clubes Liga' },
                  { id: 'players', label: '🎮 Nombres (A/J/J)' },
                  { id: 'custom', label: '🎲 Personalizada' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSource(s.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                    source === s.id
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <RouletteWheel
              items={wheelItems}
              soundEnabled={soundEnabled}
              onResult={(item) =>
                setSpinHistory((prev) => [
                  `${item.icon ? item.icon + ' ' : ''}${item.label}`,
                  ...prev.slice(0, 14),
                ])
              }
            />
          </div>

          <div className="lg:col-span-5 space-y-4">
            {source === 'custom' && (
              <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-5 space-y-3">
                <h3 className="font-display font-bold text-white text-sm">
                  Opciones de Ruleta Personalizada
                </h3>
                <form onSubmit={handleAddCustom} className="flex gap-2">
                  <input
                    type="text"
                    value={newCustom}
                    onChange={(e) => setNewCustom(e.target.value)}
                    placeholder="Agregar regla, castigo o equipo..."
                    className="flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </form>
                <div className="space-y-1.5 max-h-[220px] overflow-y-auto">
                  {customEntries.map((entry, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200"
                    >
                      <span>{entry}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setCustomEntries((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-rose-400 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-white text-sm flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  Últimos Giros Libres
                </h3>
                {spinHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSpinHistory([])}
                    className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
                  >
                    Limpiar
                  </button>
                )}
              </div>
              {spinHistory.length === 0 ? (
                <p className="text-xs text-slate-500">Gira la ruleta para ver los resultados aquí.</p>
              ) : (
                <div className="space-y-1.5">
                  {spinHistory.map((h, i) => (
                    <div
                      key={i}
                      className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center justify-between ${
                        i === 0
                          ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                          : 'bg-slate-950/60 border-slate-800 text-slate-300'
                      }`}
                    >
                      <span>{h}</span>
                      <span className="text-[10px] text-slate-500">#{spinHistory.length - i}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'edit_national' && (
        <div className="rounded-2xl bg-slate-900/85 border border-slate-800 p-5 sm:p-6">
          <PoolEditor
            teams={nationalTemplate}
            mode="world_cup"
            title="Plantilla Base · Selecciones del Mundial"
            subtitle="Los nuevos Mundiales que crees usarán esta lista ponderada (Élite ×1, Fuerte ×2, Medio ×3, Reto ×2)."
            onChange={onUpdateNationalTemplate}
            onResetDefault={() =>
              onUpdateNationalTemplate(DEFAULT_NATIONAL_TEAMS.map((t) => ({ ...t })))
            }
          />
        </div>
      )}

      {tab === 'edit_clubs' && (
        <div className="rounded-2xl bg-slate-900/85 border border-slate-800 p-5 sm:p-6">
          <PoolEditor
            teams={clubTemplate}
            mode="regular_league"
            title="Plantilla Base · Clubes de la Liga Habitual"
            subtitle="Pre-cargada exactamente con la lista de clubes y frecuencias que juegan habitualmente."
            onChange={onUpdateClubTemplate}
            onResetDefault={() =>
              onUpdateClubTemplate(DEFAULT_CLUB_TEAMS.map((t) => ({ ...t })))
            }
          />
        </div>
      )}
    </div>
  );
};
