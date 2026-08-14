/**
 * 文件名: figma-step3-generate-manifest.mjs
 * 功能描述: 根据帧节点数据和 image-url-mapping.json 生成逐帧 PixiJS manifest
 * 输入: export.config.json / figma-data.json, image-url-mapping.json
 * 输出: public/figma-assets/{safeName}/pixi-{safeName}.json (逐帧) + pixi-manifest.json (汇总)
 * 日期: 2026-05-03
 */

import fs from 'fs';
import path from 'path';

// 变量定义：资源目录路径
const ASSETS_DIR = path.join(path.dirname(import.meta.url).replace('file:///', ''), '../public/figma-assets');

/**
 * 函数名: loadJson
 * 功能描述: 加载 JSON 文件
 * 参数:
 *   - filePath: string 文件路径（相对于 ASSETS_DIR）
 * 返回值: Object JSON 解析后的数据
 * 异常: Error 文件不存在时抛出
 */
function loadJson(filePath) {
  const fullPath = path.join(ASSETS_DIR, filePath);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`File not found: ${fullPath}`);
  }
  return JSON.parse(fs.readFileSync(fullPath, 'utf-8'));
}

/**
 * 函数名: sanitizeFileName
 * 功能描述: 将帧名称转换为安全的文件/目录名
 * 参数:
 *   - name: string 原始帧名称
 * 返回值: string 安全的文件/目录名
 */
