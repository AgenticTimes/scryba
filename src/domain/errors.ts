/**
 * 领域错误:携带用户可读文案,由 UI 层直接展示。
 * T4 引入格式错误;T5 追加 TooLongError(移动端 >30 分钟)。
 */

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
