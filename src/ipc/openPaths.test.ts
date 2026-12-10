import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest'

/**
 * 前后端「线上契约」的前端快照——访达「打开方式」那一半。
 *
 * Rust 侧的对照有两处，字面量必须同时改：
 *
 * - 事件名：`src-tauri/src/lib.rs` 的 `open_paths_event_matches_frontend`
 * - 载荷形状：`src-tauri/src/open_paths.rs` 的 `载荷的线上形状`
 *
 * ⚠️ 这一份漂了的失败方式很安静：应用照常启动、控制台一行错都没有，
 * 只是「打开方式」打开的那个文件不出现。
 */

const { tauriEvent, tauriCore } = vi.hoisted(() => ({
  tauriEvent: {
    listen: vi.fn<(name: string, cb: (event: { payload: unknown }) => void) => Promise<Mock>>(),
  },
  tauriCore: { invoke: vi.fn<(cmd: string, args?: Record<string, unknown>) => Promise<unknown>>() },
}))

vi.mock('@tauri-apps/api/event', () => tauriEvent)
vi.mock('@tauri-apps/api/core', () => tauriCore)

import { OPEN_PATHS_EVENT, attachOpenPaths, takeOpenedPaths, type OpenPathsPayload } from './openPaths'

/** 对照 `载荷的线上形状` */
const GOLDEN_PAYLOAD = '{"paths":["/a.md"]}'

let callbacks: Record<string, (event: { payload: unknown }) => void>

beforeEach(() => {
  tauriEvent.listen.mockReset()
  tauriCore.invoke.mockReset()
  callbacks = {}
  tauriEvent.listen.mockImplementation(async (name, cb) => {
    callbacks[name] = cb
    return vi.fn()
  })
})

describe('开放路径的线上契约', () => {
  it('事件名与载荷形状和金样逐字节相同', () => {
    expect(OPEN_PATHS_EVENT).toBe('vela://open-paths')
    const payload: OpenPathsPayload = { paths: ['/a.md'] }
    expect(JSON.stringify(payload)).toBe(GOLDEN_PAYLOAD)
  })

  it('挂上的监听把非空路径清单交给回调', async () => {
    const onPaths = vi.fn()
    await attachOpenPaths(onPaths)
    callbacks[OPEN_PATHS_EVENT]!({ payload: { paths: ['/a.md', '/b.md'] } })
    expect(onPaths).toHaveBeenCalledWith(['/a.md', '/b.md'])
  })

  it('空清单与缺字段都不往下递', async () => {
    const onPaths = vi.fn()
    await attachOpenPaths(onPaths)
    callbacks[OPEN_PATHS_EVENT]!({ payload: { paths: [] } })
    callbacks[OPEN_PATHS_EVENT]!({ payload: {} })
    expect(onPaths).not.toHaveBeenCalled()
  })

  it('取队列走 take_opened_paths，原样交回', async () => {
    tauriCore.invoke.mockResolvedValue(['/a.md'])
    await expect(takeOpenedPaths()).resolves.toEqual(['/a.md'])
    expect(tauriCore.invoke).toHaveBeenCalledWith('take_opened_paths')
  })
})
