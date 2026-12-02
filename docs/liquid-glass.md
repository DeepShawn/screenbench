# 液态玻璃 Liquid Glass（独立模块）

> 模块文件：`styles/_liquid-glass.css`（渲染时紧跟 `_base.css` 加载，所有风格可用）· 运行时：`src/render.js` 注入的 SVG 折射滤镜与指针高光脚本 · 示例风格：`liquidglass`。
> 规则来源：Apple HIG《Materials › Liquid Glass》《Color › Liquid Glass color》《Layout》，由 [dickwu/apple-design-skill](https://github.com/dickwu/apple-design-skill)（MIT）整理为 `references/hig/liquid-glass.md`。毛玻璃（标准材质）见 `docs/materials.md`。

## 一、规则（先看这个）

1. **只在功能层**：悬浮底栏、工具栏、浮动按钮、迷你播放岛、菜单、sheet。卡片、列表行、内容容器、页面背景上出现玻璃 = 缺陷。
2. **克制**：一屏自定义玻璃 ≤ 3 处；相邻按钮放进同一块 `.glass.glass-group`，不要玻璃叠玻璃。
3. **选变体**：带文字或背景杂 → regular（`.glass`）；只叠在照片/视频上 → `.is-clear`，亮底加 `.is-dim`（35% 压暗，Apple 唯一给出的数值）。
4. **颜色预算**：玻璃无固有颜色，标签保持单色；主操作给**背景**上色（`.is-tinted`），一屏 ≤ 1–2 个；品牌色放进内容层让玻璃去折射。
5. **滚动边缘**：栏下不垫纯色/半透明色块，用 `.scroll-edge` 做渐隐模糊。
6. **命中区**：`.glass-btn` 固定 44×44pt（Android 对应 48dp）。
7. **无障碍**：减少透明度 → 不透明；增强对比度 → 实底 + 描边；减弱动态 → 去掉形变与高光跟随。模块已内置，不要覆盖。

## 二、组件

| 用途 | 写法 |
|---|---|
| 悬浮胶囊底栏 | `<nav class="tabbar is-floating glass is-refract">…4–5 个 .tab…</nav>` |
| 底栏上方的迷你播放器/操作岛 | `<div class="glass-accessory glass">…</div>` |
| 单个玻璃按钮 | `<button class="glass glass-btn" aria-label="更多"><i data-icon="more"></i></button>` |
| 按钮组（共享一块玻璃） | `<div class="glass glass-group"><button class="glass-btn">…</button><button class="glass-btn">…</button></div>` |
| 带文字的胶囊 | `<button class="glass glass-pill">…</button>` |
| 玻璃顶栏 | `<header class="appbar glass-bar">…放 .glass-group…</header>` + `<div class="scroll-edge"></div>` |
| 菜单 / 面板 | `<div class="glass glass-menu">…</div>` · `<div class="sheet glass">…</div>` |
| 底部滚动边缘 | `<div class="scroll-edge is-bottom" style="--edge-h:150px"></div>` |

修饰：`.is-clear` · `.is-dim` · `.is-tinted` · `.is-dark` · `.is-rect`（圆角跟随 `--radius`）· `.is-refract`（边缘折射，只给最重要的 1–2 处）。

## 三、「液态」质感是怎么做的

| 效果 | 实现 | 浏览器 |
|---|---|---|
| 模糊 + 提亮 + 饱和 | `backdrop-filter: blur(26px) saturate(1.45) brightness(1.04)` | 全部现代浏览器 |
| 镜面边缘 | 多层 `inset` 阴影：顶部高光、底部反光、1px 极细边、内发光 | 全部 |
| 按压形变 | `:active` 时 `scale(1.06,.94)` + 弹簧曲线，高光增强 | 全部（减弱动态时关闭） |
| 指针高光 | 脚本写 `--lg-x/--lg-y`，背景首层 `radial-gradient` 跟随 | 全部（减弱动态时关闭） |
| 边缘折射 | `backdrop-filter: url(#sb-lg-refract) blur(6px) …`，滤镜为 `feTurbulence` + `feDisplacementMap` | 仅 Chromium；脚本检测后给 `<html>` 加 `.lg-can-refract`，Safari / Firefox 自动退回普通模糊 |


可调变量（写在项目 `design/tokens.css` 即可全局生效）：`--glass-blur` `--glass-a` `--glass-sat` `--glass-clear-blur` `--glass-clear-a` `--glass-dim` `--glass-shadow` `--glass-tint` `--glass-tint-ink` `--glass-spec` `--glass-refract-blur`。

## 四、平台

片段顶部写 `<!-- platform: ios | android | web -->`（默认 ios）：

- **iOS**：全部效果开启。
- **Android**：模糊 16px、不透明度 84%、关闭指针高光，阴影换成 Material 高程；`.tabbar.is-floating` 自动还原为全宽 Material 3 NavigationBar（64×32 选中指示器）；`.is-tinted` 圆角 16dp；`.scroll-edge` 隐藏。
- **Web**：悬浮底栏居中且最大 420px，其余同 iOS；`prefers-reduced-transparency / prefers-contrast / prefers-reduced-motion` 自动生效。

## 五、落地到原生

**SwiftUI（iOS 26+ / macOS 26+）** —— 系统 `TabView`、`.toolbar`、`.sheet` 自动是液态玻璃，自定义控件才需要：
```swift
GlassEffectContainer {                                       // = .glass-group
  HStack { Button("收藏", systemImage: "heart") {}; Button("更多", systemImage: "ellipsis") {} }
    .glassEffect(.regular.interactive(), in: .capsule)       // .clear → .is-clear；.tint(.pink) → .is-tinted
}
Button("播放") {}.buttonStyle(.glassProminent)                // 一屏 ≤ 1–2 个
@Environment(\.accessibilityReduceTransparency) var reduceTransparency
```
UIKit：`UIVisualEffectView(effect: UIGlassEffect())` / `UIGlassContainerEffect` / `UIButton.Configuration.glass()`；AppKit：`NSGlassEffectView` / `NSGlassEffectContainerView`。

**Jetpack Compose** —— 默认用 Material 3 `NavigationBar`；确需玻璃时（API 31+）：
```kotlin
// Haze: Modifier.hazeSource(hazeState) 放在内容上，Modifier.hazeEffect(hazeState, HazeMaterials.thin()) 放在栏上
Surface(color = MaterialTheme.colorScheme.surfaceContainer.copy(alpha = .84f), tonalElevation = 3.dp, shape = CircleShape) { … }
```
API 30 及以下没有实时背景模糊，直接用 84–92% 不透明的 `surfaceContainer`。

**Web / Electron / Tauri** —— 直接复用 `styles/_liquid-glass.css` 的 `.glass` 规则；桌面壳优先用系统材质（Electron `vibrancy` / `backgroundMaterial`，Tauri `window-vibrancy`）。`prefers-reduced-transparency` 仅 Chromium 支持，Tauri 在 macOS/Linux 需原生读取后传给页面。

**Flutter / React Native** —— Flutter：`ClipRRect` + `BackdropFilter(ImageFilter.blur(sigmaX: 26, sigmaY: 26))` + 半透明 `DecoratedBox` + 1px 浅色描边；React Native：iOS 用 `expo-blur` 的 `BlurView`，Android 换不透明栏。

## 六、自查清单
- [ ] 玻璃只在功能层，且 ≤ 3 处，没有玻璃叠玻璃
- [ ] 文字多的玻璃用 regular；clear 只在媒体上，亮底有 `.is-dim`
- [ ] 着色主操作 ≤ 1–2 个，栏内标签单色
- [ ] 栏下没有垫色块，用了 `.scroll-edge`
- [ ] 玻璃按钮 ≥ 44×44
- [ ] Android 屏没有强行做 iOS 胶囊玻璃（模块会自动降级，不要用内联样式覆盖）
