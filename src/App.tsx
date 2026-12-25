import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioWaveform, Film, Scissors, ShieldCheck, Sparkles, Upload, Volume2 } from 'lucide-react';
import { ControlPanel } from './components/ControlPanel';
import { TopBar } from './components/TopBar';
import { WaveformEditor, type ExportResult } from './components/WaveformEditor';
import { detectInitialLang, I18N, type Lang } from './i18n';
import {
  buildOutputFilename,
  computeWaveformPeaks,
  encodeProcessedAudio,
  processAudioChannels,
  synthesizeDemoAudio,
  type AudioProcessOptions,
} from './utils/audioDsp';

interface LoadedTrack {
  name: string;
  sampleRate: number;
  channels: Float32Array[];
  durationSec: number;
  peaks: Float32Array;
}

const DEFAULT_OPTIONS: AudioProcessOptions = {
  startSec: 0,
  endSec: 8,
  gainPercent: 100,
  fadeInSec: 0.3,
  fadeOutSec: 0.5,
  speed: 1.0,
  format: 'wav-pcm16',
};

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export default function App() {
  const [lang, setLang] = useState<Lang>(() => detectInitialLang());
  const [track, setTrack] = useState<LoadedTrack | null>(null);
  const [options, setOptions] = useState<AudioProcessOptions>(DEFAULT_OPTIONS);
  const [playheadSec, setPlayheadSec] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loop, setLoop] = useState(false);
  const [isDecoding, setIsDecoding] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [lastExport, setLastExport] = useState<ExportResult | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const rafRef = useRef<number | null>(null);

  const t = I18N[lang];

  const getAudioContext = useCallback(() => {
    if (!audioCtxRef.current) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtxRef.current = new Ctx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      void audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
  }, []);

  const stopPlayback = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.onended = null;
        sourceNodeRef.current.stop();
        sourceNodeRef.current.disconnect();
      } catch {
        // already stopped
      }
      sourceNodeRef.current = null;
    }
    setIsPlaying(false);
  }, []);

  useEffect(() => () => stopPlayback(), [stopPlayback]);

  const handleLangChange = (next: Lang) => {
    setLang(next);
    try {
      localStorage.setItem('dervis-ses-lang', next);
    } catch {
      // ignore storage errors
    }
    const url = new URL(window.location.href);
    url.searchParams.set('lang', next);
    window.history.replaceState({}, '', url.toString());
  };

  const loadChannelsIntoStudio = useCallback(
    (name: string, channels: Float32Array[], sampleRate: number, durationSec: number) => {
      stopPlayback();
      const peaks = computeWaveformPeaks(channels, 140);
      setTrack({ name, sampleRate, channels, durationSec, peaks });
      setOptions({
        startSec: 0,
        endSec: Number(durationSec.toFixed(2)),
        gainPercent: 100,
        fadeInSec: 0.3,
        fadeOutSec: 0.5,
        speed: 1.0,
        format: 'wav-pcm16',
      });
      setPlayheadSec(0);
      setLastExport(null);
      setErrorMsg(null);
    },
    [stopPlayback],
  );

  const handleLoadDemo = useCallback(() => {
    const demo = synthesizeDemoAudio(44100, 8.0);
    loadChannelsIntoStudio(t.demoFileName, demo.channels, demo.sampleRate, demo.durationSec);
  }, [loadChannelsIntoStudio, t.demoFileName]);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setIsDecoding(true);
    setErrorMsg(null);
    stopPlayback();
    try {
      const arrayBuf = await file.arrayBuffer();
      const ctx = getAudioContext();
      const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
      const channels: Float32Array[] = [];
      for (let ch = 0; ch < decoded.numberOfChannels; ch++) {
        channels.push(new Float32Array(decoded.getChannelData(ch)));
      }
      loadChannelsIntoStudio(file.name, channels, decoded.sampleRate, decoded.duration);
    } catch {
      setErrorMsg(t.decodeError);
    } finally {
      setIsDecoding(false);
    }
  };

  const startPlayback = useCallback(
    (fromSec?: number) => {
      if (!track) return;
      stopPlayback();
      const ctx = getAudioContext();

      const startAt =
        fromSec !== undefined && fromSec >= options.startSec && fromSec < options.endSec - 0.05
          ? fromSec
          : options.startSec;

      const audioBuf = ctx.createBuffer(track.channels.length, track.channels[0].length, track.sampleRate);
      for (let ch = 0; ch < track.channels.length; ch++) {
        audioBuf.getChannelData(ch).set(track.channels[ch]);
      }

      const source = ctx.createBufferSource();
      source.buffer = audioBuf;
      source.playbackRate.value = options.speed;

      const gainNode = ctx.createGain();
      const baseGain = Math.min(2.5, options.gainPercent / 100);
      const playDurReal = Math.max(0.05, (options.endSec - startAt) / options.speed);
      const now = ctx.currentTime;

      const fi = Math.min(options.fadeInSec, playDurReal * 0.5);
      const fo = Math.min(options.fadeOutSec, playDurReal * 0.5);

      if (fi > 0.02 && Math.abs(startAt - options.startSec) < 0.05) {
        gainNode.gain.setValueAtTime(0.001, now);
        gainNode.gain.linearRampToValueAtTime(baseGain, now + fi);
      } else {
        gainNode.gain.setValueAtTime(baseGain, now);
      }
      if (fo > 0.02) {
        gainNode.gain.setValueAtTime(baseGain, now + Math.max(fi, playDurReal - fo));
        gainNode.gain.linearRampToValueAtTime(0.001, now + playDurReal);
      }

      source.connect(gainNode);
      gainNode.connect(ctx.destination);

      const sliceDurSrc = Math.max(0.05, options.endSec - startAt);
      source.start(now, startAt, sliceDurSrc);
      sourceNodeRef.current = source;
      setIsPlaying(true);

      const startedCtxTime = now;
      const tick = () => {
        const elapsed = (ctx.currentTime - startedCtxTime) * options.speed;
        const pos = Math.min(options.endSec, startAt + elapsed);
        setPlayheadSec(pos);
        if (pos < options.endSec - 0.01) {
          rafRef.current = requestAnimationFrame(tick);
        }
      };
      rafRef.current = requestAnimationFrame(tick);

      source.onended = () => {
        if (sourceNodeRef.current !== source) return;
        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        sourceNodeRef.current = null;
        if (loop) {
          startPlayback(options.startSec);
        } else {
          setIsPlaying(false);
          setPlayheadSec(options.startSec);
        }
      };
    },
    [track, options, loop, stopPlayback, getAudioContext],
  );

  const handleTogglePlay = () => {
    if (isPlaying) {
      stopPlayback();
    } else {
      startPlayback(playheadSec);
    }
  };

  const handleStop = () => {
    stopPlayback();
    setPlayheadSec(options.startSec);
  };

  const handleChangeOptions = useCallback(
    (patch: Partial<AudioProcessOptions>) => {
      setOptions((prev) => {
        const next = { ...prev, ...patch };
        return next;
      });
      if (patch.startSec !== undefined) {
        setPlayheadSec(patch.startSec);
      }
    },
    [],
  );

  const handleExport = () => {
    if (!track || isExporting) return;
    setIsExporting(true);
    // Run asynchronously so UI paints rendering state cleanly
    setTimeout(() => {
      try {
        const processed = processAudioChannels(track.channels, track.sampleRate, options);
        const encoded = encodeProcessedAudio(processed, options.format);
        const blob = new Blob([encoded.bytes as BlobPart], { type: encoded.mime });
        const filename = buildOutputFilename(track.name, options.format);
        triggerDownload(blob, filename);
        setLastExport({
          filename,
          bytes: blob.size,
          durationSec: processed.durationSec,
          formatLabel: options.format === 'wav-compact' ? 'µ-Law 22kHz' : 'WAV 16-bit PCM',
          blob,
        });
      } finally {
        setIsExporting(false);
      }
    }, 30);
  };

  return (
    <div className="studio-grid-bg flex min-h-screen flex-col">
      <TopBar
        lang={lang}
        t={t}
        onLangChange={handleLangChange}
        onLoadDemo={handleLoadDemo}
        onClear={() => {
          stopPlayback();
          setTrack(null);
          setLastExport(null);
        }}
        hasTrack={track !== null}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,video/*,.mp4,.webm,.mp3,.wav,.m4a,.ogg,.mov"
        className="hidden"
        onChange={(e) => {
          void handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      <main className="mx-auto flex w-full max-w-[1040px] flex-1 flex-col px-4 py-3.5">
        {errorMsg && (
          <div className="mb-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-200">
            {errorMsg}
          </div>
        )}

        {!track ? (
          <div className="my-auto flex flex-col items-center text-center">
            <h1 className="max-w-3xl text-3xl font-extrabold tracking-tight text-zinc-100 sm:text-4xl">
              {t.heroTitleA}{' '}
              <span className="bg-gradient-to-r from-violet-400 to-teal-300 bg-clip-text text-transparent">
                {t.heroTitleAccent}
              </span>
            </h1>
            <p className="mt-2.5 max-w-2xl text-sm text-zinc-400 sm:text-[15px]">{t.heroSub}</p>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                void handleFile(e.dataTransfer.files?.[0]);
              }}
              className={`mt-5 flex w-full max-w-2xl flex-col items-center rounded-2xl border-2 border-dashed p-7 transition ${
                dragActive
                  ? 'border-teal-400 bg-teal-500/10'
                  : 'border-white/15 bg-[#111216]/90 hover:border-violet-500/50'
              }`}
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-violet-500/35 bg-gradient-to-br from-violet-500/20 to-teal-500/20 text-teal-300">
                <AudioWaveform className="h-7 w-7" />
              </div>

              <div className="mt-3.5 text-base font-bold text-zinc-100">
                {isDecoding ? t.decodingMsg : t.dropTitle}
              </div>
              <div className="mt-1 font-mono text-xs text-zinc-400">{t.dropSub}</div>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  data-testid="btn-select-file"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-teal-500 px-5 py-2.5 text-sm font-bold text-zinc-950 transition hover:brightness-110"
                >
                  <Upload className="h-4 w-4" />
                  <span>{t.selectFile}</span>
                </button>
                <button
                  type="button"
                  data-testid="btn-hero-demo"
                  onClick={handleLoadDemo}
                  className="flex items-center gap-2 rounded-xl border border-violet-400/45 bg-violet-500/15 px-5 py-2.5 text-sm font-bold text-violet-200 transition hover:bg-violet-500/25"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{t.loadDemoHero}</span>
                </button>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <span className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[11px] font-medium text-zinc-300">
                  <Film className="h-3.5 w-3.5 text-violet-400" />
                  {t.pillExtract}
                </span>
                <span className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[11px] font-medium text-zinc-300">
                  <Scissors className="h-3.5 w-3.5 text-teal-400" />
                  {t.pillTrim}
                </span>
                <span className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[11px] font-medium text-zinc-300">
                  <Volume2 className="h-3.5 w-3.5 text-amber-300" />
                  {t.pillBoost}
                </span>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2 font-mono text-xs text-zinc-400">
              <ShieldCheck className="h-4 w-4 text-teal-400" />
              <span>{t.privacyFoot}</span>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-[1fr_300px]">
            <WaveformEditor
              t={t}
              fileName={track.name}
              sampleRate={track.sampleRate}
              numChannels={track.channels.length}
              durationSec={track.durationSec}
              peaks={track.peaks}
              options={options}
              playheadSec={playheadSec}
              isPlaying={isPlaying}
              loop={loop}
              lastExport={lastExport}
              onChangeOptions={handleChangeOptions}
              onSeek={(sec) => {
                setPlayheadSec(sec);
                if (isPlaying) startPlayback(sec);
              }}
              onTogglePlay={handleTogglePlay}
              onStop={handleStop}
              onToggleLoop={() => setLoop((l) => !l)}
              onReplaceFile={() => fileInputRef.current?.click()}
              onRedownload={() => lastExport && triggerDownload(lastExport.blob, lastExport.filename)}
            />
            <ControlPanel
              t={t}
              durationSec={track.durationSec}
              options={options}
              isExporting={isExporting}
              onChange={handleChangeOptions}
              onExport={handleExport}
            />
          </div>
        )}
      </main>
    </div>
  );
}
