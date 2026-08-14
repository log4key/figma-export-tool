/**
 * 文件名: figma-step4-download-images.mjs
 * 功能描述: 根据 export.config.json 和逐帧 pixi manifest 下载 frame 图片到本地
 * 输入: scripts/export.config.json, public/figma-assets/{Frame_name}/pixi-{Frame_name}.json
 * 输出: public/figma-assets/{Frame_name}/{imageRef}.png
 * 日期: 2026-04-30
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// 变量定义：路径配置
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ASSETS_DIR = path.join(__dirname, '..', 'public', 'figma-assets');
const CONFIG_PATH = path.join(__dirname, 'export.config.json');
const IMAGE_URL_MAPPING_PATH = path.join(ASSETS_DIR, 'image-url-mapping.json');
const CONCURRENCY = 5;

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
 * 函数名: loadJson
 * 功能描述: 加载 JSON 文件
 * 参数:
 *   - filePath: string 文件路径
 * 返回值: Object JSON 解析后的数据
 */
function loadJson(filePath) {
  // 实际算法：读取并解析 JSON
  return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
}

/**
 * 函数名: saveJson
 * 功能描述: 保存数据到 JSON 文件
 * 参数:
 *   - filePath: string 文件路径
 *   - data: Object 要保存的数据
 */
