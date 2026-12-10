mod commands;
mod imgproto;
mod menu;
// M8-2 起两条出站路（OSS 上传 / 微信读书网关）共用同一个 `reqwest::Client`。
// 单独的模块是为了让「必须在 build 之前装 crypto provider」这个坑只有一处
mod net;
// M7-2 那一版这一层还没有调用方，所以要 `pub` 躲开 `dead_code`（`-D warnings`）。
// M7-3 把 [`commands::upload_image`] 接上之后不需要了：改回私有实测过门禁是干净的，
// 而少一个公开模块就少一个「以后有人往里加只给测试用的 pub 项」的借口
mod oss;
// M7-15：系统打印面板。前端把正文挂成打印快照，这里只叫出面板
mod print;
// ⚠️ 同样要 `pub`，但理由不是「还没人调」：`SecretError::Keychain` 只由 macOS 那一份
// 后端构造，而门禁的 rust job 在 ubuntu 上跑 `clippy --all-targets -D warnings`。
// 私有模块里的 `pub` 枚举按 crate 内可见性算，那一边就会报「variant is never constructed」。
pub mod secrets;
mod shard;
mod watcher;
// M8-2 的微信读书落地层。M8-2 那一版这里写的是 `pub mod`：当时 `gateway` 还没有
// crate 内调用方，私有模块里的 `pub fn` 会被 `dead_code` 判死（`-D warnings`）。
// M8-3 的 `weread_sync_dir` 接上之后，模块内每一个 `pub` 项都有真实调用方，
// 所以改回私有——少一个对外面，就少一个「以后有人往里加只给测试用的 pub 项」的借口。
// ⚠️ `gateway` 仍然刻意**不是** command（见那个模块文档的 🔴）
mod weread;
// M8-5 的 GitHub token 钥匙串层（REST 六条在 M8-8）。与 `weread` 同一个理由保持私有：
// 三条命令在 `invoke_handler` 里注册，模块内每个 `pub` 项都有真实调用方
mod github;
// 访达「打开方式」送进来的文件：`RunEvent::Opened` 先攒后发，前端挂好监听后来取。
// 为什么必须有这一层（冷启动时事件比 webview 早到）见模块文档
mod open_paths;

use tauri::{Emitter, Manager, RunEvent, WindowEvent};

/// 前端要回答「能不能关」的事件名。另一半在 `src/ipc/windowClose.ts`。
const REQUEST_CLOSE: &str = "vela://request-close";

/// 搜索的一批结果（或一次心跳）。另一半在 `src/ipc/search.ts`。
///
/// ⚠️ 载荷里的 `batch.files` **可能是空的**，那是一次心跳而不是「搜完了」
/// （理由与实测数字见 `vela_core::search` 的模块文档）。
const SEARCH_BATCH: &str = "vela://search-batch";

/// 搜索正常结束，载荷里带 `SearchSummary`。**这是唯一的终止信号。**
const SEARCH_DONE: &str = "vela://search-done";

/// 搜索在 `start_search` 的预检**之后**才失败，载荷里带 `SearchError`。
///
/// 正常情况收不到这一个：预检在开线程之前就做完了，编不出来的正则与不对的 root
/// 会让 `start_search` 当场 reject。它能发生的唯一情形是 root 在预检与后台线程
/// 自己那次检查之间被删掉/被卸载——罕见，但不处理的话前端会永远等不到 done。
const SEARCH_FAILED: &str = "vela://search-failed";

/// 替换的进度快照。另一半在 `src/ipc/replace.ts`。
///
/// ⚠️ 与 `SEARCH_BATCH` 不同，这一个**可能一个都不来**：全部文件都没有命中时
/// 既没有「改动」触发推送，心跳阈值又远没到（理由见
/// `crates/vela-core/src/search/replace.rs` 里 `Sink` 的文档）。前端不能把
/// 「没收到 progress」当成出错——终止信号永远是 done。
///
/// ⚠️ 而且它里面的 `filesScanned` **可以小于** done 里那个：落盘那一侧刻意不做
/// 收尾 flush。最终数字一律以 `REPLACE_DONE` 的 summary 为准。
const REPLACE_PROGRESS: &str = "vela://replace-progress";

