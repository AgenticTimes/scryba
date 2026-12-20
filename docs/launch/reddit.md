# Reddit 帖(r/ActLikeIt 社区规范:真实分享,不装用户)

## 帖子(建议发 r/selfhosted / r/privacy / r/journalism 各改写一版)

**标题:I built a transcription tool that physically cannot upload your audio — the Whisper model runs in your browser**

正文:

I got tired of "free" transcription services that require uploading sensitive recordings and signing up. So I made scryba: a static web page where OpenAI's Whisper model runs entirely client-side via transformers.js.

- No backend exists. The audio is decoded (Web Audio API) and transcribed (WASM/WebGPU) inside your tab.
- After the one-time model download (~40 MB, browser-cached), it works offline.
- Free unlimited because local inference costs nothing. No account, no analytics.
- Exports TXT/SRT/VTT with timestamps. Desktop unlimited length; mobile 30 min cap.

Self-honest limits: no speaker diarization, tiny/base/small quality tier only, and speed depends on your hardware (Apple Silicon Chrome ≈ 11× realtime, measured; scripts in the repo).

Repo + benchmarks + the privacy page with the full network-request list: links in profile / [scryba.dev](https://scryba.dev)

Feedback welcome, especially: does the offline test work on your machine? (DevTools → Network → offline → transcribe)

## 社区规范注意
- 以 builder 身份明示身份,不伪装普通用户
- 每个社区先读自我推广规则;r/privacy 强调威胁模型(录音不出设备)
- 不刷票;首条评论自曝 limitation 增加可信度
