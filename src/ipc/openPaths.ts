/**
 * 访达「打开方式 → Vela」送进来的路径。Rust 侧是 `src-tauri/src/open_paths.rs`。
 *
 * ## 为什么是「先挂监听、后取一次」
 *
 * 双击 / 右键打开时，macOS 的 Apple Event 可能比这个 webview 里的任何 JS 都早到
 * （冷启动时一定早到），Rust 侧没法等，只能先把路径攒着。前端挂好监听之后调
 * [`takeOpenedPaths`] 取一次，取过之后到达的事件改成直接 `vela://open-paths` 发。
 *
 * ⚠️ 顺序不能反：先取后挂的话，挂与取之间到达的那一次两边都接不到。先挂则最坏
 * 也只是多收一次——「就绪」标志是在**取**的时候才在 Rust 侧置上的，攒着的那一批
 * 不会既被取走又被 emit。
 *
 * ## 打开还是同一条路
 *
 * 这里只交出路径，打开由调用方交给 `dragDrop.ts` 的 `handleDroppedPaths`
 * （拒绝二进制、串行 `openAt`、先开后说 都在那一条里），与拖放完全同形。
 *
 * ⚠️ 事件名拼错或脚本里旧版本没有 `take_opened_paths` 的失败方式很安静：
 * 应用照常启动，只是「打开方式」打开的那个文件不出现。两端各有一条契约快照：
 * `src-tauri/src/lib.rs` 的 `open_paths_event_matches_frontend`、`openPaths.test.ts`。
 */

import { invoke } from '@tauri-apps/api/core'
import { listen, type UnlistenFn } from '@tauri-apps/api/event'

/** Rust `open_paths::OPEN_PATHS_EVENT` */
export const OPEN_PATHS_EVENT = 'vela://open-paths'

/** Rust `open_paths::OpenPathsPayload` */
export interface OpenPathsPayload {
  paths: string[]
}

/** 挂上就绪之后的事件监听，返回注销函数。 */
export function attachOpenPaths(onPaths: (paths: string[]) => void): Promise<UnlistenFn> {
  return listen<OpenPathsPayload>(OPEN_PATHS_EVENT, (event) => {
    // 与拖放同一条防御：空清单不往下递
    const paths = event.payload.paths ?? []
    if (paths.length > 0) onPaths(paths)
  })
}

/**
 * 取走启动时攒下的路径（可能为空），同时把 Rust 侧置为就绪。
 *
 * 只能调一次：第二次返回的永远是空数组，之后的事件走 `attachOpenPaths`。
 */
export function takeOpenedPaths(): Promise<string[]> {
  return invoke<string[]>('take_opened_paths')
}