function saveJson(filePath, data) {
  // 实际算法：写入格式化的 JSON
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

/**
 * 函数名: loadConfig
 * 功能描述: 加载并解析 export.config.json
 * 返回值: Object 配置对象，包含 frames 数组
 */
function loadConfig() {
  // 实际说明：检查配置文件是否存在
  if (!fs.existsSync(CONFIG_PATH)) {
    throw new Error(`Config file not found: ${CONFIG_PATH}`);
  }
  // 实际算法：读取并解析 JSON 配置
  return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
}

/**
 * 函数名: loadImageUrlMapping
 * 功能描述: 加载并解析 image-url-mapping.json
 * 返回值: Object 图片 URL 映射数据
 */
function loadImageUrlMapping() {
  // 实际说明：检查映射文件是否存在
  if (!fs.existsSync(IMAGE_URL_MAPPING_PATH)) {
    console.warn(`Warning: Image URL mapping not found at ${IMAGE_URL_MAPPING_PATH}`);
    return {};
  }
  // 实际算法：读取并解析 JSON 映射文件
  const data = JSON.parse(fs.readFileSync(IMAGE_URL_MAPPING_PATH, 'utf-8'));
  return data.meta?.images || {};
}

/**
 * 函数名: isDownloaded
 * 功能描述: 检查 URL 是否已经是本地路径（已下载）
 * 参数:
 *   - url: string 要检查的 URL
 * 返回值: boolean true 表示已下载（本地路径），false 表示未下载（HTTP URL）
 */
function isDownloaded(url) {
  // 实际算法：检查 URL 是否以 /figma-assets/ 开头
  return url && url.startsWith('/figma-assets/');
}

/**
 * 函数名: getOriginalUrl
 * 功能描述: 通过 imageRef 从映射中获取原始 HTTP URL
 * 参数:
 *   - imageRef: string 图片引用标识
 *   - urlMapping: Object 图片 URL 映射对象
 * 返回值: string|null 原始 HTTP URL，如果未找到则返回 null
 */
function getOriginalUrl(imageRef, urlMapping) {
  // 实际算法：从映射中查找 imageRef 对应的 URL
  return urlMapping[imageRef] || null;
}

/**
 * 函数名: downloadImage
 * 功能描述: 下载单个图片文件
 * 参数:
 *   - url: string 图片 URL
 *   - outputPath: string 输出文件路径
 * 返回值: Object 下载结果，包含 success 和 error 字段
 */
async function downloadImage(url, outputPath) {
  try {
    // 实际算法：发送 GET 请求下载图片
    const response = await fetch(url);
    
    // 实际说明：检查 HTTP 响应状态
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    
    // 实际算法：读取二进制数据并保存
    const arrayBuffer = await response.arrayBuffer();
    fs.writeFileSync(outputPath, Buffer.from(arrayBuffer));
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

/**
 * 函数名: downloadWithConcurrency
 * 功能描述: 并发下载多个图片
 * 参数:
 *   - tasks: Array 下载任务数组（每个任务是一个函数）
 *   - concurrency: number 并发数
 * 返回值: Array 下载结果数组
 */
async function downloadWithConcurrency(tasks, concurrency) {
  // 变量定义：结果数组
  const results = [];
  
  // 实际算法：分批并发执行下载任务
  for (let i = 0; i < tasks.length; i += concurrency) {
    const batch = tasks.slice(i, i + concurrency);
    const batchResults = await Promise.all(batch.map(t => t()));
    results.push(...batchResults);
  }
  
  return results;
}

/**
 * 函数名: main
 * 功能描述: 主执行函数，根据 export.config.json 逐帧读取 pixi manifest 下载图片，更新逐帧 manifest
 */
async function main() {
  console.log('========================================');
  console.log('  Figma Step 4 - Download Images');
  console.log('========================================');
  console.log('');

  try {
    console.log('Loading export.config.json...');
    // 变量定义：加载导出配置获取帧列表
    const config = loadConfig();

    // 实际说明：验证配置完整性
    if (!config.frames || config.frames.length === 0) {
      console.error('Error: no frames configured in export.config.json');
      return;
    }

    console.log(`Frames to process: ${config.frames.length}`);
    console.log('');

    // 变量定义：加载图片 URL 映射
    console.log('Loading image URL mapping...');
    const urlMapping = loadImageUrlMapping();
    console.log(`Mapped images: ${Object.keys(urlMapping).length}`);
    console.log('');

    // 变量定义：下载统计变量
    let totalImages = 0;
    let successCount = 0;
    let failCount = 0;
    let skippedFrames = 0;
    let processedFrames = 0;

    // 变量定义：存储逐帧 manifest 引用（下载后更新）
    const perFrameManifests = [];

    // 变量定义：下载任务队列
    const downloadTasks = [];

    // 实际算法：遍历所有配置的帧，收集下载任务
    for (const frame of config.frames) {
      // 变量定义：清理后的帧名称和帧目录路径
      const safeName = sanitizeFileName(frame.name);
      const frameDir = path.join(ASSETS_DIR, safeName);
      const perFrameManifestPath = path.join(frameDir, `pixi-${safeName}.json`);

      // 实际说明：检查逐帧 manifest 是否存在
      if (!fs.existsSync(perFrameManifestPath)) {
        console.warn(`  [SKIP] ${frame.name}: pixi-${safeName}.json not found`);
        skippedFrames++;
        continue;
      }

      // 实际算法：读取该帧的逐帧 manifest
      const perFrameManifest = loadJson(perFrameManifestPath);
      processedFrames++;

      // 变量定义：记录该帧信息用于后续保存
      perFrameManifests.push({
        manifest: perFrameManifest,
        path: perFrameManifestPath,
        frameMeta: frame,
        safeName: safeName,
        frameDir: frameDir
      });

      // 变量定义：该帧已加入下载任务的 imageRef 集合（用于去重）
      const seenImageRefs = new Set();

      console.log(`Processing frame: ${frame.name}`);

      // 实际算法：遍历帧中的所有图片，构造下载任务
      for (const image of perFrameManifest.images) {
        // 实际说明：跳过无 imageRef 的图片
        if (!image.imageRef) continue;

        // 变量定义：解析实际下载 URL
        let downloadUrl = image.url;

        // 实际说明：如果 URL 已是本地路径，从映射中恢复原始 HTTP URL
        if (isDownloaded(downloadUrl)) {
          const originalUrl = getOriginalUrl(image.imageRef, urlMapping);
          if (originalUrl) {
            downloadUrl = originalUrl;
            console.log(`  [RESTORE] ${image.imageRef}: ${originalUrl.substring(0, 80)}...`);
          } else {
            // 实际说明：找不到原始 URL，跳过该图片
            console.warn(`  [WARN] ${image.imageRef}: no mapping found, skipping`);
            continue;
          }
        }

        // 实际说明：跳过无 URL 的图片
        if (!downloadUrl) continue;

        // 变量定义：提取文件扩展名和本地文件路径
        const ext = path.extname(new URL(downloadUrl).pathname).split('?')[0] || '.png';
        const localFileName = `${image.imageRef}${ext}`;
        const localPath = path.join(frameDir, localFileName);
        const localUrl = `/figma-assets/${safeName}/${localFileName}`;

        // 实际说明：按 imageRef 去重，同一图片只下载一次
        if (seenImageRefs.has(image.imageRef)) {
          // 实际算法：更新所有引用该 imageRef 的 URL 为本地路径
          image.url = localUrl;
          continue;
        }
        seenImageRefs.add(image.imageRef);

        totalImages++;

        // 实际算法：添加下载任务
        downloadTasks.push(async () => {
          const result = await downloadImage(downloadUrl, localPath);
          if (result.success) {
            // 实际说明：更新逐帧 manifest 中所有引用该 imageRef 的 URL 为本地路径
            for (const img of perFrameManifest.images) {
              if (img.imageRef === image.imageRef) {
                img.url = localUrl;
              }
            }
            console.log(`  [OK] ${image.imageRef}`);
            return { success: true, frame: frame.name, imageRef: image.imageRef };
          } else {
            console.log(`  [FAIL] ${image.imageRef}: ${result.error}`);
            return { success: false, frame: frame.name, imageRef: image.imageRef, error: result.error };
          }
        });
      }
    }

    // 实际说明：输出统计并开始并发下载
    console.log(`\n--- Download Summary ---`);
    console.log(`Frames processed: ${processedFrames}`);
    console.log(`Frames skipped: ${skippedFrames}`);
    console.log(`Images to download: ${totalImages}`);
    console.log(`Concurrency: ${CONCURRENCY}`);
    console.log('');

    if (totalImages === 0) {
      console.log('No images to download.');
      return;
    }

    console.log('Downloading...\n');

    // 实际算法：执行并发下载
    const results = await downloadWithConcurrency(downloadTasks, CONCURRENCY);

    // 实际算法：统计下载结果
    for (const r of results) {
      if (r.success) {
        successCount++;
      } else {
        failCount++;
      }
    }

    // 实际说明：输出统计信息
    console.log('\n--- Download Complete ---');
    console.log(`Total: ${totalImages}`);
    console.log(`Success: ${successCount}`);
    console.log(`Failed: ${failCount}`);

    // 实际算法：保存所有逐帧 manifest（含更新后的本地路径）
    console.log(`\nSaving per-frame manifests...`);
    for (const entry of perFrameManifests) {
      saveJson(entry.path, entry.manifest);
      console.log(`  [SAVED] ${entry.path}`);
    }

    console.log(`\nUpdated ${perFrameManifests.length} per-frame pixi manifests`);

  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }

  console.log('');
  console.log('========================================');
}

main().catch(console.error);