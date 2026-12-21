// 线上端到端:真实语音 m4a → 转写 → SRT/VTT 下载(T15 验收"线上真实 m4a→SRT")
// 用法: E2E_BASE=https://scryba.dev EXPECT_DURATION=9.153 node e2e-prod.mjs [m4a路径]
// 校验:面板时长 ±0.5s、SRT 段号/单调/时长闭合、转写文本包含预期关键词、控制台零错误
import puppeteer from "puppeteer-core";
import fs from "node:fs";

const BASE = process.env.E2E_BASE ?? "https://scryba.dev";
const FIXTURE = process.argv[2] ?? "/tmp/scryba-e2e/fixtures/speech.m4a";
const EXPECT = Number(process.env.EXPECT_DURATION ?? 0);
const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const DL_DIR = "/tmp/scryba-e2e/downloads";
fs.mkdirSync(DL_DIR, { recursive: true });
fs.readdirSync(DL_DIR).forEach((f) => fs.unlinkSync(`${DL_DIR}/${f}`)); // 清空,便于归因

const results = [];
const ok = (name, pass, note = "") => {
  results.push({ name, pass });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${note ? "  — " + note : ""}`);
};

const browser = await puppeteer.launch({ executablePath: CHROME, headless: "new", args: ["--no-sandbox"] });
try {
  const page = await browser.newPage();
  const cdp = await page.createCDPSession();
  await cdp.send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: DL_DIR });
  page.setDefaultTimeout(120000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));

  await page.goto(BASE, { waitUntil: "networkidle2" });
  ok("P0. 线上页面可达", (await page.title()).includes("scryba"), `BASE=${BASE} title="${await page.title()}"`);

  // 拖入真实语音 m4a
  const buf = fs.readFileSync(FIXTURE);
  const t0 = Date.now();
  await page.evaluate(
    (b64, name) => {
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const dt = new DataTransfer();
      dt.items.add(new File([bytes], name, { type: "audio/mp4" }));
      document.querySelector('[data-testid="dropzone"]').dispatchEvent(
        new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true })
      );
    },
    buf.toString("base64"), FIXTURE.split("/").pop()
  );

  const stateText = () =>
    page.evaluate(() => document.querySelector('[data-testid="status"]')?.textContent ?? "");
  const waitForState = async (want, timeoutMs) => {
    const t = Date.now();
    let last = "";
    while (Date.now() - t < timeoutMs) {
      last = await stateText();
      if (last === want) return;
      await new Promise((r) => setTimeout(r, 250));
    }
    throw new Error(`state never reached "${want}" (last="${last}")`);
  };
  await waitForState("state: done", 480000); // 含模型首次下载
  const elapsed = Math.round((Date.now() - t0) / 1000);

  // 面板元信息:language/duration/segments(T4 spike 验收:±0.5s)
  const meta = await page.evaluate(() => document.querySelector(".panel-meta")?.textContent ?? "");
  const panelDur = Number((meta.match(/duration: ([\d.]+)s/) ?? [])[1] ?? NaN);
  const lang = (meta.match(/language: (\S+)/) ?? [])[1] ?? "?";
  const durDelta = Math.abs(panelDur - EXPECT);
  ok("P1. m4a 真实解码:面板时长 ±0.5s", durDelta <= 0.5,
     `panel=${panelDur}s ffprobe=${EXPECT}s Δ=${durDelta.toFixed(3)}s lang=${lang} 耗时=${elapsed}s`);

  const waitDownload = (ext, timeoutMs = 15000) =>
    new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error(`no .${ext} download`)), timeoutMs);
      fs.watch(DL_DIR, (_e, f) => { if (f?.endsWith(`.${ext}`)) { clearTimeout(t); resolve(`${DL_DIR}/${f}`); } });
    });

  // SRT 下载 + 规则校验(T15:线上 m4a→SRT)
  await (await page.waitForSelector('button[data-ext="srt"]', { timeout: 10000 })).click();
  const srt = fs.readFileSync(await waitDownload("srt"), "utf8");
  const parse = (tc) => {
    const m = tc.trim().match(/(\d+):(\d+):(\d+)[,.](\d+)/);
    return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;
  };
  const cues = srt.trim().split("\n\n").map((block) => {
    const [idx, tc] = block.split("\n");
    const [a, b] = tc.split(" --> ").map(parse);
    return { idx: Number(idx), a, b, text: block.split("\n").slice(2).join(" ") };
  });
  const from1 = cues.every((c, i) => c.idx === i + 1);
  const mono = cues.every((c, i) => i === 0 || c.a >= cues[i - 1].b - 0.001);
  const notInverted = cues.every((c) => c.b > c.a);
  const closed = cues.every((c) => c.b <= EXPECT + 0.5 + 0.001);
  const norm = (s) => s.toLowerCase().replace(/[^a-z ]/g, " ");
  const body = norm(cues.map((c) => c.text).join(" "));
  const hits = ["scryba", "browser", "whisper", "device"].filter((w) => body.includes(w));
  ok("P2. 线上 SRT:规则 + 内容", from1 && mono && notInverted && closed && hits.length >= 2,
     `cues=${cues.length} 末尾=${cues.at(-1)?.b.toFixed(1)}s 关键词=${hits.join(",")}(${hits.length}/4)`);
  fs.writeFileSync("/tmp/scryba-e2e/prod-transcript.srt", srt);

  // VTT 下载 + 头部/时间码格式(T11 出口)
  await (await page.waitForSelector('button[data-ext="vtt"]', { timeout: 10000 })).click();
  const vtt = fs.readFileSync(await waitDownload("vtt"), "utf8");
  ok("P3. 线上 VTT:WEBVTT 头 + 点分毫秒", vtt.startsWith("WEBVTT") && /\d:\d\d:\d\d\.\d{3} -->/.test(vtt),
     vtt.split("\n")[0]);

  ok("P4. 控制台零 pageerror", errors.length === 0, errors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
}
const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length}/${results.length} passed (${BASE}) ====`);
process.exit(failed.length ? 1 : 0);
