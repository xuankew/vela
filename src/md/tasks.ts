import { ensureSyntaxTree, syntaxTree } from '@codemirror/language'
import type { SyntaxNode } from '@lezer/common'
import type { EditorController } from '../editor/controller'

/**
 * 「任务」按钮背后那一次转换（docs/vela-ux.md P1）。
 *
 * 以**当前编辑器**为准：空行插入 `- [ ] ` 并定位；选区逐行转换，保留缩进，
 * 普通无序列表复用原有标记；跳过已有任务、围栏代码与「选区末端仅碰到的下一行」；
 * 多光标按行号去重；全部改动进**单次 dispatch**，一步撤销即可整体回退。
 *
 * 有序列表、引用、标题、表格这类结构转换不可靠（编号会断、引用层级会乱），
 * 命中时保持原文并在提示里说出来——宁可不做，不可悄悄改坏。
 *
 * ⛔ 不另建任务状态：预览的勾选框、计数都从同一份语法树来（md/render.ts），
 * 这里只发编辑事务。输入法组合中（view.composing）直接让路，不抢这一次操作。
 */

export interface TaskConversion {
  ok: boolean
  /** 需要让用户知道的那一句（保持原文的原因等）；没有就什么都不弹 */
  message?: string
}

const TASK_LINE = /^\s*(?:[-*+]|\d+[.)])\s+\[[ xX]\]/
const BULLET = /^(\s*)([-*+])([ \t]+)(.*)$/
const BULLET_BARE = /^(\s*)([-*+])[ \t]*$/
const COMPLEX = /^\s*(?:\d+[.)](?:\s|$)|>|#{1,6}(?:\s|$)|\|)/
const SETEXT_UNDERLINE = /^\s{0,3}(?:=+|-+)\s*$/
/** 分隔线（`---` / `* * *`）：转成任务会把一条水平线吃掉 */
const THEMATIC_BREAK = /^\s{0,3}([-*_])[ \t]*(?:\1[ \t]*){2,}$/

/** 这一行是否落在围栏/缩进代码块里（伪任务不能转） */
function inCode(tree: ReturnType<typeof syntaxTree>, pos: number): boolean {
  let node: SyntaxNode | null = tree.resolveInner(pos, 1)
  while (node !== null) {
    if (node.name === 'FencedCode' || node.name === 'CodeBlock' || node.name === 'HTMLBlock') return true
    node = node.parent
  }
  return false
}

export function convertToTasks(editor: EditorController): TaskConversion {
  const view = editor.view
  if (view === null) return { ok: false }
  if (view.composing) return { ok: false }
  const state = view.state
  if (state.readOnly) return { ok: false, message: '这是只读文档，不能编辑' }

  // 大文档的树可能还没解析完：残缺的树认不出围栏，会把代码里的伪任务转掉。
  // 与预览同一条规矩（preview.ts）：同步等一小段，等不到就如实说，不动原文
  const tree = ensureSyntaxTree(state, state.doc.length, 200) ?? syntaxTree(state)
  if (tree.length < state.doc.length) return { ok: false, message: '文档还在解析，稍后再试' }

  // 多光标：按行号去重。末端仅碰到下一行行首的那一段不算选中那一行
  const lineNos = new Set<number>()
  for (const r of state.selection.ranges) {
    const start = state.doc.lineAt(r.from)
    let end = state.doc.lineAt(r.to)
    if (r.to > r.from && r.to === end.from && end.number > start.number) {
      end = state.doc.line(end.number - 1)
    }
    for (let n = start.number; n <= end.number; n++) lineNos.add(n)
  }

  const changes: { from: number; insert: string }[] = []
  let converted = 0
  let complex = 0
  let fenced = 0
  let cursor: number | null = null

  for (const n of [...lineNos].sort((a, b) => a - b)) {
    const line = state.doc.line(n)
    const text = line.text
    if (TASK_LINE.test(text)) continue
    if (inCode(tree, line.from)) {
      fenced++
      continue
    }
    if (COMPLEX.test(text) || SETEXT_UNDERLINE.test(text) || THEMATIC_BREAK.test(text)) {
      complex++
      continue
    }
    const bullet = BULLET.exec(text)
    if (bullet !== null) {
      // 复用原有标记：`- 事项` → `- [ ] 事项`，缩进与标记字符都不动
      changes.push({ from: line.from + bullet[1]!.length + 1 + bullet[3]!.length, insert: '[ ] ' })
      converted++
      continue
    }
    const bare = BULLET_BARE.exec(text)
    if (bare !== null) {
      changes.push({ from: line.from + bare[1]!.length + 1, insert: ' [ ] ' })
      converted++
      continue
    }
    const indent = /^\s*/.exec(text)![0].length
    changes.push({ from: line.from + indent, insert: '- [ ] ' })
    converted++
    // 空行上那一次：光标落到插入内容之后，接着就能打字
    if (text.trim() === '' && lineNos.size === 1) cursor = line.from + indent + 6
  }

  if (converted === 0) {
    if (complex > 0) return { ok: false, message: '选区是标题、有序列表或引用等结构，保持原文' }
    if (fenced > 0) return { ok: false, message: '围栏代码里的内容不会转成任务' }
    return { ok: true }
  }

  view.dispatch({
    changes,
    ...(cursor !== null ? { selection: { anchor: cursor } } : {}),
  })
  view.focus()
  return complex > 0
    ? { ok: true, message: `已转 ${converted} 行；另有 ${complex} 行是标题/有序列表/引用等结构，保持原文` }
    : { ok: true }
}
