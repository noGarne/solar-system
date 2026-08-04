<img width="3360" height="1736" alt="676640ea4584edf6eb0522ac694da87e" src="https://github.com/user-attachments/assets/0eca9589-c38c-420b-a833-e58253c4d9ca" /># 太阳系 · Solar System

一个可交互的太阳系可视化:拖拽旋转、滚轮缩放、点击天体飞抵并跟随。
用 **Three.js + TypeScript**(vanilla,不用 R3F)从零手写,作为 Three.js 能力展示作品。

```bash
pnpm install
pnpm dev        # http://localhost:5173
```

## 交互

| 操作 | 效果 |
| --- | --- |
| 拖拽 / 滚轮 / 右键拖拽 | 旋转 · 缩放 · 平移 |
| 点击天体,或用左侧列表 | 相机缓动飞抵并**持续跟随**该天体公转 |
| `Esc` / 点击空白 / "全景" | 退回全景视角 |
| 底部滑条 | 调时间倍速(暂停 → 10 年/秒,默认 1 天/秒),`⏴` 倒放 |
| 图层开关 | 轨道线 · 标签 · 小行星带 |
| 开始导览 | 自动依次飞抵各天体并显示解说字幕 |

## 实现要点

**真实轨道力学。** 每颗行星持有 J2000 历元的真实轨道六根数 `(a, e, i, Ω, ω, M₀)`。
每帧由平近点角迭代求解开普勒方程 `M = E − e·sinE`(Newton-Raphson,≤8 次收敛到 1e-6),
得偏近点角 → 真近点角 → 近焦点坐标 → 经 `(Ω, i, ω)` 三次旋转变换到黄道面。
所以轨道是**真椭圆**、近日点更快(开普勒第二定律),行星间相对速度也自动满足第三定律 ——
把时间调到"1 年/秒"能直接看出水星绕好几圈而海王星几乎没动。

**艺术比例的正确做法。** 真实比例下冥王星(39.5 AU)和水星(0.39 AU)差 100 倍,
全景时行星只有亚像素大小。这里对距离做幂律压缩 `r' = 120 · r^0.38`,把跨度压到 5.8:1。
关键细节:压缩是**每条轨道一个标量**(`unitsPerAU = displayRadius / a`),
而不是逐点缩放 —— 逐点会把椭圆压变形、让太阳偏离焦点。**公转周期完全不动**,
所以视觉可读性提升了,轨道力学仍然是诚实的。

**手写 GLSL。**
- *太阳*:3D simplex 噪声 fBm(5 个八度)做表面对流米粒组织 + Fresnel 边缘日冕,
  片元输出 `> 1.0` 的 HDR 亮度,配合选择性 Bloom(阈值 0.85)只让太阳发光。
- *气态巨行星*:纬度经 fBm 扰动模拟纬向气流,`sin(warped · bandCount)` 成条带,
  每颗行星有独立的条带数 / 湍流强度 / 风暴参数(木星大红斑用经度环绕差值定位)。
- *土星环*:1D 值噪声 fBm 生成上千条 ringlet,`smoothstep` 挖出卡西尼缝与恩克缝,
  并把行星本影投影到环面上。

**性能。** 整个场景 **42 次 draw call / 帧**,约 11.7 万三角形。
3000 颗小行星是**单个 InstancedMesh**(`DynamicDrawUsage`,逐实例矩阵 + 颜色),
只占其中 1 次 draw call。

**自转的采样问题。** 自转和公转共用一个时间轴,但两者自然时标差三四个数量级:
公转要「天~年」才看得出变化,自转只要「小时」。10 天/秒 时木星每帧要转 145°,
逼近奈奎斯特极限(180°/帧),看到的是频闪混叠而不是旋转。
所以默认档设为 1 天/秒(此时自转**完全物理精确**,实测误差 0.0000%),
并对自转角速度设 10 圈/秒(60°/帧)的上限 —— 只在高倍速下介入,
让行星保持平滑且方向正确的慢转,逆行行星(金星、天王星)的反向自转也保留。

**标签避让。** CSS2DRenderer 渲染 DOM 标签保证任意缩放下文字清晰。
可见性由**视角径**(`radius / distance`)驱动而非距离阈值,卫星标签只在靠近母行星时出现;
再做一次屏幕空间碰撞检测,按视角径排序、大的优先保留,避免木星/土星接近时标签重叠。

**零外部资源。** 岩质行星的贴图是运行时程序化生成的(等距圆柱 fBm + 极区压缩 +
径向渐变撞击盆地),`git clone` 完直接就能跑。若把 NASA 真实贴图放进
`public/textures/`,会自动检测并替换 —— 详见 [DEPLOY.md](./DEPLOY.md)。

## 结构

```
src/
├── core/       Renderer(EffectComposer/Bloom)· CameraRig(聚焦跟随)
│               TimeClock(倍速/倒放)· Input(拾取)
├── bodies/     Sun · Planet · Moon · SaturnRing · AsteroidBelt
├── orbits/     KeplerOrbit(轨道求解)· OrbitPath(轨道线)
├── shaders/    sun · gasGiant · ring
├── scene/      Starfield · LabelManager
├── ui/         overlay(时间轴/信息卡/图层)· Tour · bodyData
└── utils/      kepler · scale · easing · textures
```

`dev/` 下是开发期的验证工具(无头渲染截图、天体位置转储、相机跟随测试、
渲染开销统计),不参与生产构建。

## 构建

```bash
pnpm build      # tsc 类型检查 + vite 构建 → dist/
pnpm preview    # 本地预览生产构建
```

部署见 [DEPLOY.md](./DEPLOY.md)。

## 数据来源

轨道六根数与物理参数取自 NASA JPL / NASA Planetary Fact Sheet(J2000 历元)。

## 页面

<img width="3358" height="1750" alt="c744add439f1088115a66a90a5eecf80" src="https://github.com/user-attachments/assets/23483102-c1df-4db8-bc29-1cd63a41805a" />
<img width="3358" height="1758" alt="b6f94dc125f17838323037f8e33a65d9" src="https://github.com/user-attachments/assets/539930c5-49a9-4a56-8eee-6bb7c8f28186" />
<img width="3360" height="1736" alt="676640ea4584edf6eb0522ac694da87e" src="https://github.com/user-attachments/assets/e65391d7-f041-481b-9b4c-be2bd150ea24" />





