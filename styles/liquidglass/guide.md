# 液态玻璃 Liquid Glass

> 依据 Apple HIG《Materials》《Color › Liquid Glass color》（经 [dickwu/apple-design-skill](https://github.com/dickwu/apple-design-skill) 整理）。完整跨端实现见 `docs/materials.md`。

- **两层模型**：内容层（封面、列表、正文、背景）**永远不用玻璃**，保持不透明、色彩浓郁；功能层（悬浮底栏、迷你播放岛、工具按钮、菜单、sheet）才用 `.glass`。卡片、列表行、内容容器上出现玻璃 = 缺陷。
- **克制**：一屏自定义玻璃 ≤ 3 处；不要玻璃叠玻璃——多个按钮放进同一个 `.glass.glass-group` 里（等同 SwiftUI `GlassEffectContainer`）。
- **选变体**：默认 regular（`.glass`）用于底栏、菜单等任何带文字的控件；`.is-clear` 只用于叠在封面/照片/视频上的控件，底图偏亮时再加 `.is-dim`（35% 压暗，Apple 唯一给出的数值）。
- **颜色预算**：玻璃本身无颜色，标签保持单色；主操作要强调时给**背景**上色（`.glass.is-tinted` 或 `.btn-primary`），一屏 ≤ 1–2 个。品牌色放进内容层（封面），让玻璃去「折射」它，而不是涂在控件上。
- **骨架**：一级页 `<nav class="tabbar is-floating glass">` + 可选 `<div class="glass-accessory glass">`（迷你播放器）；底部加 `<div class="scroll-edge is-bottom">` 做滚动边缘渐隐，**不要**在栏下垫纯色或半透明色块。顶栏用 `.appbar.glass-bar` + `.glass.glass-group`。
- **命中区**：`.glass-btn` 固定 44×44（HIG 移动端默认值），不要缩小。
- **平台**：`<!-- platform: android -->` 时悬浮胶囊底栏自动还原为 Material 3 全宽 NavigationBar（带选中指示器），玻璃降级为高不透明轻模糊——Android 本身的设计语言不用玻璃；`<!-- platform: web -->` 用 `backdrop-filter` 渲染并自动响应「减少透明度 / 增强对比度 / 减弱动态」。
- **适用场景**：音乐、播客、视频、相册、地图、相机等「内容即主角」的媒体类 App。
