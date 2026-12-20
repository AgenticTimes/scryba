/**
 * 模型状态组件:档位名 + 下载进度条 + "已就绪"徽章(Cache API 命中时即刻亮起)。
 * 首屏不加载模型 —— 该组件在首次点击转写前保持空态。
 */
export interface ModelStatus {
  el: HTMLElement;
  setModel(label: string): void;
  showProgress(ratio: number): void;
  ready(cached: boolean): void;
  reset(): void;
}

export function createModelStatus(): ModelStatus {
  const el = document.createElement("div");
  el.className = "model-status";
  el.dataset.testid = "model-status";

  const label = document.createElement("span");
  label.className = "model-status-label";

  const progress = document.createElement("div");
  progress.className = "progress";
  progress.hidden = true;
  const bar = document.createElement("div");
  bar.className = "progress-bar";
  progress.append(bar);

  const badge = document.createElement("span");
  badge.className = "model-status-badge";
  badge.hidden = true;

  el.append(label, progress, badge);

  return {
    el,
    setModel(l) {
      label.textContent = `model: ${l}`;
    },
    showProgress(ratio) {
      badge.hidden = true;
      progress.hidden = false;
      bar.style.width = `${Math.round(Math.min(Math.max(ratio, 0), 1) * 100)}%`;
    },
    ready(cached) {
      progress.hidden = true;
      badge.hidden = false;
      badge.textContent = cached ? "ready (cached)" : "ready (downloaded)";
    },
    reset() {
      badge.hidden = true;
      progress.hidden = true;
      bar.style.width = "0%";
    },
  };
}
