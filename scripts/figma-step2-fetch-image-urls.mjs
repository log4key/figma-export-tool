/**
 * 文件名: figma-step2-fetch-image-urls.mjs
 * 功能描述: 通过 Figma API 获取图片 URL 映射并保存到 image-url-mapping.json
 * 输入: 无（从 export.config.json 读取 fileKey）
 * 输出: public/figma-assets/image-url-mapping.json
 * 日期: 2026-04-30
 */

import fs from 'fs';
import path from 'path';

// 变量定义：路径配置
const configPath = path.join(path.dirname(import.meta.url).replace('file:///', ''), 'export.config.json');

/**
 * 函数名: loadConfig
 * 功能描述: 从配置文件加载配置
 * 返回值: Object 配置对象
 */
function loadConfig() {
  // 实际说明：检查配置文件是否存在
  if (fs.existsSync(configPath)) {
    try {
      // 实际算法：读取配置文件
      return JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    } catch {
      console.warn('Failed to read export.config.json');
    }
  }
  // 实际说明：返回默认配置
  return { fileKey: '', token: '' };
}

/**
 * 函数名: loadFileKey
 * 功能描述: 从配置文件加载 fileKey
 * 返回值: string Figma 文件 key，若无配置则返回空字符串
 */
function loadFileKey() {
  // 实际说明：检查配置文件是否存在
  if (fs.existsSync(configPath)) {
    try {
      // 实际算法：读取配置文件并提取 fileKey
      const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      if (config.fileKey) {
        return config.fileKey;
      }
    } catch {
      console.warn('Failed to read export.config.json');
    }
  }
  // 实际说明：返回空 fileKey
  return '';
}

/**
 * 函数名: fetchImageUrls
 * 功能描述: 获取文件中所有图片的 URL 映射
 * 参数:
 *   - fileKey: string Figma 文件 key
 *   - apiKey: string Figma API 密钥
 * 返回值: Promise<Object> 包含图片 URL 映射的响应数据
 * 异常: Error 请求失败时抛出
 */
async function fetchImageUrls(fileKey, apiKey) {
  // 变量定义：构建图片映射 API URL
  const url = `https://api.figma.com/v1/files/${fileKey}/images`;

  console.log('Request URL:', url);
  console.log('');

  // 实际算法：发送 GET 请求获取图片 URL 映射
  const response = await fetch(url, {
    headers: {
      'X-Figma-Token': apiKey
    }
  });

  console.log('Response status:', response.status);
  console.log('');

  // 实际说明：处理错误响应
  if (!response.ok) {
    const error = await response.json().catch(() => ({ err: `HTTP ${response.status}` }));
    throw new Error(error.err || error.message || 'Unknown error');
  }

  return await response.json();
}

/**
 * 函数名: saveImageMapping
 * 功能描述: 保存图片 URL 映射到文件
 * 参数:
 *   - data: Object 图片 URL 映射数据
 */
function saveImageMapping(data) {
  // 变量定义：构建输出文件路径
  const outputPath = path.join(path.dirname(import.meta.url).replace('file:///', ''), '../public/figma-assets/image-url-mapping.json');
  
  try {
    // 实际说明：确保输出目录存在
    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
    
    // 实际算法：写入 JSON 文件
    fs.writeFileSync(outputPath, JSON.stringify(data, null, 2));
    console.log('Saved to:', outputPath);
    console.log('Total images:', data.meta?.images ? Object.keys(data.meta.images).length : 0);
  } catch (err) {
    console.error('Failed to save:', err);
    throw err;
  }
}

/**
 * 函数名: main
 * 功能描述: 主执行函数，获取图片 URL 映射并保存
 */
async function main() {
  console.log('========================================');
  console.log('  Figma Step 2 - Fetch Image URLs');
  console.log('========================================');
  console.log('');
  console.log('Fetching image URL mapping from Figma API...');
  console.log('');

  // 变量定义：加载配置（Token 优先使用环境变量 FIGMA_API_KEY）
  const config = loadConfig();
  const fileKey = config.fileKey;
  const apiKey = process.env.FIGMA_API_KEY || config.token || '';

  try {
    // 实际算法：获取图片 URL 映射并保存
    const data = await fetchImageUrls(fileKey, apiKey);
    saveImageMapping(data);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }

  console.log('');
  console.log('========================================');
}

main().catch(console.error);