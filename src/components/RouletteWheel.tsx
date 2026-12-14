import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles, Zap, RotateCw } from 'lucide-react';
import { playTick, playWinFanfare } from '../utils/sound';

export interface WheelItem {
  id: string;
  label: string;
  icon?: string;
  color: string;
  weight: number;
  badge?: string;
}

interface RouletteWheelProps {
  items: WheelItem[];
  title?: string;
  subtitle?: string;
  spinButtonLabel?: string;
  soundEnabled: boolean;
  disabled?: boolean;
  onResult: (item: WheelItem) => void;
  size?: number;
}

interface ExpandedSlice {
  item: WheelItem;
  sliceKey: string;
}

/**
 * Interleaves weighted slices evenly around the wheel so identical teams
 * are spread out rather than clustered together.
 */
function buildInterleavedSlices(items: WheelItem[]): ExpandedSlice[] {
  const valid = items.filter((i) => i.weight > 0);
  if (valid.length === 0) return [];

  const buckets = valid.map((item) => ({
    item,
    remaining: Math.max(1, Math.round(item.weight)),
  }));

  // Sort largest weight first so distribution is maximally balanced
  buckets.sort((a, b) => b.remaining - a.remaining);

  const total = buckets.reduce((sum, b) => sum + b.remaining, 0);
  const result: ExpandedSlice[] = [];
  let count = 0;

  while (result.length < total) {
    let addedInPass = false;
    for (const bucket of buckets) {
      if (bucket.remaining > 0) {
        result.push({ item: bucket.item, sliceKey: `${bucket.item.id}-${count++}` });
        bucket.remaining--;
        addedInPass = true;
      }
    }
    if (!addedInPass) break;
  }

  return result;
}

function secureRandomIndex(max: number): number {
  if (max <= 1) return 0;
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return arr[0] % max;
  }
  return Math.floor(Math.random() * max);
}

const FALLBACK_COLORS = [
  '#2563eb',
  '#059669',
  '#d97706',
  '#dc2626',
  '#7c3aed',
  '#0891b2',
  '#e11d48',
  '#4f46e5',
  '#16a34a',
  '#ea580c',
];

