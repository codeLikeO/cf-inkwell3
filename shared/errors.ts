/** Stable API codes keep errors translatable after the user changes language. */
export const errorMessages = {
  JSON_REQUIRED: ['请使用 JSON 请求', 'Send a JSON request.'],
  EMPTY_REQUEST: ['请求内容为空', 'The request body is empty.'],
  REQUEST_TOO_LARGE: ['稿件超过本次保存大小限制，请先导出备份', 'This save exceeds the size limit. Download a backup first.'],
  INVALID_JSON: ['无效的 JSON', 'Invalid JSON.'],
  INVALID_LIBRARY: ['书库格式无效，最多支持 100 部作品', 'Invalid library. A maximum of 100 books is supported.'],
  INVALID_BOOK: ['作品格式无效', 'Invalid book data.'],
  INVALID_CHAPTER: ['章节格式无效', 'Invalid chapter data.'],
  INVALID_SNAPSHOT: ['快照格式无效', 'Invalid snapshot data.'],
  CHAPTER_TOO_LARGE: ['单章正文超过 256 KB，请拆分章节', 'This chapter exceeds 256 KB. Split it into smaller chapters.'],
  SNAPSHOT_TOO_LARGE: ['单个快照超过 256 KB', 'This snapshot exceeds 256 KB.'],
  BOOK_TOO_LARGE: ['单部作品连同快照超过 20 MB，请导出备份后精简快照', 'This book and its snapshots exceed 20 MB. Back up your work before trimming snapshots.'],
  METHOD_NOT_ALLOWED: ['不支持该请求方法', 'This request method is not supported.'],
  NOT_CONFIGURED: ['书房尚未配置登录凭据，请在 Cloudflare 设置 Secrets', 'Login is not configured. Set the required Cloudflare Secrets.'],
  ORIGIN_MISMATCH: ['请求来源不匹配', 'The request origin does not match.'],
  INVALID_CREDENTIALS: ['账号或密码错误', 'Incorrect username or password.'],
  RATE_LIMITED: ['登录尝试过多，请稍后再试', 'Too many sign-in attempts. Please try again later.'],
  UNAUTHENTICATED: ['请先登录', 'Please sign in first.'],
  MISSING_REVISION: ['缺少书库版本', 'A valid library revision is required.'],
  CONFLICT: ['书库已在另一窗口更新，请先下载当前稿件，再刷新对比；未覆盖云端数据', 'Another window updated your library. Download your drafts, then reload and compare. Cloud data was not overwritten.'],
  NOT_FOUND: ['接口不存在', 'API endpoint not found.'],
  UNAVAILABLE: ['服务暂时不可用，请稍后重试', 'The service is temporarily unavailable. Please try again.'],
  NETWORK: ['无法连接书房服务，请检查网络后重试', 'Cannot reach the library. Check your connection and try again.'],
  SAVE_FAILED: ['云端保存失败', 'Cloud save failed.'],
} as const;
export type ErrorCode = keyof typeof errorMessages;
export function isErrorCode(value: unknown): value is ErrorCode {
  return typeof value === 'string' && Object.hasOwn(errorMessages, value);
}
export function errorMessage(code: ErrorCode, locale: string): string {
  return errorMessages[code][locale.toLowerCase().startsWith('en') ? 1 : 0];
}
