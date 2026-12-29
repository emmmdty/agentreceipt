import { fmtTok, fmtUsd, fmtInt, redactText } from './utils.js';

export const THEMES = [
  {
    id: 'monograph',
    name_zh: '印刷专刊',
    name_en: 'Monograph',
    tag_zh: '瑞士出版',
    tag_en: 'Swiss Print',
    desc_zh: '纸白墨黑与油墨朱红，1px 精密网格画册感',
    desc_en: 'Warm paper, black ink & vermilion rule-line editorial'
  },
  {
    id: 'atlas',
    name_zh: '复古天文图录',
    name_en: 'Celestial Atlas',
    tag_zh: '观测图册',
    tag_en: 'Ephemeris',
    desc_zh: '奶油纸底与深钴蓝铜金，带 6 工位椭圆轨道星图',
    desc_en: 'Cream folio, cobalt blue & brass orbital ephemeris'
  },
  {
    id: 'zine',
    name_zh: '粗野剪贴报',
    name_en: 'Zine Cutout',
    tag_zh: '高能撞色',
    tag_en: 'Pop Zine',
    desc_zh: '鹅黄底与靛紫橘红硬描边，自带社交传播爆发力',
    desc_en: 'Canary yellow, electric violet & hard-ink brutalist zine'
  }
];

export const STYLES = THEMES;

export function normalizeThemeId(raw) {
  const s = String(raw || '').toLowerCase();
  if (s === 'monograph' || s === 'atlas' || s === 'zine') return s;
  if (s === 'editorial' || s === 'receipt' || s === 'bento') return 'monograph';
  if (s === 'boarding') return 'atlas';
  if (s === 'terminal') return 'zine';
  return 'monograph';
}

export const FORMATS = [
  { id: 'xhs', ratio: '3:4', w: 1080, h: 1440, label_zh: '竖图 3:4', label_en: 'Vertical 3:4', platform_zh: '小红书 / 朋友圈', platform_en: 'XHS / IG' },
  { id: 'x', ratio: '16:9', w: 1280, h: 720, label_zh: '横图 16:9', label_en: 'Landscape 16:9', platform_zh: 'X / B站 / 头图', platform_en: 'X / YouTube' },
  { id: 'story', ratio: '9:16', w: 1080, h: 1920, label_zh: '竖屏 9:16', label_en: 'Story 9:16', platform_zh: '小票 / 短视频', platform_en: 'Receipt / Reel' },
  { id: 'square', ratio: '1:1', w: 1080, h: 1080, label_zh: '方图 1:1', label_en: 'Square 1:1', platform_zh: '朋友圈 / 头像', platform_en: 'Square Post' }
];

export const MULTI_SLIDES = [
  { id: 'cover', title_zh: '01 封面总账', title_en: '01 Cover Ledger' },
  { id: 'heatmap', title_zh: '02 肝度与演进', title_en: '02 Heatmap & Arc' },
  { id: 'agents', title_zh: '03 工位与模型', title_en: '03 Agents & Models' },
  { id: 'rhythm', title_zh: '04 作息与协作', title_en: '04 Rhythm & Craft' },
  { id: 'persona', title_zh: '05 协作人格卡', title_en: '05 Archetype Card' },
  { id: 'receipt', title_zh: '06 回本晒单小票', title_en: '06 Thermal Receipt' }
];

export const STORY_SLIDES = MULTI_SLIDES;