/// 替换结束，载荷里带 `ReplaceSummary`。**这是唯一的终止信号，也是唯一权威的最终数字。**
///
/// ⚠️ 这个名字拼错的后果比搜索那边重一档：前端会永远停在「正在替换…」，
/// 而磁盘上的文件**已经全改完了**。用户面对的是一个改完了却不知道改完了的仓库
const REPLACE_DONE: &str = "vela://replace-done";

/// 替换在 `start_replace` 的预检**之后**才失败，载荷里带 `SearchError`。
/// 与 `SEARCH_FAILED` 同一种罕见情形（root 在两步之间被删掉/被卸载）
const REPLACE_FAILED: &str = "vela://replace-failed";

/// 微信读书全量同步的进度：「第几本 / 共几本」（M8-3）。另一半在 `src/ipc/weread.ts`
/// （M8-6 接侧栏图标时才有消费者）。
///
/// ⚠️ 与 `SEARCH_BATCH` 不同，它**只是计数**、不带任何笔记内容：同步的产物全部落在
/// 配置目录里，前端要看就看文件，别让划线原文过一次 IPC。
const WEREAD_PROGRESS: &str = "vela://weread-progress";

/// 微信读书同步正常结束，载荷里带 `WereadSummary`。**这是唯一的正常终止信号**——
/// 用户取消也走它（`summary.cancelled = true`），已经写完的书留在盘上。
///
/// ⚠️ 拼错的后果与 `REPLACE_DONE` 同一档：界面永远停在「同步中…」，
/// 而素材文件其实已经写完了。
const WEREAD_DONE: &str = "vela://weread-done";

/// 微信读书同步在预检**之后**失败，载荷里带 `WereadError`。预检失败（目录不对、
/// key 没配）走的是 invoke reject，事件不会来。
const WEREAD_FAILED: &str = "vela://weread-failed";

/// GitHub 目录同步的进度：「第几个文件 / 共几个」（M8-8）。另一半在 `src/ipc/github.ts`
/// （M8-6b 接侧栏云图标时才有消费者）。
///
/// ⚠️ 与 `WEREAD_PROGRESS` 同一条：只是计数，不带任何笔记内容。
const GITHUB_PROGRESS: &str = "vela://github-progress";

/// GitHub 目录同步正常结束，载荷里带 `GithubSummary`。**这是唯一的正常终止信号**——
/// 用户取消也走它（`summary.cancelled = true`）。
const GITHUB_DONE: &str = "vela://github-done";

/// GitHub 目录同步在预检**之后**失败，载荷里带 `GithubError`。预检失败（目录不对、
/// 仓库地址解析不了、token 没配）走的是 invoke reject，事件不会来。
///
/// ⚠️ **冲突也走这一个**（`kind = "conflict"`，载荷里带逐条路径与三个 sha）：
/// 对调用方来说「停在冲突上」与「失败」是同一件事——这次同步没有完成。
const GITHUB_FAILED: &str = "vela://github-failed";

