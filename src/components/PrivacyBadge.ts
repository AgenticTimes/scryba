/**
 * 信任组件:常驻工具页的隐私徽章。
 * 核心承诺一句话化 —— "音频永不离开你的浏览器"(可被 T13 隐私页证伪式支撑)。
 */
export function createPrivacyBadge(): HTMLElement {
  const el = document.createElement("a");
  el.className = "privacy-badge";
  el.href = "/privacy/";
  el.dataset.testid = "privacy-badge";
  el.innerHTML =
    '<span class="privacy-badge-icon" aria-hidden="true">🔒</span>' +
    "Audio never leaves your browser";
  return el;
}