export const RouletteWheel: React.FC<RouletteWheelProps> = ({
  items,
  title,
  subtitle,
  spinButtonLabel = '¡Girar Ruleta!',
  soundEnabled,
  disabled = false,
  onResult,
  size = 370,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rotationRef = useRef<number>(0);
  const animFrameRef = useRef<number | null>(null);
  const [isSpinning, setIsSpinning] = useState(false);
  const [fastMode, setFastMode] = useState(false);
  const [currentPointerLabel, setCurrentPointerLabel] = useState<string>('');
  const [lastWinner, setLastWinner] = useState<WheelItem | null>(null);
  const [responsiveSize, setResponsiveSize] = useState<number>(size);

  useEffect(() => {
    const updateSize = () => {
      const containerW = containerRef.current?.clientWidth ?? window.innerWidth - 48;
      const clamped = Math.max(250, Math.min(size, Math.floor(containerW - 8)));
      setResponsiveSize(clamped);
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [size]);

  const slices = useMemo(() => buildInterleavedSlices(items), [items]);
  const totalSlices = slices.length;

  const getSliceAtRotation = (rot: number): ExpandedSlice | null => {
    if (slices.length === 0) return null;
    const sliceAngle = (2 * Math.PI) / slices.length;
    const normalized =
      (((-Math.PI / 2 - rot) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const idx = Math.floor(normalized / sliceAngle) % slices.length;
    return slices[idx] ?? null;
  };

  const drawWheel = (rot: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const displaySize = responsiveSize;
    if (canvas.width !== displaySize * dpr || canvas.height !== displaySize * dpr) {
      canvas.width = displaySize * dpr;
      canvas.height = displaySize * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, displaySize, displaySize);

    const cx = displaySize / 2;
    const cy = displaySize / 2;
    const outerRadius = displaySize / 2 - 10;

    // Outer metallic rim
    const rimGrad = ctx.createLinearGradient(0, 0, displaySize, displaySize);
    rimGrad.addColorStop(0, '#fbbf24');
    rimGrad.addColorStop(0.5, '#f59e0b');
    rimGrad.addColorStop(1, '#b45309');
    ctx.beginPath();
    ctx.arc(cx, cy, outerRadius + 6, 0, 2 * Math.PI);
    ctx.fillStyle = rimGrad;
    ctx.fill();

    const radius = outerRadius - 2;

    if (slices.length === 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Sin opciones en la ruleta', cx, cy);
      ctx.restore();
      return;
    }

    const sliceAngle = (2 * Math.PI) / slices.length;

    slices.forEach((slice, i) => {
      const startAngle = rot + i * sliceAngle;
      const endAngle = startAngle + sliceAngle;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, startAngle, endAngle);
      ctx.closePath();

      const baseColor = slice.item.color || FALLBACK_COLORS[i % FALLBACK_COLORS.length];
      ctx.fillStyle = baseColor;
      ctx.fill();

      // Subtle alternating dark/light overlay so adjacent slices separate cleanly
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.06)';
      ctx.fill();

      ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.lineWidth = slices.length > 35 ? 0.75 : 1.5;
      ctx.stroke();

      // Label along the radius
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(startAngle + sliceAngle / 2);

      const fontSize =
        slices.length > 48 ? 8.5 : slices.length > 30 ? 10 : slices.length > 16 ? 11.5 : 14;
      ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';

      const iconPart = slice.item.icon ? `${slice.item.icon} ` : '';
      const rawText = `${iconPart}${slice.item.label}`;
      const maxChars = slices.length > 40 ? 15 : 19;
      const labelText = rawText.length > maxChars ? `${rawText.slice(0, maxChars - 1)}…` : rawText;

      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 3;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(labelText, radius - 10, 0);
      ctx.restore();
    });

    // Rim studs (pegs)
    const pegCount = Math.min(slices.length, 36);
    for (let i = 0; i < pegCount; i++) {
      const a = rot + (i * 2 * Math.PI) / pegCount;
      const px = cx + Math.cos(a) * (radius + 2);
      const py = cy + Math.sin(a) * (radius + 2);
      ctx.beginPath();
      ctx.arc(px, py, 2.2, 0, 2 * Math.PI);
      ctx.fillStyle = '#fef3c7';
      ctx.fill();
    }

    // Center hub
    const hubRadius = Math.max(24, displaySize * 0.085);
    const hubGrad = ctx.createRadialGradient(cx - 5, cy - 5, 4, cx, cy, hubRadius);
    hubGrad.addColorStop(0, '#1e293b');
    hubGrad.addColorStop(1, '#020617');
    ctx.beginPath();
    ctx.arc(cx, cy, hubRadius, 0, 2 * Math.PI);
    ctx.fillStyle = hubGrad;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#fbbf24';
    ctx.stroke();

    ctx.fillStyle = '#fbbf24';
    ctx.font = '800 13px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FIFA', cx, cy);

    ctx.restore();
  };

  useEffect(() => {
    drawWheel(rotationRef.current);
    const current = getSliceAtRotation(rotationRef.current);
    if (current) {
      setCurrentPointerLabel(`${current.item.icon ? current.item.icon + ' ' : ''}${current.item.label}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slices, responsiveSize]);

  useEffect(() => {
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  const handleSpin = () => {
    if (isSpinning || disabled || slices.length === 0) return;

    setIsSpinning(true);
    setLastWinner(null);

    const targetIdx = secureRandomIndex(slices.length);
    const sliceAngle = (2 * Math.PI) / slices.length;
    const innerOffset = (0.18 + Math.random() * 0.64) * sliceAngle;

    const desiredMod =
      (((-Math.PI / 2 - (targetIdx * sliceAngle + innerOffset)) % (2 * Math.PI)) + 2 * Math.PI) %
      (2 * Math.PI);

    const startRot = rotationRef.current;
    const startMod = ((startRot % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const forwardDelta = (desiredMod - startMod + 2 * Math.PI) % (2 * Math.PI);
    const fullSpins = fastMode ? 4 : 7 + secureRandomIndex(3);
    const totalDelta = fullSpins * 2 * Math.PI + forwardDelta;
    const duration = fastMode ? 1400 : 4100;

    const startTime = performance.now();
    let lastTickSliceKey = '';

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Quintic ease-out for satisfying suspenseful slowdown
      const eased = 1 - Math.pow(1 - t, 4.2);
      const currentRot = startRot + totalDelta * eased;
      rotationRef.current = currentRot;
      drawWheel(currentRot);

      const underPointer = getSliceAtRotation(currentRot);
      if (underPointer && underPointer.sliceKey !== lastTickSliceKey) {
        lastTickSliceKey = underPointer.sliceKey;
        setCurrentPointerLabel(
          `${underPointer.item.icon ? underPointer.item.icon + ' ' : ''}${underPointer.item.label}`
        );
        // Pitch slightly rises as wheel slows down
        playTick(soundEnabled, 520 + t * 240);
      }

      if (t < 1) {
        animFrameRef.current = requestAnimationFrame(animate);
      } else {
        setIsSpinning(false);
        const winnerSlice = getSliceAtRotation(rotationRef.current) ?? slices[targetIdx];
        if (winnerSlice) {
          setLastWinner(winnerSlice.item);
          playWinFanfare(soundEnabled);
          onResult(winnerSlice.item);
        }
      }
    };

    animFrameRef.current = requestAnimationFrame(animate);
  };

  return (
    <div ref={containerRef} className="w-full flex flex-col items-center">
      {(title || subtitle) && (
        <div className="text-center mb-3">
          {title && <h3 className="text-lg font-bold text-white font-display">{title}</h3>}
          {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
        </div>
      )}

      {/* Live ticker badge */}
      <div className="mb-2 min-h-[32px] flex items-center justify-center">
        {isSpinning ? (
          <span className="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-200 text-sm font-semibold tracking-wide">
            {currentPointerLabel || 'Girando…'}
          </span>
        ) : lastWinner ? (
          <span className="px-3.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-sm font-bold flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
            Salió: {lastWinner.icon ? `${lastWinner.icon} ` : ''}
            {lastWinner.label}
          </span>
        ) : (
          <span className="text-xs text-slate-400">
            {items.length} opciones · {totalSlices} casillas totales en la ruleta
          </span>
        )}
      </div>

      {/* Wheel container with fixed top pointer */}
      <div className="relative flex items-center justify-center my-1">
        {/* Top Pointer */}
        <div
          className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 drop-shadow-[0_4px_8px_rgba(0,0,0,0.85)]"
          aria-hidden="true"
        >
          <svg width="34" height="32" viewBox="0 0 34 32">
            <polygon
              points="17,30 3,4 31,4"
              fill="#fbbf24"
              stroke="#0f172a"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <canvas
          ref={canvasRef}
          style={{ width: responsiveSize, height: responsiveSize }}
          className={`rounded-full shadow-[0_0_50px_rgba(15,23,42,0.9)] transition-transform ${
            isSpinning ? 'scale-[1.01]' : ''
          }`}
        />
      </div>

      {/* Controls */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={handleSpin}
          disabled={isSpinning || disabled || slices.length === 0}
          className="px-6 py-3 rounded-xl font-display font-bold text-base bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 text-slate-950 shadow-lg shadow-amber-500/25 hover:brightness-110 active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed transition flex items-center gap-2 cursor-pointer"
        >
          <RotateCw className={`w-5 h-5 ${isSpinning ? 'animate-spin' : ''}`} />
          {isSpinning ? 'Girando…' : spinButtonLabel}
        </button>

        <button
          type="button"
          onClick={() => setFastMode((f) => !f)}
          disabled={isSpinning}
          title="Activar giro rápido (1.4s)"
          className={`px-3 py-2.5 rounded-xl text-xs font-semibold border transition flex items-center gap-1.5 cursor-pointer ${
            fastMode
              ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
              : 'bg-slate-800/70 border-slate-700 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          {fastMode ? 'Rápido ON' : 'Giro normal'}
        </button>
      </div>
    </div>
  );
};
