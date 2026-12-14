// @vitest-environment jsdom
import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import { languages } from '@codemirror/language-data'
import { history, undo } from '@codemirror/commands'
import { EditorSelection, EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { afterEach, describe, expect, it } from 'vitest'
import type { EditorController } from '../editor/controller'
import { convertToTasks } from './tasks'

/**
 * 「任务」转换（docs/vela-ux.md P1）。钉的是那几条**改坏文档**的边界：
 * 复用标记保缩进、跳过已有任务与围栏伪任务、选区末端仅碰到的下一行不算、
 * 多光标去重、复杂结构保持原文并说出来、单次 dispatch 一步撤销。
 * 用的是真 CM6 view + 真 markdown 解析器——假树认不出围栏，钉不住这条。
 */

let view: EditorView | null = null

function make(doc: string, selection?: EditorSelection, readOnly = false): EditorController {
  view = new EditorView({
    state: EditorState.create({
      doc,
      selection,
      extensions: [
        markdown({ base: markdownLanguage, codeLanguages: languages }),
        history(),
        EditorState.readOnly.of(readOnly),
      ],
    }),
    parent: document.body,
  })
  // convertToTasks 只读 `.view`，其余控制器字段与这一层无关
  return { view } as unknown as EditorController
}

function sel(from: number, to: number): EditorSelection {
  return EditorSelection.single(from, to)
}

afterEach(() => {
  view?.destroy()
  view = null
})

describe('convertToTasks', () => {
  it('空行插入 `- [ ] ` 并把光标定位到标记之后，接着就能打字', () => {
    const ed = make('甲\n\n乙', sel(2, 2))
    const result = convertToTasks(ed)
    expect(result.ok).toBe(true)
    expect(view!.state.doc.toString()).toBe('甲\n- [ ] \n乙')
    expect(view!.state.selection.main.anchor).toBe(8)
  })

  it('选区逐行转换，全部改动一次 dispatch：一步撤销整体回退', () => {
    const ed = make('一\n二\n三', sel(0, 5))
    expect(convertToTasks(ed).ok).toBe(true)
    expect(view!.state.doc.toString()).toBe('- [ ] 一\n- [ ] 二\n- [ ] 三')
    expect(undo(view!)).toBe(true)
    expect(view!.state.doc.toString()).toBe('一\n二\n三')
  })

  it('普通无序列表复用原有标记，缩进与标记字符都不动', () => {
    const ed = make('  - 甲\n* 乙\n+ 丙', sel(0, 12))
    expect(convertToTasks(ed).ok).toBe(true)
    expect(view!.state.doc.toString()).toBe('  - [ ] 甲\n* [ ] 乙\n+ [ ] 丙')
  })

  it('已有任务跳过：再点一次不会叠出 `- [ ] [ ]`', () => {
    const doc = '- [ ] 甲\n- [x] 乙'
    const ed = make(doc, sel(0, doc.length))
    const result = convertToTasks(ed)
    expect(result.ok).toBe(true)
    expect(result.message).toBeUndefined()
    expect(view!.state.doc.toString()).toBe(doc)
  })

  it('围栏代码里的伪任务一个都不转，并且把原因说出来', () => {
    const doc = '```\n- [ ] 伪任务\n```'
    const ed = make(doc, sel(0, doc.length))
    const result = convertToTasks(ed)
    expect(result.ok).toBe(false)
    expect(result.message).toBe('围栏代码里的内容不会转成任务')
    expect(view!.state.doc.toString()).toBe(doc)
  })

  it('选区末端仅碰到下一行行首：那一行不算选中', () => {
    const ed = make('一\n二', sel(0, 2))
    expect(convertToTasks(ed).ok).toBe(true)
    expect(view!.state.doc.toString()).toBe('- [ ] 一\n二')
  })

  it('多光标落在同一行只转一次（按行号去重）', () => {
    const ed = make('甲', EditorSelection.create([EditorSelection.range(0, 0), EditorSelection.range(1, 1)]))
    expect(convertToTasks(ed).ok).toBe(true)
    expect(view!.state.doc.toString()).toBe('- [ ] 甲')
  })

  it('标题、有序列表、引用：保持原文并提示，⛔ 不悄悄改坏结构', () => {
    const doc = '# 标题\n> 引用\n1. 有序'
    const ed = make(doc, sel(0, doc.length))
    const result = convertToTasks(ed)
    expect(result.ok).toBe(false)
    expect(result.message).toBe('选区是标题、有序列表或引用等结构，保持原文')
    expect(view!.state.doc.toString()).toBe(doc)
  })

  it('混排：能转的转，转不了的原样保留，两边都说清楚', () => {
    const ed = make('甲\n# 标题', sel(0, 6))
    const result = convertToTasks(ed)
    expect(result.ok).toBe(true)
    expect(result.message).toBe('已转 1 行；另有 1 行是标题/有序列表/引用等结构，保持原文')
    expect(view!.state.doc.toString()).toBe('- [ ] 甲\n# 标题')
  })

  it('分隔线不是任务：`---` 不会被转成 `- [ ] --`', () => {
    const doc = '甲\n---'
    const ed = make(doc, sel(0, doc.length))
    const result = convertToTasks(ed)
    expect(view!.state.doc.toString()).toBe('- [ ] 甲\n---')
    expect(result.message).toContain('保持原文')
  })

  it('只读文档不动原文，给出原因', () => {
    const ed = make('甲', sel(0, 1), true)
    const result = convertToTasks(ed)
    expect(result.ok).toBe(false)
    expect(result.message).toBe('这是只读文档，不能编辑')
    expect(view!.state.doc.toString()).toBe('甲')
  })

  it('光标线（无选区）也按当前行转换', () => {
    const ed = make('甲\n乙', sel(3, 3))
    expect(convertToTasks(ed).ok).toBe(true)
    expect(view!.state.doc.toString()).toBe('甲\n- [ ] 乙')
  })
})