/// 一个**被打开着的**文件在外部被改了或被删了（M2-G）。另一半在 `src/ipc/watch.ts`。
///
/// ⚠️ 与上面那六个不同，这一个**没有终止信号**，也没有 `taskId`：它是一条条独立的通知，
/// 前端收到一条就处理一条（干净标签静默重载，脏标签进冲突队列）。
///
/// ⚠️ 载荷里的 `path` 是**前端自己递进来的那个原样字符串**，不是 canonical 形式。
/// 前端要拿它与 `doc.path()` 比，而那一个从来没被规范化过。理由与静默失败的形状
/// 写在 `src/watcher.rs` 里 `Filter` 那个类型别名的文档上。
///
/// ⚠️ 收不到这一条**不代表**文件没变：目录订不上（`WatchStats.failed`）、
/// 目录数撞了上限（`truncated`）、路径压根没进计划（`skipped`）三种情况都是静默的。
/// 所以 `set_watched` 的返回值里有那三个数字，前端该说的时候要说一句。
const FILE_CHANGED: &str = "vela://file-changed";

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        // M2-C 起的 `taskId → 取消标志` 注册表，M2-D 的替换与搜索**共用这一份**。
        // 见 `commands::TaskRegistry`
        .manage(commands::TaskRegistry::default())
        // M2-E 的第二份 managed state：`Cmd+P` 的文件索引缓存。
        // 见 `commands::ProjectIndexCache`（那张实测表说明了为什么必须有缓存）
        .manage(commands::ProjectIndexCache::default())
        // M2-G 的第三份 managed state：外部改动监听。见 `watcher::WatcherState`
        // （⚠️ 它是这三份里唯一一个会自己起线程、自己回调进来的）
        .manage(watcher::WatcherState::default())
        // M2-H 的第四份 managed state：大文件只读分片的句柄表。见 `shard::ShardRegistry`
        // （⚠️ 它是这四份里唯一一个**必须有人来收尾**的：一个条目就是一个 fd，
        // 而 fd 不会因为没人再提它就自己关掉）
        .manage(shard::ShardRegistry::default())
        // 第五份 managed state：访达「打开方式」的路径队列。它是这五份里唯一一份
        // **需要在 webview 就绪之前就开始攒东西**的，见 `open_paths` 的模块文档
        .manage(open_paths::OpenQueue::default())
        // M7-9 的自定义协议：预览里的本地图片由 Rust 校验后直接回字节。
        // 为什么不用 Tauri 自带的 asset 协议、为什么这个响应刻意不带 CORS 头，
        // 都写在 `imgproto` 的模块文档里
        .register_asynchronous_uri_scheme_protocol(imgproto::SCHEME, imgproto::handle)
        .menu(menu::build_menu)
        .invoke_handler(tauri::generate_handler![
            commands::open_file,
            commands::save_file,
            commands::store_image,
            // M7-3 唯一一条会出站的命令。🔴 它的参数只有 base64 字节：目的地那四格
            // 只从用户全局配置读，密钥只在进程内从钥匙串读，两个方向都不过 IPC。
            // ⚠️ 它同样没有注册进 M5 冻结的那份 `vela.*` 插件桥（第三方插件不该拿到出站能力）
            commands::upload_image,
            // M7-8 预览里那几张云端图片的临时签名地址。🔴 参数只有 `img.src` 那一串地址：
            // 目的地那四格与密钥的取法与 `upload_image` 完全一致，两个方向都不过 IPC。
            // ⚠️ 它**不出站**（只算一个签名），但交回的那一条是有 15 分钟有效期的读取凭证，
            // 所以前端只把它写进 DOM 属性、绝不进正文也不进剪贴板，见 `src-tauri/src/oss.rs`
            commands::presign_oss_images,
            commands::list_dir,
            commands::create_entry,
            commands::rename_entry,
            commands::trash_entry,
            commands::reveal_entry,
            commands::copy_entry_path,
            commands::close_window,
            // M7-15 的「导出 PDF」出口：正文在主窗口 DOM 里，这里只把系统打印面板叫出来
            print::print_window,
            commands::load_session,
            commands::save_session,
            commands::load_settings,
            commands::save_settings,
            // M7-4 密钥那一格：写、删、只问「配没配」。
            // 🔴 这三条里没有任何一条回得来密钥的值，也⛔不要注册成能被插件桥摸到的
            // 命令——M5 冻结的那份 `vela.*` API 面里没有它们，这是有意的
            secrets::set_oss_secret,
            secrets::delete_oss_secret,
            secrets::oss_secret_status,
            // M8-2 微信读书那把 key：与上面三条同形（写 / 删 / 只问配没配）。
            // 🔴 同样没有任何一条回得来值；也⛔ 不要把 `weread::gateway` 注册成命令——
            // 那等于把「拿用户的 key 打任意 api_name」交给 webview，理由在 `weread.rs` 文件头
            weread::set_weread_key,
            weread::delete_weread_key,
            weread::weread_key_status,
            // M8-5 GitHub token：与上面六条逐字同形（写 / 删 / 只问配没配）。
            // 🔴 同样没有任何一条回得来值——token 只从钥匙串进 Rust 的 Authorization 头
            github::set_github_token,
            github::delete_github_token,
            github::github_token_status,
            // M8-3 全量同步：立刻返回 taskId，进度与终止走 vela://weread-*。
            // 🔴 参数只有一个 `dir`，它只用来核对「打开的就是配置的那个目录」；
            // 真正写盘的位置来自用户全局配置里的 wereadLocalDir，前端改不了
            weread::weread_sync_dir,
            // M8-8 目录级 GitHub 同步：同样立刻返回 taskId，进度与终止走 vela://github-*。
            // 🔴 参数只有 `dir`（只用来核对打开的就是配置的那个目录）；仓库地址与 token
            // 都只从用户全局配置与钥匙串读。六条 REST 只在这一条命令的实现里出现，
            // ⛔ 不注册成命令（理由见 `github.rs` 文件头）
            github::github_sync_dir,
            commands::load_keybindings,
            commands::save_keybindings,
            commands::start_search,
            commands::start_replace,
            commands::cancel_task,
            commands::index_project,
            commands::query_project,
            commands::git_heads,
            watcher::set_watched,
            // 访达「打开方式」攒下的路径：前端挂好监听后取一次，之后改走 vela://open-paths
            open_paths::take_opened_paths,
            shard::open_large,
            shard::read_lines,
            shard::close_large
        ])
        // 菜单项点击事件：全部转发给前端，由前端的命令系统统一处理。
        .on_menu_event(|app, event| {
            let id = event.id().0.clone();
            // 把菜单 ID 作为事件名发给所有窗口，前端监听后走对应的命令
            for (_, window) in app.webview_windows() {
                let _ = window.emit("menu-event", &id);
            }
        })
        // 未保存改动的关闭拦截（PLAN.md M1-D-4）。
        //
        // 两个入口都要拦，只拦第一个在 macOS 上等于没拦：
        // - `CloseRequested`：点窗口红绿灯的关闭键、或前端调 `window.close()`
        // - `ExitRequested`：Cmd+Q 与菜单栏的「退出 Vela」——这两条压根不经过窗口
        //
        // 一律 prevent + 发事件，把决定权整个交给前端（`src/doc/workspace.ts` 的
        // `requestWindowClose`）。前端答「可以关」之后调 `close_window` 真的拆窗口。
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.emit(REQUEST_CLOSE, ());
            }
        })
        .build(tauri::generate_context!())
        .expect("error while running Vela")
        .run(|app, event| match event {
            // 访达「打开方式」送来的文件。这一条比 webview 早到（冷启动时就是比它早），
            // 所以只往队列里塞，由前端挂好监听后来取——见 `open_paths` 的模块文档。
            // ⚠️ 这个变体只在苹果平台存在，所以整条分支带 cfg；不处理它的表现是
            // 「Vela 起来了，但那个文件没开」，界面上没有任何东西可看
            #[cfg(any(target_os = "macos", target_os = "ios", target_os = "android"))]
            RunEvent::Opened { urls } => {
                let paths = open_paths::file_urls_to_paths(&urls);
                if !paths.is_empty() {
                    open_paths::queue_or_emit(app, paths);
                }
            }
            RunEvent::ExitRequested { code, api, .. } => {
                // `code` 为 None 表示「最后一个窗口没了」，那是我们自己的 destroy()
                // 引发的正常退场，必须放行——否则应用永远退不出去。
                if code.is_none() {
                    return;
                }
                api.prevent_exit();
                let _ = app.emit(REQUEST_CLOSE, ());
            }
            _ => {}
        });
}

