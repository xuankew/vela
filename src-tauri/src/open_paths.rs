//! 访达「打开方式 → Vela」把文件送进编辑器（macOS）。
//!
//! ## 为什么需要这一层
//!
//! macOS 不会把被打开的文件放进 argv：访达投递的是一个 Apple Event（`odoc`），
//! Tauri 把它翻成 [`tauri::RunEvent::Opened`] 交给 `lib.rs` 里 `.run()` 的回调。
//! 而那个回调**比 webview 里任何一个 JS 都早**——冷启动打开文件正是这条事件唯一的一次
//! 投递，那时的前端还没挂上监听，直接 `emit` 出去就是永久丢失，表现恰好是
//! 「Vela 起来了，但那个文件没开」。
//!
//! 所以这一层先攒后发：
//!
//! 1. 前端挂好监听之后调 [`take_opened_paths`]，把攒下的路径取走，同时把队列置为就绪；
//! 2. 就绪之后到达的 `Opened` 直接以 [`OPEN_PATHS_EVENT`] 发出去。
//!
//! ⚠️ 就绪标志刻意在**取**的时候才置上（不是在前端挂监听的时候）：挂监听与取队列之间
//! 到达的那一次事件仍在攒着，既不会被 `emit` 提前扔掉，也不会被取走两次。
//!
//! ## 🔴 这一层只搬路径
//!
//! 载荷里只有 `paths`：没有文件内容、没有设置、没有 token。前端拿到路径之后走的是与
//! 拖放**同一条路**（`src/ipc/dragDrop.ts` 的 `handleDroppedPaths`，落到 `ws.openAt`），
//! 不新增第二种打开方式——二进制拒绝、串行打开、先开后说 都在那一条里。
//!
//! ⚠️ `RunEvent::Opened` 只在 macOS / iOS / Android 上存在。Windows 上「打开方式」
//! 是把路径塞进 argv 的，而本项目没读 argv，所以那边的这一条**目前不通**；
//! Linux 同理。要补是另一个入口，不是在这里加分支。

use std::sync::Mutex;

use serde::Serialize;
use tauri::{command, AppHandle, Emitter, Manager, State, Url};

/// 发出打开请求的事件名。另一半在 `src/ipc/openPaths.ts`。
pub const OPEN_PATHS_EVENT: &str = "vela://open-paths";

/// 事件载荷。形状钉在下面的 `载荷的线上形状` 那条测试里。
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct OpenPathsPayload {
    pub paths: Vec<String>,
}

#[derive(Default)]
struct Queue {
    pending: Vec<String>,
    /// 前端取过一次之后才为 true（理由见模块文档的 ⚠️）
    ready: bool,
}

impl Queue {
    /// 未就绪：攒着并把 `None` 交给调用方；已就绪：原样交回，由调用方去发事件。
    fn enqueue(&mut self, paths: Vec<String>) -> Option<Vec<String>> {
        if self.ready {
            Some(paths)
        } else {
            self.pending.extend(paths);
            None
        }
    }

    fn take(&mut self) -> Vec<String> {
        self.ready = true;
        std::mem::take(&mut self.pending)
    }
}

/// 第五份 managed state：`Opened` 事件的先攒后发。见本模块文档。
#[derive(Default)]
pub struct OpenQueue(Mutex<Queue>);

fn lock(state: &OpenQueue) -> std::sync::MutexGuard<'_, Queue> {
    state.0.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

/// `file:///Users/…/a.md` → `/Users/…/a.md`。
///
/// 非 `file` 方案（`https:`、`mailto:`…）与非 UTF-8 的路径一律丢掉：前者的载荷不是
/// 一个能打开的本地文件，后者过不了 IPC（`String`）。丢掉而不是整批放弃：
/// 一次打开多个文件时，一个坏的没有理由连坐其余的。
pub fn file_urls_to_paths(urls: &[Url]) -> Vec<String> {
    urls.iter().filter_map(|url| url.to_file_path().ok()).filter_map(|path| path.to_str().map(str::to_owned)).collect()
}

/// `RunEvent::Opened` 的落点：还没就绪就攒着，就绪了就发一条事件。
///
/// 发不出去（窗口已没了之类）也不抛：这时候没有任何人还等着这个文件。
pub fn queue_or_emit(app: &AppHandle, paths: Vec<String>) {
    let state = app.state::<OpenQueue>();
    let ready = {
        let mut queue = lock(&state);
        queue.enqueue(paths)
    };
    if let Some(paths) = ready {
        let _ = app.emit(OPEN_PATHS_EVENT, OpenPathsPayload { paths });
    }
}

/// 前端挂好监听之后来取一次：返回攒下的路径，同时把队列置为就绪。
///
/// 之后到达的 `Opened` 改成直接发事件，所以**先挂监听、后取**的顺序不能反：
/// 反过来会让两者之间到达的那一次被两边都漏掉。
#[command]
pub fn take_opened_paths(state: State<'_, OpenQueue>) -> Vec<String> {
    lock(&state).take()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn urls(raw: &[&str]) -> Vec<Url> {
        raw.iter().map(|u| Url::parse(u).expect("测试里的 URL 写错了")).collect()
    }

    #[test]
    fn 取走之前只攒不发() {
        let mut queue = Queue::default();
        assert_eq!(queue.enqueue(vec!["/a.md".into()]), None);
        assert_eq!(queue.enqueue(vec!["/b.md".into()]), None);
        assert_eq!(queue.take(), vec!["/a.md".to_string(), "/b.md".to_string()]);
    }

    #[test]
    fn 取过之后直接交回() {
        let mut queue = Queue::default();
        assert!(queue.take().is_empty());
        assert_eq!(queue.enqueue(vec!["/a.md".into()]), Some(vec!["/a.md".to_string()]));
    }

    #[test]
    fn 取两次不会重复交回() {
        let mut queue = Queue::default();
        assert_eq!(queue.enqueue(vec!["/a.md".into()]), None);
        assert_eq!(queue.take(), vec!["/a.md".to_string()]);
        assert!(queue.take().is_empty());
    }

    #[test]
    fn 文件地址变成路径_空格被解码() {
        assert_eq!(
            file_urls_to_paths(&urls(&[
                "file:///Users/xuanke/My%20Notes/%E7%AC%94%E8%AE%B0.md",
                "file:///tmp/plain.txt",
            ])),
            vec!["/Users/xuanke/My Notes/笔记.md".to_string(), "/tmp/plain.txt".to_string(),]
        );
    }

    #[test]
    fn 非文件地址与非_utf8_路径都丢掉() {
        assert_eq!(
            file_urls_to_paths(&urls(&[
                "https://example.com/a.md",
                "mailto:a@example.com",
                "file:///tmp/%FF.md",
                "file:///tmp/ok.md",
            ])),
            vec!["/tmp/ok.md".to_string()]
        );
    }

    /// 与 `src/ipc/openPaths.ts` 的 `OpenPathsPayload` 对照的黄金 JSON。
    /// 失败方式是最安静的那种：名字或字段拼错，事件照发、前端照收、只是没人认得
    #[test]
    fn 载荷的线上形状() {
        let payload = OpenPathsPayload { paths: vec!["/a.md".into()] };
        assert_eq!(serde_json::to_string(&payload).unwrap(), r#"{"paths":["/a.md"]}"#);
    }
}
