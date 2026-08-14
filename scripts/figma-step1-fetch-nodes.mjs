/**
 * 文件名: figma-step1-fetch-nodes.mjs
 * 功能描述: 从 Figma API 获取指定节点的数据，保存为 figma-data.json 并按帧拆分
 * 输入: scripts/export.config.json（Token 可省略，优先使用环境变量 FIGMA_API_KEY）
 * 输出: public/figma-assets/figma-data.json, public/figma-assets/{Frame_name}/figma-{name}.json
 * 日期: 2026-05-03
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// 变量定义：路径配置
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CONFIG_PATH = path.join(__dirname, 'export.config.json');
const ASSETS_DIR = path.join(__dirname, '..', 'public', 'figma-assets');
const OUTPUT_PATH = path.join(ASSETS_DIR, 'figma-data.json');

/**
 * 函数名: sanitizeFileName
 * 功能描述: 清理文件名，移除非法字符
 * 参数:
 *   - name: string 原始文件名
 * 返回值: string 清理后的文件名
 */
function sanitizeFileName(name) {
  // 实际算法：替换非法字符为下划线
  return name.replace(/[<>:"/\\|?*]/g, '_').replace(/\s+/g, '_');
}

/**
 * 函数名: figmaRequest
 * 功能描述: 发送请求到 Figma API，处理超时和限流
 * 参数:
 *   - url: string 请求的 URL
 * 返回值: Promise<Object> API 响应数据
 * 异常: Error 请求失败或超时时抛出
 */
async function figmaRequest(url) {
  // 变量定义：从配置中获取 API Token（优先使用环境变量 FIGMA_API_KEY，避免 Token 入库）
  const config = loadExportConfig();
  const token = process.env.FIGMA_API_KEY || config.token || '';
  
  // 变量定义：设置 60 秒超时控制器
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 60000);

  try {
    // 实际说明：输出进度指示符
    process.stdout.write('.');

    // 实际算法：发送带 Token 的 GET 请求
    const response = await fetch(url, {
      headers: {
        'X-Figma-Token': token,
        'Content-Type': 'application/json'
      },
      signal: controller.signal
    });

    // 实际说明：处理 API 限流（HTTP 429），等待后重新请求
    if (response.status === 429) {
      const retryAfter = response.headers.get('retry-after') || 60;
      console.log(`\n  [Rate Limited] Waiting ${retryAfter}s...`);
      await new Promise(resolve => setTimeout(resolve, retryAfter * 1000));
      throw new Error('Rate limited');
    }

    // 实际说明：处理 HTTP 错误响应
    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({ err: 'Unknown error' }));
      throw new Error(`${response.status}: ${errorBody.err || errorBody.message || 'Unknown'}`);
    }

    return await response.json();
  } finally {
    // 实际说明：清理超时定时器
    clearTimeout(timeoutId);
  }
}

/**
 * 函数名: getNodes
 * 功能描述: 获取指定节点的数据
 * 参数:
 *   - fileKey: string Figma 文件 key
 *   - nodeIds: string[] 节点 ID 数组
 * 返回值: Promise<Object> 包含节点数据的响应对象
 */
async function getNodes(fileKey, nodeIds) {
  // 变量定义：将节点 ID 数组转为逗号分隔的参数
  const idsParam = nodeIds.join(',');
  
  // 实际算法：构建 Figma API URL
  const url = `https://api.figma.com/v1/files/${fileKey}/nodes?ids=${encodeURIComponent(idsParam)}`;
  return figmaRequest(url);
}

/**
 * 函数名: loadExportConfig
 * 功能描述: 加载导出配置文件
 * 返回值: Object 配置对象，包含 fileKey 和 frames
 */
function loadExportConfig() {
  // 实际说明：检查配置文件是否存在
  if (fs.existsSync(CONFIG_PATH)) {
    try {
      // 实际算法：读取并解析 JSON 配置文件
      return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
    } catch {
      console.warn('Failed to read export.config.json');
    }
  }
  // 实际说明：返回默认空配置
  return { fileKey: '', frames: [] };
}

/**
 * 函数名: main
 * 功能描述: 主执行函数，获取节点数据并保存到文件，按帧拆分存储
 */
async function main() {
  console.log('');
  console.log('========================================');
  console.log('  Figma Step 1 - Fetch Nodes');
  console.log('========================================');
  console.log('');

  // 变量定义：加载导出配置
  const config = loadExportConfig();

  // 实际说明：验证配置完整性
  if (!config.fileKey) {
    console.error('Error: fileKey not configured in export.config.json');
    return;
  }

  if (!config.frames || config.frames.length === 0) {
    console.error('Error: no frames configured in export.config.json');
    return;
  }

  console.log(`File Key: ${config.fileKey}`);
  console.log(`Frames: ${config.frames.length}`);
  console.log('');

  // 变量定义：提取所有节点 ID
  const nodeIds = config.frames.map(f => f.nodeId);
  console.log('Fetching node data...');

  try {
    // 实际算法：调用 API 获取节点数据
    const result = await getNodes(config.fileKey, nodeIds);
    console.log('');
    console.log(`Fetched ${Object.keys(result.nodes || {}).length} frames`);
    console.log('');

    // 实际说明：确保输出目录存在
    if (!fs.existsSync(ASSETS_DIR)) {
      fs.mkdirSync(ASSETS_DIR, { recursive: true });
    }

    // 实际算法：保存原始备份数据到 figma-data.json
    fs.writeFileSync(OUTPUT_PATH, JSON.stringify(result, null, 2));
    console.log(`Saved: ${OUTPUT_PATH}`);

    // 实际算法：按帧拆分节点数据
    console.log('');
    console.log('Splitting node data by frame...');
    for (const frame of config.frames) {
      // 变量定义：清理后的帧名称和帧目录路径
      const safeName = sanitizeFileName(frame.name);
      const frameDir = path.join(ASSETS_DIR, safeName);

      // 实际说明：创建帧目录（已存在不报错）
      fs.mkdirSync(frameDir, { recursive: true });

      // 变量定义：帧专属数据对象（提取 document 层，供 collectImageRefs 直接遍历 children）
      const frameData = {
        frames: [
          {
            name: frame.name,
            nodeId: frame.nodeId,
            data: result.nodes[frame.nodeId]?.document || null
          }
        ]
      };

      // 变量定义：帧数据文件路径
      const frameFilePath = path.join(frameDir, `figma-${safeName}.json`);

      // 实际算法：保存帧专属数据
      fs.writeFileSync(frameFilePath, JSON.stringify(frameData, null, 2));
      console.log(`Saved: ${frameFilePath}`);
    }

  } catch (error) {
    console.log(`\n  Failed: ${error.message}`);
  }

  console.log('');
  console.log('========================================');
}

main();
