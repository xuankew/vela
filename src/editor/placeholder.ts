import { EditorView, placeholder } from '@codemirror/view'
import type { Extension } from '@codemirror/state'

/**
 * 空文档占位提示（docs/vela-ux.md P0）。
 *
 * 用 CM6 内置 `placeholder()`：它是**装饰**不是文档内容——保存、字数、撤销栈、
 * 光标位置全都碰不到它；`doc.length > 0` 的那一刻自动消失。只挂在 Markdown 上，
 * 代码与纯文本文档不显示任务提示。
 *
 * 输入法组合期间立即隐藏：内置实现只看 doc.length，而部分浏览器里组合中的拼音
 * 还没进文档，占位文字会压在候选串下面。这里在 compositionstart/end 上给编辑器
 * DOM 挂一个类，CSS 立刻藏掉占位——⛔ 不在组合期间 dispatch 空事务去催更新，
 * 那会干扰 IME 自己的 DOM 操作。
 */
export const EMPTY_DOC_HINT = '输入内容，或点『任务』开始记录'

export function emptyDocPlaceholder(): Extension {
  return [
    placeholder(EMPTY_DOC_HINT),
    EditorView.domEventHandlers({
      compositionstart(_e, view) {
        view.dom.classList.add('cm-composing')
        return false
      },
      compositionend(_e, view) {
        view.dom.classList.remove('cm-composing')
        return false
      },
    }),
  ]
}
