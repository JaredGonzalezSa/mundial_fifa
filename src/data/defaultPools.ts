import { Player, TeamEntry, WorldCupConfig } from '../types';

export const DEFAULT_PLAYERS: Player[] = [
  { id: 'p-adrian', name: 'Adrián', avatarColor: '#3b82f6' },
  { id: 'p-julian', name: 'Julián', avatarColor: '#10b981' },
  { id: 'p-jared', name: 'Jared', avatarColor: '#f59e0b' },
];

export const DEFAULT_WC_CONFIG: WorldCupConfig = {
  fifaMatchMinutes: 6,
  gameSpeed: 'Normal',
  weather: 'Despejado',
  tacticalPausesAllowed: true,
  day3EliteOnly: true,
  semiVetoesPerPlayer: 1,
  finalFirstPlaceBans: 2,
  finalSecondPlaceBans: 1,
  removeDrawnTeamPerDay: true,
  customNotes: 'Cambios tácticos permitidos antes del pitazo inicial. Sin reiniciar partidos.',
};

export const TIER_META: Record<
  TeamEntry['tier'],
  { label: string; shortLabel: string; badgeClass: string; hex: string; description: string }
> = {
  elite: {
    label: 'Nivel Élite',
    shortLabel: 'Élite',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
    hex: '#f59e0b',
    description: 'Potencias mundiales (muy baja probabilidad: 1 vez)',
  },
  fuerte: {
    label: 'Nivel Fuerte',
    shortLabel: 'Fuerte',
    badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
    hex: '#0ea5e9',
    description: 'Selecciones top competitivas (2 veces)',
  },
  medio: {
    label: 'Nivel Medio',
    shortLabel: 'Medio',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
    hex: '#10b981',
    description: 'Competitivas y equilibradas (3 veces)',
  },
  reto: {
    label: 'Nivel Reto',
    shortLabel: 'Reto',
    badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-400/40',
    hex: '#f43f5e',
    description: 'Selecciones difíciles / reto táctico (2 veces)',
  },
  club: {
    label: 'Club FIFA',
    shortLabel: 'Club',
    badgeClass: 'bg-violet-500/20 text-violet-300 border-violet-400/40',
    hex: '#8b5cf6',
    description: 'Clubes de la Liga Habitual con probabilidad ponderada',
  },
};

