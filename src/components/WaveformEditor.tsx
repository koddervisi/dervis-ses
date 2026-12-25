import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileAudio,
  FolderOpen,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import type { Dict } from '../i18n';
import {
  clamp,
  estimateExportBytes,
  formatBytes,
  formatTime,
  type AudioProcessOptions,
} from '../utils/audioDsp';

export interface ExportResult {
  filename: string;
  bytes: number;
  durationSec: number;
  formatLabel: string;
  blob: Blob;
}

interface WaveformEditorProps {
  t: Dict;
  fileName: string;
  sampleRate: number;
  numChannels: number;
  durationSec: number;
  peaks: Float32Array;
  options: AudioProcessOptions;
  playheadSec: number;
  isPlaying: boolean;
  loop: boolean;
  lastExport: ExportResult | null;
  onChangeOptions: (patch: Partial<AudioProcessOptions>) => void;
  onSeek: (sec: number) => void;
  onTogglePlay: () => void;
  onStop: () => void;
  onToggleLoop: () => void;
  onReplaceFile: () => void;
  onRedownload: () => void;
}

export function WaveformEditor({
  t,
  fileName,
  sampleRate,
  numChannels,
  durationSec,
  peaks,
  options,
  playheadSec,
  isPlaying,
  loop,
  lastExport,
  onChangeOptions,
  onSeek,
  onTogglePlay,
  onStop,
  onToggleLoop,
  onReplaceFile,
  onRedownload,
}: WaveformEditorProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [dragging, setDragging] = useState<'start' | 'end' | null>(null);

  const startPct = durationSec > 0 ? (options.startSec / durationSec) * 100 : 0;
  const endPct = durationSec > 0 ? (options.endSec / durationSec) * 100 : 100;
  const playPct = durationSec > 0 ? clamp((playheadSec / durationSec) * 100, 0, 100) : 0;

  const selectionSec = Math.max(0.1, options.endSec - options.startSec);
  const outputDurSec = selectionSec / options.speed;
  const estBytes = estimateExportBytes(
    selectionSec,
    sampleRate,
    numChannels,
    options.speed,
    options.format,
  );

  // High-DPI canvas waveform renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || durationSec <= 0) return;

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.scale(dpr, dpr);

      const w = rect.width;
      const h = rect.height;
      const midY = h / 2;
      ctx.clearRect(0, 0, w, h);

      // Subtle horizontal studio center & guide lines
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(w, midY);
      ctx.moveTo(0, h * 0.2);
      ctx.lineTo(w, h * 0.2);
      ctx.moveTo(0, h * 0.8);
      ctx.lineTo(w, h * 0.8);
      ctx.stroke();

      const selX1 = (options.startSec / durationSec) * w;
      const selX2 = (options.endSec / durationSec) * w;

      // Active selection backdrop tint
      const bgGrad = ctx.createLinearGradient(selX1, 0, selX2, 0);
      bgGrad.addColorStop(0, 'rgba(139, 92, 246, 0.14)');
      bgGrad.addColorStop(1, 'rgba(20, 184, 166, 0.14)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(selX1, 0, Math.max(2, selX2 - selX1), h);

      // Bars
      const barCount = peaks.length;
      const slotW = w / barCount;
      const barW = Math.max(2, slotW - 1.5);
      const gainScale = options.gainPercent / 100;

      const activeGrad = ctx.createLinearGradient(selX1, 0, selX2, 0);
      activeGrad.addColorStop(0, '#8b5cf6');
      activeGrad.addColorStop(0.55, '#6366f1');
      activeGrad.addColorStop(1, '#14b8a6');

      for (let i = 0; i < barCount; i++) {
        const x = i * slotW;
        const barTime = ((i + 0.5) / barCount) * durationSec;
        const inSelection = barTime >= options.startSec && barTime <= options.endSec;

        let amp = peaks[i];
        if (inSelection) {
          const relInSel = (barTime - options.startSec) / options.speed;
          let fadeMult = 1;
          if (options.fadeInSec > 0 && relInSel < options.fadeInSec) {
            fadeMult *= clamp(relInSel / options.fadeInSec, 0.08, 1);
          }
          const remOut = outputDurSec - relInSel;
          if (options.fadeOutSec > 0 && remOut < options.fadeOutSec) {
            fadeMult *= clamp(remOut / options.fadeOutSec, 0.08, 1);
          }
          amp = amp * gainScale * fadeMult;
        }

        const isHot = inSelection && amp > 0.94;
        const clampedAmp = clamp(amp, 0.03, 0.98);
        const barH = Math.max(4, clampedAmp * (h - 24));
        const y = midY - barH / 2;

        if (!inSelection) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
        } else if (isHot) {
          ctx.fillStyle = '#f59e0b';
        } else {
          ctx.fillStyle = activeGrad;
        }

        ctx.beginPath();
        ctx.roundRect(x + 0.75, y, barW, barH, 2);
        ctx.fill();
      }

      // Visual Fade-In and Fade-Out envelope curves inside selection
      const fadeInPx = clamp((options.fadeInSec * options.speed / durationSec) * w, 0, (selX2 - selX1) * 0.5);
      const fadeOutPx = clamp((options.fadeOutSec * options.speed / durationSec) * w, 0, (selX2 - selX1) * 0.5);

      if (fadeInPx > 2) {
        ctx.fillStyle = 'rgba(139, 92, 246, 0.22)';
        ctx.beginPath();
        ctx.moveTo(selX1, 0);
        ctx.lineTo(selX1 + fadeInPx, 0);
        ctx.quadraticCurveTo(selX1 + fadeInPx * 0.35, h * 0.25, selX1, h);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(196, 181, 253, 0.85)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(selX1, h - 8);
        ctx.quadraticCurveTo(selX1 + fadeInPx * 0.45, h * 0.35, selX1 + fadeInPx, 10);
        ctx.stroke();
      }

      if (fadeOutPx > 2) {
        ctx.fillStyle = 'rgba(20, 184, 166, 0.22)';
        ctx.beginPath();
        ctx.moveTo(selX2, 0);
        ctx.lineTo(selX2 - fadeOutPx, 0);
        ctx.quadraticCurveTo(selX2 - fadeOutPx * 0.35, h * 0.25, selX2, h);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(94, 234, 212, 0.85)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(selX2 - fadeOutPx, 10);
        ctx.quadraticCurveTo(selX2 - fadeOutPx * 0.45, h * 0.35, selX2, h - 8);
        ctx.stroke();
      }
    };

    draw();
    const obs = new ResizeObserver(draw);
    obs.observe(canvas);
    return () => obs.disconnect();
  }, [peaks, durationSec, options, outputDurSec]);

  // Pointer drag for start/end trim handles
  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: PointerEvent) => {
      const box = containerRef.current?.getBoundingClientRect();
      if (!box || box.width <= 0) return;
      const ratio = clamp((e.clientX - box.left) / box.width, 0, 1);
      const sec = Number((ratio * durationSec).toFixed(2));
      if (dragging === 'start') {
        const nextStart = clamp(sec, 0, Math.max(0, options.endSec - 0.3));
        onChangeOptions({ startSec: nextStart });
      } else {
        const nextEnd = clamp(sec, Math.min(durationSec, options.startSec + 0.3), durationSec);
        onChangeOptions({ endSec: nextEnd });
      }
    };
    const onUp = () => setDragging(null);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [dragging, durationSec, options.startSec, options.endSec, onChangeOptions]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragging) return;
    const box = containerRef.current?.getBoundingClientRect();
    if (!box || box.width <= 0) return;
    const ratio = clamp((e.clientX - box.left) / box.width, 0, 1);
    onSeek(ratio * durationSec);
  };

  const applyPreset = (kind: 'ringtone' | 'chorus' | 'full') => {
    if (kind === 'full') {
      onChangeOptions({ startSec: 0, endSec: Number(durationSec.toFixed(2)), fadeInSec: 0.2, fadeOutSec: 0.4 });
      return;
    }
    if (kind === 'ringtone') {
      const start = Math.min(1.0, durationSec * 0.15);
      const end = Math.min(durationSec, start + Math.min(4.0, durationSec - start));
      onChangeOptions({
        startSec: Number(start.toFixed(2)),
        endSec: Number(end.toFixed(2)),
        fadeInSec: 0.4,
        fadeOutSec: 0.6,
      });
      return;
    }
    const start = Math.min(2.0, durationSec * 0.25);
    const end = Math.min(durationSec, start + Math.min(3.0, durationSec - start));
    onChangeOptions({
      startSec: Number(start.toFixed(2)),
      endSec: Number(end.toFixed(2)),
      fadeInSec: 0.3,
      fadeOutSec: 0.5,
    });
  };

  // Ruler ticks (5 evenly spaced timestamps)
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((r) => formatTime(r * durationSec));

  return (
    <section className="flex flex-col gap-3">
      {/* File Header Card */}
      <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#111216] px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-violet-500/30 bg-violet-500/15 text-violet-300">
            <FileAudio className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <div data-testid="track-name" className="truncate text-sm font-bold text-zinc-100">
              {fileName}
            </div>
            <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-400">
              <span>{(sampleRate / 1000).toFixed(1)} kHz</span>
              <span>•</span>
              <span>{numChannels > 1 ? t.stereoLabel : t.monoLabel}</span>
              <span>•</span>
              <span>{formatTime(durationSec)}</span>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onReplaceFile}
          className="flex shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-teal-500/40 hover:text-teal-300"
        >
          <FolderOpen className="h-3.5 w-3.5" />
          <span>{t.replaceFile}</span>
        </button>
      </div>

      {/* Main Interactive Waveform Stage */}
      <div className="flex flex-col rounded-xl border border-white/10 bg-[#111216] p-3.5">
        <div className="mb-2 flex items-center justify-between text-[11px] text-zinc-400">
          <span>{t.dragHint}</span>
          <span className="font-mono text-teal-300">
            {formatTime(options.startSec)} → {formatTime(options.endSec)}
          </span>
        </div>

        {/* Interactive Canvas + Draggable Trim Handles */}
        <div
          ref={containerRef}
          onClick={handleCanvasClick}
          data-testid="waveform-stage"
          className="relative h-[228px] w-full cursor-crosshair select-none overflow-hidden rounded-xl border border-white/10 bg-[#09090b]"
        >
          <canvas ref={canvasRef} className="h-full w-full" />

          {/* Left dim veil */}
          <div
            className="pointer-events-none absolute inset-y-0 left-0 bg-black/45"
            style={{ width: `${startPct}%` }}
          />
          {/* Right dim veil */}
          <div
            className="pointer-events-none absolute inset-y-0 right-0 bg-black/45"
            style={{ width: `${Math.max(0, 100 - endPct)}%` }}
          />

          {/* Selection Top & Bottom Accent Border */}
          <div
            className="pointer-events-none absolute inset-y-0 border-y-2 border-violet-500/60"
            style={{ left: `${startPct}%`, width: `${Math.max(0.5, endPct - startPct)}%` }}
          />

          {/* Playhead */}
          <div
            className="pointer-events-none absolute inset-y-0 w-0.5 bg-teal-300 shadow-[0_0_10px_rgba(20,184,166,0.9)]"
            style={{ left: `${playPct}%` }}
          >
            <div className="absolute -left-[4px] top-0 h-2.5 w-2.5 rounded-full bg-teal-300" />
          </div>

          {/* Draggable Start Handle */}
          <button
            type="button"
            data-testid="handle-start"
            aria-label={t.startLabel}
            onPointerDown={(e) => {
              e.stopPropagation();
              setDragging('start');
            }}
            onClick={(e) => e.stopPropagation()}
            style={{ left: `calc(${startPct}% - 9px)` }}
            className="group absolute inset-y-0 z-10 flex w-[18px] cursor-ew-resize items-center justify-center focus:outline-none"
          >
            <span className="h-full w-1 bg-violet-400 shadow-[0_0_12px_rgba(139,92,246,0.9)]" />
            <span className="absolute top-2 left-2.5 rounded bg-violet-600 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white shadow">
              {formatTime(options.startSec)}
            </span>
            <span className="absolute flex h-8 w-3.5 items-center justify-center rounded-md border border-violet-300/70 bg-violet-600 shadow-md">
              <span className="h-3.5 w-0.5 rounded-full bg-white/90" />
            </span>
          </button>

          {/* Draggable End Handle */}
          <button
            type="button"
            data-testid="handle-end"
            aria-label={t.endLabel}
            onPointerDown={(e) => {
              e.stopPropagation();
              setDragging('end');
            }}
            onClick={(e) => e.stopPropagation()}
            style={{ left: `calc(${endPct}% - 9px)` }}
            className="group absolute inset-y-0 z-10 flex w-[18px] cursor-ew-resize items-center justify-center focus:outline-none"
          >
            <span className="h-full w-1 bg-teal-400 shadow-[0_0_12px_rgba(20,184,166,0.9)]" />
            <span className="absolute bottom-2 right-2.5 rounded bg-teal-600 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white shadow">
              {formatTime(options.endSec)}
            </span>
            <span className="absolute flex h-8 w-3.5 items-center justify-center rounded-md border border-teal-200/70 bg-teal-600 shadow-md">
              <span className="h-3.5 w-0.5 rounded-full bg-white/90" />
            </span>
          </button>
        </div>

        {/* Ruler Timestamps */}
        <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-zinc-500">
          {ticks.map((tk, idx) => (
            <span key={idx}>{tk}</span>
          ))}
        </div>

        {/* Transport + Quick Ringtone Presets */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="btn-play"
              onClick={onTogglePlay}
              className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-500 to-teal-500 px-3.5 py-1.5 text-xs font-bold text-zinc-950 transition hover:brightness-110"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? t.pause : t.playSelection}</span>
            </button>

            <button
              type="button"
              onClick={onStop}
              title={t.stop}
              className="flex items-center justify-center rounded-lg border border-white/10 bg-[#09090b] p-1.5 text-zinc-300 transition hover:border-white/25 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={onToggleLoop}
              className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                loop
                  ? 'border-teal-500/45 bg-teal-500/15 text-teal-300'
                  : 'border-white/10 bg-[#09090b] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Repeat className="h-3.5 w-3.5" />
              <span>{t.loop}</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="preset-ringtone"
              onClick={() => applyPreset('ringtone')}
              className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] font-semibold text-zinc-300 transition hover:border-violet-500/45 hover:text-violet-200"
            >
              {t.presetRingtone}
            </button>
            <button
              type="button"
              data-testid="preset-chorus"
              onClick={() => applyPreset('chorus')}
              className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] font-semibold text-zinc-300 transition hover:border-teal-500/45 hover:text-teal-200"
            >
              {t.presetChorus}
            </button>
            <button
              type="button"
              data-testid="preset-full"
              onClick={() => applyPreset('full')}
              className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] font-semibold text-zinc-300 transition hover:border-white/30 hover:text-white"
            >
              {t.presetFull}
            </button>
          </div>
        </div>
      </div>

      {/* Telemetry Strip */}
      <div className="grid grid-cols-4 gap-2.5">
        <div className="rounded-xl border border-white/10 bg-[#111216] px-3 py-2">
          <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
            {t.sourceLabel}
          </div>
          <div className="mt-0.5 font-mono text-sm font-bold text-zinc-100">
            {formatTime(durationSec)}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#111216] px-3 py-2">
          <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
            {t.selectionLabel}
          </div>
          <div className="mt-0.5 font-mono text-sm font-bold text-violet-300">
            {selectionSec.toFixed(2)}s
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#111216] px-3 py-2">
          <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
            {t.outputDurLabel}
          </div>
          <div className="mt-0.5 font-mono text-sm font-bold text-teal-300">
            {outputDurSec.toFixed(2)}s
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#111216] px-3 py-2">
          <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
            {t.estSizeLabel}
          </div>
          <div className="mt-0.5 font-mono text-sm font-bold text-zinc-100">
            {formatBytes(estBytes)}
          </div>
        </div>
      </div>

      {/* Export Proof Card */}
      {lastExport && (
        <div
          data-testid="export-success-card"
          className="flex items-center justify-between gap-3 rounded-xl border border-teal-500/35 bg-teal-500/10 px-3.5 py-2.5"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-teal-400" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-teal-200">{t.exportedTitle}</span>
                <span className="inline-flex items-center gap-1 rounded-full border border-teal-400/35 bg-teal-400/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-teal-200">
                  <ShieldCheck className="h-3 w-3" />
                  {t.exportedProof}
                </span>
              </div>
              <div className="mt-0.5 truncate font-mono text-[11px] text-zinc-300">
                {lastExport.filename} • {formatBytes(lastExport.bytes)} • {lastExport.durationSec.toFixed(2)}s ({lastExport.formatLabel})
              </div>
            </div>
          </div>
          <button
            type="button"
            data-testid="btn-redownload"
            onClick={onRedownload}
            className="flex shrink-0 items-center gap-1.5 rounded-lg bg-teal-500 px-3 py-1.5 text-xs font-bold text-zinc-950 transition hover:bg-teal-400"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{t.downloadAgain}</span>
          </button>
        </div>
      )}
    </section>
  );
}
