// scryba — 端到端 stub 管线(vanilla DOM + 手写状态机)
// 状态机:idle → decoding → loading-model → transcribing → done / error
import { BrowserDecoder } from "./adapters/BrowserDecoder";
import { StubExporter } from "./adapters/stubs/StubExporter";
import { TransformersTranscriber } from "./adapters/TransformersTranscriber";
import { createDropZone } from "./components/DropZone";
import { createExportBar } from "./components/ExportBar";
import { createModelStatus } from "./components/ModelStatus";
import { createTranscriptPanel } from "./components/TranscriptPanel";

type State = "idle" | "decoding" | "loading-model" | "transcribing" | "done" | "error";

const decoder = new BrowserDecoder({
  mobile: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent),
});
const transcriber = new TransformersTranscriber(); // T6:固定 tiny;T7 起按设备能力选档
const exporter = new StubExporter();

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

const modelStatus = createModelStatus();
modelStatus.setModel("tiny (q8)"); // T7:按设备能力自适应

const dropzone = createDropZone(handleFile);
const panel = createTranscriptPanel();
const exportBar = createExportBar(exporter);

const errorEl = document.createElement("p");
errorEl.className = "error";
errorEl.hidden = true;

const footer = document.createElement("footer");
footer.className = "footer";
footer.textContent = "T6 real engine (whisper-tiny q8) · runs 100% in your browser";

app.classList.add("page");
app.append(title, tagline, statusEl, modelStatus.el, dropzone, panel.el, exportBar.el, errorEl, footer);

// ——— 状态机 ———
function setState(next: State): void {
  statusEl.textContent = `state: ${next}`;
}

// ——— 管线:DropZone → Decoder → Transcriber → Panel → ExportBar ———
async function handleFile(file: File): Promise<void> {
  panel.clear();
  exportBar.reset();
  errorEl.hidden = true;

  try {
    setState("decoding");
    const audio = await decoder.decode(file); // 真实解码,耗时即真实解码延迟

    setState("loading-model");
    panel.el.hidden = true;
    await transcriber.load("tiny", (ratio) => modelStatus.showProgress(ratio));
    modelStatus.ready(transcriber.lastLoadWasCached); // 缓存命中 → "已就绪"零下载

    setState("transcribing");
    const transcript = await transcriber.transcribe(audio, (segment) =>
      panel.addSegment(segment)
    );
    panel.showTranscript(transcript);
    exportBar.enable(transcript);

    setState("done");
  } catch (err) {
    setState("error");
    errorEl.hidden = false;
    errorEl.textContent = `Something went wrong: ${err instanceof Error ? err.message : String(err)}`;
  }
}
