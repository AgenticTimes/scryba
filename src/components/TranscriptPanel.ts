import type { Segment, Transcript } from "../domain/types";

/**
 * 文字稿面板:展示流式段落与元信息。
 * 三个入口:进度(showProgress)/ 流式追加(addSegment)/ 最终摘要(showTranscript)。
 */
export interface TranscriptPanel {
  el: HTMLElement;
  clear(): void;
  showProgress(ratio: number): void;
  addSegment(segment: Segment): void;
  showTranscript(transcript: Transcript): void;
}

function fmtSec(sec: number): string {
  return `${sec.toFixed(1)}s`;
}

export function createTranscriptPanel(): TranscriptPanel {
  const el = document.createElement("section");
  el.className = "panel";
  el.hidden = true;

  const progress = document.createElement("div");
  progress.className = "progress";
  progress.hidden = true;
  const bar = document.createElement("div");
  bar.className = "progress-bar";
  progress.append(bar);

  const list = document.createElement("ol");
  list.className = "segments";

  const meta = document.createElement("p");
  meta.className = "panel-meta";

  el.append(progress, list, meta);

  return {
    el,
    clear() {
      list.replaceChildren();
      meta.textContent = "";
      bar.style.width = "0%";
      progress.hidden = true;
    },
    showProgress(ratio: number) {
      el.hidden = false;
      progress.hidden = false;
      bar.style.width = `${Math.round(Math.min(Math.max(ratio, 0), 1) * 100)}%`;
    },
    addSegment(segment: Segment) {
      el.hidden = false;
      progress.hidden = true;
      const li = document.createElement("li");
      li.className = "segment";
      const time = document.createElement("span");
      time.className = "seg-time";
      time.textContent = `[${fmtSec(segment.start)} – ${fmtSec(segment.end)}]`;
      const text = document.createElement("span");
      text.textContent = segment.text;
      li.append(time, text);
      list.append(li);
    },
    showTranscript(transcript: Transcript) {
      el.hidden = false;
      progress.hidden = true;
      meta.textContent =
        `language: ${transcript.language} · duration: ${fmtSec(transcript.durationSec)} · ` +
        `segments: ${transcript.segments.length}`;
    },
  };
}
