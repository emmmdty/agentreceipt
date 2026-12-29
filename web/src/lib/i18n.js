import { fmtTok, fmtUsd, maskModelName, redactText } from './utils.js';

export const STYLES = [
  { id: 'bento', name_zh: '现代 Bento', name_en: 'Bento Minimal', desc_zh: 'Apple / Linear 极简卡片 + 热力墙', desc_en: 'Clean Linear-style grid + heatmap', tag_zh: 'X / 通用', tag_en: 'X / Clean' },
  { id: 'receipt', name_zh: '热敏小票', name_en: 'Thermal Receipt', desc_zh: '80mm 锯齿纸质小票 + 毒舌补刀', desc_en: '80mm serrated receipt + punchline', tag_zh: '小红书爆款', tag_en: 'Viral POS' },
  { id: 'editorial', name_zh: '瑞士杂志', name_en: 'Editorial Swiss', desc_zh: '暖纸感衬线大字 + 强网格 + 热力墙', desc_en: 'Warm paper Swiss grid + heatmap', tag_zh: '小红书高颜值', tag_en: 'Editorial' },
  { id: 'boarding', name_zh: '时光登机牌', name_en: 'Boarding Pass', desc_zh: '虚线撕票 + 航段日期 + 纪念日戳', desc_en: 'Perforated pass + milestone stamp', tag_zh: '仪式感', tag_en: 'Pass Stub' },
  { id: 'terminal', name_zh: '赛博终端', name_en: 'Cyber Terminal', desc_zh: '硬核等宽 + ASCII 进度条 + 扫描线', desc_en: 'Hardcore CLI + ASCII bars + CRT', tag_zh: '极客圈', tag_en: 'Dev CLI' }
];

export const FORMATS = [
  { id: 'xhs', w: 1080, h: 1440, ratio: '3:4', label_zh: '小红书 3:4', label_en: 'Poster 3:4', platform_zh: '小红书 / 公众号', platform_en: 'XHS / Portrait' },
  { id: 'x', w: 1600, h: 900, ratio: '16:9', label_zh: 'X 横卡 16:9', label_en: 'X Feed 16:9', platform_zh: 'X / Twitter', platform_en: 'X / Twitter' },
  { id: 'story', w: 1080, h: 1920, ratio: '9:16', label_zh: '竖屏 9:16', label_en: 'Story 9:16', platform_zh: '短视频 / IG', platform_en: 'Reels / Stories' },
  { id: 'square', w: 1080, h: 1080, ratio: '1:1', label_zh: '方图 1:1', label_en: 'Square 1:1', platform_zh: '朋友圈 / 即刻', platform_en: 'Social Square' }
];

export const STORY_SLIDES = [
  { id: 'cover', title_zh: '01 封面大字', title_en: '01 Cover Hook' },
  { id: 'numbers', title_zh: '02 核心总账', title_en: '02 The Numbers' },
  { id: 'heatmap', title_zh: '03 肝度热力墙', title_en: '03 Activity Wall' },
  { id: 'agents', title_zh: '04 谁在替你打工', title_en: '04 Agent Roster' },
  { id: 'models', title_zh: '05 年度模型', title_en: '05 Top Models' },
  { id: 'roi', title_zh: '06 回本账单', title_en: '06 Plan ROI' },
  { id: 'persona', title_zh: '07 使用者人格', title_en: '07 Coding Persona' },
  { id: 'receipt', title_zh: '08 结账小票', title_en: '08 Final Receipt' }
];

