export type Lang = 'tr' | 'en';

export interface Dict {
  appName: string;
  appSubtitle: string;
  privacyBadge: string;
  demoBtn: string;
  clearBtn: string;
  heroTitleA: string;
  heroTitleAccent: string;
  heroSub: string;
  dropTitle: string;
  dropSub: string;
  selectFile: string;
  loadDemoHero: string;
  privacyFoot: string;
  pillExtract: string;
  pillTrim: string;
  pillBoost: string;
  decodingMsg: string;
  decodeError: string;
  replaceFile: string;
  demoFileName: string;
  playSelection: string;
  pause: string;
  stop: string;
  loop: string;
  presetRingtone: string;
  presetChorus: string;
  presetFull: string;
  sourceLabel: string;
  selectionLabel: string;
  outputDurLabel: string;
  estSizeLabel: string;
  panelTitle: string;
  trimRange: string;
  startLabel: string;
  endLabel: string;
  volumeBoost: string;
  clipGuardOn: string;
  fadeIn: string;
  fadeOut: string;
  speedLabel: string;
  formatLabel: string;
  formatLossless: string;
  formatLosslessSub: string;
  formatCompact: string;
  formatCompactSub: string;
  exportBtn: string;
  exportingBtn: string;
  exportedTitle: string;
  exportedProof: string;
  downloadAgain: string;
  zeroByteFoot: string;
  dragHint: string;
  stereoLabel: string;
  monoLabel: string;
}

