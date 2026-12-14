/**
 * 模态焦点的两件小事（docs/vela-ux.md P1）：**Tab 走不出对话框**、**关掉之后焦点回触发处**。
 *
 * 各对话框共用这一份而不是各写各的：ImageLightbox 那份单元素陷阱是特例
 * （整层只有一个可聚焦控件），这里是通用的边界循环——中间那些格子的 Tab
 * 交给浏览器默认行为，只在首尾两处拦截并接管，于是焦点顺序与 DOM 顺序始终一致。
 */

const FOCUSABLE =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'

export function focusablesIn(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    // 设置对话框把没选中的页留在 DOM 里挂 `hidden`：那里面的按钮聚焦不上，
    // 算进首尾的话「最后一个」会指向一个焦点落不进去的节点，Tab 就漏出去了
    (el) => el.getAttribute('aria-hidden') !== 'true' && el.closest('[hidden]') === null,
  )
}

/** 挂在对话框的 onKeyDown 上。只拦 Tab 的两条边界，其余按键一律放过 */
export function trapTab(e: KeyboardEvent, root: HTMLElement | undefined): void {
  if (e.key !== 'Tab' || root === undefined) return
  const list = focusablesIn(root)
  if (list.length === 0) {
    e.preventDefault()
    return
  }
  const first = list[0]!
  const last = list[list.length - 1]!
  const active = document.activeElement
  const outside = !root.contains(active)
  // 焦点还在容器自己身上（打开那一下聚焦的是 div）时，Shift+Tab 的浏览器默认
  // 会走到对话框**前面**的节点上去——这一处也算起点边界
  if (e.shiftKey && (active === first || active === root || outside)) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && (active === last || outside)) {
    e.preventDefault()
    first.focus()
  }
}

/**
 * 记下打开模态之前拿着焦点的元素，返回一个「还回去」的函数（挂 onCleanup）。
 * 只还给还在文档里的元素：触发处可能已被重画换掉，对游离节点调 focus()
 * 会把焦点掉到 body 上——不如什么都不做。
 */
export function captureFocusOwner(): () => void {
  const owner: Element | null = document.activeElement
  return () => {
    if (owner instanceof HTMLElement && owner.isConnected) owner.focus()
  }
}
