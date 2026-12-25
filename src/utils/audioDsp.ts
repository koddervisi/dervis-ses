export type ExportFormat = 'wav-pcm16' | 'wav-compact';

export interface AudioProcessOptions {
  startSec: number;
  endSec: number;
  gainPercent: number; // 50..250
  fadeInSec: number;   // 0..3
  fadeOutSec: number;  // 0..3
  speed: number;       // 0.75..1.5
  format: ExportFormat;
}

export interface ProcessedAudio {
  channels: Float32Array[];
  sampleRate: number;
  durationSec: number;
  peakLevel: number;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function softLimit(sample: number): number {
  const abs = Math.abs(sample);
  if (abs <= 0.92) return sample;
  const shaped = 0.92 + 0.075 * Math.tanh((abs - 0.92) / 0.15);
  return sample < 0 ? -shaped : shaped;
}

export function processAudioChannels(
  sourceChannels: Float32Array[],
  sampleRate: number,
  opts: AudioProcessOptions,
): ProcessedAudio {
  if (sourceChannels.length === 0 || sourceChannels[0].length === 0) {
    throw new Error('Empty audio channels');
  }

  const totalSamples = sourceChannels[0].length;
  const totalDur = totalSamples / sampleRate;
  const startSec = clamp(opts.startSec, 0, Math.max(0, totalDur - 0.1));
  const endSec = clamp(opts.endSec, startSec + 0.1, totalDur);
  const speed = clamp(opts.speed, 0.75, 1.5);
  const gain = clamp(opts.gainPercent, 50, 250) / 100;

  const startSample = Math.floor(startSec * sampleRate);
  const endSample = Math.min(totalSamples, Math.ceil(endSec * sampleRate));
  const sliceLen = Math.max(1, endSample - startSample);
  const outLen = Math.max(1, Math.round(sliceLen / speed));
  const outDur = outLen / sampleRate;

  let fadeInSec = clamp(opts.fadeInSec, 0, 3);
  let fadeOutSec = clamp(opts.fadeOutSec, 0, 3);
  if (fadeInSec + fadeOutSec > outDur && outDur > 0) {
    const ratio = outDur / (fadeInSec + fadeOutSec);
    fadeInSec *= ratio;
    fadeOutSec *= ratio;
  }

  const fadeInSamples = Math.floor(fadeInSec * sampleRate);
  const fadeOutSamples = Math.floor(fadeOutSec * sampleRate);

  let peakLevel = 0;
  const outChannels = sourceChannels.map((src) => {
    const out = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const pos = startSample + i * speed;
      const idx = Math.floor(pos);
      const frac = pos - idx;
      const s0 = src[Math.min(idx, totalSamples - 1)];
      const s1 = src[Math.min(idx + 1, totalSamples - 1)];
      let val = (s0 + (s1 - s0) * frac) * gain;

      if (fadeInSamples > 0 && i < fadeInSamples) {
        const t = i / fadeInSamples;
        val *= 0.5 - 0.5 * Math.cos(Math.PI * t);
      }
      if (fadeOutSamples > 0 && i >= outLen - fadeOutSamples) {
        const rem = outLen - 1 - i;
        const t = rem / fadeOutSamples;
        val *= 0.5 - 0.5 * Math.cos(Math.PI * t);
      }

      const limited = softLimit(val);
      out[i] = limited;
      const abs = Math.abs(limited);
      if (abs > peakLevel) peakLevel = abs;
    }
    return out;
  });

  return {
    channels: outChannels,
    sampleRate,
    durationSec: outDur,
    peakLevel,
  };
}

function writeAscii(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

export function encodeWavPcm16(channels: Float32Array[], sampleRate: number): Uint8Array {
  const numChannels = channels.length;
  const numFrames = channels[0].length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const s = clamp(channels[ch][i], -1, 1);
      const int16 = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
      view.setInt16(offset, int16, true);
      offset += 2;
    }
  }

  return new Uint8Array(buffer);
}

// ITU-T G.711 mu-law 16-bit PCM -> 8-bit codeword
function linearToMuLaw(sample16: number): number {
  const BIAS = 0x84;
  const MAX = 32635;
  let sign = 0;
  let pcm = sample16;
  if (pcm < 0) {
    sign = 0x80;
    pcm = -pcm;
  }
  if (pcm > MAX) pcm = MAX;
  pcm += BIAS;

  let exponent = 7;
  for (let mask = 0x4000; (pcm & mask) === 0 && exponent > 0; exponent--, mask >>= 1) {
    // find highest set bit
  }
  const mantissa = (pcm >> (exponent + 3)) & 0x0f;
  return ~(sign | (exponent << 4) | mantissa) & 0xff;
}

