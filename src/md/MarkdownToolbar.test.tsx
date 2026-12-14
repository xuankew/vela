// @vitest-environment jsdom
import { createSignal } from 'solid-js'
import { render } from 'solid-js/web'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MarkdownToolbar } from './MarkdownToolbar'
import type { PreviewMode } from './previewMode'

/**
 * P0 重排后的工具栏。钉五件事：
 * **三态单选组直接落档**（点哪档到哪档，不再靠一个按钮的文案猜）、
 * **没有预览的文档上 side/only 禁用**、**阅读模式里写入动作全部禁用**、
 * **按宽度收纳**（<620 移链接斜体、<480 只剩任务/更多/模式菜单）、
 * **菜单的键盘路径**（方向键、Esc 关闭后焦点回触发按钮）。
 * 排版好不好看是 CSS 的账，这里不管。
 */

let container: HTMLDivElement
let dispose: (() => void) | undefined

function mount(initial: PreviewMode, available = true, onToggle?: () => void, onNotice?: (t: string) => void) {
  const [mode, setMode] = createSignal<PreviewMode>(initial)
  const received: PreviewMode[] = []
  dispose = render(
    () => (
      <MarkdownToolbar
        editor={() => null}
        onToggle={onToggle ?? (() => {})}
        previewMode={mode}
        previewAvailable={() => available}
        onPreviewMode={(m) => {
          received.push(m)
          // 与 App 一样：回调落地之后形态真的变了，单选组要跟着指示
          setMode(m)
        }}
        onNotice={onNotice}
      />
    ),
    container,
  )
  return { mode, received }
}

function radios(): HTMLButtonElement[] {
  return [...container.querySelectorAll<HTMLButtonElement>('.md-mode-btn')]
}

function radio(label: string): HTMLButtonElement {
  const el = radios().find((b) => b.textContent === label)
  if (!el) throw new Error(`单选组里没有「${label}」`)
  return el
}

/** 左侧全部写入/菜单按钮（不含右侧单选组） */
function leftBtns(): HTMLButtonElement[] {
  return [...container.querySelectorAll<HTMLButtonElement>('.md-toolbar-buttons .md-toolbar-btn')]
}

function btn(label: string): HTMLButtonElement {
  const el = leftBtns().find((b) => b.getAttribute('aria-label') === label)
  if (!el) throw new Error(`工具栏上没有「${label}」按钮`)
  return el
}

function menuItems(): HTMLButtonElement[] {
  return [...document.querySelectorAll<HTMLButtonElement>('.tree-menu-item')]
}

function menuItem(label: string): HTMLButtonElement {
  const el = menuItems().find((b) => b.textContent === label)
  if (!el) throw new Error(`菜单里没有「${label}」`)
  return el
}

/** jsdom 里 clientWidth 恒 0（= 宽档）。要测收纳就给原型挂一个定值，测完拆掉 */
function stubWidth(px: number) {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => px })
}

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
})

afterEach(() => {
  dispose?.()
  dispose = undefined
  container.remove()
  delete (HTMLElement.prototype as { clientWidth?: unknown }).clientWidth
})

describe('三态单选组', () => {
  it('三档都在，aria-checked 指示当前形态；点哪档直接落哪档', () => {
    const { received } = mount('side')
    const group = container.querySelector('[role="radiogroup"]')!
    expect(group).toBeTruthy()
    expect(radios().map((b) => b.textContent)).toEqual(['编辑', '并排', '预览'])
    expect(radio('并排').getAttribute('aria-checked')).toBe('true')
    expect(radio('编辑').getAttribute('aria-checked')).toBe('false')

    radio('预览').click()
    expect(received).toEqual(['only'])
    expect(radio('预览').getAttribute('aria-checked')).toBe('true')

    radio('编辑').click()
    expect(received).toEqual(['only', 'off'])
    expect(radio('编辑').getAttribute('aria-checked')).toBe('true')
  })

  it('off 也能直接进并排，不必先经过只预览', () => {
    const { received } = mount('off')
    radio('并排').click()
    expect(received).toEqual(['side'])
  })

  it('方向键在组内循环，焦点跟着选中项走', () => {
    const { received } = mount('off')
    const group = container.querySelector<HTMLDivElement>('.md-toolbar-modes')!
    group.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(received).toEqual(['side'])
    expect(document.activeElement).toBe(radio('并排'))
    group.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
    expect(received).toEqual(['side', 'off'])
  })

  it('没有预览时 side/only 禁用并给出原因，off 不受牵连', () => {
    mount('side', false)
    expect(radio('并排').disabled).toBe(true)
    expect(radio('预览').disabled).toBe(true)
    expect(radio('并排').title).toBe('这个文件没有 Markdown 预览')
    expect(radio('编辑').disabled).toBe(false)
    // 没有预览可切，但写入动作照样能改正文——它们不该陪着一起禁用
    expect(leftBtns().every((b) => !b.disabled)).toBe(true)
  })

  it('`only` 在没有预览的文档上降级成并排：单选组指示实际形态', () => {
    mount('only', false)
    expect(radio('并排').getAttribute('aria-checked')).toBe('true')
    expect(radio('预览').getAttribute('aria-checked')).toBe('false')
    expect(leftBtns().every((b) => !b.disabled)).toBe(true)
  })

  it('只预览里写入动作全部禁用并给出原因，模式切换与更多仍可按', () => {
    mount('only')
    for (const label of ['任务', '标题', '粗体', '斜体', '列表', '链接']) {
      expect(btn(label).disabled).toBe(true)
      expect(btn(label).title).toBe('预览模式下不能编辑，先切回「编辑」')
    }
    expect(btn('更多').disabled).toBe(false)
    expect(radio('编辑').disabled).toBe(false)
  })
})