export const DICT = {
  zh: {
    demoBadge: '合成演示数据',
    localBadge: '100% 本地真实日志',
    nav: { persona: '人物画像', studio: '分享工作室', overview: '总览', heatmap: '热力墙', agents: 'Agent 账本', models: '模型货架', receipt: '小票与回本', quiz: '先猜后看', audit: '方法审计' },
    actions: {
      storyMode: '沉浸翻页',
      shareStudio: '一键出图',
      importJson: '导入 JSON',
      exportJson: '导出 JSON',
      light: '浅色',
      dark: '深色'
    },
    hero: {
      kicker: '每一笔 TOKEN 都有据可查',
      tokensLabel: '总计消耗 Token',
      costLabel: 'API 估算价值（非实付）',
      activeDays: '活跃天数',
      sessions: '有效会话',
      cacheRate: '缓存重读',
      streak: '最长连击',
      topAgent: '主力 Agent',
      topModel: '主力模型',
      ctaStudio: '打开分享工作室',
      ctaStory: '15 秒沉浸翻页',
      ctaReceipt: '打印热敏小票',
      trust: ['100% 本地离线', '零上传', '无需 API Key', '可复算收据']
    },
    studio: {
      eyebrow: 'SHARE STUDIO · 小红书 & X 发帖工作室',
      title: '换套设计风格，直接发小红书或 X。',
      sub: '5 套差异化视觉模板 × 4 种平台尺寸，所见即所得 2× Retina 高清导出、单选套图画廊、小红书标题与 X 短推一键复制。',
      styleLabel: '视觉风格 STYLE',
      formatLabel: '平台画幅 FORMAT',
      cardModeLabel: '内容视图 VIEW',
      singleCard: '总账主卡',
      personaCard: '人物画像卡',
      galleryMode: '8 张套图画廊',
      darkCard: '深色卡片',
      lightCard: '浅色卡片',
      privacy: '隐私脱敏',
      hideUsd: '隐藏金额',
      hideModels: '隐藏模型名',
      hidePersonal: '隐藏项目与引语',
      handlePlaceholder: '@handle 或署名（可选）',
      paidPlaceholder: '订阅实付',
      headlinePlaceholder: '自定义封面标题 / 补刀文案（留空自动生成）',
      shufflePunchline: '换一句补刀',
      downloadPng: '下载 2× PNG',
      copyImage: '复制图片',
      downloadSelectedZip: '打包已选套图 ZIP',
      recordReel: '录制 6 秒竖屏视频',
      copyXhsText: '复制小红书文案',
      copyXText: '复制 X 短推 (≤280)',
      copied: '已复制到剪贴板',
      pngSaved: '2× 高清 PNG 已导出',
      zipSaved: '2× 套图 ZIP 已打包下载',
      verifiedStamp: 'VERIFIED LOCAL LOGS · 0 UPLOAD'
    },
    sections: {
      personaEyebrow: 'PERSONA YEARBOOK · AI 协作人物画像',
      personaTitle: '不只是 Token 账单，这是你和 AI 共事一年的样子。',
      heatmapEyebrow: 'ACTIVITY WALL · 肝度日历',
      heatmapTitle: '每一格高亮，都是和 AI 并肩写代码的一天。',
      trendTitle: '用量趋势',
      byTokens: '按 Tokens',
      byCost: '按 API 估值',
      agentsEyebrow: 'AGENT LEDGERS · 谁在替你打工',
      agentsTitle: '多 Agent 真实账本',
      modelsEyebrow: 'MODEL SPECTRUM · 模型货架',
      modelsTitle: '跨工具合并的模型排行',
      receiptEyebrow: 'RECEIPT & ROI · 结账与回本',
      receiptTitle: '你的订阅到底“回本”了几倍？',
      roiInputLabel: '输入当前周期订阅/套餐实付金额',
      roiResult: '估算回本倍数',
      quizEyebrow: 'GUESS YOUR STATS · 先猜后看',
      quizTitle: '考考你，真的了解自己的 AI 用法吗？',
      auditEyebrow: 'METHOD & AUDIT · 口径与审计',
      auditTitle: '数字从哪来，差额写在哪。'
    }
  },
  en: {
    demoBadge: 'SYNTHETIC DEMO',
    localBadge: '100% LOCAL VERIFIED',
    nav: { persona: 'Persona', studio: 'Studio', overview: 'Overview', heatmap: 'Heatmap', agents: 'Agents', models: 'Models', receipt: 'ROI', quiz: 'Quiz', audit: 'Audit' },
    actions: {
      storyMode: 'Story',
      shareStudio: 'Share Studio',
      importJson: 'Load JSON',
      exportJson: 'Export JSON',
      light: 'Light',
      dark: 'Dark'
    },
    hero: {
      kicker: 'EVERY TOKEN BACKED BY LOCAL LOGS',
      tokensLabel: 'Total Tokens',
      costLabel: 'Est. API Value (not bill)',
      activeDays: 'Active Days',
      sessions: 'Sessions',
      cacheRate: 'Cache Read',
      streak: 'Best Streak',
      topAgent: 'Top Agent',
      topModel: 'Top Model',
      ctaStudio: 'Open Share Studio',
      ctaStory: 'Play Story Mode',
      ctaReceipt: 'Print Thermal Receipt',
      trust: ['100% Local Offline', 'Zero Upload', 'No API Keys', 'Verifiable Receipt']
    },
    studio: {
      eyebrow: 'SHARE STUDIO · READY FOR X & XHS',
      title: 'Pick a real design style. Post straight to X or Xiaohongshu.',
      sub: '5 distinct visual grammars × 4 platform ratios. Crisp 2× Retina PNG export, pickable 8-slide carousel gallery, and ready-to-post copy.',
      styleLabel: 'VISUAL STYLE',
      formatLabel: 'PLATFORM RATIO',
      cardModeLabel: 'OUTPUT VIEW',
      singleCard: 'Receipt Hero',
      personaCard: 'Persona Card',
      galleryMode: '8-Slide Carousel',
      darkCard: 'Dark Card',
      lightCard: 'Light Card',
      privacy: 'Privacy',
      hideUsd: 'Hide USD',
      hideModels: 'Hide Models',
      hidePersonal: 'Hide Personal',
      handlePlaceholder: '@handle (optional)',
      paidPlaceholder: 'Plan spend',
      headlinePlaceholder: 'Custom headline / punchline (optional)',
      shufflePunchline: 'Shuffle',
      downloadPng: 'Download 2× PNG',
      copyImage: 'Copy PNG',
      downloadSelectedZip: 'Download ZIP',
      recordReel: 'Export 6s Reel',
      copyXhsText: 'Copy XHS Caption',
      copyXText: 'Copy X Post (≤280)',
      copied: 'Copied to clipboard',
      pngSaved: '2× Retina PNG saved',
      zipSaved: '2× Carousel ZIP downloaded',
      verifiedStamp: 'VERIFIED LOCAL LOGS · 0 UPLOAD'
    },
    sections: {
      personaEyebrow: 'PERSONA YEARBOOK · CODING ARCHETYPE',
      personaTitle: 'More than a token ledger — how you actually collaborate with AI.',
      heatmapEyebrow: 'ACTIVITY WALL · CONTRIBUTION GRAPH',
      heatmapTitle: 'Every darker square is a day shipped with AI.',
      trendTitle: 'Usage Timeline',
      byTokens: 'Tokens',
      byCost: 'Est. API USD',
      agentsEyebrow: 'AGENT LEDGERS',
      agentsTitle: 'Who actually wrote the code',
      modelsEyebrow: 'MODEL SPECTRUM',
      modelsTitle: 'Cross-agent model leaderboard',
      receiptEyebrow: 'RECEIPT & PLAN ROI',
      receiptTitle: 'Did your AI subscriptions pay for themselves?',
      roiInputLabel: 'Enter your actual subscription spend for this period',
      roiResult: 'Estimated ROI Multiple',
      quizEyebrow: 'GUESS YOUR STATS',
      quizTitle: 'How well do you know your own AI habits?',
      auditEyebrow: 'METHOD & AUDIT',
      auditTitle: 'Where every number comes from.'
    }
  }
};