export const I18N: Record<Lang, Dict> = {
  tr: {
    appName: 'Derviş Ses',
    appSubtitle: 'Ses Çıkarıcı & Dalga Formu Stüdyosu',
    privacyBadge: '0 Byte Sunucu • %100 Tarayıcı',
    demoBtn: 'Örnek Ses',
    clearBtn: 'Dosyayı Kapat',
    heroTitleA: 'Videodan Ses Çıkar, Kes & Yükselt',
    heroTitleAccent: 'Sunucuya Yüklemeden',
    heroSub:
      'MP4/WebM videolardan veya MP3/WAV/M4A dosyalardan sesi anında çıkar, dalga formunda hassas kes, %250 yükselt, Fade-In/Out ekle ve temiz WAV indir.',
    dropTitle: 'Ses veya Video Dosyasını Buraya Bırak',
    dropSub: 'MP4 • WebM • MP3 • WAV • M4A • OGG — Limitsiz, Üyeliksiz',
    selectFile: 'Ses / Video Seç',
    loadDemoHero: 'Örnek Ses Yükle',
    privacyFoot: 'Web Audio API ile tamamen cihazında işlenir — 0 byte sunucuya gönderilir.',
    pillExtract: 'Video → Temiz Ses',
    pillTrim: 'Hassas Dalga Kesim',
    pillBoost: '+250% Ses & Fade',
    decodingMsg: 'Ses kanalı tarayıcıda çözülüyor...',
    decodeError: 'Bu dosyada çözülebilir ses kanalı bulunamadı. MP4, WebM, MP3, WAV veya M4A deneyin.',
    replaceFile: 'Başka Dosya',
    demoFileName: 'dervis-stüdyo-demo.wav',
    playSelection: 'Seçimi Dinle',
    pause: 'Duraklat',
    stop: 'Başa Al',
    loop: 'Döngü',
    presetRingtone: 'Zil Sesi (4s)',
    presetChorus: 'Nakarat (3s)',
    presetFull: 'Tamamı',
    sourceLabel: 'Kaynak',
    selectionLabel: 'Seçili Aralık',
    outputDurLabel: 'Çıktı Süresi',
    estSizeLabel: 'Tahmini Boyut',
    panelTitle: 'Stüdyo Kontrolleri',
    trimRange: 'Kesim Aralığı',
    startLabel: 'Başlangıç',
    endLabel: 'Bitiş',
    volumeBoost: 'Ses Yükseltme',
    clipGuardOn: 'Yumuşak Limiter Aktif',
    fadeIn: 'Fade-In',
    fadeOut: 'Fade-Out',
    speedLabel: 'Oynatma Hızı',
    formatLabel: 'Çıktı Formatı',
    formatLossless: 'Kayıpsız WAV',
    formatLosslessSub: '16-bit PCM • Stüdyo',
    formatCompact: 'Kompakt Ses',
    formatCompactSub: 'µ-Law 22kHz • ~4x Küçük',
    exportBtn: 'Sesi İşle & İndir',
    exportingBtn: 'İşleniyor...',
    exportedTitle: 'Temiz Ses İndirildi',
    exportedProof: '0 Byte Sunucuya Gitti',
    downloadAgain: 'Tekrar İndir',
    zeroByteFoot: 'Web Audio API • 0 Byte Sunucu • Filigransız',
    dragHint: 'Mor & turkuaz tutamaçları sürükleyerek kesim aralığını ayarla',
    stereoLabel: 'Stereo',
    monoLabel: 'Mono',
  },
  en: {
    appName: 'Derviş Ses',
    appSubtitle: 'Audio Extractor & Waveform Studio',
    privacyBadge: '0 Byte Server • 100% Local',
    demoBtn: 'Load Demo',
    clearBtn: 'Close Audio',
    heroTitleA: 'Extract, Trim & Boost Audio',
    heroTitleAccent: 'Without Uploading',
    heroSub:
      'Extract audio from MP4/WebM videos or edit MP3/WAV/M4A files right in your browser. Trim on a crisp waveform, boost up to 250%, add Fade-In/Out, and export clean WAV.',
    dropTitle: 'Drop Any Audio or Video File Here',
    dropSub: 'MP4 • WebM • MP3 • WAV • M4A • OGG — Unlimited & Account-Free',
    selectFile: 'Select Audio / Video',
    loadDemoHero: 'Load Demo Audio',
    privacyFoot: 'Processed locally with Web Audio API — 0 bytes sent to any server.',
    pillExtract: 'Video → Clean Audio',
    pillTrim: 'Precision Waveform Trim',
    pillBoost: '+250% Boost & Fade',
    decodingMsg: 'Decoding audio track locally...',
    decodeError: 'Could not decode an audio track from this file. Try MP4, WebM, MP3, WAV, or M4A.',
    replaceFile: 'Open Another',
    demoFileName: 'dervis-studio-demo.wav',
    playSelection: 'Play Selection',
    pause: 'Pause',
    stop: 'Rewind',
    loop: 'Loop',
    presetRingtone: 'Ringtone (4s)',
    presetChorus: 'Highlight (3s)',
    presetFull: 'Full Track',
    sourceLabel: 'Source',
    selectionLabel: 'Trim Range',
    outputDurLabel: 'Output Length',
    estSizeLabel: 'Est. Size',
    panelTitle: 'Studio Controls',
    trimRange: 'Trim Window',
    startLabel: 'Start',
    endLabel: 'End',
    volumeBoost: 'Volume Boost',
    clipGuardOn: 'Soft Limiter Active',
    fadeIn: 'Fade-In',
    fadeOut: 'Fade-Out',
    speedLabel: 'Playback Speed',
    formatLabel: 'Export Format',
    formatLossless: 'Lossless WAV',
    formatLosslessSub: '16-bit PCM • Studio',
    formatCompact: 'Compact Audio',
    formatCompactSub: 'µ-Law 22kHz • ~4x Smaller',
    exportBtn: 'Process & Download',
    exportingBtn: 'Rendering...',
    exportedTitle: 'Clean Audio Exported',
    exportedProof: '0 Bytes Sent to Server',
    downloadAgain: 'Download Again',
    zeroByteFoot: 'Web Audio API • 0 Byte Server • No Watermark',
    dragHint: 'Drag violet & teal handles to adjust trim range',
    stereoLabel: 'Stereo',
    monoLabel: 'Mono',
  },
};

export function detectInitialLang(): Lang {
  if (typeof window === 'undefined') return 'tr';
  const param = new URLSearchParams(window.location.search).get('lang');
  if (param === 'en' || param === 'tr') return param;
  try {
    const saved = localStorage.getItem('dervis-ses-lang');
    if (saved === 'en' || saved === 'tr') return saved;
  } catch {
    // ignore storage errors
  }
  return 'tr';
}
