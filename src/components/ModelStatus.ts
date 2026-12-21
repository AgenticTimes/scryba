/**
 * 模型状态组件:档位名 + 下载进度条 + "已就绪"徽章(Cache API 命中时即刻亮起)。
 * 首屏不加载模型 —— 该组件在首次点击转写前保持空态。
 */
export interface ModelStatus {
  el: HTMLElement;
  setModel(label: string): void;
  showProgress(ratio: number): void;
  /** MP-3:不确定进度形态(脉动条 + 文案,如 "loading…" / "initializing…") */
  showIndeterminate(label: string): void;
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

  // MP-3:加载阶段文案(下载前/初始化期间的脉动形态伴随提示)
  const hint = document.createElement("span");
  hint.className = "model-status-hint";
  hint.dataset.testid = "model-loading";
  hint.hidden = true;

  const badge = document.createElement("span");
  badge.className = "model-status-badge";
  badge.hidden = true;

  el.append(label, progress, hint, badge);

  return {
    el,
    setModel(l) {
      label.textContent = `model: ${l}`;
    },
    showProgress(ratio) {
      badge.hidden = true;
      hint.hidden = true;
      progress.classList.remove("progress--pulse");
      progress.hidden = false;
      bar.style.width = `${Math.round(Math.min(Math.max(ratio, 0), 1) * 100)}%`;
    },
    showIndeterminate(text) {
      badge.hidden = true;
      hint.textContent = text;
      hint.hidden = false;
      // 脉动形态复用同一进度条容器:宽度失义,以透明度呼吸表达"进行中、无量化"
      bar.style.width = "100%";
      progress.classList.add("progress--pulse");
      progress.hidden = false;
    },
    ready(cached) {
      progress.hidden = true;
      progress.classList.remove("progress--pulse");
      hint.hidden = true;
      badge.hidden = false;
      badge.textContent = cached ? "ready (cached)" : "ready (downloaded)";
    },
    reset() {
      badge.hidden = true;
      hint.hidden = true;
      progress.classList.remove("progress--pulse");
      progress.hidden = true;
      bar.style.width = "0%";
    },
  };
}
