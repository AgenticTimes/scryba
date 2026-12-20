import type { ExporterPort } from "../domain/ports";
import type { Transcript } from "../domain/types";

/**
 * 导出栏:文字稿完成后提供 .txt / .srt / .vtt 下载与剪贴板复制。
 * Blob/clipboard 是 UI 层职责;字符串生成走 ExporterPort(RealExporter)。
 */
export interface ExportBar {
  el: HTMLElement;
  enable(transcript: Transcript): void;
  reset(): void;
}

const FORMATS: { ext: "txt" | "srt" | "vtt"; label: string; mime: string }[] = [
  { ext: "txt", label: "Download .txt", mime: "text/plain;charset=utf-8" },
  { ext: "srt", label: ".srt", mime: "application/x-subrip" },
  { ext: "vtt", label: ".vtt", mime: "text/vtt" },
];

export function createExportBar(exporter: ExporterPort): ExportBar {
  let current: Transcript | null = null;

  const el = document.createElement("div");
  el.className = "export-bar";

  function download(ext: "txt" | "srt" | "vtt", mime: string): void {
    if (!current) return;
    const content =
      ext === "txt" ? exporter.toTxt(current) : ext === "srt" ? exporter.toSrt(current) : exporter.toVtt(current);
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `scryba-transcript.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const buttons = FORMATS.map(({ ext, label, mime }) => {
    const b = document.createElement("button");
    b.className = "export-btn";
    b.type = "button";
    b.textContent = label;
    b.hidden = true;
    b.dataset.ext = ext;
    b.addEventListener("click", () => download(ext, mime));
    el.append(b);
    return b;
  });

  const copyBtn = document.createElement("button");
  copyBtn.className = "export-btn";
  copyBtn.type = "button";
  copyBtn.textContent = "Copy";
  copyBtn.hidden = true;
  copyBtn.addEventListener("click", async () => {
    if (!current) return;
    await navigator.clipboard.writeText(exporter.toTxt(current));
    copyBtn.textContent = "Copied!";
    setTimeout(() => (copyBtn.textContent = "Copy"), 1200);
  });
  el.append(copyBtn);

  return {
    el,
    enable(transcript: Transcript) {
      current = transcript;
      for (const b of buttons) b.hidden = false;
      copyBtn.hidden = false;
    },
    reset() {
      current = null;
      for (const b of buttons) b.hidden = true;
      copyBtn.hidden = true;
    },
  };
}
