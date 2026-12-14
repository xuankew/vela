import type { JSX } from 'solid-js'

/**
 * 全应用统一的控件图标层（docs/vela-ux.md P0）。
 *
 * 24 视框、1.75 描边、圆头圆角、`currentColor`——颜色一律从 CSS 来，
 * 这一层不知道任何颜色字面量。显示尺寸三档：16px 常规、14px 树、18px 主操作，
 * 由 `size` 或外层 CSS 决定。图标本身 `aria-hidden`，可访问名称由宿主按钮提供。
 *
 * 复用策略：原 md/toolbarIcons.tsx 那批 16 网格图形已经过真机验证，
 * 这里用 `S16` 把它们整体缩放进 24 视框（描边同步折算，合成后仍是 1.75），
 * 不重画坐标——重画一遍只会引入「画得不像」的新风险。新图形直接画在 24 网格上。
 * 那个旧文件已并入本层删除，图形只有这一处来源。
 *
 * ⛔ 不用 emoji 与数学字母：前者是彩色位图不吃主题色，后者在 WenKai 里没有字形。
 * 格式字母（H1、`</>`、```）与文件类型图形刻意保留文字/原样，它们是 Markdown
 * 自己的记号与辨识系统，不属于「散落的控件字符」。
 */

export interface IconProps {
  /** 显示尺寸（px）。常规 16、树 14、主操作 18 */
  size?: number
  class?: string
}

function Base(props: IconProps & { children: JSX.Element }): JSX.Element {
  const s = () => props.size ?? 16
  return (
    <svg
      class={`vela-ico${props.class ? ` ${props.class}` : ''}`}
      viewBox="0 0 24 24"
      width={s()}
      height={s()}
      fill="none"
      stroke="currentColor"
      stroke-width="1.75"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      {props.children}
    </svg>
  )
}

/** 16 网格旧图形缩放进 24 视框：坐标 ×1.5，描边 1.75/1.5 折算后合成仍为 1.75 */
function S16(props: { children: JSX.Element }): JSX.Element {
  return (
    <g transform="scale(1.5)" stroke-width="1.1667">
      {props.children}
    </g>
  )
}

/* ── 格式动作（复用 toolbarIcons 的已验证图形） ── */

export const IcoBold = (p: IconProps = {}): JSX.Element => (
  <Base {...p}>
    <S16>
      <path d="M5 2.5h4a2.75 2.75 0 0 1 0 5.5H5Z" />
      <path d="M5 8h4.75a2.75 2.75 0 0 1 0 5.5H5Z" />
    </S16>
  </Base>
)

export const IcoItalic = (p: IconProps = {}): JSX.Element => (
  <Base {...p}>
    <S16>
      <path d="M7.5 2.5h6M2.5 13.5h6M10 2.5 6 13.5" />
    </S16>
  </Base>
)

export const IcoStrike = (p: IconProps = {}): JSX.Element => (
  <Base {...p}>
    <S16>
      <path d="M11.5 4.6A3.4 3.4 0 0 0 8 3c-1.9 0-3.3 1-3.3 2.5 0 2.8 6.6 1.5 6.6 4.3 0 1.5-1.4 2.6-3.3 2.6a3.5 3.5 0 0 1-3.4-1.7" />
      <path d="M3 8h10" />
    </S16>
  </Base>
)

export const IcoBullet = (p: IconProps = {}): JSX.Element => (
  <Base {...p}>
    <S16>
      <path d="M6 4h8M6 8h8M6 12h8" />
      <circle cx="2.8" cy="4" r="1" fill="currentColor" stroke="none" />
      <circle cx="2.8" cy="8" r="1" fill="currentColor" stroke="none" />
      <circle cx="2.8" cy="12" r="1" fill="currentColor" stroke="none" />
    </S16>
  </Base>
)

/** 勾选方框 = 任务 */
export const IcoTask = (p: IconProps = {}): JSX.Element => (
  <Base {...p}>
    <S16>
      <rect x="2.5" y="2.5" width="11" height="11" rx="2.5" />
      <path d="m5.5 8 2 2 3.5-4" />
    </S16>
  </Base>
)

export const IcoQuote = (p: IconProps = {}): JSX.Element => (
  <Base {...p}>
    <S16>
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
    </S16>
  </Base>
)

