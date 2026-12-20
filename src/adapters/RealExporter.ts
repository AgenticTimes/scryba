import type { ExporterPort } from "../domain/ports";
import type { Transcript } from "../domain/types";

/**
 * 真实导出器(T10):toTxt 完整实现;toSrt/toVtt 暂以最简时间码输出,
 * T11 由 SubtitleFormatter 领域规则接管。
 */

/** 秒 → "mm:ss";≥1 小时升位 "hh:mm:ss"(txt 时间戳人类可读优先) */
function formatClock(sec: number): string {
  const total = Math.max(0, Math.round(sec));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${String(h).padStart(2, "0")}:${mm}:${ss}` : `${mm}:${ss}`;
}

export class RealExporter implements ExporterPort {
  toTxt(t: Transcript): string {
    const header =
      `scryba — transcript\n` +
      `language: ${t.language} · duration: ${t.durationSec.toFixed(1)}s\n`;
    const body = t.segments
      .map((s) => `[${formatClock(s.start)} – ${formatClock(s.end)}] ${s.text}`)
      .join("\n");
    return t.segments.length > 0 ? `${header}\n${body}\n` : `${header}\n(no speech detected)\n`;
  }

  toSrt(t: Transcript): string {
    // T11 接管;当前最简实现保持导出链路可用
    return t.segments
      .map((s, i) => `${i + 1}\n${clockMs(s.start, ",")} --> ${clockMs(s.end, ",")}\n${s.text}`)
      .join("\n\n") + "\n";
  }

  toVtt(t: Transcript): string {
    const body = t.segments
      .map((s) => `${clockMs(s.start, ".")} --> ${clockMs(s.end, ".")}\n${s.text}`)
      .join("\n\n");
    return `WEBVTT\n\n${body}\n`;
  }
}

/** 秒 → hh:mm:ss<sep>mmm(SRT 用逗号,VTT 用点) */
function clockMs(sec: number, sep: string): string {
  const totalMs = Math.max(0, Math.round(sec * 1000));
  const h = Math.floor(totalMs / 3_600_000);
  const m = Math.floor((totalMs % 3_600_000) / 60_000);
  const s = Math.floor((totalMs % 60_000) / 1000);
  const ms = totalMs % 1000;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}${sep}${String(ms).padStart(3, "0")}`;
}
