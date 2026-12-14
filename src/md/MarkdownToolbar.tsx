/**
 * Markdown 编辑工具栏（docs/vela-ux.md P0 重排）。
 *
 * 左起：「任务」（轻底 + 文字，主操作）、标题菜单、粗体、斜体、列表菜单、链接、更多。
 * 其余原动作（删除线/引用/行内代码/代码块/图片/表格/分隔线）与「隐藏工具栏」全在更多里，
 * 一个都不少。按可用宽度收纳：<620 先移链接和斜体，<480 只留任务、更多和模式。
 *
 * 右侧「编辑 / 并排 / 预览」是三态单选组（radiogroup），直接设置 off / side / only，
 * 不再靠一个按钮的文案猜当前在哪一档。极窄时收成一个显示当前值的菜单。
 * only 档收起全部写入动作（它们会改一块看不见的 buffer），保留模式切换；
 * 预览里的待办勾选不受影响（那在 MarkdownPreview 里）。
 *
 * 菜单复用 TreeMenu（贴边 clamp、四条关闭路径都在那一层），开方向键导航，
 * Esc/外点关闭后焦点回到触发按钮；选了动作则焦点回编辑器、选区由事务保住。
 */

import { createSignal, onCleanup, onMount, Show, type JSX } from 'solid-js'
import type { EditorController } from '../editor/controller'
import { TreeMenu, type ContextMenuItem } from '../project/TreeMenu'
import { IconButton } from '../ui/IconButton'
import {
  IcoBold,
  IcoBullet,
  IcoChevronDown,
  IcoColumns,
  IcoEye,
  IcoItalic,
  IcoLink,
  IcoMore,
  IcoPen,
  IcoTask,
} from '../ui/icons'
import type { PreviewMode } from './previewMode'
import { convertToTasks } from './tasks'

export interface MarkdownToolbarProps {
  /** 当前编辑器实例 */
  editor: () => EditorController | null
  /** 「隐藏工具栏」：收进更多菜单，原生菜单与快捷键仍可恢复 */
  onToggle: () => void
  /** 预览那一栏此刻的形态（`md/previewMode.ts` 的三档） */
  previewMode: () => PreviewMode
  /** 这份文档此刻有没有预览可看：`.ts`、只读大文件分片都没有 */
  previewAvailable: () => boolean
  /** 模式单选组的落点 */
  onPreviewMode: (mode: PreviewMode) => void
  /** 任务转换里「保持原文」那类需要说出来的话 */
  onNotice?: (text: string) => void
}

/** 在光标位置或选区周围插入标记；有选区包选区，没选区插占位符 */
function insertAround(editor: EditorController, before: string, after: string, placeholder = '文本'): void {
  const view = editor.view
  if (!view) return
  const { from, to } = view.state.selection.main
  const selected = view.state.sliceDoc(from, to)
  const text = selected || placeholder
  const insert = `${before}${text}${after}`
  const newFrom = from + before.length
  const newTo = newFrom + text.length
  view.dispatch({ changes: { from, to, insert }, selection: { anchor: newFrom, head: newTo } })
  view.focus()
}

/** 在行首插入前缀（列表标记、引用、标题），多行选区逐行处理 */
function insertLinePrefix(editor: EditorController, prefix: string): void {
  const view = editor.view
  if (!view) return
  const { from, to } = view.state.selection.main
  const startLine = view.state.doc.lineAt(from)
  const endLine = view.state.doc.lineAt(to)
  const changes = []
  for (let lineNo = startLine.number; lineNo <= endLine.number; lineNo++) {
    const line = view.state.doc.line(lineNo)
    changes.push({ from: line.from, insert: prefix })
  }
  view.dispatch({ changes })
  view.focus()
}