describe('主行与更多菜单', () => {
  it('左起顺序：任务、标题、粗体、斜体、列表、链接、更多', () => {
    mount('side')
    expect(leftBtns().map((b) => b.getAttribute('aria-label'))).toEqual([
      '任务',
      '标题',
      '粗体',
      '斜体',
      '列表',
      '链接',
      '更多',
    ])
    // 任务是轻底 + 文字的主操作，不是纯图标
    expect(btn('任务').textContent).toContain('任务')
    expect(btn('任务').classList.contains('md-toolbar-task')).toBe(true)
  })

  it('更多里收着其余全部原动作与「隐藏工具栏」', () => {
    let toggled = 0
    mount('side', true, () => {
      toggled++
    })
    btn('更多').click()
    const labels = menuItems().map((b) => b.textContent)
    for (const l of [
      '删除线',
      '引用',
      '行内代码（`代码`）',
      '代码块（``` 围栏，可多行）',
      '图片',
      '表格',
      '分隔线',
      '隐藏工具栏',
    ]) {
      expect(labels).toContain(l)
    }
    menuItem('隐藏工具栏').click()
    expect(toggled).toBe(1)
    expect(document.querySelector('.tree-menu')).toBeNull()
  })

  it('标题菜单三级、列表菜单两种，一个都不少', () => {
    mount('side')
    btn('标题').click()
    expect(menuItems().map((b) => b.textContent)).toEqual(['一级标题', '二级标题', '三级标题'])
    menuItem('二级标题').click()

    btn('列表').click()
    expect(menuItems().map((b) => b.textContent)).toEqual(['无序列表', '有序列表'])
    menuItem('有序列表').click()
  })

  it('只预览里更多菜单的写入项灰掉，「隐藏工具栏」仍可按', () => {
    mount('only')
    btn('更多').click()
    for (const item of menuItems()) {
      if (item.textContent === '隐藏工具栏') expect(item.disabled).toBe(false)
      else expect(item.disabled).toBe(true)
    }
  })
})

describe('菜单键盘路径', () => {
  it('打开即聚焦第一项，方向键循环，Esc 关闭后焦点回触发按钮', () => {
    mount('side')
    const trigger = btn('标题')
    trigger.click()
    const items = menuItems()
    expect(document.activeElement).toBe(items[0])

    const menu = document.querySelector<HTMLDivElement>('.tree-menu')!
    menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    expect(document.activeElement).toBe(items[1])
    menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
    expect(document.activeElement).toBe(items[0])
    menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
    expect(document.activeElement).toBe(items[2])

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(document.querySelector('.tree-menu')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })
})

describe('按宽度收纳', () => {
  it('<620：链接与斜体移进更多，主行不再摆它们', () => {
    stubWidth(500)
    mount('side')
    const labels = leftBtns().map((b) => b.getAttribute('aria-label'))
    expect(labels).not.toContain('链接')
    expect(labels).not.toContain('斜体')
    expect(labels).toContain('粗体')
    btn('更多').click()
    const inMenu = menuItems().map((b) => b.textContent)
    expect(inMenu).toContain('斜体')
    expect(inMenu).toContain('链接')
  })

  it('<480：只留任务、更多和模式；让出的动作全在更多里补回', () => {
    stubWidth(400)
    mount('side')
    expect(leftBtns().map((b) => b.getAttribute('aria-label'))).toEqual(['任务', '更多'])
    expect(container.querySelector('.md-toolbar-modes')).toBeNull()
    const modeMenu = container.querySelector<HTMLButtonElement>('.md-toolbar-mode-menu')!
    expect(modeMenu.textContent).toContain('并排')

    btn('更多').click()
    const inMenu = menuItems().map((b) => b.textContent)
    for (const l of ['粗体', '一级标题', '二级标题', '三级标题', '无序列表', '有序列表', '斜体', '链接', '删除线']) {
      expect(inMenu).toContain(l)
    }
  })

  it('极窄时模式菜单显示当前值，选档直接落地；没有预览的档灰掉', () => {
    stubWidth(400)
    const { received } = mount('off', false)
    const modeMenu = container.querySelector<HTMLButtonElement>('.md-toolbar-mode-menu')!
    expect(modeMenu.textContent).toContain('编辑')
    modeMenu.click()
    expect(menuItems().map((b) => b.textContent)).toEqual(['编辑', '并排', '预览'])
    expect(menuItem('并排').disabled).toBe(true)
    expect(menuItem('预览').disabled).toBe(true)
    menuItem('编辑').click()
    expect(received).toEqual(['off'])
  })
})
