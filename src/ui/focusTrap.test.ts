// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { captureFocusOwner, focusablesIn, trapTab } from './focusTrap'

/**
 * 通用模态焦点陷阱的单元测试（docs/vela-ux.md P1-5）。
 *
 * 只验三条规矩：Tab 在首尾两处循环、其余按键与中间格子一律放行、
 * 关闭后焦点只还给「还在文档里」的触发处。各对话框接没接上由各自的组件测试盯。
 */

let container: HTMLDivElement | undefined
let unlisten: (() => void) | undefined

afterEach(() => {
  unlisten?.()
  unlisten = undefined
  container?.remove()
  container = undefined
})

function setup(html: string): HTMLDivElement {
  container = document.createElement('div')
  container.innerHTML = html
  document.body.appendChild(container)
  // 对话框把 trapTab 挂在自己的 onKeyDown 上；这里挂在 document 上模拟同一根线，
  // 「焦点在外面」那一条也能收到事件
  const root = container
  const onKey = (e: KeyboardEvent): void => trapTab(e, root)
  document.addEventListener('keydown', onKey)
  unlisten = () => document.removeEventListener('keydown', onKey)
  return container
}

function tab(el: HTMLElement, shift = false): KeyboardEvent {
  const e = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: shift, bubbles: true, cancelable: true })
  el.dispatchEvent(e)
  return e
}

const THREE = '<button id="a">a</button><input id="b"><button id="c">c</button>'

describe('focusablesIn', () => {
  it('按 DOM 顺序收集可聚焦控件，排除 disabled 与 aria-hidden', () => {
    const root = setup(
      '<button id="a">a</button><button disabled>x</button><input id="b">' +
        '<button aria-hidden="true">x</button><span tabindex="0" id="d">d</span><div tabindex="-1">x</div>',
    )
    expect(focusablesIn(root).map((el) => el.id)).toEqual(['a', 'b', 'd'])
  })

  it('hidden 子树里的控件不算：焦点落不进去，算进首尾会让 Tab 漏出去', () => {
    const root = setup('<button id="a">a</button><div hidden><button id="ghost">g</button></div>')
    expect(focusablesIn(root).map((el) => el.id)).toEqual(['a'])
  })
})

describe('trapTab：只拦两条边界', () => {
  it('最后一个上 Tab 回到第一个，事件被接管', () => {
    const root = setup(THREE)
    const c = root.querySelector<HTMLElement>('#c')!
    c.focus()
    const e = tab(c)
    expect(e.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(root.querySelector('#a'))
  })

  it('第一个上 Shift+Tab 回到最后一个', () => {
    const root = setup(THREE)
    const a = root.querySelector<HTMLElement>('#a')!
    a.focus()
    const e = tab(a, true)
    expect(e.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(root.querySelector('#c'))
  })

  it('中间格子的 Tab 放行给浏览器默认行为', () => {
    const root = setup(THREE)
    const b = root.querySelector<HTMLElement>('#b')!
    b.focus()
    expect(tab(b).defaultPrevented).toBe(false)
    expect(tab(b, true).defaultPrevented).toBe(false)
  })

  it('焦点在容器自己身上时 Shift+Tab 也算起点边界（否则走到对话框前面去）', () => {
    const root = setup(THREE)
    root.tabIndex = -1
    root.focus()
    const e = tab(root, true)
    expect(e.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(root.querySelector('#c'))
  })

  it('焦点在外面时两个方向都拉回来', () => {
    const root = setup(THREE)
    const stranger = document.createElement('button')
    document.body.appendChild(stranger)
    stranger.focus()
    expect(tab(stranger).defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(root.querySelector('#a'))
    stranger.focus()
    expect(tab(stranger, true).defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(root.querySelector('#c'))
    stranger.remove()
  })

  it('一个可聚焦控件都没有时 Tab 也不放行', () => {
    const root = setup('<p>只有文字</p>')
    const e = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    root.dispatchEvent(e)
    expect(e.defaultPrevented).toBe(true)
  })

  it('Tab 以外的键不碰', () => {
    const root = setup(THREE)
    const c = root.querySelector<HTMLElement>('#c')!
    c.focus()
    const e = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    c.dispatchEvent(e)
    expect(e.defaultPrevented).toBe(false)
  })
})

describe('captureFocusOwner：关闭回触发处', () => {
  it('还焦点给打开前拿着焦点的元素', () => {
    setup('<button id="trigger">t</button>')
    const trigger = container!.querySelector<HTMLElement>('#trigger')!
    trigger.focus()
    const restore = captureFocusOwner()
    const inside = document.createElement('button')
    container!.appendChild(inside)
    inside.focus()
    inside.remove()
    restore()
    expect(document.activeElement).toBe(trigger)
  })

  it('触发处已被重画换掉（不在文档里）就什么都不做，不把焦点掉到 body', () => {
    setup('<button id="trigger">t</button>')
    const trigger = container!.querySelector<HTMLElement>('#trigger')!
    trigger.focus()
    const restore = captureFocusOwner()
    trigger.remove()
    const sentinel = document.createElement('button')
    document.body.appendChild(sentinel)
    sentinel.focus()
    restore()
    expect(document.activeElement).toBe(sentinel)
    sentinel.remove()
  })
})
