import { describe, expect, it } from 'vitest'
import { middleEllipsis } from './ellipsis'

describe('middleEllipsis', () => {
  it('不超长就原样返回', () => {
    expect(middleEllipsis('notes/a.md', 48)).toBe('notes/a.md')
    expect(middleEllipsis('x'.repeat(48), 48)).toBe('x'.repeat(48))
  })

  it('超长保两头掐中间，总长恰好等于上限', () => {
    const text = `/repo/${'很长的目录'.repeat(6)}/会议纪要.md`
    const got = middleEllipsis(text, 20)
    expect(got.length).toBe(20)
    expect(got).toContain('…')
    expect(text.startsWith(got.slice(0, 10))).toBe(true)
    expect(text.endsWith(got.slice(-9))).toBe(true)
  })

  it('同一份文本结果确定，不随宽度或字体变', () => {
    const text = 'a'.repeat(100)
    expect(middleEllipsis(text, 48)).toBe(middleEllipsis(text, 48))
  })
})
