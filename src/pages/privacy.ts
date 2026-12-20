// /privacy/ 页:数据流图 + 网络请求清单 + 承诺(可证伪式表述)
const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("#app not found");

app.innerHTML = `
  <main class="page page--left">
    <h1 class="title">Privacy<span class="title-accent">.dev</span></h1>
    <p class="tagline">Your audio never leaves your device. Here is the proof surface.</p>

    <h2>Data flow</h2>
    <div class="flow" data-testid="data-flow">
      <div class="flow-step">audio file<br><small>mp3 / m4a / wav …</small></div>
      <div class="flow-arrow">→</div>
      <div class="flow-step">decode<br><small>Web Audio, in-tab</small></div>
      <div class="flow-arrow">→</div>
      <div class="flow-step">transcribe<br><small>WASM / WebGPU, in-tab</small></div>
      <div class="flow-arrow">→</div>
      <div class="flow-step">transcript<br><small>txt / srt / vtt</small></div>
    </div>
    <p class="method">Zero servers in the pipeline. Every arrow happens inside your browser tab;
      closing the tab erases everything.</p>

    <h2>Network requests — the full list</h2>
    <ul class="method-list">
      <li><strong>Hugging Face CDN</strong> — one-time Whisper model download (~40–90 MB,
        q8), then served from your browser's Cache API. Open DevTools → Network and watch:
        after first load, transcription runs with zero requests.</li>
      <li><strong>Nothing else.</strong> No analytics, no telemetry, no cookies, no fonts,
        no API calls. Verified by turning on DevTools offline mode and transcribing.</li>
    </ul>

    <h2>Commitments</h2>
    <ul class="method-list">
      <li>No account, no sign-up, no email.</li>
      <li>No telemetry — nothing is measured, logged, or sent.</li>
      <li>Free tier is unlimited because local inference costs us nothing.</li>
      <li>This page's claims are falsifiable: run the offline test yourself.</li>
    </ul>

    <footer class="footer"><a href="/">← back to scryba</a></footer>
  </main>
`;
