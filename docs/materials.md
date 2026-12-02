# 材质：毛玻璃 & 液态玻璃（Apple / Android / Web）

> 液态玻璃已拆为独立模块 `styles/_liquid-glass.css`，完整用法、折射/高光实现与原生对照见 [`docs/liquid-glass.md`](./liquid-glass.md)。

> 规则来源：Apple HIG《Materials》《Color › Liquid Glass color》《Layout》《Accessibility》，由 [dickwu/apple-design-skill](https://github.com/dickwu/apple-design-skill)（MIT）整理为 `references/hig/liquid-glass.md`、`materials.md`、`cross-platform.md`、`code-audit.md`。下方除「35% 压暗层」外的数值都是工程起点，不是 Apple 规格。

## 一、两种材质，两个图层

| | 毛玻璃（标准材质） | 液态玻璃（Liquid Glass） |
|---|---|---|
| 所在图层 | **内容层**：卡片、分组底、图片上的信息条 | **功能层**：底栏、工具栏、侧栏、悬浮按钮、菜单、sheet |
| ScreenBench class | `.frost` + `.is-ultrathin / .is-thin / (regular) / .is-thick` | `.glass` + `.is-clear` / `.is-dim` / `.is-tinted` / `.is-rect` |
| 选择依据 | 语义与文字量：越厚对比越高，越薄越保留背景语境 | regular 用于一切带文字的控件；clear 只叠在照片/视频上 |
| 数量 | 不限，但要有足够丰富的背景 | 一屏 ≤ 3 处，禁止玻璃叠玻璃（多个按钮放进同一个 `.glass-group`） |
| 文字 | 活力色层级 `.vib-1/2/3`、`.vib-sep`；thin/ultrathin 上不用第四级 | 单色标签，随底色自动深/浅；颜色只给主操作的**背景** |

**ScreenBench 组件**：`.glass-btn`（44×44）· `.glass-group`（按钮组共享一块玻璃）· `.glass-pill` · `.tabbar.is-floating.glass`（悬浮胶囊底栏）· `.glass-accessory.glass`（底栏上方的迷你播放器/操作岛）· `.appbar.glass-bar`（玻璃顶栏）· `.scroll-edge` / `.scroll-edge.is-bottom`（滚动边缘渐隐）· `.glass-menu` · `.sheet.glass` · 深色内容上加 `.is-dark`。

## 二、平台开关

屏幕片段顶部写一行（默认 `ios`），工作台会换对应的状态栏、手势条与样机外框，材质自动按平台降级：

```html
<!-- platform: ios -->      灵动岛 + Home 指示条；玻璃全开
<!-- platform: android -->  打孔屏状态栏 + 手势条；玻璃→高不透明轻模糊；悬浮底栏→Material 3 NavigationBar
<!-- platform: web -->      无系统栏；backdrop-filter + prefers-* 媒体查询兜底
```

## 三、可复用的视觉参数

| 属性 | 毛玻璃 regular | 液态玻璃 regular | 液态玻璃 clear |
|---|---|---|---|
| 背景模糊 | 22px（ultrathin 8 / thin 14 / thick 30） | 26px（建议区间 20–40） | 10px（8–16） |
| 填充不透明度 | 62%（30 / 46 / 80） | 52–62% 渐变 | 16%（20–40%），亮底加 35% 黑 |
| 饱和度提升 | 1.35× | 1.45×（1.2–1.5） | 1.45× |
| 边缘 | 1px 白 55% 描边 | 顶部高光 + 内发光 + 1px 极细边 + 柔和投影 | 同左 |
| Android 降级 | 不透明度 +16%，饱和度 1.15× | 模糊 16px，不透明度 84%，阴影改为 Material 高程 | 模糊 8px，不透明度 32% |

## 四、各端实现

### Apple（SwiftUI / UIKit / AppKit）
- **优先用系统组件**：`TabView`、`.toolbar`、`NavigationStack`、`.sheet`、`.popover` 在 iOS 26 / macOS 26 起自动获得液态玻璃，不要手搓底栏。
- 液态玻璃（自定义控件）：
  ```swift
  GlassEffectContainer {                         // = .glass-group
    HStack { Button("收藏", systemImage: "heart") {}; Button("更多", systemImage: "ellipsis") {} }
      .padding(.horizontal, 4)
      .glassEffect(.regular.interactive(), in: .capsule)   // .clear 用于封面上；.tint(.pink) 仅主操作
  }
  Button("播放") {}.buttonStyle(.glassProminent)  // = .glass.is-tinted，一屏 ≤ 1–2 个
  ```
  UIKit：`UIVisualEffectView(effect: UIGlassEffect())`、`UIGlassContainerEffect`、`UIButton.Configuration.glass()` / `.prominentGlass()`；AppKit：`NSGlassEffectView`、`NSGlassEffectContainerView`。
- 毛玻璃：`.background(.ultraThinMaterial | .thinMaterial | .regularMaterial | .thickMaterial, in: RoundedRectangle(cornerRadius: 24))`，文字用 `.foregroundStyle(.secondary / .tertiary)` 获得活力色。UIKit：`UIBlurEffect(style: .systemThinMaterial)` + `UIVibrancyEffect(blurEffect:style: .secondaryLabel)`。macOS：`NSVisualEffectView`（`.material`、`.blendingMode = .behindWindow / .withinWindow`）。
- 无障碍：`@Environment(\.accessibilityReduceTransparency)`、`colorSchemeContrast == .increased`、`accessibilityReduceMotion`，自定义玻璃/模糊必须分支处理。
- 审查红线（code-audit）：`glassEffect` 用在列表行/卡片/背景上；无 `GlassEffectContainer` 的嵌套玻璃；`.clear` 叠在纯文字背景上；多个 `.glassProminent`；在栏下垫不透明 `toolbarBackground`；`Info.plist` 里长期保留 `UIDesignRequiresCompatibility = YES`。

### Android（Jetpack Compose / View）
- **默认遵守 Material 3**：底部导航用 `NavigationBar`（选中指示器 64×32dp），顶栏 `TopAppBar`，命中区 48dp。Android 的设计语言不以玻璃为主，HIG 跨端指南也建议在 Android 上用「不透明或轻微半透明」的栏，而不是模仿 iOS。
- 需要毛玻璃时（Android 12 / API 31+）：
  ```kotlin
  // 内容本身模糊（例如背景图）
  Modifier.blur(22.dp)
  // 背景模糊（玻璃效果）：对「玻璃后面那块内容」做 RenderEffect，再叠半透明 surface
  view.setRenderEffect(RenderEffect.createBlurEffect(26f, 26f, Shader.TileMode.CLAMP))
  // 实际项目可用 Haze（dev.chrisbanes.haze）：Modifier.hazeSource(state) / Modifier.hazeEffect(state, HazeMaterials.thin())
  ```
  叠加层：`Surface(color = MaterialTheme.colorScheme.surfaceContainer.copy(alpha = .84f), tonalElevation = 3.dp)`。
- **API 30 及以下没有实时背景模糊** → 直接用 84–92% 不透明的 `surfaceContainer`，不要用截图模糊伪造。
- 无障碍：Android 没有「减少透明度」开关，用 `Settings.Global.TRANSITION_ANIMATION_SCALE == 0` 判断减弱动态，高对比文字（`isHighTextContrastEnabled`）时切到不透明底。
- 跨端框架：Flutter 用 `ClipRRect` + `BackdropFilter(ImageFilter.blur(...))` + 半透明 `DecoratedBox`，读 `MediaQuery.highContrastOf` / `disableAnimationsOf`；React Native 在 iOS 用 `expo-blur` 的 `BlurView`，Android 上换成不透明/轻透明的栏。

### Web（CSS / Electron / Tauri）
```css
.glass{
  background:linear-gradient(180deg,rgba(255,255,255,.62),rgba(255,255,255,.46));
  -webkit-backdrop-filter:blur(26px) saturate(1.45);backdrop-filter:blur(26px) saturate(1.45);
  border-radius:999px;
  box-shadow:inset 0 1px 0 .5px rgba(255,255,255,.55),inset 0 0 0 1px rgba(255,255,255,.16),0 12px 32px -12px rgba(10,14,30,.28);
}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.glass{background:rgba(255,255,255,.92)}}
@media (prefers-reduced-transparency:reduce){.glass{backdrop-filter:none;background:#fff}}
@media (prefers-contrast:more){.glass{background:rgba(255,255,255,.94);box-shadow:inset 0 0 0 1.5px currentColor}}
@media (prefers-reduced-motion:reduce){.glass:active{transform:none}}
```
- `prefers-reduced-transparency` 只有 Chromium 支持：Electron 全平台可用，Tauri 的 WebKit（macOS/Linux）不支持，需要原生读取 `NSWorkspace.accessibilityDisplayShouldReduceTransparency` 再传给页面。
- 桌面壳优先用系统真材质：Electron `vibrancy`（macOS）/ `backgroundMaterial: 'mica' | 'acrylic'`（Windows）；Tauri 用 `window-vibrancy` crate。
- `backdrop-filter` 叠在动画内容上很耗性能：玻璃区域要少且小——这也正是 Apple 的规则。

## 五、自查清单（来自 liquid-glass.md › Review checklist）
1. **图层纪律**：玻璃只出现在悬浮控件和导航上；卡片/列表行/内容容器上的玻璃是缺陷。
2. **克制**：数一数自定义玻璃，超过 3 处或玻璃叠玻璃即不合格。
3. **变体**：文字多/背景杂 → regular；clear 只在媒体上，亮底加约 35% 压暗。
4. **颜色预算**：每屏 ≤ 1–2 个着色主操作；彩色内容上标签保持单色；品牌色进内容层。
5. **无障碍状态**：减少透明度 → 不透明；增强对比度 → 更实的填充与描边；减弱动态 → 去掉形变。
6. **滚动边缘**：内容在靠近栏时渐隐模糊（`.scroll-edge`），栏下不垫纯色/半透明色块。
7. **命中区**：移动端 44×44pt（Android 48dp），最小 28×28；桌面 28×28，最小 20×20。
