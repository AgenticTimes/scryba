// /benchmarks/ 页:标题/方法论为静态 HTML(爬虫首轮可见),本模块只渲染三张表(数据源唯一)
import { SPEED_ROWS, WER_ROWS, COMPETITOR_ROWS, MEASURED_AT } from "../data/benchmarks";

const $id = (id: string): HTMLElement => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} not found`);
  return el;
};

function table(headers: string[], rows: string[][]): string {
  const th = headers.map((h) => `<th>${h}</th>`).join("");
  const trs = rows
    .map((cells) => `<tr>${cells.map((c) => `<td>${c}</td>`).join("")}</tr>`)
    .join("\n");
  return `<table><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table>`;
}

const pend = (v: string | null) => (v === null ? '<span class="pending">待测</span>' : v);

$id("measured-at").textContent = MEASURED_AT;
$id("speed").innerHTML = table(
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
);
$id("wer").innerHTML = table(
  ["Model", "Dataset", "WER"],
  WER_ROWS.map((r) => [r.model, r.dataset, pend(r.wer === null ? null : `${r.wer}%`)])
);
$id("competitors").innerHTML = table(
  ["Product", "Free tier", "Upload", "Account", "Diarization"],
  COMPETITOR_ROWS.map((r) => [r.product, r.freeTier, r.upload, r.account, r.speakerDiarization])
);