/** 全部格式动作。主行摆不下的都从这里进更多菜单，一个都不少 */
const ACTIONS: Record<string, (ed: EditorController) => void> = {
  bold: (ed) => insertAround(ed, '**', '**', '粗体文本'),
  italic: (ed) => insertAround(ed, '*', '*', '斜体文本'),
  strike: (ed) => insertAround(ed, '~~', '~~', '删除文本'),
  h1: (ed) => insertLinePrefix(ed, '# '),
  h2: (ed) => insertLinePrefix(ed, '## '),
  h3: (ed) => insertLinePrefix(ed, '### '),
  bullet: (ed) => insertLinePrefix(ed, '- '),
  numbered: (ed) => insertLinePrefix(ed, '1. '),
  quote: (ed) => insertLinePrefix(ed, '> '),
  'code-inline': (ed) => insertAround(ed, '`', '`', '代码'),
  'code-block': (ed) => {
    const view = ed.view
    if (!view) return
    const { from, to } = view.state.selection.main
    const selected = view.state.sliceDoc(from, to)
    const text = selected || '代码'
    const insert = `\`\`\`\n${text}\n\`\`\``
    view.dispatch({
      changes: { from, to, insert },
      selection: { anchor: from + 4, head: from + 4 + text.length },
    })
    view.focus()
  },
  link: (ed) => {
    const view = ed.view
    if (!view) return
    const { from, to } = view.state.selection.main
    const selected = view.state.sliceDoc(from, to)
    const text = selected || '链接文本'
    const insert = `[${text}](url)`
    const urlStart = from + text.length + 3
    view.dispatch({
      changes: { from, to, insert },
      selection: { anchor: urlStart, head: urlStart + 3 },
    })
    view.focus()
  },
  image: (ed) => insertAround(ed, '![alt](', ')', '图片地址'),
  table: (ed) => {
    const table = `| 列1 | 列2 | 列3 |
| --- | --- | --- |
| 单元格 | 单元格 | 单元格 |
| 单元格 | 单元格 | 单元格 |`
    const view = ed.view
    if (!view) return
    const { from, to } = view.state.selection.main
    view.dispatch({ changes: { from, to, insert: table }, selection: { anchor: from, head: from } })
    view.focus()
  },
  hr: (ed) => {
    const view = ed.view
    if (!view) return
    const { from } = view.state.selection.main
    view.dispatch({ changes: { from, insert: '\n---\n' }, selection: { anchor: from + 5, head: from + 5 } })
    view.focus()
  },
}

const WRITE_DISABLED_REASON = '预览模式下不能编辑，先切回「编辑」'
const NO_PREVIEW_REASON = '这个文件没有 Markdown 预览'

type MenuKind = 'heading' | 'list' | 'more' | 'mode'

const MODE_LABEL: Record<PreviewMode, string> = { off: '编辑', side: '并排', only: '预览' }
const MODES: PreviewMode[] = ['off', 'side', 'only']

