// scryba — 端到端 stub 管线(vanilla DOM + 手写状态机)
// 状态机:idle → decoding → loading-model → transcribing → done / error
import { BrowserDecoder } from "./adapters/BrowserDecoder";
import { RealExporter } from "./adapters/RealExporter";
import { TransformersTranscriber } from "./adapters/TransformersTranscriber";
import { detectDeviceCapability, parseModelOverride, pickModel } from "./domain/ModelLadder";
import type { ModelId } from "./domain/types";
import { createDropZone } from "./components/DropZone";
import { createExportBar } from "./components/ExportBar";
import { createModelStatus } from "./components/ModelStatus";
import { createPrivacyBadge } from "./components/PrivacyBadge";
import { createTranscriptPanel } from "./components/TranscriptPanel";

type State = "idle" | "decoding" | "loading-model" | "transcribing" | "done" | "error";

const decoder = new BrowserDecoder({
  mobile: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent),
});
const transcriber = new TransformersTranscriber();
const exporter = new RealExporter();

const app = document.querySelector<HTMLDivElement>("#app");

if (!app) throw new Error("#app root not found");

// ——— 页面结构 ———
const title = document.createElement("h1");
title.className = "title";
title.append("scryba");
const accent = document.createElement("span");
accent.className = "title-accent";
accent.textContent = ".dev";
title.append(accent);

const tagline = document.createElement("p");
tagline.className = "tagline";
tagline.textContent = "Private transcription — audio never leaves your browser.";

const statusEl = document.createElement("p");
statusEl.className = "status";
statusEl.dataset.testid = "status";
statusEl.textContent = "state: idle";

// T7:设备自适应选型(手动覆盖 ?model= 优先);WebGPU 探测不阻塞首屏(T15 TBT),
// 首帧占位 tiny,探测完成后按设备落档并刷新 ModelStatus
const modelOverride = parseModelOverride(new URLSearchParams(location.search).get("model"));
let activeModel: ModelId = modelOverride ?? "tiny";

const privacyBadge = createPrivacyBadge();

const modelStatus = createModelStatus();
modelStatus.setModel(`${activeModel} (q8)`);
const capabilityReady: Promise<void> = detectDeviceCapability().then((cap) => {
  activeModel = pickModel(cap, modelOverride);
  modelStatus.setModel(`${activeModel} (q8)`);
});

const dropzone = createDropZone(handleFile);
const panel = createTranscriptPanel();
const exportBar = createExportBar(exporter);

const errorEl = document.createElement("p");
errorEl.className = "error";
errorEl.hidden = true;

const noticeEl = document.createElement("p");
noticeEl.className = "notice";
noticeEl.hidden = true;

const footer = document.createElement("footer");
footer.className = "footer";
footer.textContent = "T6 real engine (whisper-tiny q8) · runs 100% in your browser";

app.classList.add("page");
app.replaceChildren(); // 静态 SEO 正文(index.html)由 JS 接管重建同样内容 —— 避免重复渲染
app.append(
  title,
  tagline,
  privacyBadge,
  statusEl,
  modelStatus.el,
  dropzone,
  panel.el,
  exportBar.el,
  errorEl,
  noticeEl,
  footer
);

// ——— 状态机 ———
function setState(next: State): void {
  statusEl.textContent = `state: ${next}`;
}

// ——— 管线:DropZone → Decoder → Transcriber → Panel → ExportBar ———
let busy = false; // 管线运行中丢弃新拖入:代理的 load/transcribe Promise 是单槽,并发会串话

async function handleFile(file: File): Promise<void> {
  if (busy) return;
  busy = true;
  panel.clear();
  exportBar.reset();
  errorEl.hidden = true;

  try {
    setState("decoding");
    const audio = await decoder.decode(file); // 真实解码,耗时即真实解码延迟

    setState("loading-model");
    panel.el.hidden = true;
    transcriber.lastDowngradeNotice = null;
    noticeEl.hidden = true;
    // MP-3(D1):进入加载即脉动,下载事件到达后切确定条,100% 后切"initializing…"直到就绪;
    // 缓存命中(无 progress 事件)全程保持脉动,不再静默
    modelStatus.showIndeterminate("loading…");
    await capabilityReady; // 选型探测完成后再上模型(手动覆盖始终即时生效)
    await transcriber.load(activeModel, (ratio) =>
      ratio < 1
        ? modelStatus.showProgress(ratio)
        : modelStatus.showIndeterminate("initializing…")
    );
    modelStatus.ready(transcriber.lastLoadWasCached); // 缓存命中 → "已就绪"零下载

    setState("transcribing");
    const transcript = await transcriber.transcribe(
      audio,
      (segment) => panel.addSegment(segment),
      (index, total) => panel.showWindowProgress(index, total)
    );
    panel.showTranscript(transcript);
    exportBar.enable(transcript);

    // OOM 自动降档:提示用户实际使用的档位
    if (transcriber.lastDowngradeNotice) {
      activeModel = "tiny";
      modelStatus.setModel("tiny (q8) — downgraded");
      noticeEl.textContent = transcriber.lastDowngradeNotice;
      noticeEl.hidden = false;
    }

    setState("done");
  } catch (err) {
    setState("error");
    errorEl.hidden = false;
    errorEl.textContent = `Something went wrong: ${err instanceof Error ? err.message : String(err)}`;
  } finally {
    busy = false;
  }
}
