import { Download, Gauge, Scissors, ShieldCheck, Sliders, Volume2 } from 'lucide-react';
import type { Dict } from '../i18n';
import { clamp, formatTime, type AudioProcessOptions } from '../utils/audioDsp';

interface ControlPanelProps {
  t: Dict;
  durationSec: number;
  options: AudioProcessOptions;
  isExporting: boolean;
  onChange: (patch: Partial<AudioProcessOptions>) => void;
  onExport: () => void;
}

const GAIN_PRESETS = [100, 150, 200, 250];
const SPEED_PRESETS = [0.75, 1.0, 1.25, 1.5];

export function ControlPanel({
  t,
  durationSec,
  options,
  isExporting,
  onChange,
  onExport,
}: ControlPanelProps) {
  return (
    <aside className="flex flex-col justify-between gap-3 rounded-xl border border-white/10 bg-[#111216] p-3.5">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between border-b border-white/10 pb-2">
          <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-zinc-100">
            <Sliders className="h-3.5 w-3.5 text-violet-400" />
            <span>{t.panelTitle}</span>
          </div>
          <span className="rounded bg-violet-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-violet-300">
            DSP 32-bit
          </span>
        </div>

        {/* Fine Trim Range */}
        <div className="rounded-lg border border-white/10 bg-[#09090b] p-2.5">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-zinc-300">
            <Scissors className="h-3.5 w-3.5 text-violet-400" />
            <span>{t.trimRange}</span>
          </div>
          <div className="space-y-2">
            <div>
              <div className="mb-1 flex justify-between font-mono text-[10px]">
                <span className="text-zinc-400">{t.startLabel}</span>
                <span className="text-violet-300">{formatTime(options.startSec)}</span>
              </div>
              <input
                type="range"
                data-testid="slider-start"
                min={0}
                max={Math.max(0.1, Number((options.endSec - 0.3).toFixed(2)))}
                step={0.05}
                value={options.startSec}
                onChange={(e) =>
                  onChange({ startSec: clamp(Number(e.target.value), 0, options.endSec - 0.3) })
                }
                className="studio-range studio-range-violet w-full"
              />
            </div>
            <div>
              <div className="mb-1 flex justify-between font-mono text-[10px]">
                <span className="text-zinc-400">{t.endLabel}</span>
                <span className="text-teal-300">{formatTime(options.endSec)}</span>
              </div>
              <input
                type="range"
                data-testid="slider-end"
                min={Math.min(durationSec, Number((options.startSec + 0.3).toFixed(2)))}
                max={Number(durationSec.toFixed(2))}
                step={0.05}
                value={options.endSec}
                onChange={(e) =>
                  onChange({ endSec: clamp(Number(e.target.value), options.startSec + 0.3, durationSec) })
                }
                className="studio-range w-full"
              />
            </div>
          </div>
        </div>

        {/* Volume Boost */}
        <div className="rounded-lg border border-white/10 bg-[#09090b] p-2.5">
          <div className="mb-1.5 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-300">
              <Volume2 className="h-3.5 w-3.5 text-teal-400" />
              <span>{t.volumeBoost}</span>
            </div>
            <span
              data-testid="gain-value"
              className={`font-mono text-xs font-bold ${
                options.gainPercent > 150 ? 'text-amber-300' : 'text-teal-300'
              }`}
            >
              {options.gainPercent}%
            </span>
          </div>
          <input
            type="range"
            data-testid="slider-gain"
            min={50}
            max={250}
            step={5}
            value={options.gainPercent}
            onChange={(e) => onChange({ gainPercent: Number(e.target.value) })}
            className="studio-range w-full"
          />
          <div className="mt-2 flex items-center justify-between gap-1">
            {GAIN_PRESETS.map((g) => (
              <button
                key={g}
                type="button"
                data-testid={`gain-preset-${g}`}
                onClick={() => onChange({ gainPercent: g })}
                className={`flex-1 rounded-md border py-0.5 font-mono text-[10px] font-semibold transition ${
                  options.gainPercent === g
                    ? 'border-teal-500/50 bg-teal-500/20 text-teal-200'
                    : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {g}%
              </button>
            ))}
          </div>
          {options.gainPercent > 120 && (
            <div className="mt-1.5 font-mono text-[10px] text-amber-300/90">
              ● {t.clipGuardOn}
            </div>
          )}
        </div>

        {/* Fade-In & Fade-Out */}
        <div className="grid grid-cols-2 gap-2 rounded-lg border border-white/10 bg-[#09090b] p-2.5">
          <div>
            <div className="mb-1 flex justify-between font-mono text-[10px]">
              <span className="text-zinc-400">{t.fadeIn}</span>
              <span data-testid="fadein-value" className="text-violet-300">
                {options.fadeInSec.toFixed(1)}s
              </span>
            </div>
            <input
              type="range"
              data-testid="slider-fadein"
              min={0}
              max={3}
              step={0.1}
              value={options.fadeInSec}
              onChange={(e) => onChange({ fadeInSec: Number(e.target.value) })}
              className="studio-range studio-range-violet w-full"
            />
          </div>
          <div>
            <div className="mb-1 flex justify-between font-mono text-[10px]">
              <span className="text-zinc-400">{t.fadeOut}</span>
              <span data-testid="fadeout-value" className="text-teal-300">
                {options.fadeOutSec.toFixed(1)}s
              </span>
            </div>
            <input
              type="range"
              data-testid="slider-fadeout"
              min={0}
              max={3}
              step={0.1}
              value={options.fadeOutSec}
              onChange={(e) => onChange({ fadeOutSec: Number(e.target.value) })}
              className="studio-range w-full"
            />
          </div>
        </div>

        {/* Speed Control */}
        <div className="rounded-lg border border-white/10 bg-[#09090b] p-2.5">
          <div className="mb-1.5 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-300">
              <Gauge className="h-3.5 w-3.5 text-violet-400" />
              <span>{t.speedLabel}</span>
            </div>
            <span data-testid="speed-value" className="font-mono text-xs font-bold text-violet-300">
              {options.speed.toFixed(2)}x
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {SPEED_PRESETS.map((sp) => (
              <button
                key={sp}
                type="button"
                data-testid={`speed-${sp}`}
                onClick={() => onChange({ speed: sp })}
                className={`rounded-md border py-1 font-mono text-[10px] font-semibold transition ${
                  Math.abs(options.speed - sp) < 0.01
                    ? 'border-violet-500/50 bg-violet-500/20 text-violet-200'
                    : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {sp}x
              </button>
            ))}
          </div>
        </div>

        {/* Export Format */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            data-testid="fmt-wav"
            onClick={() => onChange({ format: 'wav-pcm16' })}
            className={`rounded-lg border px-2.5 py-2 text-left transition ${
              options.format === 'wav-pcm16'
                ? 'border-violet-500/60 bg-violet-500/15'
                : 'border-white/10 bg-[#09090b] hover:border-white/20'
            }`}
          >
            <div className="text-[11px] font-bold text-zinc-100">{t.formatLossless}</div>
            <div className="mt-0.5 font-mono text-[9.5px] text-zinc-400">{t.formatLosslessSub}</div>
          </button>
          <button
            type="button"
            data-testid="fmt-compact"
            onClick={() => onChange({ format: 'wav-compact' })}
            className={`rounded-lg border px-2.5 py-2 text-left transition ${
              options.format === 'wav-compact'
                ? 'border-teal-500/60 bg-teal-500/15'
                : 'border-white/10 bg-[#09090b] hover:border-white/20'
            }`}
          >
            <div className="text-[11px] font-bold text-zinc-100">{t.formatCompact}</div>
            <div className="mt-0.5 font-mono text-[9.5px] text-zinc-400">{t.formatCompactSub}</div>
          </button>
        </div>
      </div>

      {/* Export CTA + Zero-Byte Footer */}
      <div className="space-y-2 pt-1">
        <button
          type="button"
          data-testid="btn-export"
          disabled={isExporting}
          onClick={onExport}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 via-indigo-500 to-teal-500 px-4 py-2.5 text-sm font-extrabold text-zinc-950 shadow-lg shadow-violet-500/15 transition hover:brightness-110 disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          <span>{isExporting ? t.exportingBtn : t.exportBtn}</span>
        </button>
        <div className="flex items-center justify-center gap-1.5 font-mono text-[10px] text-zinc-400">
          <ShieldCheck className="h-3.5 w-3.5 text-teal-400" />
          <span>{t.zeroByteFoot}</span>
        </div>
      </div>
    </aside>
  );
}
