import type { JSX } from 'solid-js'

/**
 * 统一的图标按钮（docs/vela-ux.md P0）。
 *
 * 命中 28×28（紧凑行 24），粗指针 44；悬停背景、按下态、2px 焦点环（全局
 * `:focus-visible`）与禁用原因都收在这一层，宿主不再各写一份。
 * 图标 `aria-hidden`，可访问名称由 `label` 提供；有快捷键时提示里带上实际按键。
 * 禁用时 title 换成 `disabledReason`——「按不动」必须附带「为什么」。
 */
export interface IconButtonProps {
  /** 中文名称：aria-label 与悬停提示共用 */
  label: string
  onClick: (e: MouseEvent & { currentTarget: HTMLButtonElement }) => void
  children: JSX.Element
  class?: string
  disabled?: boolean
  /** 禁用原因，禁用时替换悬停提示 */
  disabledReason?: string
  /** 开关态（aria-pressed）；不传则不渲染该属性 */
  pressed?: boolean
  /** 紧凑行（标签条、树头）：命中 24×24 */
  compact?: boolean
  /** 实际快捷键提示，如 '⌘⇧V' */
  shortcut?: string
}

export function IconButton(props: IconButtonProps): JSX.Element {
  const title = () => {
    if (props.disabled) return props.disabledReason ?? props.label
    return props.shortcut ? `${props.label}（${props.shortcut}）` : props.label
  }
  return (
    <button
      type="button"
      class={`icon-btn${props.compact ? ' icon-btn-compact' : ''}${props.class ? ` ${props.class}` : ''}`}
      aria-label={props.label}
      title={title()}
      aria-pressed={props.pressed}
      disabled={props.disabled}
      onClick={(e) => props.onClick?.(e)}
    >
      {props.children}
    </button>
  )
}
