# Derviş Ses — Ücretsiz, Sunucusuz Ses Çıkarıcı, Dalga Formu Kesici & Zil Sesi Stüdyosu

![Derviş Ses Önizleme](assets/cover.png)

> **Canlı Kullan (Türkçe):** https://koddervisi.github.io/dervis-ses/  
> **Live App (English):** https://koddervisi.github.io/dervis-ses/?lang=en

Videolardan (MP4/WebM) ses ayırmak, ses kaydını dalga formunda hassasça kesmek, kısık sesi %250'ye kadar yükseltmek ve Fade-In / Fade-Out ekleyip temiz zil sesi veya ses kaydı çıkarmak için aylık abonelik isteyen online editörlere karşı geliştirilmiş **%100 tarayıcı içi, sunucusuz (0 Byte), üyeliksiz, filigransız, çift dilli (`TR` / `EN`) ve açık kaynak** ses stüdyosu.

---

## Türkçe — Neden Derviş Ses?

- **0 Byte Sunucuya Gider:** Kişisel ses kayıtların, videoların ve toplantı seslerin cihazından hiç çıkmaz; Web Audio API + saf TypeScript DSP motoru tamamen kendi tarayıcında çalışır.
- **Videodan Anında Ses Çıkarma:** MP4, WebM, MOV, MP3, WAV, M4A veya OGG dosyalarını bırak — tarayıcı ses kanalını yerel olarak çözer ve yüksek çözünürlüklü dalga formunda gösterir.
- **Sürüklenebilir Dalga Formu Kesim & Zil Sesi Stüdyosu:** Mor/turkuaz tutamaçlarla başlangıç ve bitiş noktasını hassasça seç, anlık önizleme ile dinle.
- **%50–%250 Ses Yükseltici + Yumuşak Limiter:** Kısık kayıtları patlama olmadan güçlendir; Fade-In (`0–3s`), Fade-Out (`0–3s`) ve Hız (`0.75x–1.5x`) ayarla.
- **Kayıpsız WAV & Kompakt Ses Çıktısı:** Tek tıkla 16-bit PCM kayıpsız `.wav` veya ~4x küçük µ-Law kompakt ses dosyası indir.

---

## English — Why Derviş Ses?

An open-source, **100% browser-only, zero-upload, bilingual (`TR` / `EN`) Audio Extractor, Waveform Trimmer, Volume Booster & Ringtone Studio**.

- **0 Bytes Sent to Any Server:** All decoding (`AudioContext.decodeAudioData`), DSP processing, and WAV encoding run locally in your browser.
- **Extract Audio from Video & Audio Files:** Drop local `MP4 / WebM / MP3 / WAV / M4A / OGG` files and edit immediately.
- **Interactive High-DPI Waveform:** Drag start/end handles, preview live playback with gain & fade curves, and use one-click ringtone presets.
- **Boost up to 250% with Soft Limiter + Fade-In/Out + Speed (`0.75x–1.5x`):** Clean, click-free exports in lossless 16-bit WAV or compact client-side µ-Law WAV.

---

## Yerel Kurulum / Local Setup

```bash
git clone https://github.com/koddervisi/dervis-ses.git
cd dervis-ses
npm install
npm run dev
```

### Test & Derleme / Test & Build

```bash
npm test
npm run build
npm run preview
```

## Lisans / License

[MIT](LICENSE) — Yazılımcı Derviş (`@koddervisi`)