export const DEFAULT_NATIONAL_TEAMS: TeamEntry[] = [
  // Nivel Élite (1 vez)
  { id: 'nat-francia', name: 'Francia', icon: '🇫🇷', tier: 'elite', weight: 1, color: '#2563eb', enabled: true },
  { id: 'nat-argentina', name: 'Argentina', icon: '🇦🇷', tier: 'elite', weight: 1, color: '#38bdf8', enabled: true },
  { id: 'nat-espana', name: 'España', icon: '🇪🇸', tier: 'elite', weight: 1, color: '#dc2626', enabled: true },
  { id: 'nat-inglaterra', name: 'Inglaterra', icon: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', tier: 'elite', weight: 1, color: '#e11d48', enabled: true },
  { id: 'nat-brasil', name: 'Brasil', icon: '🇧🇷', tier: 'elite', weight: 1, color: '#eab308', enabled: true },
  { id: 'nat-portugal', name: 'Portugal', icon: '🇵🇹', tier: 'elite', weight: 1, color: '#16a34a', enabled: true },

  // Nivel Fuerte (2 veces)
  { id: 'nat-alemania', name: 'Alemania', icon: '🇩🇪', tier: 'fuerte', weight: 2, color: '#475569', enabled: true },
  { id: 'nat-paises-bajos', name: 'Países Bajos', icon: '🇳🇱', tier: 'fuerte', weight: 2, color: '#f97316', enabled: true },
  { id: 'nat-italia', name: 'Italia', icon: '🇮🇹', tier: 'fuerte', weight: 2, color: '#0284c7', enabled: true },
  { id: 'nat-belgica', name: 'Bélgica', icon: '🇧🇪', tier: 'fuerte', weight: 2, color: '#b91c1c', enabled: true },
  { id: 'nat-uruguay', name: 'Uruguay', icon: '🇺🇾', tier: 'fuerte', weight: 2, color: '#0ea5e9', enabled: true },
  { id: 'nat-croacia', name: 'Croacia', icon: '🇭🇷', tier: 'fuerte', weight: 2, color: '#ef4444', enabled: true },
  { id: 'nat-colombia', name: 'Colombia', icon: '🇨🇴', tier: 'fuerte', weight: 2, color: '#facc15', enabled: true },

  // Nivel Medio / Competitivo (3 veces)
  { id: 'nat-marruecos', name: 'Marruecos', icon: '🇲🇦', tier: 'medio', weight: 3, color: '#991b1b', enabled: true },
  { id: 'nat-usa', name: 'Estados Unidos', icon: '🇺🇸', tier: 'medio', weight: 3, color: '#1d4ed8', enabled: true },
  { id: 'nat-mexico', name: 'México', icon: '🇲🇽', tier: 'medio', weight: 3, color: '#15803d', enabled: true },
  { id: 'nat-japon', name: 'Japón', icon: '🇯🇵', tier: 'medio', weight: 3, color: '#1e3a8a', enabled: true },
  { id: 'nat-senegal', name: 'Senegal', icon: '🇸🇳', tier: 'medio', weight: 3, color: '#22c55e', enabled: true },
  { id: 'nat-suiza', name: 'Suiza', icon: '🇨🇭', tier: 'medio', weight: 3, color: '#dc2626', enabled: true },
  { id: 'nat-dinamarca', name: 'Dinamarca', icon: '🇩🇰', tier: 'medio', weight: 3, color: '#be123c', enabled: true },
  { id: 'nat-austria', name: 'Austria', icon: '🇦🇹', tier: 'medio', weight: 3, color: '#e11d48', enabled: true },
  { id: 'nat-ecuador', name: 'Ecuador', icon: '🇪🇨', tier: 'medio', weight: 3, color: '#ca8a04', enabled: true },

  // Nivel Reto / Difícil (2 veces)
  { id: 'nat-corea-sur', name: 'Corea del Sur', icon: '🇰🇷', tier: 'reto', weight: 2, color: '#ec4899', enabled: true },
  { id: 'nat-polonia', name: 'Polonia', icon: '🇵🇱', tier: 'reto', weight: 2, color: '#f43f5e', enabled: true },
  { id: 'nat-chile', name: 'Chile', icon: '🇨🇱', tier: 'reto', weight: 2, color: '#dc2626', enabled: true },
  { id: 'nat-nigeria', name: 'Nigeria', icon: '🇳🇬', tier: 'reto', weight: 2, color: '#059669', enabled: true },
  { id: 'nat-turquia', name: 'Turquía', icon: '🇹🇷', tier: 'reto', weight: 2, color: '#b91c1c', enabled: true },
  { id: 'nat-noruega', name: 'Noruega', icon: '🇳🇴', tier: 'reto', weight: 2, color: '#2563eb', enabled: true },
  { id: 'nat-suecia', name: 'Suecia', icon: '🇸🇪', tier: 'reto', weight: 2, color: '#eab308', enabled: true },
  { id: 'nat-costa-marfil', name: 'Costa de Marfil', icon: '🇨🇮', tier: 'reto', weight: 2, color: '#ea580c', enabled: true },
];

// Exact club pool provided by the user with exact frequencies
export const DEFAULT_CLUB_TEAMS: TeamEntry[] = [
  { id: 'club-real-madrid', name: 'Real Madrid', icon: '👑', tier: 'elite', weight: 1, color: '#e2e8f0', enabled: true },
  { id: 'club-psg', name: 'Paris Saint-Germain (PSG)', icon: '🗼', tier: 'elite', weight: 1, color: '#1d4ed8', enabled: true },
  { id: 'club-atletico', name: 'Atlético de Madrid', icon: '🔴', tier: 'elite', weight: 1, color: '#dc2626', enabled: true },
  { id: 'club-bayern', name: 'Bayern Múnich', icon: '🦁', tier: 'fuerte', weight: 2, color: '#b91c1c', enabled: true },
  { id: 'club-arsenal', name: 'Arsenal', icon: '🔫', tier: 'fuerte', weight: 2, color: '#ef4444', enabled: true },
  { id: 'club-barcelona', name: 'FC Barcelona', icon: '🔵', tier: 'fuerte', weight: 2, color: '#1e40af', enabled: true },
  { id: 'club-liverpool', name: 'Liverpool', icon: '🦅', tier: 'fuerte', weight: 2, color: '#be123c', enabled: true },
  { id: 'club-inter', name: 'Inter de Milán', icon: '🐍', tier: 'medio', weight: 3, color: '#1d4ed8', enabled: true },
  { id: 'club-man-city', name: 'Manchester City', icon: '🩵', tier: 'medio', weight: 3, color: '#38bdf8', enabled: true },
  { id: 'club-dortmund', name: 'Borussia Dortmund', icon: '🐝', tier: 'medio', weight: 3, color: '#eab308', enabled: true },
  { id: 'club-roma', name: 'Roma', icon: '🐺', tier: 'medio', weight: 3, color: '#991b1b', enabled: true },
  { id: 'club-milan', name: 'AC Milan', icon: '⚫', tier: 'medio', weight: 3, color: '#dc2626', enabled: true },
  { id: 'club-chelsea', name: 'Chelsea', icon: '🦁', tier: 'medio', weight: 3, color: '#2563eb', enabled: true },
  { id: 'club-tottenham', name: 'Tottenham Hotspur', icon: '🐓', tier: 'fuerte', weight: 2, color: '#64748b', enabled: true },
  { id: 'club-aston-villa', name: 'Aston Villa', icon: '🛡️', tier: 'fuerte', weight: 2, color: '#7c2d12', enabled: true },
  { id: 'club-villarreal', name: 'Villarreal', icon: '💛', tier: 'medio', weight: 2, color: '#facc15', enabled: true },
  { id: 'club-betis', name: 'Real Betis', icon: '💚', tier: 'medio', weight: 2, color: '#16a34a', enabled: true },
  { id: 'club-porto', name: 'Porto', icon: '🐉', tier: 'medio', weight: 2, color: '#0284c7', enabled: true },
  { id: 'club-como', name: 'Como', icon: '🌊', tier: 'reto', weight: 2, color: '#0ea5e9', enabled: true },
  { id: 'club-sporting', name: 'Sporting CP', icon: '🦁', tier: 'medio', weight: 2, color: '#15803d', enabled: true },
  { id: 'club-newcastle', name: 'Newcastle', icon: '🦓', tier: 'fuerte', weight: 1, color: '#334155', enabled: true },
  { id: 'club-leverkusen', name: 'Bayer Leverkusen', icon: '💊', tier: 'fuerte', weight: 1, color: '#e11d48', enabled: true },
  { id: 'club-juventus', name: 'Juventus', icon: '🏁', tier: 'fuerte', weight: 1, color: '#475569', enabled: true },
  { id: 'club-napoli', name: 'Napoli', icon: '🌋', tier: 'fuerte', weight: 1, color: '#0284c7', enabled: true },
  { id: 'club-galatasaray', name: 'Galatasaray', icon: '🔥', tier: 'reto', weight: 1, color: '#d97706', enabled: true },
  { id: 'club-benfica', name: 'Benfica', icon: '🦅', tier: 'medio', weight: 1, color: '#dc2626', enabled: true },
  { id: 'club-al-hilal', name: 'Al-Hilal', icon: '🌙', tier: 'reto', weight: 1, color: '#2563eb', enabled: true },
  { id: 'club-al-nassr', name: 'Al-Nassr', icon: '⭐', tier: 'reto', weight: 1, color: '#eab308', enabled: true },
  { id: 'club-miami', name: 'Inter Miami', icon: '🦩', tier: 'reto', weight: 1, color: '#ec4899', enabled: true },
  { id: 'club-fenerbahce', name: 'Fenerbahçe', icon: '🐤', tier: 'reto', weight: 1, color: '#ca8a04', enabled: true },
  { id: 'club-monaco', name: 'AS Monaco', icon: '👑', tier: 'medio', weight: 1, color: '#ef4444', enabled: true },
  { id: 'club-athletic', name: 'Athletic Club', icon: '🦁', tier: 'medio', weight: 1, color: '#b91c1c', enabled: true },
];
