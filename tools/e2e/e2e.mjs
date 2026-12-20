import puppeteer from "puppeteer-core";
import fs from "node:fs";

const BASE = "http://localhost:4173";
const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const DL_DIR = "/tmp/scryba-e2e/downloads";
fs.mkdirSync(DL_DIR, { recursive: true });

// 生成正弦 wav;secs>10 → 16kHz mono(控体积),否则 48kHz 立体声(覆盖重采样路径)
function makeWav(secs = 3) {
  const long = secs > 10;
  const rate = long ? 16000 : 48000;
  const ch = long ? 1 : 2;
  const n = rate * secs;
  const data = Buffer.alloc(n * ch * 2);
  for (let i = 0; i < n; i++) {
    const v = Math.round(Math.sin((2 * Math.PI * 440 * i) / rate) * 12000);
    for (let c = 0; c < ch; c++) data.writeInt16LE(v, (i * ch + c) * 2);
  }
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + data.length, 4); h.write("WAVE", 8);
  h.write("fmt ", 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20);
  h.writeUInt16LE(ch, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * ch * 2, 28);
  h.writeUInt16LE(ch * 2, 32); h.writeUInt16LE(16, 34);
  h.write("data", 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

function parseSrtTime(tc) {
  const m = tc.trim().match(/(\d+):(\d+):(\d+),(\d+)/);
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;
}

const results = [];
const ok = (name, pass, note = "") => {
  results.push({ name, pass, note });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${note ? "  — " + note : ""}`);
};

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: "new",
  args: ["--no-sandbox", "--allow-file-access-from-files"],
});
try {
  const page = await browser.newPage();
  const cdp = await page.createCDPSession();
  await cdp.send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: DL_DIR });
  page.setDefaultTimeout(120000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));

  // T-A 页面启动
  await page.goto(BASE, { waitUntil: "networkidle2" });
  const boot = await page.evaluate(() => ({
    title: document.title,
    dropzone: !!document.querySelector('[data-testid="dropzone"]'),
    badge: document.querySelector('[data-testid="privacy-badge"]')?.textContent ?? "",
    status: document.querySelector('[data-testid="status"]')?.textContent ?? "",
    model: document.querySelector('[data-testid="model-status"]')?.textContent ?? "",
  }));
  ok("A. 页面启动渲染", boot.dropzone && boot.status === "state: idle" && boot.badge.includes("Audio never leaves"),
     `title="${boot.title}" model="${boot.model.trim()}"`);

  const drop = (buf, name, type) =>
    page.evaluate(
      (b64, name, type) => {
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const dt = new DataTransfer();
        dt.items.add(new File([bytes], name, { type }));
        document.querySelector('[data-testid="dropzone"]').dispatchEvent(
          new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true })
        );
      },
      buf.toString("base64"), name, type
    );
  const stateText = () =>
    page.evaluate(() => document.querySelector('[data-testid="status"]')?.textContent ?? "");
  const waitForState = async (want, timeoutMs) => {
    const t0 = Date.now();
    let last = "";
    while (Date.now() - t0 < timeoutMs) {
      last = await stateText();
      if (last === want) return Date.now() - t0;
      await new Promise((r) => setTimeout(r, 250));
    }
    throw new Error(`state never reached "${want}" (last="${last}")`);
  };

  // T-B .txt → 格式错误路径
  await drop(Buffer.from("not audio at all"), "note.txt", "text/plain");
  await waitForState("state: error", 20000);
  const errMsg = await page.evaluate(() => document.querySelector(".error")?.textContent ?? "");
  ok("B. 拖 .txt → UnsupportedFormatError", errMsg.includes("Unsupported audio format"), errMsg.slice(0, 60));

  // T-C 真实转写(含模型下载,WASM 回退)
  const t0 = Date.now();
  await drop(makeWav(), "tone.wav", "audio/wav");
  const sawDecoding = (await stateText()) === "state: decoding";
  await waitForState("state: loading-model", 30000);
  await waitForState("state: done", 480000); // 模型下载 + 推理,8 分钟上限
  ok("C. 真 wav 端到端转写 → done", true,
     `decoding可见=${sawDecoding} 总耗时=${Math.round((Date.now() - t0) / 1000)}s`);

  // T-D 导出 txt
  const dlBtn = await page.waitForSelector("::-p-text(Download .txt)", { timeout: 10000 });
  await dlBtn.click();
  const dlFile = await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("no download")), 15000);
    fs.watch(DL_DIR, (_e, f) => { if (f?.endsWith(".txt")) { clearTimeout(t); resolve(`${DL_DIR}/${f}`); } });
  });
  const txt = fs.readFileSync(dlFile, "utf8");
  ok("D. Download .txt 内容合法", txt.startsWith("scryba — transcript"), JSON.stringify(txt.slice(0, 50)));

  // T-E 二次转写:幂等 load-done 修复 + 缓存路径
  const t1 = Date.now();
  await drop(makeWav(), "tone2.wav", "audio/wav");
  await waitForState("state: done", 180000);
  const badge = await page.evaluate(() =>
    document.querySelector('[data-testid="model-status"]')?.textContent ?? "");
  ok("E. 二次转写(修复验证+缓存)", true, `耗时=${Math.round((Date.now() - t1) / 1000)}s badge="${badge.trim()}"`);

  // T-F 离线转写(隐私可证伪验收):页面已加载 → 断网 → 权重走 Cache API
  // 注:离线 reload 需要 Service Worker,超出本轮 MVP 范围(见 TASKS.md Backlog 潜在项)
  await page.setOfflineMode(true);
  await drop(makeWav(), "tone3.wav", "audio/wav");
  await waitForState("state: done", 180000);
  ok("F. DevTools offline 转写(隐私承诺)", true);

  // T-H 长音频分块流式(200s → 9 窗口)+ SRT 时间码单调性(T9/T11 验收)
  await page.setOfflineMode(false);
  const t2 = Date.now();
  await drop(makeWav(200), "long.wav", "audio/wav");
  await waitForState("state: done", 480000);
  const srtBtn = await page.waitForSelector('button[data-ext="srt"]', { timeout: 10000 });
  await srtBtn.click();
  const srtFile = await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("no srt download")), 15000);
    fs.watch(DL_DIR, (_e, f) => { if (f?.endsWith(".srt")) { clearTimeout(t); resolve(`${DL_DIR}/${f}`); } });
  });
  const srt = fs.readFileSync(srtFile, "utf8");
  const cues = srt.trim().split("\n\n").map((block) => {
    const [idx, tc] = block.split("\n");
    const [a, b] = tc.split(" --> ").map(parseSrtTime);
    return { idx: Number(idx), a, b };
  });
  const numberedFrom1 = cues.every((c, i) => c.idx === i + 1);
  const monotonic = cues.every((c, i) => i === 0 || c.a >= cues[i - 1].b - 0.001);
  const noInverted = cues.every((c) => c.b > c.a);
  const inRange = cues.every((c) => c.a >= 0 && c.b <= 201);
  // 正弦音在多数窗口产出空文本(被过滤)是正常内容行为;断言管线确定性性质:
  // 有段起点 >30s ⇒ 跨窗口时间戳重映射真实发生(planChunks 末窗偏移 175s)
  const remapped = cues.some((c) => c.a > 30);
  ok("H. 200s 分块流式 + SRT 规则", numberedFrom1 && monotonic && noInverted && inRange && remapped,
     `cues=${cues.length} 末尾=${cues.at(-1)?.b.toFixed(1)}s(末窗偏移175+25) 耗时=${Math.round((Date.now() - t2) / 1000)}s`);

  // T-I 移动端 UA + >30min 文件 → TooLongError 引导文案(T5 验收)
  await page.setUserAgent(
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
  );
  await page.reload({ waitUntil: "networkidle2" });
  await page.waitForSelector('[data-testid="dropzone"]', { timeout: 20000 });
  const model = await page.evaluate(
    () => document.querySelector('[data-testid="model-status"]')?.textContent ?? ""
  );
  await page.evaluate(async () => {
    const buf = await fetch("/e2e-long.wav").then((r) => r.arrayBuffer());
    const dt = new DataTransfer();
    dt.items.add(new File([buf], "long-talk.wav", { type: "audio/wav" }));
    document.querySelector('[data-testid="dropzone"]').dispatchEvent(
      new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true })
    );
  });
  await waitForState("state: error", 120000);
  const longErr = await page.evaluate(() => document.querySelector(".error")?.textContent ?? "");
  ok("I. 移动端 31min → TooLongError", /30 minutes/i.test(longErr),
     `选档="${model.trim()}" ${longErr.slice(0, 70)}`);

  ok("G. 控制台零 pageerror", errors.length === 0, errors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
}
const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length}/${results.length} passed ====`);
process.exit(failed.length ? 1 : 0);
