# Product Hunt 文案(候选 ×3)

## 候选 A(隐私钩子)
**scryba — Speech-to-text that never leaves your browser**
Free unlimited transcription with zero upload. Whisper runs entirely in your tab — sensitive recordings never touch a server. No account, no telemetry.

## 候选 B(免费额度钩子)
**scryba — Unlimited free transcription, because there's no server to pay for**
Local Whisper in your browser means no free-tier wall: unlimited minutes, no signup, audio never uploaded. TXT/SRT/VTT export with timestamps.

## 候选 C(简洁钩子)
**scryba — Drop an audio file, get a transcript. Nothing leaves your device.**
The simplest private transcription: drag, wait, export. 100% in-browser, open weights, works offline once the model is cached.

## 首评(First Comment)草稿
We built scryba after realizing every "free" transcription tool wants your audio uploaded, your email, and your quota anxiety. Whisper got small enough to run in a browser tab (thanks transformers.js), so we asked: why send the recording anywhere at all?

Honest notes:
- Speed depends on your hardware (Apple Silicon Chrome: ~11x realtime with tiny; measured, scripts in repo)
- No speaker diarization yet
- Mobile capped at 30 min/desktop unlimited
- WER benchmark table is partially "to be measured" — we don't fake numbers

Ask: try the offline test (DevTools → offline → transcribe) and tell us if the privacy claim holds.
