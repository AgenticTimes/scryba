// /benchmarks/ 页:三张表 + 测试方法说明(静态多页,无客户端路由)
import { SPEED_ROWS, WER_ROWS, COMPETITOR_ROWS, MEASURED_AT } from "../data/benchmarks";

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("#app not found");

function table(headers: string[], rows: string[][]): string {
  const th = headers.map((h) => `<th>${h}</th>`).join("");
  const trs = rows
    .map((cells) => `<tr>${cells.map((c) => `<td>${c}</td>`).join("")}</tr>`)
    .join("\n");
  return `<table><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table>`;
}

const pend = (v: string | null) => (v === null ? '<span class="pending">待测</span>' : v);

app.innerHTML = `
  <main class="page page--left">
    <h1 class="title">Benchmarks<span class="title-accent">.dev</span></h1>
    <p class="tagline">All numbers reproducible — scripts in <code>tools/bench/</code>. No made-up data.</p>

    <h2>1 · Device speed</h2>
    <p class="method">realtime factor = audio duration ÷ transcribe time. Engine: transformers.js
      3.8.1 (locked). Measured ${MEASURED_AT}.</p>
    ${table(
      ["Device", "Browser", "Model", "dtype", "Engine", "Audio", "Time", "Realtime ×"],
      SPEED_ROWS.map((r) => [
        r.device,
        r.browser,
        r.model,
        r.dtype,
        r.engine,
        `${r.audioMin} min`,
        pend(r.transcribeSec === null ? null : `${r.transcribeSec}s`),
        pend(r.realtimeFactor === null ? null : `${r.realtimeFactor}×`),
      ])
    )}

    <h2>2 · Word Error Rate</h2>
    <p class="method">WER via <code>tools/bench/bench_wer.py</code> (JiWER) against 4 standard
      clips. Pending until measured.</p>
    ${table(
      ["Model", "Dataset", "WER"],
      WER_ROWS.map((r) => [r.model, r.dataset, pend(r.wer === null ? null : `${r.wer}%`)])
    )}

    <h2>3 · vs. competitors</h2>
    <p class="method">Qualitative comparison, check each vendor's pricing page for numbers.</p>
    ${table(
      ["Product", "Free tier", "Upload", "Account", "Diarization"],
      COMPETITOR_ROWS.map((r) => [r.product, r.freeTier, r.upload, r.account, r.speakerDiarization])
    )}

    <h2>Method</h2>
    <ul class="method-list">
      <li>Speed: in-browser <code>performance.now()</code> around a single
        <code>transcribe()</code> call, model pre-loaded; results JSON in
        <code>tools/bench/results/</code>, table regenerable via
        <code>tools/bench/bench_speed.py</code>.</li>
      <li>WER: reference transcripts hand-checked; hypothesis from this app's TXT export;
        scoring via JiWER (strict).</li>
      <li>Versions locked: @huggingface/transformers 3.8.1, q8 dtype, same clips across devices.</li>
    </ul>

    <footer class="footer"><a href="/">← back to scryba</a></footer>
  </main>
`;