#[cfg(test)]
mod tests {
    /// 与 `src/ipc/windowClose.ts` 的 `REQUEST_CLOSE_EVENT`、
    /// `src/ipc/search.ts` 的三个 `SEARCH_*_EVENT`、`src/ipc/replace.ts` 的三个
    /// `REPLACE_*_EVENT`、`src/ipc/watch.ts` 的 `FILE_CHANGED_EVENT` 对照。
    ///
    /// 这是个**契约快照**，和 `crates/vela-core/tests/wire_contract.rs` 同一套路数：
    /// 事件名在 Rust 与 TS 各手写一份，没有代码生成。名字对不上的失败方式很安静——
    /// `REQUEST_CLOSE` 拼错是「窗口永远关不掉」，`SEARCH_DONE` 拼错是
    /// 「搜索进度条转到底也不停」：都不崩、都不报错，只是毫无反应，
    /// 极难联想到是字符串拼错。改任何一边都必须同时改另一边，并让这两边的测试一起过。
    #[test]
    fn request_close_event_matches_frontend() {
        assert_eq!(super::REQUEST_CLOSE, "vela://request-close");
    }

    #[test]
    fn search_events_match_frontend() {
        assert_eq!(super::SEARCH_BATCH, "vela://search-batch");
        assert_eq!(super::SEARCH_DONE, "vela://search-done");
        assert_eq!(super::SEARCH_FAILED, "vela://search-failed");
    }

