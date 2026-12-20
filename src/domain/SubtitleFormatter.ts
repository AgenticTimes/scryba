import type { Transcript } from "./types";

/**
 * 字幕生成器领域规则(纯函数,Node 可测):
 * - 时间码:SRT 用逗号毫秒(hh:mm:ss,mmm),VTT 用点毫秒(hh:mm:ss.mmm)
 * - 段号从 1 递增(SRT 必需;VTT 作可选 cue identifier 保持一致)
 * - 长文本按词换行(每行 ≤42 字符,字幕行业标准行宽)
 * - 0 段 → 空串;结束时间 < 开始时间 → 抛 RangeError
 */

export type SubtitleFormat = "srt" | "vtt";

const MS_SEPARATOR: Record<SubtitleFormat, string> = { srt: ",", vtt: "." };
const MAX_LINE_CHARS = 42;

/** 秒 → hh:mm:ss<sep>mmm;负值防御性钳制为 0 */
export function formatTimecode(sec: number, format: SubtitleFormat): string {
  const totalMs = Math.max(0, Math.round(sec * 1000));
  const h = Math.floor(totalMs / 3_600_000);
  const m = Math.floor((totalMs % 3_600_000) / 60_000);
  const s = Math.floor((totalMs % 60_000) / 1000);
  const ms = totalMs % 1000;
  const p = (n: number, w: number) => String(n).padStart(w, "0");
  return `${p(h, 2)}:${p(m, 2)}:${p(s, 2)}${MS_SEPARATOR[format]}${p(ms, 3)}`;
}

/** 按词贪心换行,每行 ≤ maxChars;单词超长时不硬切(保持词完整) */
function wrapText(text: string, maxChars = MAX_LINE_CHARS): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    if (line && `${line} ${word}`.length > maxChars) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Transcript → SRT/VTT 字符串。
 * 段顺序按输入;块结构:index / timecode / 多行文本 / 空行分隔。
 */
export function formatSubtitles(t: Transcript, format: SubtitleFormat): string {
  if (t.segments.length === 0) return "";

  const blocks = t.segments.map((s, i) => {
    if (s.end < s.start) {
      throw new RangeError(
        `Invalid segment ${i + 1}: end (${s.end}s) is before start (${s.start}s)`
      );
    }
    const timecode = `${formatTimecode(s.start, format)} --> ${formatTimecode(s.end, format)}`;
    return [String(i + 1), timecode, ...wrapText(s.text)].join("\n");
  });

  const body = blocks.join("\n\n") + "\n";
  return format === "vtt" ? `WEBVTT\n\n${body}` : body;
}
