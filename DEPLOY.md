# 部署 · Deployment

生产构建是纯静态文件(`dist/`),没有后端、没有环境变量,任何静态托管都能跑。
`vite.config.ts` 里已设 `base: './'`,产物用相对路径引资源,所以放在域名根目录
或者任意子路径(比如 GitHub Pages 的 `/<repo>/`)都不用改配置。

```bash
pnpm install
pnpm build      # tsc 类型检查 + vite 构建 → dist/
pnpm preview    # 本地预览生产构建 → http://localhost:4173
```

上线前建议先跑一次 `pnpm preview`,确认产物本身没问题再推。

---

## GitHub Pages(推荐,免费)

### 方式 A:GitHub Actions 自动部署

推到 `main` 就自动构建发布。新建 `.github/workflows/deploy.yml`:

```yaml
name: Deploy to Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

# 只保留最新一次部署,旧的排队任务直接取消
concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with:
          version: 10
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm build
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

然后到仓库 **Settings → Pages → Build and deployment → Source** 选 **GitHub Actions**
(不是 "Deploy from a branch")。推一次 `main` 即可,地址是
`https://<用户名>.github.io/<仓库名>/`。

### 方式 B:手动推 gh-pages 分支

不想配 CI 的话:

```bash
pnpm build
cd dist
git init -b gh-pages
git add -A
git commit -m "deploy"
git push -f git@github.com:<用户名>/<仓库名>.git gh-pages
cd ..
```

Settings → Pages → Source 选 `gh-pages` 分支 / `/ (root)`。

---

## 其他平台

| 平台 | 配置 |
| --- | --- |
| **Vercel** | 导入仓库即可,自动识别 Vite。Build `pnpm build`,Output `dist` |
| **Netlify** | Build command `pnpm build`,Publish directory `dist` |
| **Cloudflare Pages** | 同上;Framework preset 选 Vite |
| **任意 Nginx / 对象存储** | 把 `dist/` 整个目录传上去当静态站点即可 |

因为是纯前端单页、无客户端路由,不需要配 SPA fallback 重写规则。

---

## 可选:换成 NASA 真实贴图

项目**零外部资源即可运行** —— 岩质行星(水星/金星/地球/火星/冥王星)默认用
程序化 canvas 噪声贴图,气态巨行星和太阳本来就是 shader 画的,不依赖任何图片。

想要更写实的话,把 NASA / [Solar System Scope](https://www.solarsystemscope.com/textures/)
的贴图(CC BY 4.0)按 id 命名放进 `public/textures/`:

```
public/textures/
├── mercury.jpg
├── venus.jpg
├── earth.jpg
├── mars.jpg
└── pluto.jpg
```

`src/utils/textures.ts` 会先立刻显示程序化贴图保证不白屏,检测到真实贴图存在
就自动替换上去,不需要改代码。注意贴图要是 **等距圆柱投影(equirectangular)**,
2K(2048×1024)足够,再大只是拖慢首屏。

> 用了第三方贴图记得在 README 里补上署名,CC BY 协议要求。

---

## 构建产物体积说明

```
dist/assets/index-*.js    629 kB │ gzip: 160 kB
dist/assets/index-*.css   4.8 kB │ gzip: 1.6 kB
```

Vite 会警告 chunk 超过 500 kB —— 这里绝大部分是 Three.js 本体,属于预期。
gzip 后 160 kB,对一个 3D 站点是正常水平。真要压的话可以做动态 import 拆分
后处理模块,但这个项目一进来就要渲染,拆了反而多一次往返,收益不大。