export function encodeWavCompactMuLaw(channels: Float32Array[], sampleRate: number): Uint8Array {
  const numChannels = channels.length;
  const numFrames = channels[0].length;
  const targetRate = Math.min(sampleRate, 22050);
  const ratio = sampleRate / targetRate;
  const outFrames = Math.max(1, Math.round(numFrames / ratio));

  const dataSize = outFrames; // mono, 1 byte per sample
  const padByte = dataSize % 2;
  const headerSize = 58; // RIFF(12) + fmt(26) + fact(12) + data(8)
  const buffer = new ArrayBuffer(headerSize + dataSize + padByte);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, headerSize - 8 + dataSize + padByte, true);
  writeAscii(view, 8, 'WAVE');

  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 18, true); // fmt chunk size for non-PCM
  view.setUint16(20, 7, true);  // WAVE_FORMAT_MULAW (0x0007)
  view.setUint16(22, 1, true);  // mono
  view.setUint32(24, targetRate, true);
  view.setUint32(28, targetRate, true); // byte rate
  view.setUint16(32, 1, true);  // block align
  view.setUint16(34, 8, true);  // bits per sample
  view.setUint16(36, 0, true);  // cbSize

  writeAscii(view, 38, 'fact');
  view.setUint32(42, 4, true);
  view.setUint32(46, outFrames, true);

  writeAscii(view, 50, 'data');
  view.setUint32(54, dataSize, true);

  const bytes = new Uint8Array(buffer, headerSize, dataSize);
  for (let i = 0; i < outFrames; i++) {
    const srcIdx = Math.min(numFrames - 1, Math.floor(i * ratio));
    let mono = 0;
    for (let ch = 0; ch < numChannels; ch++) {
      mono += channels[ch][srcIdx];
    }
    mono = clamp(mono / numChannels, -1, 1);
    const pcm16 = mono < 0 ? Math.round(mono * 0x8000) : Math.round(mono * 0x7fff);
    bytes[i] = linearToMuLaw(pcm16);
  }

  return new Uint8Array(buffer);
}

export function encodeProcessedAudio(
  processed: ProcessedAudio,
  format: ExportFormat,
): { bytes: Uint8Array; mime: string; ext: string } {
  if (format === 'wav-compact') {
    return {
      bytes: encodeWavCompactMuLaw(processed.channels, processed.sampleRate),
      mime: 'audio/wav',
      ext: 'compact.wav',
    };
  }
  return {
    bytes: encodeWavPcm16(processed.channels, processed.sampleRate),
    mime: 'audio/wav',
    ext: 'wav',
  };
}

export function estimateExportBytes(
  selectionSec: number,
  sampleRate: number,
  numChannels: number,
  speed: number,
  format: ExportFormat,
): number {
  const outDur = Math.max(0.1, selectionSec) / clamp(speed, 0.75, 1.5);
  if (format === 'wav-compact') {
    const targetRate = Math.min(sampleRate, 22050);
    return 58 + Math.round(outDur * targetRate);
  }
  return 44 + Math.round(outDur * sampleRate) * numChannels * 2;
}

export function computeWaveformPeaks(channels: Float32Array[], buckets: number): Float32Array {
  const safeBuckets = Math.max(16, Math.floor(buckets));
  const peaks = new Float32Array(safeBuckets);
  if (channels.length === 0 || channels[0].length === 0) return peaks;

  const total = channels[0].length;
  const chCount = channels.length;
  const step = total / safeBuckets;

  for (let b = 0; b < safeBuckets; b++) {
    const start = Math.floor(b * step);
    const end = Math.min(total, Math.max(start + 1, Math.floor((b + 1) * step)));
    const stride = Math.max(1, Math.floor((end - start) / 64));
    let maxAbs = 0;
    let sumSq = 0;
    let count = 0;
    for (let i = start; i < end; i += stride) {
      let s = 0;
      for (let ch = 0; ch < chCount; ch++) s += channels[ch][i];
      s /= chCount;
      const a = Math.abs(s);
      if (a > maxAbs) maxAbs = a;
      sumSq += s * s;
      count++;
    }
    const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
    peaks[b] = clamp(maxAbs * 0.65 + rms * 0.6, 0.03, 1);
  }

  return peaks;
}

