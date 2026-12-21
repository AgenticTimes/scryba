// m4a/mp3 解码 spike 探针:无头 Chrome 里直接调 decodeAudioData,
// 与 ffprobe 真实时长对照(T4 spike 数据回填;不依赖应用,隔离解码行为本身)
// 用法: node decode-probe.mjs <file> [<file>...]
import puppeteer from "puppeteer-core";
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const ffprobeDuration = (path) =>
  Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], { encoding: "utf8" }).trim());

const browser = await puppeteer.launch({ executablePath: CHROME, headless: "new", args: ["--no-sandbox"] });
try {
  const page = await browser.newPage();
  await page.goto("about:blank");

  for (const file of process.argv.slice(2)) {
    const buf = fs.readFileSync(file);
    const real = ffprobeDuration(file);
    const decoded = await page.evaluate(async (b64) => {
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const ctx = new OfflineAudioContext(1, 16000, 16000);
      const audio = await ctx.decodeAudioData(bytes.buffer);
      return { duration: audio.duration, sampleRate: audio.sampleRate, channels: audio.numberOfChannels };
    }, buf.toString("base64"));
    const delta = Math.abs(decoded.duration - real);
    const verdict = delta <= 0.5 ? "PASS" : "FAIL";
    console.log(
      `${verdict}  ${file.split("/").pop()}  decoded=${decoded.duration.toFixed(3)}s  ` +
      `ffprobe=${real.toFixed(3)}s  Δ=${delta.toFixed(3)}s  ` +
      `sampleRate=${decoded.sampleRate}  channels=${decoded.channels}`
    );
  }
} finally {
  await browser.close();
}
