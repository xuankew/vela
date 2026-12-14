use tauri::{
    menu::{AboutMetadata, Menu, MenuItem, PredefinedMenuItem, Submenu},
    AppHandle, Runtime,
};

/// 构建应用的主菜单栏。
///
/// 分类遵循标准桌面编辑器惯例：File / Edit / View / Window / Help，
/// 把原本挤在工具栏上的所有操作收进菜单，保持主界面简洁。
pub fn build_menu<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<Menu<R>> {
    // ── File ───────────────────────────────────────────────
    let file_menu = Submenu::with_items(
        app,
        "文件",
        true,
        &[
            &MenuItem::with_id(app, "file.new", "新建文档", true, Some("CmdOrCtrl+N"))?,
            &MenuItem::with_id(app, "file.open", "打开文件...", true, Some("CmdOrCtrl+O"))?,
            &MenuItem::with_id(app, "file.open_folder", "打开文件夹...", true, Option::<&str>::None)?,
            &MenuItem::with_id(app, "file.recent", "最近项目", true, Option::<&str>::None)?,
            &PredefinedMenuItem::separator(app)?,
            &MenuItem::with_id(app, "file.save", "保存", true, Some("CmdOrCtrl+S"))?,
            &MenuItem::with_id(app, "file.save_as", "另存为...", true, Some("CmdOrCtrl+Shift+S"))?,
            // M7-15：macOS 上打开系统打印面板，里面选「存储为 PDF」。键与注册表里
            // `file.exportPdf` 的 `Mod+Alt+E` 是同一个——原生 accelerator 会先吃掉按键，
            // 只改一边的话菜单点了没反应，或者同一个键触发两次
            &MenuItem::with_id(app, "file.export_pdf", "导出 PDF...", true, Some("CmdOrCtrl+Alt+E"))?,
            &PredefinedMenuItem::separator(app)?,
            &MenuItem::with_id(app, "file.close_folder", "关闭文件夹", true, Option::<&str>::None)?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::quit(app, Some("退出 Vela"))?,
        ],
    )?;

    // ─ Edit ────────────────────────────────────────────────
    let edit_menu = Submenu::with_items(
        app,
        "编辑",
        true,
        &[
            // 🔴 撤销/重做不用 `PredefinedMenuItem`：那两条走 macOS responder chain 的
            // `undo:`，落到 WKWebView 自己的原生文本撤销栈，与 CM6 的 history 是**两套**
            // （粒度也不同：原生按词退，CM6 按一次输入事务退）。改成自定义项转发到前端，
            // 与 ⌘Z 共用 CM6 那一份历史。⛔ 不带 accelerator：原生 accelerator 会在按键
            // 到达 webview 前吃掉它（同 `file.export_pdf` 那条注释），不带键 ⌘Z 才能照旧
            // 落进 CM6（编辑区聚焦时）或输入框自己的原生撤销（对话框聚焦时）
            &MenuItem::with_id(app, "edit.undo", "撤销", true, Option::<&str>::None)?,
            &MenuItem::with_id(app, "edit.redo", "重做", true, Option::<&str>::None)?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::cut(app, None)?,
            &PredefinedMenuItem::copy(app, None)?,
            &PredefinedMenuItem::paste(app, None)?,
            &PredefinedMenuItem::separator(app)?,
            &MenuItem::with_id(app, "edit.find", "在文档中查找...", true, Some("CmdOrCtrl+F"))?,
            &MenuItem::with_id(app, "edit.find_in_files", "在文件中查找...", true, Some("CmdOrCtrl+Shift+F"))?,
            &MenuItem::with_id(app, "edit.replace_in_files", "在文件中替换...", true, Some("CmdOrCtrl+Shift+H"))?,
            &PredefinedMenuItem::separator(app)?,
            &MenuItem::with_id(app, "edit.format_json", "格式化 JSON", true, Some("CmdOrCtrl+Shift+J"))?,
            &MenuItem::with_id(app, "edit.minify_json", "压缩 JSON", true, Some("CmdOrCtrl+Alt+J"))?,
            &MenuItem::with_id(app, "edit.align_table", "对齐表格", true, Some("CmdOrCtrl+Shift+A"))?,
            &MenuItem::with_id(app, "edit.word_count", "字数统计", true, Some("CmdOrCtrl+Shift+C"))?,
        ],
    )?;

    // ── View ────────────────────────────────────────────────
    let view_menu = Submenu::with_items(
        app,
        "视图",
        true,
        &[
            &MenuItem::with_id(app, "view.toggle_sidebar", "切换侧边栏", true, Some("CmdOrCtrl+B"))?,
            &MenuItem::with_id(app, "view.toggle_preview", "切换预览", true, Some("CmdOrCtrl+Shift+V"))?,
            &MenuItem::with_id(app, "view.toggle_outline", "切换大纲", true, Some("CmdOrCtrl+Shift+M"))?,
            &MenuItem::with_id(app, "view.toggle_json_preview", "切换 JSON 预览", true, Some("CmdOrCtrl+Alt+V"))?,
            &PredefinedMenuItem::separator(app)?,
            &MenuItem::with_id(app, "view.zoom_in", "放大", true, Some("CmdOrCtrl+="))?,
            &MenuItem::with_id(app, "view.zoom_out", "缩小", true, Some("CmdOrCtrl+-"))?,
            &MenuItem::with_id(app, "view.reset_zoom", "重置缩放", true, Some("CmdOrCtrl+0"))?,
            &PredefinedMenuItem::separator(app)?,
            &MenuItem::with_id(app, "view.toggle_line_wrap", "切换换行", true, Some("Alt+Z"))?,
            &MenuItem::with_id(app, "view.toggle_minimap", "缩略图", true, Option::<&str>::None)?,
            &MenuItem::with_id(app, "view.command_palette", "命令面板...", true, Some("CmdOrCtrl+Shift+P"))?,
            &PredefinedMenuItem::separator(app)?,
            &MenuItem::with_id(app, "view.toggle_md_toolbar", "Markdown 工具栏", true, Option::<&str>::None)?,
            &MenuItem::with_id(app, "view.settings", "设置...", true, Some("CmdOrCtrl+,"))?,
        ],
    )?;

    // ── Window ──────────────────────────────────────────────
    let window_menu = Submenu::with_items(
        app,
        "窗口",
        true,
        &[
            &MenuItem::with_id(app, "window.split_right", "右分屏", true, Some("CmdOrCtrl+\\"))?,
            &MenuItem::with_id(app, "window.split_down", "下分屏", true, Some("CmdOrCtrl+Shift+\\"))?,
            &MenuItem::with_id(app, "window.merge_panes", "合并分屏", true, Option::<&str>::None)?,
            &PredefinedMenuItem::separator(app)?,
            // 🔴 这两条的键 M5-3 起让给了「返回/前进」（`goto.back` / `goto.forward`，
            // 注册表里绑 `Mod+Alt+←→`），切焦点挪到 `Mod+Alt+Shift+←→`。
            // 两边必须同时改：原生 accelerator 在事件到达 webview 之前就被系统吃掉一次，
            // 只改一边的话同一个键会既切分屏又跳历史
            &MenuItem::with_id(app, "window.focus_next", "聚焦下一个分屏", true, Some("CmdOrCtrl+Alt+Shift+Right"))?,
            &MenuItem::with_id(app, "window.focus_prev", "聚焦上一个分屏", true, Some("CmdOrCtrl+Alt+Shift+Left"))?,
            &MenuItem::with_id(app, "window.close_pane", "关闭分屏", true, Option::<&str>::None)?,
        ],
    )?;

    // ── Help ────────────────────────────────────────────────
    let help_menu = Submenu::with_items(
        app,
        "帮助",
        true,
        // 用系统自带的「关于」面板（名称、版本、图标都取自应用配置），不往前端转发：
        // 前端没有对应对话框，自绘一个也会吃掉首屏预算
        &[&PredefinedMenuItem::about(
            app,
            Some("关于 Vela"),
            Some(AboutMetadata {
                name: Some("Vela".to_owned()),
                version: Some(app.package_info().version.to_string()),
                comments: Some("Vela - lightweight editor for developers".to_owned()),
                ..Default::default()
            }),
        )?],
    )?;

    Menu::with_items(app, &[&file_menu, &edit_menu, &view_menu, &window_menu, &help_menu])
}
