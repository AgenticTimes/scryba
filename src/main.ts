// scryba — 端到端 stub 管线(vanilla DOM + 手写状态机)
// 状态机:idle → decoding → loading-model → transcribing → done / error
import { StubDecoder } from "./adapters/stubs/StubDecoder";
import { StubExporter } from "./adapters/stubs/StubExporter";
import { StubTranscriber } from "./adapters/stubs/StubTranscriber";
import { createDropZone } from "./components/DropZone";
import { createExportBar } from "./components/ExportBar";
import { createTranscriptPanel } from "./components/TranscriptPanel";

type State = "idle" | "decoding" | "loading-model" | "transcribing" | "done" | "error";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const decoder = new StubDecoder();
const transcriber = new StubTranscriber();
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

const dropzone = createDropZone(handleFile);
const panel = createTranscriptPanel();
const exportBar = createExportBar(exporter);

const errorEl = document.createElement("p");
errorEl.className = "error";
errorEl.hidden = true;

const footer = document.createElement("footer");
footer.className = "footer";
footer.textContent = "T3 stub pipeline · real engine lands in T6–T9";

app.classList.add("page");
app.append(title, tagline, statusEl, dropzone, panel.el, exportBar.el, errorEl, footer);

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
    await sleep(400); // stub:模拟解码耗时,便于人工观察各状态
    const audio = await decoder.decode(file);

    setState("loading-model");
    await transcriber.load("tiny", (ratio) => panel.showProgress(ratio));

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
