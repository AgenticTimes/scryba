// scryba 占位页(vanilla DOM,无 UI 框架)
// T3 起由手写状态机驱动;此处仅静态渲染首屏结构。

const app = document.querySelector<HTMLDivElement>("#app");

function renderShell(): string {
  return `
    <main class="page">
      <h1 class="title">scryba<span class="title-accent">.dev</span></h1>
      <p class="tagline">Private transcription — audio never leaves your browser.</p>
      <div class="dropzone" data-testid="dropzone">
        <p class="dropzone-primary">Drop an audio file here</p>
        <p class="dropzone-hint">mp3 / wav / m4a / ogg / flac — processed locally (MVP scaffolding)</p>
      </div>
      <footer class="footer">T0 scaffold · engine wiring lands in T6–T9</footer>
    </main>
  `;
}

if (app) {
  app.innerHTML = renderShell();
}
