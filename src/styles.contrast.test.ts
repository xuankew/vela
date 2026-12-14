import { describe, expect, it } from 'vitest'
import cssRaw from './styles.css?raw'

/**
 * P0 颜色表的对比度门槛（docs/vela-ux.md）：正文/次要文字 ≥ 4.5，
 * 关键图形与焦点色 ≥ 3。直接从 styles.css 解析各主题的实色来算，
 * 改任何一个色值都会在改坏对比度的当下被这条测试拦住，
 * 而不是等到真机截图里才发现「灰字读不清」。
 */

const css = cssRaw.replace(/\/\*[\s\S]*?\*\//g, '')

function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!
}

function ratio(a: string, b: string): number {
  const x = luminance(a)
  const y = luminance(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

/** 把某个主题命中的所有块合并成一张 token 表（后写的覆盖先写的，与 CSS  cascade 同序） */
function tokensFor(theme: string | null): Record<string, string> {
  const out: Record<string, string> = {}
  const re = /([^{}]+)\{([^{}]*)\}/g
  let m: RegExpExecArray | null
  while ((m = re.exec(css))) {
    const selectors = m[1]!.trim()
    const hit =
      theme === null
        ? /(^|,)\s*:root\s*(,|$)/.test(selectors)
        : selectors.split(',').some((s) => s.trim() === `:root[data-theme='${theme}']`)
    if (!hit) continue
    for (const decl of m[2]!.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) {
      out[decl[1]!] = decl[2]!.toLowerCase()
    }
  }
  return out
}

const THEMES = [null, 'light', 'dracula', 'nord', 'solarized', 'eye-care', 'warm-beige'] as const

describe('主题对比度', () => {
  for (const theme of THEMES) {
    const name = theme ?? 'dark(默认)'
    const t = tokensFor(theme)

    it(`${name}：三个新语义 token 齐备`, () => {
      for (const k of ['vela-selected', 'vela-on-accent', 'vela-success-text']) {
        expect(t[k], `${name} 缺 --${k}`).toMatch(/^#[0-9a-f]{6}$/)
      }
    })

    it(`${name}：文字对比 ≥ 4.5`, () => {
      const pairs: [string, string, string][] = [
        ['正文/正文底', 'vela-fg', 'vela-bg'],
        ['正文/壳', 'vela-fg', 'vela-bg-alt'],
        ['正文/浮起面', 'vela-fg', 'vela-bg-panel'],
        ['次要/正文底', 'vela-fg-dim', 'vela-bg'],
        ['次要/壳', 'vela-fg-dim', 'vela-bg-alt'],
        ['次要/浮起面', 'vela-fg-dim', 'vela-bg-panel'],
        ['正文/选中底', 'vela-fg', 'vela-selected'],
        ['accent 上文字', 'vela-on-accent', 'vela-accent'],
        ['成功文字/正文底', 'vela-success-text', 'vela-bg'],
        ['成功文字/壳', 'vela-success-text', 'vela-bg-alt'],
      ]
      for (const [label, fg, bg] of pairs) {
        expect(ratio(t[fg]!, t[bg]!), `${name} ${label} (${t[fg]} on ${t[bg]})`).toBeGreaterThanOrEqual(4.5)
      }
    })

    it(`${name}：accent 作图形 ≥ 3，选中底与壳/正文底分得开`, () => {
      expect(ratio(t['vela-accent']!, t['vela-bg']!), `${name} accent/bg`).toBeGreaterThanOrEqual(3)
      expect(ratio(t['vela-accent']!, t['vela-bg-alt']!), `${name} accent/alt`).toBeGreaterThanOrEqual(3)
      // 选中行必须一眼看得出：与所在壳、与正文底都留出可辨的亮度差
      expect(ratio(t['vela-selected']!, t['vela-bg-alt']!), `${name} selected/alt`).toBeGreaterThanOrEqual(1.15)
      expect(ratio(t['vela-selected']!, t['vela-bg']!), `${name} selected/bg`).toBeGreaterThanOrEqual(1.15)
    })
  }

  it('暗色语法注释/引用/弱化色不再低到读不清', () => {
    const t = tokensFor(null)
    for (const k of ['tok-comment', 'tok-quote', 'tok-dim']) {
      expect(ratio(t[k]!, t['vela-bg']!), `${k}/bg`).toBeGreaterThanOrEqual(4.5)
      expect(ratio(t[k]!, t['vela-bg-alt']!), `${k}/alt`).toBeGreaterThanOrEqual(4.5)
    }
  })
})

/**
 * 900×600 最小窗 + 220px 侧栏时右列只剩 680px。裸 `1fr` 的下限是 auto，
 * 会吃 `.main`  flex 链的 min-content（约 729px）把整窗顶出横向滚动——
 * 真机上表现为预览/模式组/状态栏右端被裁。这三条声明是那道溢出的唯一防线
 */
describe('最小窗宽不横向溢出', () => {
  function decls(selector: string): string {
    const re = /([^{}]+)\{([^{}]*)\}/g
    let m: RegExpExecArray | null
    while ((m = re.exec(css))) {
      if (m[1]!.split(',').some((s) => s.trim() === selector)) return m[2]!
    }
    throw new Error(`找不到规则 ${selector}`)
  }

  it('.app 右列下限归零（minmax(0,1fr) 而非裸 1fr）', () => {
    expect(decls('.app')).toMatch(/grid-template-columns:\s*auto\s+minmax\(\s*0\s*,\s*1fr\s*\)/)
  })

  it('.main 与 .body-row 的 min-width 归零，不把 min-content 顶给 grid 列', () => {
    expect(decls('.main')).toMatch(/min-width:\s*0/)
    expect(decls('.body-row')).toMatch(/min-width:\s*0/)
  })
})
