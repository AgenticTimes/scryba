import { formatSubtitles } from "../domain/SubtitleFormatter";
import type { ExporterPort } from "../domain/ports";
import type { Transcript } from "../domain/types";

/**
 * 真实导出器(T10 toTxt / T11 srt+vtt):
 * - toTxt:标题行 + 元信息 + 逐段时间戳文本(人类可读 mm:ss)
 * - toSrt/toVtt:委托 SubtitleFormatter 领域规则(时间码/段号/换行/校验)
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
    return formatSubtitles(t, "srt");
  }

  toVtt(t: Transcript): string {
    return formatSubtitles(t, "vtt");
  }
}
