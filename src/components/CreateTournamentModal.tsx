import React, { useState } from 'react';
import { Trophy, Shield, X, Users, Sliders, Sparkles } from 'lucide-react';
import { Player, TournamentMode, WorldCupConfig } from '../types';
import { DEFAULT_WC_CONFIG } from '../data/defaultPools';

interface CreateTournamentModalProps {
  defaultPlayers: Player[];
  initialMode?: TournamentMode;
  onClose: () => void;
  onCreate: (params: {
    mode: TournamentMode;
    name: string;
    players: Player[];
    wcConfig: WorldCupConfig;
  }) => void;
}

export const CreateTournamentModal: React.FC<CreateTournamentModalProps> = ({
  defaultPlayers,
  initialMode = 'world_cup',
  onClose,
  onCreate,
}) => {
  const [mode, setMode] = useState<TournamentMode>(initialMode);
  const [name, setName] = useState(
    initialMode === 'world_cup'
      ? `Mundial FIFA · Edición #1`
      : `Liga Habitual FIFA · Jornada`
  );
  const [players, setPlayers] = useState<Player[]>(defaultPlayers.map((p) => ({ ...p })));
  const [wcConfig, setWcConfig] = useState<WorldCupConfig>({ ...DEFAULT_WC_CONFIG });

  const handleModeSwitch = (m: TournamentMode) => {
    setMode(m);
    if (name.startsWith('Mundial FIFA') || name.startsWith('Liga Habitual')) {
      setName(m === 'world_cup' ? 'Mundial FIFA · Copa de 3 Días' : 'Liga Habitual FIFA · Clubes');
    }
  };

  const handlePlayerName = (idx: number, val: string) => {
    setPlayers((prev) => prev.map((p, i) => (i === idx ? { ...p, name: val } : p)));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedPlayers = players.map((p, idx) => ({
      ...p,
      name: p.name.trim() || `Jugador ${idx + 1}`,
    }));
    onCreate({
      mode,
      name: name.trim() || (mode === 'world_cup' ? 'Mundial FIFA' : 'Liga Habitual'),
      players: cleanedPlayers,
      wcConfig,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-700 p-5 sm:p-6 shadow-2xl max-h-[92vh] overflow-y-auto space-y-5"
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display font-black text-xl text-white">Crear Nuevo Torneo</h3>
            <p className="text-xs text-slate-400">
              Elige el formato y personaliza los participantes o reglas antes de empezar.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => handleModeSwitch('world_cup')}
            className={`p-4 rounded-xl border text-left transition cursor-pointer ${
              mode === 'world_cup'
                ? 'bg-amber-500/15 border-amber-400 shadow-lg shadow-amber-500/10'
                : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center gap-2 mb-1">
              <Trophy className="w-5 h-5 text-amber-400" />
              <span className="font-display font-bold text-white">Mundial FIFA (3 Días)</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Selecciones ponderadas · 4 vueltas (12 partidos) + Semifinal BO3 + Gran Final BO3 con
              ventaja de 2 eliminaciones para el 1.º de liga.
            </p>
          </button>

          <button
            type="button"
            onClick={() => handleModeSwitch('regular_league')}
            className={`p-4 rounded-xl border text-left transition cursor-pointer ${
              mode === 'regular_league'
                ? 'bg-violet-500/15 border-violet-400 shadow-lg shadow-violet-500/10'
                : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center gap-2 mb-1">
              <Shield className="w-5 h-5 text-violet-400" />
              <span className="font-display font-bold text-white">Liga Habitual (Clubes)</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Su formato clásico de 6 partidos (2 vueltas) con su ruleta exacta de clubes, sorteos de
              nombres y partidos aleatorios.
            </p>
          </button>
        </div>

        {/* Tournament Name */}
        <div>
          <label className="block text-xs font-bold text-slate-300 mb-1.5">Nombre del Torneo</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
          />
        </div>

        {/* Players */}
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300 mb-2">
            <Users className="w-4 h-4 text-emerald-400" />
            Participantes (3 jugadores)
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {players.map((p, idx) => (
              <div key={p.id} className="relative">
                <span
                  className="w-2.5 h-2.5 rounded-full absolute left-3 top-1/2 -translate-y-1/2"
                  style={{ backgroundColor: p.avatarColor }}
                />
                <input
                  type="text"
                  value={p.name}
                  onChange={(e) => handlePlayerName(idx, e.target.value)}
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm font-semibold text-white focus:outline-none focus:border-amber-400"
                />
              </div>
            ))}
          </div>
        </div>

        {/* World Cup Rules Config */}
        {mode === 'world_cup' && (
          <div className="p-4 rounded-xl bg-slate-950/75 border border-slate-800 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
              <Sliders className="w-4 h-4" />
              Ajustes del Mundial ("Cero Dilemas")
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Minutos por tiempo</label>
                <input
                  type="number"
                  min={3}
                  max={12}
                  value={wcConfig.fifaMatchMinutes}
                  onChange={(e) =>
                    setWcConfig({ ...wcConfig, fifaMatchMinutes: Number(e.target.value) || 6 })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Eliminaciones 1.º (Final)</label>
                <input
                  type="number"
                  min={0}
                  max={5}
                  value={wcConfig.finalFirstPlaceBans}
                  onChange={(e) =>
                    setWcConfig({ ...wcConfig, finalFirstPlaceBans: Number(e.target.value) || 0 })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-amber-300 font-bold"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Eliminaciones 2.º (Final)</label>
                <input
                  type="number"
                  min={0}
                  max={5}
                  value={wcConfig.finalSecondPlaceBans}
                  onChange={(e) =>
                    setWcConfig({ ...wcConfig, finalSecondPlaceBans: Number(e.target.value) || 0 })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-sky-300 font-bold"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Vetos por jugador (Semi)</label>
                <input
                  type="number"
                  min={0}
                  max={3}
                  value={wcConfig.semiVetoesPerPlayer}
                  onChange={(e) =>
                    setWcConfig({ ...wcConfig, semiVetoesPerPlayer: Number(e.target.value) || 0 })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-300">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={wcConfig.removeDrawnTeamPerDay}
                  onChange={(e) =>
                    setWcConfig({ ...wcConfig, removeDrawnTeamPerDay: e.target.checked })
                  }
                  className="rounded accent-amber-400"
                />
                Selección que sale se borra por el resto del día
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={wcConfig.day3EliteOnly}
                  onChange={(e) =>
                    setWcConfig({ ...wcConfig, day3EliteOnly: e.target.checked })
                  }
                  className="rounded accent-amber-400"
                />
                Día 3 (Semi y Final): Solo Niveles Élite y Fuerte
              </label>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl font-display font-bold text-sm bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-lg hover:brightness-110 transition flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Crear e Iniciar Torneo
          </button>
        </div>
      </form>
    </div>
  );
};
