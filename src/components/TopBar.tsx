import { AudioWaveform, ShieldCheck, Sparkles, X } from 'lucide-react';
import type { Dict, Lang } from '../i18n';

interface TopBarProps {
  lang: Lang;
  t: Dict;
  onLangChange: (lang: Lang) => void;
  onLoadDemo: () => void;
  onClear: () => void;
  hasTrack: boolean;
}

export function TopBar({
  lang,
  t,
  onLangChange,
  onLoadDemo,
  onClear,
  hasTrack,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-12 shrink-0 border-b border-white/10 bg-[#09090b]/92 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1040px] items-center justify-between gap-2 px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-violet-500/40 bg-gradient-to-br from-violet-500/25 to-teal-500/25 text-teal-300">
            <AudioWaveform className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-bold tracking-tight text-zinc-100">{t.appName}</div>
            <div className="text-[10px] text-zinc-400">{t.appSubtitle}</div>
          </div>
        </div>

        <div
          data-testid="badge-zero-byte"
          className="hidden items-center gap-1.5 rounded-full border border-teal-500/30 bg-teal-500/10 px-2.5 py-1 font-mono text-[11px] text-teal-300 sm:flex"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-teal-400" />
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>{t.privacyBadge}</span>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Language"
            className="flex items-center rounded-lg border border-white/10 bg-[#111216] p-0.5 font-mono text-[11px]"
          >
            <button
              type="button"
              data-testid="lang-tr"
              aria-pressed={lang === 'tr'}
              onClick={() => onLangChange('tr')}
              className={`rounded-md px-2 py-0.5 font-semibold transition ${
                lang === 'tr' ? 'bg-violet-500/25 text-violet-200' : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              TR
            </button>
            <button
              type="button"
              data-testid="lang-en"
              aria-pressed={lang === 'en'}
              onClick={() => onLangChange('en')}
              className={`rounded-md px-2 py-0.5 font-semibold transition ${
                lang === 'en' ? 'bg-violet-500/25 text-violet-200' : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              EN
            </button>
          </div>

          <button
            type="button"
            data-testid="btn-top-demo"
            onClick={onLoadDemo}
            className="flex items-center gap-1.5 rounded-lg border border-violet-500/35 bg-violet-500/15 px-2.5 py-1 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/25"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{t.demoBtn}</span>
          </button>

          {hasTrack && (
            <button
              type="button"
              data-testid="btn-clear"
              onClick={onClear}
              title={t.clearBtn}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-[#111216] text-zinc-400 transition hover:border-rose-500/40 hover:text-rose-400"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