    /// ⚠️ `FILE_CHANGED` 拼错的失败方式与 `SEARCH_DONE` 那一档一样安静，
    /// 但更难联想到是字符串的问题：外部改了文件、Vela 一声不吭，
    /// 用户下一次 ⌘S 就把别人的改动盖掉了。而「Vela 没提醒我」这件事
    /// 从来不会被报成 bug，只会被记成「这编辑器不太行」
    #[test]
    fn file_changed_event_matches_frontend() {
        assert_eq!(super::FILE_CHANGED, "vela://file-changed");
    }

    /// ⚠️ 这一条的分量比上面那条重：`REPLACE_DONE` 拼错的后果不是「界面没反应」，
    /// 而是「界面永远停在正在替换，而磁盘上的两万个文件已经改完了」。
    /// 用户手上是一个改完了却不知道改完了的仓库，很可能再按一次替换
    #[test]
    fn replace_events_match_frontend() {
        assert_eq!(super::REPLACE_PROGRESS, "vela://replace-progress");
        assert_eq!(super::REPLACE_DONE, "vela://replace-done");
        assert_eq!(super::REPLACE_FAILED, "vela://replace-failed");
    }

    /// M8-3 的三个事件。⚠️ 前端那一份镜像（`src/ipc/weread.ts`）要到 M8-6
    /// 接侧栏图标时才落地；在那之前这条快照先钉住 Rust 这一侧的名字，
    /// 免得将来两边各写各的、拼错的失败方式又是安静的。
    #[test]
    fn weread_events_match_frontend() {
        assert_eq!(super::WEREAD_PROGRESS, "vela://weread-progress");
        assert_eq!(super::WEREAD_DONE, "vela://weread-done");
        assert_eq!(super::WEREAD_FAILED, "vela://weread-failed");
    }

    #[test]
    fn github_events_match_frontend() {
        assert_eq!(super::GITHUB_PROGRESS, "vela://github-progress");
        assert_eq!(super::GITHUB_DONE, "vela://github-done");
        assert_eq!(super::GITHUB_FAILED, "vela://github-failed");
    }

    /// 与 `src/ipc/openPaths.ts` 的 `OPEN_PATHS_EVENT` 对照。
    /// ⚠️ 这条与 `FILE_CHANGED` 那一档同一个失败方式，但发生在**应用刚启动**时：
    /// 双开一个文件却什么都不发生，用户只会以为「这个软件不支持我这么打开」
    #[test]
    fn open_paths_event_matches_frontend() {
        assert_eq!(super::open_paths::OPEN_PATHS_EVENT, "vela://open-paths");
    }
}
