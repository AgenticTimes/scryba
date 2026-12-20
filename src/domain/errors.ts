/**
 * 领域错误:携带用户可读文案,由 UI 层直接展示。
 * T4 引入格式错误;T5 追加 TooLongError(移动端 >30 分钟)。
 */

/** 超出时长上限:引导用户改用云档(付费)或桌面端 */
export class TooLongError extends Error {
  constructor(
    readonly durationSec: number,
    readonly mobile: boolean
  ) {
    super(
      `This recording is ${Math.round(durationSec / 60)} minutes long. ` +
        "On mobile, scryba processes up to 30 minutes per file — " +
        "try the desktop browser or a cloud plan for longer recordings."
    );
    this.name = "TooLongError";
  }
}

/** 不支持/无法解码的音频格式 */
export class UnsupportedFormatError extends Error {
  constructor(readonly source: string) {
    super(
      `Unsupported audio format: "${source}". ` +
        "scryba decodes mp3 / wav / m4a / ogg / flac locally."
    );
    this.name = "UnsupportedFormatError";
  }
}
