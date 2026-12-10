import type { JSX } from 'solid-js'

/**
 * Markdown 工具栏的图标（M4-F 视觉升级）。
 *
 * 与 `project/icons.tsx` 同一套画法：16 网格、描边 `currentColor`、圆头圆角，
 * 颜色一律从 CSS 来（`.md-toolbar-btn` 的 color），这一层不知道任何颜色字面量。
 * 描边 1.5 而不是树图标那 1.3：工具栏按钮显示尺寸 16px（树是 14px），粗一档才压得住。
 *
 * ⛔ 不用 emoji（🔗🖼）与数学字母（𝐁𝐼）：前者是彩色位图、不吃主题色，
 * 后者在 WenKai 里没有字形、落到系统回退字体上各平台长得不一样。
 */

function I(props: { children: JSX.Element }): JSX.Element {
  return (
    <svg
      class="md-ico"
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      {props.children}
    </svg>
  )
}

export const IcoBold = (): JSX.Element => (
  <I>
    <path d="M5 2.5h4a2.75 2.75 0 0 1 0 5.5H5Z" />
    <path d="M5 8h4.75a2.75 2.75 0 0 1 0 5.5H5Z" />
  </I>
)

export const IcoItalic = (): JSX.Element => (
  <I>
    <path d="M7.5 2.5h6M2.5 13.5h6M10 2.5 6 13.5" />
  </I>
)

export const IcoStrike = (): JSX.Element => (
  <I>
    <path d="M11.5 4.6A3.4 3.4 0 0 0 8 3c-1.9 0-3.3 1-3.3 2.5 0 2.8 6.6 1.5 6.6 4.3 0 1.5-1.4 2.6-3.3 2.6a3.5 3.5 0 0 1-3.4-1.7" />
    <path d="M3 8h10" />
  </I>
)

export const IcoBullet = (): JSX.Element => (
  <I>
    <path d="M6 4h8M6 8h8M6 12h8" />
    <circle cx="2.8" cy="4" r="1" fill="currentColor" stroke="none" />
    <circle cx="2.8" cy="8" r="1" fill="currentColor" stroke="none" />
    <circle cx="2.8" cy="12" r="1" fill="currentColor" stroke="none" />
  </I>
)

export const IcoTask = (): JSX.Element => (
  <I>
    <rect x="2.5" y="2.5" width="11" height="11" rx="2.5" />
    <path d="m5.5 8 2 2 3.5-4" />
  </I>
)

export const IcoQuote = (): JSX.Element => (
  <I>
    <path
      d="M2.5 9.3c0-2.7 1.6-4.7 4-5.6l.6 1.2c-1.5.7-2.3 1.7-2.5 2.8.3-.1.6-.2 1-.2 1.2 0 2.1.9 2.1 2.1s-.9 2.1-2.1 2.1c-1.8 0-3.1-1-3.1-2.4Z"
      fill="currentColor"
      stroke="none"
    />
    <path
      d="M8.9 9.3c0-2.7 1.6-4.7 4-5.6l.6 1.2c-1.5.7-2.3 1.7-2.5 2.8.3-.1.6-.2 1-.2 1.2 0 2.1.9 2.1 2.1s-.9 2.1-2.1 2.1c-1.8 0-3.1-1-3.1-2.4Z"
      fill="currentColor"
      stroke="none"
    />
  </I>
)

export const IcoLink = (): JSX.Element => (
  <I>
    <path d="M6.5 9.5 9.5 6.5" />
    <path d="M7.5 4.5 9 3a2.6 2.6 0 0 1 3.7 3.7l-1.5 1.5" />
    <path d="M8.5 11.5 7 13a2.6 2.6 0 0 1-3.7-3.7l1.5-1.5" />
  </I>
)

export const IcoImage = (): JSX.Element => (
  <I>
    <rect x="2" y="3" width="12" height="10" rx="1.5" />
    <circle cx="5.6" cy="6.4" r="1.2" />
    <path d="m2.6 12.2 3.8-3.8 2.6 2.6 2-2 2.4 2.4" />
  </I>
)

export const IcoTable = (): JSX.Element => (
  <I>
    <rect x="2" y="2.5" width="12" height="11" rx="1.5" />
    <path d="M2 6.5h12M6 6.5v7M10 6.5v7" />
  </I>
)

export const IcoRule = (): JSX.Element => (
  <I>
    <path d="M2 8h3M6.5 8h3M11 8h3" />
  </I>
)

export const IcoEye = (): JSX.Element => (
  <I>
    <path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8Z" />
    <circle cx="8" cy="8" r="2" />
  </I>
)

export const IcoPen = (): JSX.Element => (
  <I>
    <path d="m11.5 2.5 2 2L5 13l-2.5.5L3 11Z" />
  </I>
)