function sanitizeFileName(name) {
  return name.replace(/[^a-zA-Z0-9_\-]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
}

/**
 * 函数名: collectImageRefs
 * 功能描述: 递归收集节点中的所有图片引用（fills + fillOverrideTable）
 * 参数:
 *   - node: Object Figma 节点对象
 *   - collected: Array 收集到的图片引用数组
 *   - source: string 来源标识 ('fills' | 'override')
 */
function collectImageRefs(node, collected, source = 'fills') {
  if (!node || typeof node !== 'object') return;

  if (node.fillOverrideTable) {
    for (const override of Object.values(node.fillOverrideTable)) {
      if (override && override.fills) {
        for (const fill of override.fills) {
          if (fill.type === 'IMAGE' && fill.imageRef) {
            collected.push({
              nodeId: node.id,
              nodeName: `${node.name} (override)`,
              imageRef: fill.imageRef,
              absoluteBoundingBox: node.absoluteBoundingBox || null,
              source: 'override'
            });
          }
        }
      }
    }
  }

  if (node.fills && Array.isArray(node.fills)) {
    for (const fill of node.fills) {
      if (fill.type === 'IMAGE' && fill.imageRef) {
        collected.push({
          nodeId: node.id,
          nodeName: node.name,
          imageRef: fill.imageRef,
          absoluteBoundingBox: node.absoluteBoundingBox || null,
          source: 'fills'
        });
      }
    }
  }

  if (node.children && Array.isArray(node.children)) {
    for (const child of node.children) {
      collectImageRefs(child, collected, source);
    }
  }
}

/**
 * 函数名: processFrames
 * 功能描述: 处理帧数据数组，生成包含图片 URL 映射的帧数据
 * 参数:
 *   - frames: Array 帧数据数组（可传入单元素数组以处理单帧）
 *   - imageMapping: Object 图片 URL 映射对象
 * 返回值: Array 处理后的帧数据数组
 */
function processFrames(frames, imageMapping) {
  const result = [];

  for (const frame of frames) {
    const collected = [];

    if (frame.data) {
      collectImageRefs(frame.data, collected, 'fills');
    }

    const images = collected.map(img => ({
      nodeId: img.nodeId,
      nodeName: img.nodeName,
      imageRef: img.imageRef,
      url: imageMapping[img.imageRef] || null,
      absoluteBoundingBox: img.absoluteBoundingBox,
      source: img.source || 'fills'
    }));

    result.push({
      name: frame.name,
      nodeId: frame.nodeId,
      imageUrl: frame.imageUrl,
      absoluteBoundingBox: frame.data?.absoluteBoundingBox || null,
      images: images
    });
  }

  return result;
}

/**
 * 函数名: main
 * 功能描述: 主执行函数，逐帧生成 Pixi manifest 并保存汇总
 */
function main() {
  console.log('========================================');
  console.log('  Figma Step 3 - Generate Pixi Manifest');
  console.log('========================================');
  console.log('');

  try {
    // 变量定义：加载帧配置（优先从 export.config.json，否则从 figma-data.json）
    const configPath = path.join(path.dirname(import.meta.url).replace('file:///', ''), 'export.config.json');
    let framesConfig;
    let fileKey;

    if (fs.existsSync(configPath)) {
      const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      framesConfig = config.frames;
      fileKey = config.fileKey;
      console.log(`Loaded frames config from export.config.json (${framesConfig.length} frames)`);
    } else {
      // 实际说明：无 export.config.json 时回退到 figma-data.json 的帧列表
      const figmaData = loadJson('figma-data.json');
      framesConfig = figmaData.frames.map(f => ({ name: f.name, nodeId: f.nodeId }));
      fileKey = figmaData.fileKey;
      console.log(`Loaded frames config from figma-data.json (${framesConfig.length} frames)`);
    }

    console.log('Loading image-url-mapping.json...');
    const imageMappingData = loadJson('image-url-mapping.json');
    const imageMapping = imageMappingData.meta?.images || {};
    console.log(`Found ${Object.keys(imageMapping).length} image mappings`);

    // 变量定义：存储所有帧的处理结果用于顶层汇总
    const allFrameResults = [];

    // 实际算法：遍历所有帧，逐帧处理
    for (const frameConfig of framesConfig) {
      const { name, nodeId } = frameConfig;
      const safeName = sanitizeFileName(name);

      console.log(`\nProcessing frame: ${name} (${safeName})...`);

      // 实际算法：加载帧节点数据（优先从逐帧文件，其次从 figma-data.json）
      const perFrameDataPath = path.join(ASSETS_DIR, safeName, `figma-${safeName}.json`);
      let nodeData;

      if (fs.existsSync(perFrameDataPath)) {
        // 实际说明：从逐帧数据文件读取
        const perFileData = JSON.parse(fs.readFileSync(perFrameDataPath, 'utf-8'));
        // 兼容新旧格式：新格式有 frames 数组，旧格式直接有 data
        if (perFileData.frames && perFileData.frames[0]) {
          nodeData = perFileData.frames[0].data;
        } else {
          nodeData = perFileData.data;
        }
        console.log(`  Loaded node data from figma-${safeName}.json`);
      } else {
        // 实际说明：回退到从 figma-data.json 中提取帧数据
        console.log(`  Per-frame file not found, extracting from figma-data.json`);
        const figmaData = loadJson('figma-data.json');
        const found = figmaData.frames.find(f => f.name === name || f.nodeId === nodeId);
        if (!found) {
          console.warn(`  Warning: Frame "${name}" not found in figma-data.json, skipping`);
          continue;
        }
        nodeData = found.data;
        console.log(`  Extracted node data from figma-data.json`);
      }

      // 实际说明：兼容处理——如果 data 包含 document 层（旧格式），提取 document 供 collectImageRefs 直接遍历
      if (nodeData && nodeData.document && !nodeData.children) {
        nodeData = nodeData.document;
        console.log(`  Normalized: extracted document from wrapper`);
      }

      // 实际算法：构建单帧输入并调用 processFrames
      const frameInput = {
        name: name,
        nodeId: nodeId,
        imageUrl: frameConfig.imageUrl || null,
        data: nodeData
      };

      const processed = processFrames([frameInput], imageMapping);

      if (processed.length > 0) {
        const perFrameManifest = processed[0];

        // 实际算法：确保逐帧目录存在并保存逐帧 manifest
        const perFrameDir = path.join(ASSETS_DIR, safeName);
        if (!fs.existsSync(perFrameDir)) {
          fs.mkdirSync(perFrameDir, { recursive: true });
        }
        const perFrameOutputPath = path.join(perFrameDir, `pixi-${safeName}.json`);
        fs.writeFileSync(perFrameOutputPath, JSON.stringify(perFrameManifest, null, 2));
        console.log(`  Saved: pixi-${safeName}.json (${perFrameManifest.images.length} images)`);

        // 实际算法：收集到顶层汇总
        allFrameResults.push(perFrameManifest);
      }
    }

    // 实际算法：生成并保存顶层汇总 manifest
    const manifest = {
      fileKey: fileKey,
      generated: new Date().toISOString(),
      frames: allFrameResults
    };

    const outputPath = path.join(ASSETS_DIR, 'pixi-manifest.json');
    fs.writeFileSync(outputPath, JSON.stringify(manifest, null, 2));

    const totalImages = allFrameResults.reduce((sum, f) => sum + f.images.length, 0);
    console.log(`\nGenerated top-level pixi-manifest.json with ${allFrameResults.length} frames and ${totalImages} images`);
    console.log(`Output: ${outputPath}`);

  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }

  console.log('');
  console.log('========================================');
}

main();
