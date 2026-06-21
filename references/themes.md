# 背景设计（meta.background）——每篇专属，需用户审核

需求：**每篇文章都要有不同的背景风格，由视觉设计专家（你，Claude）设计，用户审核通过才定**。所以不要每篇都套同一个预置，而是为每篇文章在 `meta.background` 定制一套专属背景，再走「背景审核网关」让用户看 `bg-sample.mp4` 拍板。

## meta.background 字段
```jsonc
"background": {
  "name": "深夜暖灯",                 // 给这套设计起个名(会显示在日志)
  "type": "radial",                  // radial(径向) | linear(线性)
  "angle": 135,                      // linear 时的角度
  "colors": ["#241c2e","#14101a","#0a0810"],  // 渐变色(2-4个)，决定整体氛围
  "fg": "#f5ead6",                   // 文字主色
  "accent": "#ffb454",               // 强调色(强调词/装饰)
  "accent2": "#ff7a59",              // 次强调(渐变末端/装饰)
  "font": "heavy",                   // heavy(粗黑) | serif(宋体) | round | 或完整 CSS 字体栈
  "ambient": ["glow","dust","bokeh"],// 氛围层(下方可选)
  "ambientOpacity": 0.5,             // 氛围强度(压淡，别抢文字)
  "drift": true,                     // 背景缓慢流动(渐变位置/装饰漂移)
  "shapes": "orbs"                   // 装饰形状(下方可选)
}
```
封面也会自动用同一套 background，保证片子与封面风格一致。

## 可选氛围 ambient（叠加层，压淡，挑 1–3 个）
光效：`glow`(径向辉光) ｜ `godrays`(光束) ｜ `colorsweep`(流光) ｜ `aurora`(极光帘幕) ｜ `scanlines`(CRT扫描线)
粒子：`dust`(微尘) ｜ `bokeh`(柔焦光斑) ｜ `fireflies`(萤火) ｜ `stars`(星空闪烁) ｜ `snow`(雪) ｜ `rain`(雨) ｜ `embers`(火星) ｜ `petals`(花瓣) ｜ `sparkle`(闪点)
质感：`grain`(胶片颗粒)

## 可选装饰 shapes（缓动几何，衬托，挑 1）
`none` ｜ `orbs`(漂浮光球) ｜ `blobs`(大色块呼吸) ｜ `rings`(同心圆) ｜ `grid`(流动网格) ｜ `horizon`(合成波地平线网格+落日) ｜ `beams`(放射光束/Art Deco)

## 怎么"设计"一套（按文章定制）
1. 读文章定情绪基调 → 选主色系（暖/冷/对比）。
2. `colors` 给 2–4 个同色系深色做渐变；`fg` 高对比可读；`accent`/`accent2` 取互补或邻近暖色点睛。
3. `font`：文气/古意用 serif，其余 heavy。
4. `ambient` + `shapes` 呼应主题（夜→glow/bokeh；自然→fireflies/orbs；科技→godrays/grid/rings；复古→grain）。
5. 跑背景网关出 `bg-sample.mp4` 给用户看 → 不满意就改这套参数重出，直到用户点头。

## 预置主题库（32 套，兜底/起点，参考国际设计与名作；建议复制一份改成专属 `meta.background`）
定义见 `remotion/src/theme.ts` 的 `PRESETS`。设 `meta.theme` 即用；想专属就复制其字段到 `meta.background` 再改。

- **基础**：`warm`(暖夜) ｜ `ink`(水墨文气) ｜ `candy`(活泼) ｜ `ocean`(清冷) ｜ `forest`(自然) ｜ `mono`(极简)
- **影视**：`noir`(黑色电影) ｜ `cyberpunk`(银翼杀手) ｜ `tron`(创战纪) ｜ `matrix`(黑客帝国) ｜ `dune`(沙丘)
- **复古未来**：`synthwave`(合成波 Outrun) ｜ `vaporwave`(蒸汽波) ｜ `miami`(迈阿密风云) ｜ `film`(复古胶片)
- **天文**：`aurora`(极光) ｜ `cosmos`(星河) ｜ `nebula`(星云) ｜ `starrynight`(梵高·星夜)
- **艺术**：`klein`(克莱因蓝) ｜ `rothko`(罗斯科色域) ｜ `gold`(Art Deco 鎏金) ｜ `swiss`(瑞士国际主义)
- **东方**：`shanshui`(青绿山水) ｜ `ukiyoe`(浮世绘·神奈川) ｜ `crimson`(故宫红) ｜ `wabi`(侘寂)
- **自然四季**：`sakura`(樱) ｜ `autumn`(秋日) ｜ `winter`(寒霜) ｜ `mint`(薄荷/Tiffany) ｜ `emerald`(祖母绿)
