#!/usr/bin/env python3
"""表1(设备速度)生成器:读 tools/bench/results/*.json → markdown 表。

复现流程:
1. 在被测设备浏览器打开站点,DevTools Console 计时:
     const t0 = performance.now();
     await transcriber.transcribe(audio);   // 模型已预加载
     console.log(performance.now() - t0);
2. 把 {device, browser, model, dtype, engine, audio_duration_sec, transcribe_sec}
   存为 tools/bench/results/<device>.json
3. 运行 python3 tools/bench/bench_speed.py → 输出 markdown 行,粘贴到
   src/data/benchmarks.ts 的 SPEED_ROWS
"""
import json
import pathlib
import sys

RESULTS = pathlib.Path(__file__).parent / "results"


def load_rows():
    for path in sorted(RESULTS.glob("*.json")):
        yield json.loads(path.read_text())


def main() -> None:
    if not RESULTS.exists() or not any(RESULTS.glob("*.json")):
        sys.exit(f"no results found in {RESULTS}")

    print("| Device | Browser | Model | dtype | Engine | Audio | Time | Realtime × |")
    print("|---|---|---|---|---|---|---|---|")
    for row in load_rows():
        factor = row["audio_duration_sec"] / row["transcribe_sec"]
        print(
            f"| {row['device']} | {row['browser']} | {row['model']} | {row['dtype']} "
            f"| {row['engine']} | {row['audio_duration_sec']/60:.0f} min "
            f"| {row['transcribe_sec']:.1f}s | {factor:.1f}× |"
        )


if __name__ == "__main__":
    main()
