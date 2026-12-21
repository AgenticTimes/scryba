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

  // MP-3/4:采样加载反馈元素(脉动文案 / 确定进度条),直到状态到达 stopState
  // detCount/pulseCount:观测次数诊断(区分"从未出现"与"出现但未采到")
  const sampleLoading = async (stopState) => {
    const seen = { pulseLoading: false, initializing: false, determinate: false, maxRatio: 0, detCount: 0, pulseCount: 0 };
    const t0 = Date.now();
    while (Date.now() - t0 < 480000) {
      if ((await stateText()) === stopState) break;
      const hint = await page.evaluate(() => {
        const h = document.querySelector('[data-testid="model-loading"]');
        return h && !h.hidden ? h.textContent : null;
      });
      if (hint === "loading…") { seen.pulseLoading = true; seen.pulseCount++; }
      if (hint === "initializing…") { seen.initializing = true; seen.pulseCount++; }
      const ratio = await page.evaluate(() => {
        const p = document.querySelector('[data-testid="model-status"] .progress');
        return p && !p.hidden && !p.classList.contains("progress--pulse")
          ? parseFloat(p.querySelector(".progress-bar").style.width) / 100
          : null;
      });
      if (ratio != null && !Number.isNaN(ratio)) {
        seen.determinate = true;
        seen.maxRatio = Math.max(seen.maxRatio, ratio);
        seen.detCount++;
      }
      await new Promise((r) => setTimeout(r, 150));
    }
    return seen;
  };

  // T-B .txt → 格式错误路径
  await drop(Buffer.from("not audio at all"), "note.txt", "text/plain");
  await waitForState("state: error", 20000);
  const errMsg = await page.evaluate(() => document.querySelector(".error")?.textContent ?? "");
  ok("B. 拖 .txt → UnsupportedFormatError", errMsg.includes("Unsupported audio format"), errMsg.slice(0, 60));

  // T-C 真实转写(含模型下载,WASM 回退);并发采样加载反馈(MP-3)
  const t0 = Date.now();
  await drop(makeWav(), "tone.wav", "audio/wav");
  const sawDecoding = (await stateText()) === "state: decoding";
  const loadC = sampleLoading("state: done");
  await waitForState("state: loading-model", 30000);
  await waitForState("state: done", 480000); // 模型下载 + 推理,8 分钟上限
  const cLoad = await loadC;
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

  // T-E 二次转写:reload 后走 Cache API —— 缓存命中编译期应有脉动、无确定条
  // (同会话重复 load 是幂等即时路径,无可见等待期;reload 复现 T6"刷新页面→已就绪"语义)
  const t1 = Date.now();
  await page.reload({ waitUntil: "networkidle2" });
  await page.waitForSelector('[data-testid="dropzone"]', { timeout: 20000 });
  await drop(makeWav(), "tone2.wav", "audio/wav");
  const loadE = sampleLoading("state: done");
  await waitForState("state: done", 180000);
  const eLoad = await loadE;
  const badge = await page.evaluate(() =>
    document.querySelector('[data-testid="model-status"]')?.textContent ?? "");
  ok("E. 二次转写(reload 缓存路径)", true, `耗时=${Math.round((Date.now() - t1) / 1000)}s badge="${badge.trim()}"`);
  ok("L. 加载全程反馈(MP-3)", cLoad.pulseLoading && cLoad.determinate && cLoad.initializing && eLoad.pulseCount > 0 && !eLoad.determinate,
     `首载:脉动=${cLoad.pulseLoading}(${cLoad.pulseCount}) 确定条=${cLoad.determinate}(${cLoad.detCount}) max=${Math.round(cLoad.maxRatio * 100)}% initializing可见=${cLoad.initializing} | 缓存reload:脉动=${eLoad.pulseCount > 0}(${eLoad.pulseCount}) 确定条=${eLoad.determinate}(应false)`);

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
  // MP-2/4:并发采样窗口进度行(窗口 k/n)
  const winSamples = [];
  const winP = (async () => {
    while (true) {
      if ((await stateText()) === "state: done") break;
      const t = await page.evaluate(() => {
        const w = document.querySelector('[data-testid="window-progress"]');
        return w && !w.hidden ? w.textContent : null;
      });
      const m = t && t.match(/窗口 (\d+)\/(\d+)/);
      if (m) winSamples.push([Number(m[1]), Number(m[2])]);
      await new Promise((r) => setTimeout(r, 150));
    }
  })();
  await waitForState("state: done", 480000);
  await winP;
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

  // MP-2/4:窗口进度行断言 —— planChunks(200s,30s窗/25s步进)= 8 窗(起点 0..175;
  // 历史注记"9 窗口"系笔误),序号单调、至少推进到 2/8、结束到达 8/8、done 后隐藏
  const winOk = winSamples.length > 0 &&
    winSamples.every(([, total]) => total === 8) &&
    winSamples.every(([idx], i) => i === 0 || idx >= winSamples[i - 1][0]) &&
    winSamples.some(([idx]) => idx >= 2) &&
    winSamples.at(-1)[0] === 8;
  const winHidden = await page.evaluate(() => {
    const w = document.querySelector('[data-testid="window-progress"]');
    return !w || w.hidden;
  });
  ok("H2. 窗口进度 k/n 显示且单调", winOk && winHidden,
     `样本=${winSamples.length} 轨迹=${winSamples[0]?.join("/") ?? "-"}→${winSamples.at(-1)?.join("/") ?? "-"} done后隐藏=${winHidden}`);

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
