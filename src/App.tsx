export default function App() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center px-4">
      <h1 className="text-4xl font-bold tracking-tight mb-2">
        scryba<span className="text-indigo-400">.dev</span>
      </h1>
      <p className="text-slate-400 mb-10">
        Private transcription — audio never leaves your browser.
      </p>
      <div
        data-testid="dropzone"
        className="w-full max-w-xl h-48 border-2 border-dashed border-slate-700 rounded-xl
                   flex flex-col items-center justify-center gap-2
                   hover:border-indigo-400 transition-colors cursor-pointer"
      >
        <p className="text-slate-300">Drop an audio file here</p>
        <p className="text-xs text-slate-500">
          mp3 / wav / m4a / ogg / flac — processed locally (MVP scaffolding)
        </p>
      </div>
      <footer className="mt-10 text-xs text-slate-600">
        T0 scaffold · engine wiring lands in T6–T9
      </footer>
    </main>
  );
}