export const IcoLink = (p: IconProps = {}): JSX.Element => (
  <Base {...p}>
    <S16>
      <path d="M6.5 9.5 9.5 6.5" />
      <path d="M7.5 4.5 9 3a2.6 2.6 0 0 1 3.7 3.7l-1.5 1.5" />
      <path d="M8.5 11.5 7 13a2.6 2.6 0 0 1-3.7-3.7l1.5-1.5" />
    </S16>
  </Base>
)

export const IcoImage = (p: IconProps = {}): JSX.Element => (
  <Base {...p}>
    <S16>
      <rect x="2" y="3" width="12" height="10" rx="1.5" />
      <circle cx="5.6" cy="6.4" r="1.2" />
      <path d="m2.6 12.2 3.8-3.8 2.6 2.6 2-2 2.4 2.4" />
    </S16>
  </Base>
)

export const IcoTable = (p: IconProps = {}): JSX.Element => (
  <Base {...p}>
    <S16>
      <rect x="2" y="2.5" width="12" height="11" rx="1.5" />
      <path d="M2 6.5h12M6 6.5v7M10 6.5v7" />
    </S16>
  </Base>
)

export const IcoRule = (p: IconProps = {}): JSX.Element => (
  <Base {...p}>
    <S16>
      <path d="M2 8h3M6.5 8h3M11 8h3" />
    </S16>
  </Base>
)

/* ── 视图形态 ── */

/** 眼睛 = 预览 */
export const IcoEye = (p: IconProps = {}): JSX.Element => (
  <Base {...p}>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
    <circle cx="12" cy="12" r="3" />
  </Base>
)

/** 笔 = 编辑 */
export const IcoPen = (p: IconProps = {}): JSX.Element => (
  <Base {...p}>
    <path d="M17 3a2.83 2.83 0 0 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
  </Base>
)

/** 双栏 = 并排 */
export const IcoColumns = (p: IconProps = {}): JSX.Element => (
  <Base {...p}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M12 4v16" />
  </Base>
)

/** 侧栏矩形 = 项目树开关 */
export const IcoPanelLeft = (p: IconProps = {}): JSX.Element => (
  <Base {...p}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M9 4v16" />
  </Base>
)

/* ── 通用控件 ── */

export const IcoX = (p: IconProps = {}): JSX.Element => (
  <Base {...p}>
    <path d="M18 6 6 18M6 6l12 12" />
  </Base>
)

export const IcoPlus = (p: IconProps = {}): JSX.Element => (
  <Base {...p}>
    <path d="M12 5v14M5 12h14" />
  </Base>
)

/** 折角纸加号 = 新建文档 */
export const IcoFilePlus = (p: IconProps = {}): JSX.Element => (
  <Base {...p}>
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
    <path d="M14 2v6h6" />
    <path d="M12 12v6M9 15h6" />
  </Base>
)

export const IcoRefresh = (p: IconProps = {}): JSX.Element => (
  <Base {...p}>
    <path d="M23 4v6h-6" />
    <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
  </Base>
)

/** 横向三点 = 更多 */
export const IcoMore = (p: IconProps = {}): JSX.Element => (
  <Base {...p}>
    <circle cx="5" cy="12" r="1.7" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none" />
    <circle cx="19" cy="12" r="1.7" fill="currentColor" stroke="none" />
  </Base>
)

export const IcoChevronDown = (p: IconProps = {}): JSX.Element => (
  <Base {...p}>
    <path d="m6 9 6 6 6-6" />
  </Base>
)

export const IcoCheck = (p: IconProps = {}): JSX.Element => (
  <Base {...p}>
    <path d="m5 12 5 5L20 7" />
  </Base>
)

export const IcoListOrdered = (p: IconProps = {}): JSX.Element => (
  <Base {...p}>
    <path d="M10 6h11M10 12h11M10 18h11" />
    <path d="M4 6h1v4" />
    <path d="M4 10h2" />
    <path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1" />
  </Base>
)

/** 退格形 = 清掉结果（搜索面板那一枚 ⌫ 的替身） */
export const IcoEraser = (p: IconProps = {}): JSX.Element => (
  <Base {...p}>
    <path d="M21 5H9l-7 7 7 7h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2Z" />
    <path d="m18 9-6 6M12 9l6 6" />
  </Base>
)
