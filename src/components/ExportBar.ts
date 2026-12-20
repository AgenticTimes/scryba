import type { ExporterPort } from "../domain/ports";
import type { Transcript } from "../domain/types";

/**
 * 导出栏:文字稿完成后提供 .txt 下载。
 * Blob 下载是 UI 层职责;字符串生成走 ExporterPort(当前为 Stub,T10 换真)。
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

  const button = document.createElement("button");
  button.className = "export-btn";
  button.type = "button";
  button.textContent = "Download .txt";
  button.hidden = true;
  button.addEventListener("click", () => {
    if (!current) return;
    const blob = new Blob([exporter.toTxt(current)], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "scryba-transcript.txt";
    a.click();
    URL.revokeObjectURL(url);
  });

  el.append(button);

  return {
    el,
    enable(transcript: Transcript) {
      current = transcript;
      button.hidden = false;
    },
    reset() {
      current = null;
      button.hidden = true;
    },
  };
}
