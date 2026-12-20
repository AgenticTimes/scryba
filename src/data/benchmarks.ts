/**
 * 基准数据(表1/表2/表3 的唯一数据源,benchmarks 页消费)。
 * 诚实原则:没有实测的数据一律标注"待测",不编造。
 * 表1 可由 tools/bench/bench_speed.py 从 results/*.json 重跑生成。
 */

/** 表1:设备推理速度(realtime factor = 音频时长 ÷ 转写耗时,越大越快) */
export interface SpeedRow {
  device: string;
  browser: string;
  model: string;
  dtype: string;
  engine: "WebGPU" | "WASM";
  audioMin: number;
  transcribeSec: number | null;
  realtimeFactor: number | null;
  status: "measured" | "pending";
}

export const SPEED_ROWS: SpeedRow[] = [
  {
    device: "MacBook (Apple Silicon)",
    browser: "Chrome",
    model: "whisper-tiny",
    dtype: "q8",
    engine: "WebGPU",
    audioMin: 5,
    transcribeSec: 26.3,
    realtimeFactor: 11.4,
    status: "measured",
  },
  {
    device: "MacBook (Apple Silicon)",
    browser: "Chrome",
    model: "whisper-tiny",
    dtype: "q8",
    engine: "WASM",
    audioMin: 5,
    transcribeSec: null,
    realtimeFactor: null,
    status: "pending",
  },
  {
    device: "Android mid-range",
    browser: "Chrome",
    model: "whisper-tiny",
    dtype: "q8",
    engine: "WASM",
    audioMin: 5,
    transcribeSec: null,
    realtimeFactor: null,
    status: "pending",
  },
  {
    device: "iPhone",
    browser: "Safari",
    model: "whisper-tiny",
    dtype: "q8",
    engine: "WASM",
    audioMin: 5,
    transcribeSec: null,
    realtimeFactor: null,
    status: "pending",
  },
];

/** 表2:WER(标准 4 音频;librispeech/常见语音样本,标注"待测") */
export interface WerRow {
  model: string;
  dataset: string;
  wer: number | null;
  status: "measured" | "pending";
}

export const WER_ROWS: WerRow[] = [
  { model: "whisper-tiny (q8)", dataset: "librispeech clean 样本 A", wer: null, status: "pending" },
  { model: "whisper-tiny (q8)", dataset: "librispeech other 样本 B", wer: null, status: "pending" },
  { model: "whisper-base (q8)", dataset: "librispeech clean 样本 A", wer: null, status: "pending" },
  { model: "whisper-base (q8)", dataset: "中文普通话样本 C", wer: null, status: "pending" },
  { model: "whisper-small (q8)", dataset: "中文普通话样本 C", wer: null, status: "pending" },
  { model: "whisper-tiny (q8)", dataset: "带噪样本 D", wer: null, status: "pending" },
];

/** 表3:竞品定性对比(以官方定价页为准的定性描述,不承诺数值) */
export interface CompetitorRow {
  product: string;
  freeTier: string;
  upload: string;
  account: string;
  speakerDiarization: string;
}

export const COMPETITOR_ROWS: CompetitorRow[] = [
  {
    product: "scryba.dev",
    freeTier: "无限(本地推理)",
    upload: "零上传,数据不出设备",
    account: "无需注册",
    speakerDiarization: "不支持",
  },
  {
    product: "典型云端转写 SaaS(Otter/Notta 类)",
    freeTier: "有限额度(每月数百分钟)",
    upload: "音频上传至云端",
    account: "需注册",
    speakerDiarization: "支持",
  },
  {
    product: "macOS/Windows 本地听写",
    freeTier: "系统内置",
    upload: "本机处理",
    account: "系统账号",
    speakerDiarization: "不支持",
  },
];

export const MEASURED_AT = "2026-12"; // 表1 实测时间(年-月)