export function generateSocialCopy(R, { platform = 'xhs', hideUsd = false, hideModels = false, hidePersonal = true, paidUsd = 0, punchline = '' } = {}) {
  const T = R.totals;
  const isX = platform === 'x';
  const lang = isX ? 'en' : 'zh';
  const periodZh = R.meta.period?.label_zh || `${R.meta.year}年度`;
  const periodEn = R.meta.period?.label_en || `${R.meta.year}`;
  const topModel = maskModelName(T.top_model, 0, { hideModels, lang });
  const topAgent = T.top_agent_name || R.agents[0]?.name || 'AI Agent';
  const roi = !hideUsd && paidUsd > 0 && T.cost > 0 ? (T.cost / paidUsd).toFixed(1) : null;
  const redactOpts = { hideUsd, hideModels, models: R.models, lang, redactVendors: hideModels };
  const safePunch = punchline ? redactText(punchline, redactOpts) : '';

  const personaZh = R.persona?.name || '';
  const personaEn = R.persona?.en || R.persona?.name || '';
  const peakHour = R.profile?.rhythm?.peak_hour;
  const chronotypeZh = R.profile?.rhythm?.chronotype_label || '';
  const chronotypeEn = R.profile?.rhythm?.chronotype_label_en || '';
  const rawKeywords = Array.isArray(R.profile?.focus?.keywords) ? R.profile.focus.keywords : [];
  const safeKeywords = rawKeywords
    .slice(0, 3)
    .map(k => redactText(k?.term || '', redactOpts).trim())
    .filter(k => k && k !== '••••' && k !== '主力模型' && k !== 'Top Model');
  void hidePersonal; // Quotes and real project names are never injected into social copy

  if (platform === 'xhs') {
    const shortPeriod = periodZh.replace(/\s+/g, '');
    const rawT1 = roi
      ? `${shortPeriod}AI账单：订阅回本${roi}倍！`
      : (personaZh ? `${shortPeriod}AI人格：${personaZh}` : `${shortPeriod}AI账单：烧了${fmtTok(T.tokens, 'zh')}Token`);
    const rawT2 = personaZh
      ? `测出AI编程人格「${personaZh}」！`
      : `${R.agents.length}个AI写代码实测：谁在替我打工？`;
    const t1 = rawT1.length <= 20 ? rawT1 : rawT1.slice(0, 20);
    const t2 = rawT2.length <= 20 ? rawT2 : rawT2.slice(0, 20);
    const tags = hideModels
      ? '#AI编程 #AI年度报告 #VibeCoding #独立开发 #程序员日常 #AgentReceipt'
      : '#AI编程 #AI年度报告 #ClaudeCode #VibeCoding #独立开发 #AgentReceipt';
    const rhythmPart = peakHour != null
      ? `（峰值 ${String(peakHour).padStart(2, '0')}:00${chronotypeZh ? ` · ${chronotypeZh}` : ''}）`
      : '';
    const lines = [
      `【标题候选（≤20字）】`,
      `1) ${t1}`,
      `2) ${t2}`,
      '',
      `【正文】`,
      `从本机日志拉了份【${periodZh} AI 协作人物年报】，每笔 token 都有据可查：`,
      personaZh ? `• 人物原型：「${personaZh}」${rhythmPart}` : null,
      `• 总消耗：${fmtTok(T.tokens, 'zh')} tokens（活跃 ${T.active_days} 天 · 最长连击 ${T.best_streak?.days || 0} 天）`,
      `• 主力工位：${topAgent}（共 ${R.agents.length} 个 Agent）`,
      `• 主力模型：${topModel}（缓存重读 ${T.cache_share.toFixed(1)}%）`,
      !hideUsd ? `• API 估算价值：${fmtUsd(T.cost, 0)}${roi ? `，按实付折算回本 ${roi}×` : '（订阅制真香）'}` : null,
      safeKeywords.length ? `• 年度关键词：${safeKeywords.join(' / ')}` : null,
      safePunch ? `• 账单评语：${safePunch}` : null,
      '',
      '100% 本地离线生成、零上传不泄密，用开源工具 AgentReceipt 一条命令就能出同款小票与人物画像：',
      'npx github:emmmdty/agentreceipt --range 30d --style receipt',
      '评论区晒晒你们的 AI 人格和账单 👇',
      '',
      tags
    ].filter(x => x !== null);
    return lines.join('\n');
  }

  // Strictly <= 280 chars for X free tier, always preserving the CLI command footer!
  const cmdFooter = '\n\nnpx github:emmmdty/agentreceipt';
  const costPart = !hideUsd
    ? ` · ${fmtUsd(T.cost, 0)} API value${roi ? ` (${roi}x ROI)` : ''}`
    : ` · ${T.cache_share.toFixed(1)}% cache hit`;
  const personaLine = personaEn
    ? `Archetype: ${personaEn}${peakHour != null ? ` · Peak ${String(peakHour).padStart(2, '0')}:00` : (chronotypeEn ? ` · ${chronotypeEn}` : '')}`
    : `Top: ${topAgent} + ${topModel}`;
  const kwLine = safeKeywords.length ? ` · Keywords: ${safeKeywords.slice(0, 2).join(', ')}` : '';
  const body = [
    `My ${periodEn} AI coding receipt (100% local logs):`,
    personaLine,
    `${fmtTok(T.tokens, 'en')} tokens · ${R.agents.length} agents · ${T.active_days}d${costPart}`,
    `Top: ${topAgent} + ${topModel}${kwLine}`
  ].join('\n');
  const maxBody = 280 - cmdFooter.length;
  const trimmedBody = body.length <= maxBody ? body : body.slice(0, maxBody - 1) + '…';
  return trimmedBody + cmdFooter;
}