// Synthesizes an 8-second stereo synth-chord & drum groove in memory (zero network)
export function synthesizeDemoAudio(
  sampleRate = 44100,
  durationSec = 8.0,
): { channels: Float32Array[]; sampleRate: number; durationSec: number } {
  const total = Math.floor(sampleRate * durationSec);
  const left = new Float32Array(total);
  const right = new Float32Array(total);

  // 4 bars at 120 BPM (2s per bar): Am7 -> Fmaj7 -> Cmaj7 -> G6
  const chords = [
    [220.0, 261.63, 329.63, 392.0],
    [174.61, 220.0, 261.63, 329.63],
    [261.63, 329.63, 392.0, 493.88],
    [196.0, 246.94, 293.66, 329.63],
  ];
  const bassNotes = [110.0, 87.31, 130.81, 98.0];
  const arpOffsets = [0, 2, 1, 3, 2, 3, 1, 2];

  // Deterministic pseudo-noise for crisp hi-hat / snare
  let seed = 1337;
  const nextNoise = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };

  for (let i = 0; i < total; i++) {
    const t = i / sampleRate;
    const barIdx = Math.min(3, Math.floor(t / 2.0));
    const barT = t - barIdx * 2.0;
    const beatT = t % 0.5;
    const eighthIdx = Math.floor(barT / 0.25) % 8;
    const eighthT = barT % 0.25;
    const chord = chords[barIdx];

    // Warm pad swell per bar
    const padEnv = Math.min(1, barT / 0.14) * Math.exp(-barT * 0.55);
    let padL = 0;
    let padR = 0;
    for (let n = 0; n < chord.length; n++) {
      const f = chord[n];
      const wL = Math.sin(2 * Math.PI * f * t + n * 0.4);
      const wR = Math.sin(2 * Math.PI * (f * 1.003) * t + n * 0.7);
      padL += wL * 0.085;
      padR += wR * 0.085;
    }

    // Plucked arpeggio melody (adds clear rhythmic visual spikes)
    const arpFreq = chord[arpOffsets[eighthIdx]] * 2;
    const arpEnv = Math.exp(-eighthT * 14.5);
    const arpWave =
      (Math.sin(2 * Math.PI * arpFreq * t) + 0.35 * Math.sin(4 * Math.PI * arpFreq * t)) *
      arpEnv *
      0.16;

    // Sub bass
    const bassFreq = bassNotes[barIdx];
    const bassEnv = Math.exp(-beatT * 4.5);
    const bass = Math.sin(2 * Math.PI * bassFreq * t) * bassEnv * 0.22;

    // Punchy kick on every beat (0.0, 0.5, 1.0, 1.5s)
    const kickPitch = 135 * Math.exp(-beatT * 28) + 46;
    const kickEnv = Math.exp(-beatT * 13);
    const kick = Math.sin(2 * Math.PI * kickPitch * beatT) * kickEnv * 0.36;

    // Snare on beats 2 & 4
    const beatInBar = Math.floor(barT / 0.5);
    let snare = 0;
    if (beatInBar === 1 || beatInBar === 3) {
      const snEnv = Math.exp(-beatT * 22);
      snare = (nextNoise() * 0.6 + Math.sin(2 * Math.PI * 190 * beatT) * 0.4) * snEnv * 0.2;
    }

    // Subtle hi-hat on 8th notes
    const hatEnv = Math.exp(-eighthT * 48);
    const hat = nextNoise() * hatEnv * 0.055;

    // Gentle master dynamics envelope across track
    const masterSwell = 0.78 + 0.22 * Math.sin((Math.PI * t) / durationSec);
    const outL = (padL * padEnv + arpWave * 0.85 + bass + kick + snare + hat) * masterSwell;
    const outR = (padR * padEnv + arpWave * 1.1 + bass + kick + snare - hat * 0.8) * masterSwell;

    left[i] = clamp(outL, -0.95, 0.95);
    right[i] = clamp(outR, -0.95, 0.95);
  }

  return { channels: [left, right], sampleRate, durationSec };
}

export function formatTime(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(2).padStart(5, '0')}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function buildOutputFilename(originalName: string, format: ExportFormat): string {
  const stem = originalName
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-zA-Z0-9çğıöşüÇĞİÖŞÜ_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'dervis-ses';
  return format === 'wav-compact' ? `${stem}-compact.wav` : `${stem}-studio.wav`;
}
