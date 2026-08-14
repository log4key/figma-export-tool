# figma-export-tool

> Fetch Figma design data (node trees, image URLs, PixiJS manifest) and download the images as local assets — a standalone CLI pipeline for any web project.  
> 从 Figma 拉取设计数据（节点结构、图片 URL、PixiJS manifest）并下载图片到本地，作为任意 Web 项目的独立资源管线工具。

本工具只依赖 Node.js 内置模块，不依赖任何第三方 npm 包，复制到任意项目目录即可使用。

---

## ✨ 功能简介

以 4 步流水线将 Figma 设计稿转换成 Web 项目可直接使用的数据与图片：

| 步骤 | 脚本 | 输入 | 输出 |
|------|------|------|------|
| 1. 获取节点数据 | `figma-step1-fetch-nodes.mjs` | `scripts/export.config.json` | `public/figma-assets/figma-data.json` + 按帧拆分 JSON |
| 2. 获取图片URL映射 | `figma-step2-fetch-image-urls.mjs` | 无（复用步骤1配置） | `public/figma-assets/image-url-mapping.json` |
| 3. 生成PixiJS Manifest | `figma-step3-generate-manifest.mjs` | `figma-data.json` + `image-url-mapping.json` | `public/figma-assets/pixi-manifest.json` + 逐帧 manifest |
| 4. 下载图片 | `figma-step4-download-images.mjs` | `pixi-manifest.json` | `public/figma-assets/{Frame_name}/{imageRef}.png` |

也可以直接运行 `fetch-figma.bat`，通过菜单选择单步执行或一键完整流程（1→2→3→4）。

### 🎯 为什么要分步执行

各步骤对 API 的消耗不同，**不需要每次运行都重跑完整流程**：

| 步骤 | 是否调用 Figma API | 说明 |
|------|:---:|------|
| 1. 获取节点数据 | ✅ 消耗 | 从 Figma 拉取节点结构，设计稿有改动时才需要重跑 |
| 2. 获取图片URL映射 | ✅ 消耗 | 从 Figma 拉取图片 URL，同样只在需要时重跑 |
| 3. 生成PixiJS Manifest | ❌ 不消耗 | 纯本地处理，基于已下载的 `figma-data.json` / `image-url-mapping.json` |
| 4. 下载图片 | ❌ 不消耗 | 从 Figma 图片 CDN 下载文件，不走 API 接口 |

因此可按需组合执行：

- 设计稿有改动 → 重跑步骤1/步骤2（此时才消耗 API 调用次数）；
- 仅需重新生成 manifest / 重新下载图片 → 只跑步骤3/步骤4，**完全不消耗 API 次数**；
- 例如图片已下载、只改了导出配置 → 仅执行步骤3 即可，无需调用 API。

在 `fetch-figma.bat` 菜单中选 1–4 分别执行对应步骤，或选 5 一键完整流程。

## 📁 目录结构

```
figma-export-tool/
├── fetch-figma.bat              # Windows 菜单式启动脚本（自动探测 node；菜单为英文，避免代码页兼容问题）
├── package.json                 # npm scripts（step1~step4）
├── scripts/
│   ├── export.config.example.json   # 配置模板（复制为 export.config.json 后填写）
│   ├── figma-step1-fetch-nodes.mjs
│   ├── figma-step2-fetch-image-urls.mjs
│   ├── figma-step3-generate-manifest.mjs
│   └── figma-step4-download-images.mjs
└── public/
    └── figma-assets/            # 导出产物目录（运行后自动生成，已 gitignore）
```

## ✅ 环境要求

- **Node.js ≥ 18**（脚本使用原生 `fetch`、`AbortController`）
- Windows 上可直接使用 `fetch-figma.bat`；macOS / Linux 用 `npm run step1`~`step4` 或直接 `node scripts/figma-stepX-*.mjs`

## 🚀 快速开始

