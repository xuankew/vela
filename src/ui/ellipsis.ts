/**
 * 长路径的中间省略（docs/vela-ux.md P1）。
 *
 * CSS 的 `text-overflow: ellipsis` 只会掐尾巴，而路径最有辨识度的两段恰恰是
 * **开头的根名**与**结尾的文件名/扩展名**——掐尾之后 `notes/2026/读书/…` 和
 * `notes/2026/工作/…` 长得一模一样。这里按字符数确定性地保两头、掐中间，
 * 完整值照旧放 `title`。不量像素：同一份文本在任何宽度下省略结果一致，
 * 测试钉得住，也不会随字体加载前后跳动。
 */
export function middleEllipsis(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text
  const keep = maxChars - 1
  const head = Math.ceil(keep / 2)
  return `${text.slice(0, head)}…${text.slice(text.length - (keep - head))}`
}
