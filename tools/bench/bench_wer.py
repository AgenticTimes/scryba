#!/usr/bin/env python3
"""表2(WER)计算:reference/hypothesis 文本对 → JiWER 严格 WER。

复现流程:
1. tools/bench/wer/<clip>/reference.txt(人工校对的标准转写)
2. 从站点 TXT 导出 hypothesis.txt 放入同目录
3. pip install jiwer && python3 tools/bench/bench_wer.py
待测:标准 4 音频尚未跑(reference 目录为空时脚本提示)。
"""
import pathlib
import sys

WER_DIR = pathlib.Path(__file__).parent / "wer"


def main() -> None:
    try:
        from jiwer import wer  # type: ignore[import-not-found]
    except ImportError:
        sys.exit("pip install jiwer first")

    clips = sorted(p for p in WER_DIR.glob("*/reference.txt")) if WER_DIR.exists() else []
    if not clips:
        sys.exit(f"no reference transcripts under {WER_DIR}/<clip>/ — nothing measured yet")

    for ref_path in clips:
        hyp_path = ref_path.parent / "hypothesis.txt"
        if not hyp_path.exists():
            print(f"{ref_path.parent.name}: hypothesis missing, skipped")
            continue
        score = wer(ref_path.read_text(), hyp_path.read_text())
        print(f"{ref_path.parent.name}: WER = {score * 100:.2f}%")


if __name__ == "__main__":
    main()