export function MarkdownToolbar(props: MarkdownToolbarProps) {
  /** 此刻真的在「只预览」里：文档没有预览可看时那一档会降级成并排，不算 */
  const previewOnly = () => props.previewMode() === 'only' && props.previewAvailable()
  /** 没有预览时 only 降级成并排——单选组要指示**实际**形态，不是用户点过的那一档 */
  const effectiveMode = (): PreviewMode =>
    props.previewMode() === 'only' && !props.previewAvailable() ? 'side' : props.previewMode()

  let root: HTMLDivElement | undefined
  const [width, setWidth] = createSignal(0)
  const narrow = () => width() > 0 && width() < 620
  const tiny = () => width() > 0 && width() < 480

  const [menu, setMenu] = createSignal<{ kind: MenuKind; x: number; y: number } | null>(null)
  let menuTrigger: HTMLButtonElement | null = null
  /** 这一次关闭是不是「选了动作」引起的：是的话焦点跟着动作回编辑器，不抢回按钮 */
  let picked = false

  const modeBtns: HTMLButtonElement[] = []

  onMount(() => {
    const measure = () => setWidth(root?.clientWidth ?? 0)
    measure()
    if (typeof ResizeObserver !== 'undefined' && root) {
      const ro = new ResizeObserver(measure)
      ro.observe(root)
      onCleanup(() => ro.disconnect())
    } else {
      window.addEventListener('resize', measure)
      onCleanup(() => window.removeEventListener('resize', measure))
    }
  })

  function openMenu(kind: MenuKind, e: MouseEvent & { currentTarget: HTMLButtonElement }) {
    const rect = e.currentTarget.getBoundingClientRect()
    menuTrigger = e.currentTarget
    picked = false
    setMenu({ kind, x: rect.left, y: rect.bottom + 4 })
  }

  function closeMenu() {
    setMenu(null)
    if (!picked) menuTrigger?.focus()
    menuTrigger = null
  }

  function runTask(ed: EditorController) {
    const result = convertToTasks(ed)
    if (result.message !== undefined) props.onNotice?.(result.message)
  }

  function pick(action: string) {
    picked = true
    if (action === 'hide') {
      props.onToggle()
      return
    }
    if (action === 'off' || action === 'side' || action === 'only') {
      props.onPreviewMode(action)
      return
    }
    const ed = props.editor()
    if (ed === null) return
    if (action === 'task') runTask(ed)
    else ACTIONS[action]?.(ed)
  }

  function menuItems(kind: MenuKind): ContextMenuItem<string>[] {
    const w = previewOnly()
    const item = (action: string, label: string, separator = false): ContextMenuItem<string> => ({
      action,
      label,
      separator,
      disabled: w,
    })
    if (kind === 'heading') {
      return [item('h1', '一级标题'), item('h2', '二级标题'), item('h3', '三级标题')]
    }
    if (kind === 'list') {
      return [item('bullet', '无序列表'), item('numbered', '有序列表')]
    }
    if (kind === 'mode') {
      return MODES.map((m) => ({
        action: m,
        label: MODE_LABEL[m],
        disabled: m !== 'off' && !props.previewAvailable(),
      }))
    }
    // 更多：宽度收纳时主行让出来的动作从这里补回去，其余原动作常驻
    const items: ContextMenuItem<string>[] = []
    if (tiny()) {
      items.push(item('bold', '粗体'), item('h1', '一级标题'), item('h2', '二级标题'), item('h3', '三级标题'))
      items.push(item('bullet', '无序列表'), item('numbered', '有序列表'))
    }
    if (narrow()) items.push(item('italic', '斜体'), item('link', '链接'))
    items.push(
      item('strike', '删除线', items.length > 0),
      item('quote', '引用'),
      item('code-inline', '行内代码（`代码`）'),
      item('code-block', '代码块（``` 围栏，可多行）'),
      item('image', '图片'),
      item('table', '表格'),
      item('hr', '分隔线'),
    )
    items.push({ action: 'hide', label: '隐藏工具栏', separator: true })
    return items
  }

  /** 单选组的方向键：左右循环，焦点跟着选中项走（原生 radio 的行为） */
  function onModesKey(e: KeyboardEvent) {
    const cur = MODES.indexOf(effectiveMode())
    let next: number
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (cur + 1) % MODES.length
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (cur + MODES.length - 1) % MODES.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = MODES.length - 1
    else return
    e.preventDefault()
    const m = MODES[next]!
    if (m !== 'off' && !props.previewAvailable()) return
    props.onPreviewMode(m)
    modeBtns[next]?.focus()
  }

  const menuBtn = (kind: MenuKind, label: string, cls: string, children: JSX.Element) => (
    <button
      type="button"
      class={`md-toolbar-btn md-toolbar-menu ${cls}`}
      title={previewOnly() ? WRITE_DISABLED_REASON : label}
      aria-label={label}
      aria-haspopup="menu"
      aria-expanded={menu()?.kind === kind}
      disabled={previewOnly()}
      onClick={(e) => openMenu(kind, e)}
    >
      {children}
      <IcoChevronDown size={12} class="md-toolbar-caret" />
    </button>
  )

  return (
    <div class="md-toolbar" role="toolbar" aria-label="Markdown 工具栏" ref={root}>
      <div class="md-toolbar-buttons">
        {/* 主操作：轻底 + 文字。轻底是 accent-faint（极淡），与选中态的实底分得开，
            不会误读成「这个按钮被选中了」 */}
        <IconButton
          class="md-toolbar-btn md-toolbar-task"
          label="任务"
          disabled={previewOnly()}
          disabledReason={WRITE_DISABLED_REASON}
          onClick={() => {
            const ed = props.editor()
            if (ed !== null) runTask(ed)
          }}
        >
          <IcoTask size={16} />
          <span class="md-toolbar-task-label">任务</span>
        </IconButton>

        <Show when={!tiny()}>
          {menuBtn('heading', '标题', 'md-toolbar-heading', <span class="md-toolbar-menu-text">标题</span>)}
          <IconButton
            class="md-toolbar-btn"
            label="粗体"
            shortcut="⌘B"
            disabled={previewOnly()}
            disabledReason={WRITE_DISABLED_REASON}
            onClick={() => {
              const ed = props.editor()
              if (ed !== null) ACTIONS.bold!(ed)
            }}
          >
            <IcoBold size={16} />
          </IconButton>
          <Show when={!narrow()}>
            <IconButton
              class="md-toolbar-btn"
              label="斜体"
              shortcut="⌘I"
              disabled={previewOnly()}
              disabledReason={WRITE_DISABLED_REASON}
              onClick={() => {
                const ed = props.editor()
                if (ed !== null) ACTIONS.italic!(ed)
              }}
            >
              <IcoItalic size={16} />
            </IconButton>
          </Show>
          {menuBtn('list', '列表', 'md-toolbar-list', <IcoBullet size={16} />)}
          <Show when={!narrow()}>
            <IconButton
              class="md-toolbar-btn"
              label="链接"
              disabled={previewOnly()}
              disabledReason={WRITE_DISABLED_REASON}
              onClick={() => {
                const ed = props.editor()
                if (ed !== null) ACTIONS.link!(ed)
              }}
            >
              <IcoLink size={16} />
            </IconButton>
          </Show>
        </Show>

        <IconButton class="md-toolbar-btn md-toolbar-more" label="更多" onClick={(e) => openMenu('more', e)}>
          <IcoMore size={16} />
        </IconButton>
      </div>

      {/* 三态单选组：直接指示当前形态，点哪档到哪档。极窄时收成显示当前值的菜单 */}
      <Show
        when={!tiny()}
        fallback={
          <button
            type="button"
            class="md-toolbar-btn md-toolbar-mode-menu"
            aria-label="视图模式"
            aria-haspopup="menu"
            aria-expanded={menu()?.kind === 'mode'}
            onClick={(e) => openMenu('mode', e)}
          >
            {MODE_LABEL[effectiveMode()]}
            <IcoChevronDown size={12} class="md-toolbar-caret" />
          </button>
        }
      >
        <div class="md-toolbar-modes" role="radiogroup" aria-label="视图模式" onKeyDown={onModesKey}>
          <button
            type="button"
            role="radio"
            aria-checked={effectiveMode() === 'off'}
            tabIndex={effectiveMode() === 'off' ? 0 : -1}
            class="md-mode-btn"
            ref={(el) => (modeBtns[0] = el)}
            onClick={() => props.onPreviewMode('off')}
          >
            <IcoPen size={14} />
            编辑
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={effectiveMode() === 'side'}
            tabIndex={effectiveMode() === 'side' ? 0 : -1}
            class="md-mode-btn"
            disabled={!props.previewAvailable()}
            title={props.previewAvailable() ? undefined : NO_PREVIEW_REASON}
            ref={(el) => (modeBtns[1] = el)}
            onClick={() => props.onPreviewMode('side')}
          >
            <IcoColumns size={14} />
            并排
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={effectiveMode() === 'only'}
            tabIndex={effectiveMode() === 'only' ? 0 : -1}
            class="md-mode-btn"
            disabled={!props.previewAvailable()}
            title={props.previewAvailable() ? undefined : NO_PREVIEW_REASON}
            ref={(el) => (modeBtns[2] = el)}
            onClick={() => props.onPreviewMode('only')}
          >
            <IcoEye size={14} />
            预览
          </button>
        </div>
      </Show>

      <Show when={menu()} keyed>
        {(m) => <TreeMenu x={m.x} y={m.y} items={menuItems(m.kind)} onPick={pick} onClose={closeMenu} focusOnOpen />}
      </Show>
    </div>
  )
}
