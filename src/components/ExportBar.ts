import type { ExporterPort } from "../domain/ports";
import type { Transcript } from "../domain/types";

/**
 * 导出栏:文字稿完成后提供 .txt 下载与剪贴板复制。
 * Blob/clipboard 是 UI 层职责;字符串生成走 ExporterPort(T10 起为 RealExporter)。
 */
export interface ExportBar {
  el: HTMLElement;
  enable(transcript: Transcript): void;
  reset(): void;
}

export function createExportBar(exporter: ExporterPort): ExportBar {
  let current: Transcript | null = null;

  const el = document.createElement("div");
  el.className = "export-bar";

  function downloadTxt(): void {
    if (!current) return;
    const blob = new Blob([exporter.toTxt(current)], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "scryba-transcript.txt";
    a.click();
    URL.revokeObjectURL(url);
  }

  const button = document.createElement("button");
  button.className = "export-btn";
  button.type = "button";
  button.textContent = "Download .txt";
  button.hidden = true;
  button.addEventListener("click", downloadTxt);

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

  el.append(button, copyBtn);

  return {
    el,
    enable(transcript: Transcript) {
      current = transcript;
      button.hidden = false;
      copyBtn.hidden = false;
    },
    reset() {
      current = null;
      button.hidden = true;
      copyBtn.hidden = true;
    },
  };
}
