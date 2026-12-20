/**
 * 拖入区组件:拖拽或点击选择音频文件,交给回调处理。
 * 纯 UI 单元,不感知管线与状态机 —— 文件交给 onFile 即可。
 */
export function createDropZone(onFile: (file: File) => void): HTMLElement {
  const el = document.createElement("div");
  el.className = "dropzone";
  el.dataset.testid = "dropzone";
  el.setAttribute("role", "button");
  el.setAttribute("aria-label", "Choose or drop an audio file");
  el.tabIndex = 0;

  const input = document.createElement("input");
  input.type = "file";
  input.accept = "audio/*";
  input.hidden = true;

  const primary = document.createElement("p");
  primary.className = "dropzone-primary";
  primary.textContent = "Drop an audio file here";

  const hint = document.createElement("p");
  hint.className = "dropzone-hint";
  hint.textContent = "mp3 / wav / m4a / ogg / flac — processed locally (stub pipeline)";

  el.append(input, primary, hint);

  const pick = () => input.click();

  el.addEventListener("click", pick);
  el.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") pick();
  });
  el.addEventListener("dragover", (e) => {
    e.preventDefault();
    el.classList.add("dropzone--active");
  });
  el.addEventListener("dragleave", () => el.classList.remove("dropzone--active"));
  el.addEventListener("drop", (e) => {
    e.preventDefault();
    el.classList.remove("dropzone--active");
    const file = e.dataTransfer?.files?.[0];
    if (file) onFile(file);
  });
  input.addEventListener("change", () => {
    const file = input.files?.[0];
    if (file) onFile(file);
    input.value = ""; // 允许重复选择同一文件
  });

  return el;
}
