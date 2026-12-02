# 毛玻璃 Frosted Glass

> 依据 Apple HIG《Materials》（经 [dickwu/apple-design-skill](https://github.com/dickwu/apple-design-skill) 整理）。完整跨端实现见 `docs/materials.md`。

- **材质只在内容层**：毛玻璃 = Apple「标准材质」，用于卡片、分组底、图片上的信息条（`.frost`，厚度 `.is-ultrathin` / `.is-thin` / 默认 regular / `.is-thick`）。本风格里 `.card` `.panel` `.quick-ic` `.chip` `.search` 已自动带材质，直接用组件词汇即可。
- **按语义选厚度，不按颜色选**：大段文字、提醒、列表用 `.is-thick` 或 regular；只放一个数字/图标的小卡可用 `.is-thin`；`.is-ultrathin` 只做色卡/装饰，不放正文。
- **材质上的文字用活力色层级**：`.vib-1`（主）、`.vib-2`（次）、`.vib-3`（三级）、`.vib-sep`（分割线）；不要在 thin / ultrathin 上用更浅的第四级。
- **背景必须丰富**：`.screen` 自带晨雾天空渐层；需要暮色深色版时在页面里放一个 `<span class="fr-dusk" hidden></span>`，卡片改用 `.frost.is-dark`。
- **招牌元素**：巨号细体温度 `.fr-temp`、逐小时条 `.fr-hours`（当前格 `.is-now`）、温度区间条 `.fr-range`、AQI 环 `.fr-gauge-wrap`。
- **平台**：在片段顶部写 `<!-- platform: ios | android | web -->`。Android 自动加厚、降模糊、换 Roboto 和打孔屏状态栏；Web 无系统栏，浏览器「减少透明度 / 增强对比度」自动生效。
- **适用场景**：天气、空气质量、健康数据、智能家居仪表、旅行目的地卡片。
