import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildOutputFilename,
  computeWaveformPeaks,
  encodeProcessedAudio,
  encodeWavCompactMuLaw,
  encodeWavPcm16,
  estimateExportBytes,
  formatTime,
  processAudioChannels,
  synthesizeDemoAudio,
} from './audioDsp.ts';

test('synthesizeDemoAudio generates 8s stereo audio within valid bounds', () => {
  const demo = synthesizeDemoAudio(44100, 8.0);
  assert.equal(demo.channels.length, 2);
  assert.equal(demo.channels[0].length, 44100 * 8);
  let maxPeak = 0;
  for (let i = 0; i < demo.channels[0].length; i += 100) {
    const a = Math.abs(demo.channels[0][i]);
    if (a > maxPeak) maxPeak = a;
  }
  assert.ok(maxPeak > 0.25 && maxPeak <= 1.0, `Expected musical peak, got ${maxPeak}`);
});

test('processAudioChannels trims, resamples speed, boosts with soft limiter, and fades', () => {
  const sr = 16000;
  const dur = 4.0;
  const ch = new Float32Array(sr * dur);
  for (let i = 0; i < ch.length; i++) {
    ch[i] = 0.6 * Math.sin((2 * Math.PI * 440 * i) / sr);
  }

  const processed = processAudioChannels([ch], sr, {
    startSec: 1.0,
    endSec: 3.0,
    gainPercent: 250,
    fadeInSec: 0.4,
    fadeOutSec: 0.4,
    speed: 1.25,
    format: 'wav-pcm16',
  });

  // 2.0s selection at 1.25x speed => 1.6s output
  assert.ok(Math.abs(processed.durationSec - 1.6) < 0.02, `Duration ${processed.durationSec}`);
  // Soft limiter guarantees no clipping above 1.0
  assert.ok(processed.peakLevel <= 1.0 && processed.peakLevel > 0.9, `Peak ${processed.peakLevel}`);
  // Fade-in starts at ~0, fade-out ends at ~0
  const out = processed.channels[0];
  assert.ok(Math.abs(out[0]) < 0.01, 'Fade-in start should be ~0');
  assert.ok(Math.abs(out[out.length - 1]) < 0.01, 'Fade-out end should be ~0');
});

test('encodeWavPcm16 and encodeWavCompactMuLaw produce valid RIFF/WAVE payloads', () => {
  const demo = synthesizeDemoAudio(44100, 2.0);
  const pcm16 = encodeWavPcm16(demo.channels, 44100);
  const compact = encodeWavCompactMuLaw(demo.channels, 44100);

  const ascii = (bytes: Uint8Array, s: number, len: number) =>
    String.fromCharCode(...bytes.slice(s, s + len));

  assert.equal(ascii(pcm16, 0, 4), 'RIFF');
  assert.equal(ascii(pcm16, 8, 4), 'WAVE');
  assert.equal(pcm16.byteLength, 44 + 44100 * 2 * 2 * 2);

  assert.equal(ascii(compact, 0, 4), 'RIFF');
  assert.equal(ascii(compact, 8, 4), 'WAVE');
  assert.equal(ascii(compact, 38, 4), 'fact');
  assert.ok(compact.byteLength < pcm16.byteLength / 6, 'Compact mu-law should be >6x smaller than stereo 44.1k PCM16');

  const processed = processAudioChannels(demo.channels, 44100, {
    startSec: 0.2,
    endSec: 1.8,
    gainPercent: 140,
    fadeInSec: 0.3,
    fadeOutSec: 0.3,
    speed: 1.0,
    format: 'wav-pcm16',
  });
  const exported = encodeProcessedAudio(processed, 'wav-pcm16');
  assert.ok(exported.bytes.byteLength > 100_000, 'Exported WAV should be >100KB');
  assert.equal(exported.mime, 'audio/wav');
});

test('computeWaveformPeaks, estimateExportBytes, and helpers behave consistently', () => {
  const demo = synthesizeDemoAudio(22050, 2.0);
  const peaks = computeWaveformPeaks(demo.channels, 120);
  assert.equal(peaks.length, 120);
  for (let i = 0; i < peaks.length; i++) {
    assert.ok(peaks[i] >= 0 && peaks[i] <= 1);
  }
  assert.equal(formatTime(65.4), '01:05.40');
  assert.equal(buildOutputFilename('podcast_clip.mp4', 'wav-pcm16'), 'podcast_clip-studio.wav');
  assert.equal(buildOutputFilename('podcast_clip.mp4', 'wav-compact'), 'podcast_clip-compact.wav');
  const est = estimateExportBytes(4, 44100, 2, 1, 'wav-pcm16');
  assert.equal(est, 44 + 4 * 44100 * 4);
});