1. **准备配置**：复制配置模板并填写你的 Figma 文件信息

   ```bash
   cp scripts/export.config.example.json scripts/export.config.json
   ```

   ```jsonc
   {
     "fileKey": "YOUR_FIGMA_FILE_KEY",   // 如何获取？见下方「配置项说明」
     "token": "YOUR_FIGMA_API_TOKEN",    // 如何获取？见下方「配置项说明」
     "frames": [
       { "name": "main-page", "nodeId": "113:30" },
       { "name": "player-info", "nodeId": "428:2" }
     ]
   }
   ```

   ### 📝 配置项说明

   **`fileKey` — Figma 文件标识**

   在浏览器中打开设计稿时，地址栏 URL 形如：

   ```
   https://www.figma.com/design/2mVqbb333EcxlqHDhtqTO8/xxx
   ```

   取 `design/` 之后的部分（上例即 `2mVqbb333EcxlqHDhtqTO8`）作为 `fileKey`。

   **`token` — Figma Personal Access Token**

   - 目前 Token **最多只有 90 天有效期**，过期后 API 会返回 401/403，需要重新生成并更新配置。
   - 在线获取方式（网页端）：点击左下角头像 → **Help and account → Account settings → Security → Personal access tokens** → Generate new token（勾选读取权限即可）。
   - 更安全的做法：见下方提示，通过环境变量 `FIGMA_API_KEY` 提供，避免 Token 写入文件。

   **`frames` — 需要导出的 UI 列表**

   - 在**同一个设计稿（file）**中，`frames` 的每一项对应一个需要导出的 UI：`name` 是该 UI 的名称（会用作输出目录名），`nodeId` 是对应的节点 ID（选中该 Frame 后，从地址栏 `node-id=` 参数获取，形如 `113:30`）。
   - Figma API 按**调用次数**计费 / 限流，所以**尽量一次性在 `frames` 中配置尽可能多的 UI**，减少请求次数、一次拉全。

   > 💡 **Token 更安全的做法**：不在配置文件中填写 `token`，改为设置环境变量
   > ```bash
   > # Windows PowerShell
   > $env:FIGMA_API_KEY = "figd_xxx"
   > # macOS / Linux
   > export FIGMA_API_KEY="figd_xxx"
   > ```
   > 脚本会**优先读取 `FIGMA_API_KEY` 环境变量**，配置文件中即使留空也能运行。

2. **获取 Token**（90 天有效）：网页端左下角头像 → **Help and account → Account settings → Security → Personal access tokens** → Generate new token（勾选读取权限即可）。过期后需按同样路径重新生成并更新配置。

3. **运行**

   ```bash
   # Windows：交互式菜单
   fetch-figma.bat
   # 选择 5 一键执行完整流程

   # 或直接运行 npm scripts
   npm run step1   # 步骤1
   npm run step4   # 步骤4
   ```

4. **使用产物**：`public/figma-assets/` 下的 JSON 与 PNG 即为最终资源；`pixi-manifest.json` 可直接交给 PixiJS `Assets` 加载器使用。

## 🔒 安全说明

- `scripts/export.config.json` 已被 `.gitignore` 忽略，**请勿提交真实 Token**。
- 仓库中仅提供无敏感信息的 `export.config.example.json` 模板。
- 推荐使用环境变量 `FIGMA_API_KEY` 提供 Token，配置文件留空。

## ⚠️ 已知限制

- 步骤1 会把 `frames` 中配置的所有帧**通过单次 API 请求一次性拉取**（`/v1/files/{key}/nodes?ids=...`，`frames` 数量不会增加请求次数）；Figma API 按**调用次数**计费/限流，因此请**尽量一次在 `frames` 中配齐所有需要导出的 UI**，减少总请求次数。单次请求数据量过大或短时间内频繁调用时留意限流（脚本已内置 429 等待重试）。
- **免费帐号的 API 配额非常有限**：最多 **6 次调用**，且每 **72 小时**才恢复 **1 次**额度。一次完整流程（步骤1 + 步骤2）会消耗 **2 次**调用，因此免费帐号请务必先在 `frames` 中一次性配齐所有需要导出的 UI，再运行完整流程，避免反复重跑浪费额度。
- 步骤4 会按帧逐图下载，图片较多时耗时较长（默认并发 5），且下载的是 Figma 图片 CDN 文件而非 API 接口，不受 API 调用次数限制。
- 步骤3 生成的 manifest 面向 PixiJS，图片 URL 会在步骤4 下载完成后改写为本地路径。

## 📄 License

[MIT](./LICENSE) © egaybxe contributors
