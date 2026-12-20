import { describe, it, expect } from "vitest";
import { StubExporter } from "./StubExporter";
import type { Transcript } from "../../domain/types";

const transcript: Transcript = {
  segments: [
    { start: 0, end: 1, text: "Hello world" },
    { start: 1, end: 2.5, text: "Second line" },
  ],
  language: "en",
  durationSec: 2.5,
};

describe("StubExporter 契约", () => {
  it("toTxt 含全部段落文本", () => {
    const txt = new StubExporter().toTxt(transcript);
    expect(txt).toContain("Hello world");
    expect(txt).toContain("Second line");
  });

  it("toSrt:段号从 1、时间码 hh:mm:ss,mmm、箭头语法", () => {
    const srt = new StubExporter().toSrt(transcript);
    expect(srt).toContain("1\n");
    expect(srt).toContain("2\n");
    expect(srt).toContain("00:00:00,000 --> 00:00:01,000");
    expect(srt).toContain("00:00:01,000 --> 00:00:02,500");
  });

  it("toVtt:WEBVTT 头、时间码 hh:mm:ss.mmm", () => {
    const vtt = new StubExporter().toVtt(transcript);
    expect(vtt.startsWith("WEBVTT")).toBe(true);
    expect(vtt).toContain("00:00:00.000 --> 00:00:01.000");
    expect(vtt).toContain("00:00:01.000 --> 00:00:02.500");
  });
});