export const DICT = {
  zh: {
    nav: {
      calendar: '热力演进',
      persona: '人格档案',
      rhythm: '作息协作',
      ledger: '工位模型',
      publish: '全格式发布'
    },
    actions: {
      importJson: '载入 JSON',
      exportJson: '导出 JSON',
      light: '浅色',
      dark: '深色'
    },
    studio: {
      title: '全格式同源发布中心',
      sub: '与当前所选主题 100% 一致 — 竖图、横图、一图流长图、多图套图 ZIP、12 秒 60fps 真动效 MP4 一键导出。',
      tabVert: '竖图 3:4 & 小票',
      tabLand: '横图 16:9',
      tabLong: '一图流长图',
      tabMulti: '多图轮播 (6图)',
      tabVideo: '12秒动效视频',
      hideUsd: '隐藏金额',
      hideModels: '隐藏模型名',
      hidePersonal: '隐藏项目与引语',
      handlePlaceholder: '@handle 署名（可选）',
      paidPlaceholder: '订阅实付',
      downloadPng: '下载 2× 高清 PNG',
      copyImage: '复制图片',
      downloadLongPng: '下载一图流长图 PNG',
      downloadSelectedZip: '打包多图 ZIP',
      recordReel916: '导出 9:16 竖屏 MP4',
      recordReel169: '导出 16:9 横屏 MP4',
      copyXhsText: '复制小红书配文',
      copyXText: '复制 X 短推 (≤280)',
      pngSaved: '2× 高清 PNG 已导出',
      longSaved: '一图流年度长图 PNG 已导出',
      zipSaved: '多图套图 ZIP 已打包下载',
      copied: '已复制到剪贴板'
    }
  },
  en: {
    nav: {
      calendar: 'Calendar',
      persona: 'Persona',
      rhythm: 'Rhythm',
      ledger: 'Ledger',
      publish: 'Publish'
    },
    actions: {
      importJson: 'Load JSON',
      exportJson: 'Export JSON',
      light: 'Light',
      dark: 'Dark'
    },
    studio: {
      title: 'Full-Format Publishing Studio',
      sub: '100% cohesive with your chosen theme — vertical posters, 16:9 cards, single long-scroll PNG, multi-slide ZIP, and 12s 60fps motion MP4.',
      tabVert: 'Vertical 3:4 & Receipt',
      tabLand: 'Landscape 16:9',
      tabLong: 'Long-Scroll PNG',
      tabMulti: 'Carousel (6 Slides)',
      tabVideo: '12s Motion Video',
      hideUsd: 'Hide USD',
      hideModels: 'Hide Models',
      hidePersonal: 'Hide Projects & Quotes',
      handlePlaceholder: '@handle (optional)',
      paidPlaceholder: 'Plan spend',
      downloadPng: 'Download 2× PNG',
      copyImage: 'Copy Image',
      downloadLongPng: 'Download Long-Scroll PNG',
      downloadSelectedZip: 'Download Multi-Slide ZIP',
      recordReel916: 'Export 9:16 Vertical MP4',
      recordReel169: 'Export 16:9 Landscape MP4',
      copyXhsText: 'Copy Xiaohongshu Copy',
      copyXText: 'Copy X Post (≤280)',
      pngSaved: '2× PNG exported',
      longSaved: 'Long-scroll PNG exported',
      zipSaved: 'Carousel ZIP downloaded',
      copied: 'Copied to clipboard'
    }
  }
};

