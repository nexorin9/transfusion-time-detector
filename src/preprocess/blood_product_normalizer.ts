/**
 * 血制品名称标准化模块
 * 将各种血制品名称标准化为统一格式
 */

export type BloodProductCategory =
  | 'red_blood_cells'      // 红细胞类
  | 'plasma'               // 血浆类
  | 'platelet'             // 血小板类
  | 'whole_blood'          // 全血
  | 'cryoprecipitate'      // 冷沉淀
  | 'other';               // 其他

export interface NormalizationResult {
  original: string;
  normalized: string;
  category: BloodProductCategory;
  confidence: number; // 0-1，标准化置信度
}

/**
 * 血制品标准化映射表
 * key: 标准化名称
 * value: { category, aliases }
 */
const BLOOD_PRODUCT_MAP: Record<string, { category: BloodProductCategory; aliases: string[] }> = {
  '红细胞悬液': {
    category: 'red_blood_cells',
    aliases: ['悬浮红细胞', '红细胞悬液', '红悬', 'CRBC', 'SAGM红细胞', '添加液红细胞'],
  },
  '洗涤红细胞': {
    category: 'red_blood_cells',
    aliases: ['洗红', '洗涤红细胞', 'WCRBC', '洗涤红'],
  },
  '冰冻红细胞': {
    category: 'red_blood_cells',
    aliases: ['冰冻红细胞', '冰红', 'FRBC'],
  },
  '全血': {
    category: 'whole_blood',
    aliases: ['全血', 'WB'],
  },
  '血浆': {
    category: 'plasma',
    aliases: ['新鲜冰冻血浆', 'FFP', '普通血浆', '液体血浆'],
  },
  '病毒灭活血浆': {
    category: 'plasma',
    aliases: ['病毒灭活血浆', 'IFP'],
  },
  '血小板': {
    category: 'platelet',
    aliases: ['血小板', '机采血小板', '手工血小板', 'SDP', 'RDP'],
  },
  '冷沉淀': {
    category: 'cryoprecipitate',
    aliases: ['冷沉淀', '冷沉淀物', 'CRYO'],
  },
};

/**
 * 获取所有标准化名称
 */
export function getStandardNames(): string[] {
  return Object.keys(BLOOD_PRODUCT_MAP);
}

/**
 * 获取各类别的标准化名称
 */
export function getStandardNamesByCategory(category: BloodProductCategory): string[] {
  return Object.entries(BLOOD_PRODUCT_MAP)
    .filter(([, v]) => v.category === category)
    .map(([k]) => k);
}

/**
 * 标准化血制品名称
 * @param input 原始血制品名称
 * @returns 标准化结果
 */
export function normalizeBloodProduct(input: string): NormalizationResult {
  if (!input || typeof input !== 'string') {
    return {
      original: input ?? '',
      normalized: '未知',
      category: 'other',
      confidence: 0,
    };
  }

  const trimmed = input.trim();

  // 精确匹配标准化名称
  if (BLOOD_PRODUCT_MAP[trimmed]) {
    return {
      original: trimmed,
      normalized: trimmed,
      category: BLOOD_PRODUCT_MAP[trimmed].category,
      confidence: 1.0,
    };
  }

  // 在别名中查找匹配
  for (const [standardName, config] of Object.entries(BLOOD_PRODUCT_MAP)) {
    // 精确匹配别名
    if (config.aliases.some(alias => alias === trimmed)) {
      return {
        original: trimmed,
        normalized: standardName,
        category: config.category,
        confidence: 0.95,
      };
    }
  }

  // 模糊匹配（包含判断）
  for (const [standardName, config] of Object.entries(BLOOD_PRODUCT_MAP)) {
    const isFuzzy = config.aliases.some(alias =>
      trimmed.includes(alias) || alias.includes(trimmed)
    );
    if (isFuzzy) {
      return {
        original: trimmed,
        normalized: standardName,
        category: config.category,
        confidence: 0.8,
      };
    }
  }

  // 无法标准化
  return {
    original: trimmed,
    normalized: trimmed,
    category: 'other',
    confidence: 0,
  };
}

/**
 * 批量标准化血制品名称
 * @param inputs 原始血制品名称数组
 * @returns 标准化结果数组
 */
export function normalizeBloodProducts(inputs: string[]): NormalizationResult[] {
  return inputs.map(input => normalizeBloodProduct(input));
}

/**
 * 判断是否为红细胞类制品
 */
export function isRedBloodCell(product: string | NormalizationResult): boolean {
  const result = typeof product === 'string' ? normalizeBloodProduct(product) : product;
  return result.category === 'red_blood_cells';
}

/**
 * 判断是否为血浆类制品
 */
export function isPlasma(product: string | NormalizationResult): boolean {
  const result = typeof product === 'string' ? normalizeBloodProduct(product) : product;
  return result.category === 'plasma';
}

/**
 * 判断是否为血小板类制品
 */
export function isPlatelet(product: string | NormalizationResult): boolean {
  const result = typeof product === 'string' ? normalizeBloodProduct(product) : product;
  return result.category === 'platelet';
}
