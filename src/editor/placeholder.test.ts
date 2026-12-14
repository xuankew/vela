// @vitest-environment jsdom
import { history, undo } from '@codemirror/commands'
import { EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { afterEach, describe, expect, it } from 'vitest'
import { EMPTY_DOC_HINT, emptyDocPlaceholder } from './placeholder'

/**
 * 空文档占位提示。钉三件事：**是装饰不是内容**（不进文档、不进撤销栈）、
 * **输入即消失、撤销回来又出现**、**输入法组合期间挂类隐藏**（不 dispatch）。
 */

let view: EditorView | null = null

function make(doc = ''): EditorView {
  view = new EditorView({
    state: EditorState.create({ doc, extensions: [emptyDocPlaceholder(), history()] }),
    parent: document.body,
  })
  return view
}

afterEach(() => {
  view?.destroy()
  view = null
})

describe('emptyDocPlaceholder', () => {
  it('空文档显示提示文案，但它不在文档里：保存/字数/光标都碰不到它', () => {
    const v = make()
    expect(v.dom.querySelector('.cm-placeholder')?.textContent).toBe(EMPTY_DOC_HINT)
    expect(v.state.doc.toString()).toBe('')
    expect(v.state.doc.length).toBe(0)
  })

  it('输入即消失；撤销回空文档又出现——提示自己不进撤销栈', () => {
    const v = make()
    v.dispatch({ changes: { from: 0, insert: '甲' } })
    expect(v.dom.querySelector('.cm-placeholder')).toBeNull()
    expect(undo(v)).toBe(true)
    expect(v.state.doc.toString()).toBe('')
    expect(v.dom.querySelector('.cm-placeholder')?.textContent).toBe(EMPTY_DOC_HINT)
  })

  it('非空文档挂载时不显示', () => {
    const v = make('已有内容')
    expect(v.dom.querySelector('.cm-placeholder')).toBeNull()
  })

  it('组合开始挂 cm-composing、组合结束摘掉：期间不产生任何事务', () => {
    const v = make()
    const before = v.state.doc.toString()
    v.contentDOM.dispatchEvent(new Event('compositionstart', { bubbles: true }))
    expect(v.dom.classList.contains('cm-composing')).toBe(true)
    v.contentDOM.dispatchEvent(new Event('compositionend', { bubbles: true }))
    expect(v.dom.classList.contains('cm-composing')).toBe(false)
    expect(v.state.doc.toString()).toBe(before)
  })
})