export function generateSocialCopy(R, { platform = 'xhs', hideUsd = false, hideModels = false, hidePersonal = false, paidUsd = 0, punchline = '' }) {
  const T = R.totals;
  const topA = R.agents[0]?.name || 'AI Agent';
  const topM = hideModels ? '主力模型' : (T.top_model || '—');
  const topMEn = hideModels ? 'Top Model' : (T.top_model || '—');
  const periodZh = R.meta.period?.label_zh || `${R.meta.year} 年度`;
  const periodEn = R.meta.period?.label_en || `${R.meta.year}`;
  const roi = (!hideUsd && paidUsd > 0 && T.cost > 0) ? (T.cost / paidUsd) : 0;
  const personaZh = R.persona?.name || '';
  const personaEn = R.persona?.en || '';
  const peakHour = R.profile?.rhythm?.peak_hour;
  const peakStr = peakHour != null ? `${String(peakHour).padStart(2, '0')}:00` : '';
  const keywords = (R.profile?.focus?.keywords || [])
    .map(k => k?.term)
    .filter(term => term && !(hideModels && /\b(?:claude|opus|sonnet|haiku|gpt-|o[134]|deepseek|gemini|glm|minimax|kimi|mimo|doubao|hy4)/i.test(term)))
    .slice(0, 3);
  const topDomainZh = R.profile?.focus?.domains?.[0]?.label || '';
  const subagents = R.profile?.collaboration?.subagents_total;

  if (platform === 'x') {
    const costBit = hideUsd ? '' : ` · ${fmtUsd(T.cost, 0)} API value`;
    const roiBit = roi >= 1.2 ? ` (${roi.toFixed(1)}× plan ROI)` : '';
    const modelBit = hideModels ? '' : ` + ${topMEn}`;
    const personaLine = personaEn
      ? `Archetype: ${personaEn}${peakStr ? ` · Peak ${peakStr}` : ''}\n`
      : '';
    const kwBit = keywords.length ? ` · Focus: ${keywords.slice(0, 2).join(', ')}` : '';
    const full = `My ${periodEn} AI coding receipt (100% local logs):\n${personaLine}${fmtTok(T.tokens, 'en')} tokens · ${R.agents.length} agents · ${T.active_days}d${costBit}${roiBit}\nTop: ${topA}${modelBit}${kwBit}\n\nnpx github:emmmdty/agentreceipt`;
    if (full.length <= 280) return full;
    const compact = `My ${periodEn} AI coding receipt:\n${personaEn ? `${personaEn} · ` : ''}${fmtTok(T.tokens, 'en')} tokens · ${R.agents.length} agents · ${T.active_days}d${costBit}\nTop: ${topA}${modelBit}\n\nnpx github:emmmdty/agentreceipt`;
    return compact.length <= 280 ? compact : compact.slice(0, 277) + '…';
  }

  const title1 = roi >= 2
    ? `${periodZh} AI 账单：回本 ${roi.toFixed(0)} 倍`
    : (personaZh ? `${periodZh} AI 账单：我是「${personaZh}」` : `${periodZh}和 ${R.agents.length} 个 AI 烧了 ${fmtTok(T.tokens, 'zh')}`);
  const title2 = `${periodZh} AI 账单：${fmtTok(T.tokens, 'zh')} tokens`;
  const safePunch = punchline
    ? redactText(punchline, { hideUsd, hideModels, models: R.models || [], lang: 'zh', redactVendors: hideModels })
    : '';
  const tagsLine = hideModels
    ? '#AI编程 #年度报告 #AgentReceipt #效率工具'
    : '#AI编程 #年度报告 #AgentReceipt #ClaudeCode #Codex #OpenCode';
  const lines = [
    `1) ${title1.slice(0, 20)}`,
    `2) ${title2.slice(0, 20)}`,
    '',
    `刚用本地日志打印了我的 ${periodZh} AI 编程年度报告（全程离线零上传）：`,
    personaZh ? `· 协作人格：${personaZh}${peakStr ? `（峰值 ${peakStr}）` : ''}` : null,
    `· 算力总量：${fmtTok(T.tokens, 'zh')} tokens（${T.active_days} 个活跃日，缓存重读 ${T.cache_share.toFixed(1)}%）`,
    `· 主力工位：${topA}${hideModels ? '' : ` × ${topM}`}`,
    subagents ? `· 并行调度：${fmtInt(subagents)} 个子代理` : null,
    topDomainZh ? `· 专注方向：${topDomainZh}` : null,
    keywords.length ? `· 年度关键词：${keywords.join(' / ')}` : null,
    !hideUsd ? `· API 估算价值：${fmtUsd(T.cost, 0)}${roi >= 1.2 ? `（订阅回本约 ${roi.toFixed(1)}×）` : '（非实付账单）'}` : null,
    safePunch ? `\n「${safePunch}」` : null,
    '',
    '一行命令本地生成：npx github:emmmdty/agentreceipt',
    tagsLine
  ].filter(Boolean);
  return lines.join('\n');
}
