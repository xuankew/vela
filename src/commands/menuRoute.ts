import type { AppContext } from './registry'

/**
 * 菜单事件路由：把 Rust 侧转发的菜单 ID 映射到前端的命令执行。
 *
 * 所有菜单项的快捷键已经在 builtins.ts 里注册过了，这里只是把菜单点击
 * 翻译成对应的命令调用，保持单一入口。
 */
export interface MenuActions {
  newTab: () => void
  openViaDialog: () => void
  openFolder: () => void
  openRecentProject: () => void
  closeFolder: () => void
  save: (ctx: AppContext) => void
  saveAs: (ctx: AppContext) => void
  /** M7-15：菜单里那条「导出 PDF…」。动作与快捷键同一条命令（`registry.execute`） */
  exportPdf: () => void
  findInEditor: (ctx: AppContext) => void
  findInFiles: () => void
  replaceInFiles: () => void
  /** 菜单「编辑 › 撤销/重做」。与 ⌘Z 同源走 CM6 历史；对话框输入框聚焦时退回原生撤销 */
  undo: () => void
  redo: () => void
  formatJson: (ctx: AppContext) => void
  minifyJson: (ctx: AppContext) => void
  alignTable: () => void
  wordCount: () => void
  toggleSidebar: () => void
  togglePreview: () => void
  toggleOutline: () => void
  toggleJsonPreview: () => void
  zoomIn: () => void
  zoomOut: () => void
  resetZoom: () => void
  toggleLineWrap: () => void
  toggleMinimap: () => void
  openCommandPalette: () => void
  showSettings: () => void
  toggleMdToolbar: () => void
  splitRight: () => void
  splitDown: () => void
  mergePanes: () => void
  focusNextPane: () => void
  focusPrevPane: () => void
  closePane: () => void
}

type MenuRoute = (actions: MenuActions, ctx: AppContext) => void

/** 菜单 ID（`src-tauri/src/menu.rs` 里的 `with_id`）→ 动作。不认识的 ID 静默忽略 */
const MENU_ROUTES: Readonly<Record<string, MenuRoute>> = {
  'file.new': (a) => a.newTab(),
  'file.open': (a) => a.openViaDialog(),
  'file.open_folder': (a) => a.openFolder(),
  'file.recent': (a) => a.openRecentProject(),
  'file.save': (a, ctx) => a.save(ctx),
  'file.save_as': (a, ctx) => a.saveAs(ctx),
  'file.export_pdf': (a) => a.exportPdf(),
  'file.close_folder': (a) => a.closeFolder(),
  'edit.find': (a, ctx) => a.findInEditor(ctx),
  'edit.find_in_files': (a) => a.findInFiles(),
  'edit.replace_in_files': (a) => a.replaceInFiles(),
  'edit.undo': (a) => a.undo(),
  'edit.redo': (a) => a.redo(),
  'edit.format_json': (a, ctx) => a.formatJson(ctx),
  'edit.minify_json': (a, ctx) => a.minifyJson(ctx),
  'edit.align_table': (a) => a.alignTable(),
  'edit.word_count': (a) => a.wordCount(),
  'view.toggle_sidebar': (a) => a.toggleSidebar(),
  'view.toggle_preview': (a) => a.togglePreview(),
  'view.toggle_outline': (a) => a.toggleOutline(),
  'view.toggle_json_preview': (a) => a.toggleJsonPreview(),
  'view.zoom_in': (a) => a.zoomIn(),
  'view.zoom_out': (a) => a.zoomOut(),
  'view.reset_zoom': (a) => a.resetZoom(),
  'view.toggle_line_wrap': (a) => a.toggleLineWrap(),
  'view.toggle_minimap': (a) => a.toggleMinimap(),
  'view.command_palette': (a) => a.openCommandPalette(),
  'view.toggle_md_toolbar': (a) => a.toggleMdToolbar(),
  'view.settings': (a) => a.showSettings(),
  'window.split_right': (a) => a.splitRight(),
  'window.split_down': (a) => a.splitDown(),
  'window.merge_panes': (a) => a.mergePanes(),
  'window.focus_next': (a) => a.focusNextPane(),
  'window.focus_prev': (a) => a.focusPrevPane(),
  'window.close_pane': (a) => a.closePane(),
}

export function routeMenuEvent(id: string, actions: MenuActions, ctx: AppContext): void {
  MENU_ROUTES[id]?.(actions, ctx)
}
