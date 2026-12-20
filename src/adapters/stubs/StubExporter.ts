import type { ExporterPort } from "../../domain/ports";
import type { Transcript } from "../../domain/types";

/**
 * 导出桩:Transcript → txt/srt/vtt 纯函数。
 * 用途:阶段 0 验证下载链路;T11 换成带完整领域规则的 SubtitleFormatter。
 * 时间码格式:SRT 用逗号毫秒(hh:mm:ss,mmm),VTT 用点毫秒(hh:mm:ss.mmm)。
 */

function pad(n: number, width: number): string {
  return String(n).padStart(width, "0");
}

/** 秒 → "hh:mm:ss,mmm" 或 "hh:mm:ss.mmm"(由 msSeparator 决定) */
function timecode(sec: number, msSeparator: string): string {
  const totalMs = Math.round(sec * 1000);
  const h = Math.floor(totalMs / 3_600_000);
  const m = Math.floor((totalMs % 3_600_000) / 60_000);
  const s = Math.floor((totalMs % 60_000) / 1000);
  const ms = totalMs % 1000;
  return `${pad(h, 2)}:${pad(m, 2)}:${pad(s, 2)}${msSeparator}${pad(ms, 3)}`;
}

export class StubExporter implements ExporterPort {
  toTxt(t: Transcript): string {
    return t.segments.map((s) => s.text).join("\n");
  }

  toSrt(t: Transcript): string {
    return t.segments
      .map((s, i) => {
        const tc = `${timecode(s.start, ",")} --> ${timecode(s.end, ",")}`;
        return `${i + 1}\n${tc}\n${s.text}`;
      })
      .join("\n\n") + "\n";
  }

  toVtt(t: Transcript): string {
    const body = t.segments
      .map((s) => `${timecode(s.start, ".")} --> ${timecode(s.end, ".")}\n${s.text}`)
      .join("\n\n");
    return `WEBVTT\n\n${body}\n`;
  }
}
