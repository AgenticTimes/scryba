# Show HN 首段草稿

**标题:Show HN: Scryba – 浏览器本地运行的语音转写,音频永不上传**

正文:

Hi HN! We built scryba (https://scryba.dev) — a speech-to-text tool where the entire Whisper model runs inside your browser tab. Your audio never leaves the device: there is no upload endpoint to send it to.

Why: every free transcription service monetizes your recordings (upload → cloud inference → quota wall → account). Whisper has gotten small enough (tiny q8 ≈ 40 MB) that a browser can run it outright via transformers.js (WebGPU when available, WASM otherwise). So the honest architecture for "private transcription" is: no backend at all.

How it works:
- Vite + vanilla TypeScript SPA; transformers.js v3 inside a Web Worker (main thread stays responsive)
- Web Audio API decodes any browser-supported format (mp3/m4a/wav/ogg/flac), resampled to 16 kHz mono via OfflineAudioContext
- Long audio: 30s windows with 5s overlap, deduplicated at segment merge; timestamps stay monotonic
- Model weights cached via the Cache API — after first load it works with the network off (verifiable: DevTools → offline)

Honest limitations: no speaker diarization, mobile capped at 30 minutes, quality capped by tiny/base/small models (medium/large stay cloud-tier), and our WER table is partially unfilled rather than faked.

Stack notes and benchmarks (with reproducible scripts): https://scryba.dev/benchmarks/

Happy to answer questions about transformers.js quirks, WebGPU fallbacks, or why we wrote our own state machine instead of using a framework.
