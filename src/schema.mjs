// Shared metadata, model-family rules and persona logic.

export const VERSION = '0.1.0';
export const CCUSAGE_VERSION = '20.1.4';

export const DEFAULT_SOURCES = ['claude', 'codex', 'opencode', 'antigravity', 'dsh', 'pi', 'gemini', 'copilot'];

export const SOURCE_META = {
  claude: { key: 'claude', name: 'Claude Code', short: 'Claude', color: '#e07a4f', desc: 'Anthropic 官方 CLI。按日志里的 model 字段归属：官方 claude* 与第三方模型分开计。', note: '读取 Claude Code 本地 JSONL 转写（ccusage claude）。' },
  codex: { key: 'codex', name: 'Codex', short: 'Codex', color: '#2bb98a', desc: 'OpenAI 官方 CLI。默认 GPT 系列；若路由到第三方模型，按日志 model 字段归属。', note: '读取 ~/.codex/sessions（ccusage codex）。' },
  opencode: { key: 'opencode', name: 'OpenCode', short: 'OpenCode', color: '#6f8cff', desc: '多模型开源编码 Agent，默认只读取本机 opencode.db。', note: '读取本地 OpenCode 数据库（ccusage opencode）。' },
  antigravity: { key: 'antigravity', name: 'Antigravity', short: 'Antigravity', color: '#b183f2', desc: 'Google Antigravity 本地会话库，主力通常是 Gemini 系列。', note: '读取 Antigravity 本地会话（ccusage antigravity）。' },
  dsh: { key: 'dsh', name: 'DeepSeek Harness', short: 'DSH', color: '#2bb3c7', desc: 'DeepSeek Harness 本地会话，常见为 deepseek-v4.1-flash。', note: '读取 DSH 本地会话（ccusage dsh）。' },
  pi: { key: 'pi', name: 'Pi', short: 'Pi', color: '#f47fb2', desc: 'pi-coding-agent 会话，按每条消息的 usage 字段统计。', note: '读取 ~/.pi/agent/sessions（ccusage pi）。' },
  gemini: { key: 'gemini', name: 'Gemini CLI', short: 'Gemini', color: '#8aa0ff', desc: 'Gemini CLI 本地会话文件。没有会话记录时不会计入。', note: '读取 Gemini CLI 本地会话（ccusage gemini）。' },
  copilot: { key: 'copilot', name: 'Copilot CLI', short: 'Copilot', color: '#8d98a8', desc: 'GitHub Copilot CLI 本地用量。', note: '读取 Copilot CLI 本地会话（ccusage copilot）。' },
  amp: { key: 'amp', name: 'Amp', short: 'Amp', color: '#a3d977', desc: '', note: 'ccusage amp' },
  droid: { key: 'droid', name: 'Droid', short: 'Droid', color: '#c9a37a', desc: '', note: 'ccusage droid' },
  hermes: { key: 'hermes', name: 'Hermes', short: 'Hermes', color: '#d59bf5', desc: '', note: 'ccusage hermes' },
  goose: { key: 'goose', name: 'Goose', short: 'Goose', color: '#f2a65a', desc: '', note: 'ccusage goose' },
  kilo: { key: 'kilo', name: 'Kilo Code', short: 'Kilo', color: '#70d6a8', desc: '', note: 'ccusage kilo' },
  kimi: { key: 'kimi', name: 'Kimi CLI', short: 'Kimi', color: '#7fd3ff', desc: '', note: 'ccusage kimi' },
  qwen: { key: 'qwen', name: 'Qwen CLI', short: 'Qwen', color: '#b39ddb', desc: '', note: 'ccusage qwen' },
  cline: { key: 'cline', name: 'Cline', short: 'Cline', color: '#f78fb3', desc: '', note: 'ccusage cline' },
  openclaw: { key: 'openclaw', name: 'OpenClaw', short: 'OpenClaw', color: '#e07a5f', desc: '', note: 'ccusage openclaw' },
  grok: { key: 'grok', name: 'Grok Build', short: 'Grok', color: '#d8dde8', desc: '', note: 'ccusage grok' },
  zcode: { key: 'zcode', name: 'ZCode', short: 'ZCode', color: '#9f8cff', desc: '', note: 'ccusage zcode' }
};

const FALLBACK_COLORS = ['#e07a4f', '#2bb98a', '#6f8cff', '#b183f2', '#2bb3c7', '#f47fb2', '#8aa0ff', '#ffcf70', '#9ed36a', '#ff9677'];

export function sourceMeta(key, index = 0) {
  if (SOURCE_META[key]) return SOURCE_META[key];
  const name = key.charAt(0).toUpperCase() + key.slice(1);
  return { key, name, short: name, color: FALLBACK_COLORS[index % FALLBACK_COLORS.length], desc: '通过 ccusage 读取的本地来源。', note: `ccusage ${key}` };
}

export const FAMILY_COLORS = {
  'OpenAI': '#1fa57a', 'Anthropic': '#de6b3f', 'DeepSeek': '#5aa9ff', '智谱 GLM': '#f2b84b',
  'Google': '#a565e8', '小米 MiMo': '#ff8fb3', 'OpenCode Go · HY4': '#9aa7ff', 'MiniMax': '#f7d154',
  '月之暗面': '#c7a6ff', '豆包': '#4ad6c4', '系统合成': '#6f7a8e', '其他': '#5f6979'
};

export function modelFamily(model) {
  const m = String(model || '').toLowerCase();
  if (m.startsWith('gpt-') || m.startsWith('codex') || m.startsWith('o1') || m.startsWith('o3') || m.startsWith('o4')) return 'OpenAI';
  if (m.startsWith('claude')) return 'Anthropic';
  if (m.startsWith('gemini')) return 'Google';
  if (m.startsWith('deepseek')) return 'DeepSeek';
  if (m.startsWith('glm') || m.startsWith('chatglm')) return '智谱 GLM';
  if (m.startsWith('minimax') || m.startsWith('muse')) return 'MiniMax';
  if (m.startsWith('mimo')) return '小米 MiMo';
  if (m.startsWith('hy4')) return 'OpenCode Go · HY4';
  if (m.startsWith('kimi')) return '月之暗面';
  if (m.startsWith('doubao')) return '豆包';
  if (m === '<synthetic>') return '系统合成';
  return '其他';
}

/**
 * Deterministic persona rules. No psychological claims: every persona is derived
 * from measurable usage shape only.
 */
export function pickPersona({ agentsCount = 0, cacheShare = 0, topShare = 0, activeDays = 0, tokens = 0 }) {
  if (agentsCount >= 3 && cacheShare >= 92) {
    return {
      name: '上下文炼金术士', en: 'THE CONTEXT ALCHEMIST',
      tagline: `把 ${cacheShare.toFixed(1)}% 的上下文反复回炉，用缓存把 ${(tokens / 1e9).toFixed(2)}B 压成一张能看的账单。`,
      traits: ['缓存重读：旧账反复过堂', `多线编排：${agentsCount} 个 Agent 同时开工`, '成本敏感：贵模型只留给硬任务', `验证驱动：${activeDays} 个活跃日都有记录`]
    };
  }
  if (agentsCount >= 3) {
    return {
      name: '多线编排者', en: 'THE MULTI-AGENT CONDUCTOR',
      tagline: '一双手同时开了好几个工位，让不同 Agent 各干各的活。',
      traits: [`多线并行：${agentsCount} 个 Agent`, `主力占比 ${topShare.toFixed(1)}%`, '工具换得勤，账还能合上', '边用边比较，边比较边迁移']
    };
  }
  if (agentsCount === 1 && topShare >= 85) {
    return {
      name: '专一主力派', en: 'THE LOYALIST',
      tagline: '一个工位干到底，把熟悉的工具用成基础设施。',
      traits: [`单一主力：${topShare.toFixed(1)}%`, `缓存重读 ${cacheShare.toFixed(1)}%`, '流程稳定，切换成本低', '账单集中，也更容易看懂']
    };
  }
  if (activeDays >= 200) {
    return {
      name: '全年在线选手', en: 'THE RELENTLESS SHIPPER',
      tagline: `一年 ${activeDays} 个活跃日，把 AI 用成日常基础设施。`,
      traits: [`活跃日 ${activeDays} 天`, `缓存重读 ${cacheShare.toFixed(1)}%`, '稳定输出，偶尔爆发', '不用工具反而不习惯']
    };
  }
  return {
    name: '稳健建造者', en: 'THE STEADY BUILDER',
    tagline: '不追求最猛的单日峰值，按自己的节奏把活干完。',
    traits: [`活跃日 ${activeDays} 天`, `${agentsCount} 个 Agent 协作`, `缓存重读 ${cacheShare.toFixed(1)}%`, '用得上就用，不迷信模型']
  };
}

export const TOKEN_RULE = 'total 以 ccusage 各来源的 totalTokens 为准；四项拆解 = 新输入 + 缓存读取 + 缓存写入 + 输出，全部来自各工具本地日志中记录的 provider usage 字段（不是本地 tokenizer 估算）。多数来源四项之和等于 totalTokens；OpenCode / Antigravity 等来源的 totalTokens 可能包含 reasoning token 或采用不同口径，差额列为「未拆解 / 推理差额」，不强行配平。模型排行按 modelBreakdowns 汇总，其合计与 totalTokens 的差额不会归入任何模型。';
export const COST_RULE = '费用是“混合口径”的估算价值：通过 ccusage 按 API 标价计算（ccusage 的内置价格表），不是订阅实付，也不包含免费额度、套餐内含时长或中转站折扣。不能横向用费用占比推真实单价。';

export const AUDIT_LIMITS = [
  '只统计本机日志里仍然存在的记录；换过电脑、清过日志或没开启记录的部分不会出现，也不会补零或凭空估算。',
  '1 月 1 日之前的用量不在本报告范围内；当前年份会截止到运行当天，不预测未来。',
  '不同工具的 token 字段口径并不完全一致：多数来源的 totalTokens 与“四项相加”一致，OpenCode / Antigravity 等可能包含 reasoning token。本工具直接使用 ccusage 给出的 totalTokens，并在模型明细中按 modelBreakdowns 汇总。',
  '费用不是账单。订阅（Claude Pro / ChatGPT 套餐等）、免费模型、账号池或中转站都可能让真实支出与 API 估算差很多。',
  '同一段对话被复制到多个会话文件时，不同工具的原始日志可能重复记录；本工具依赖 ccusage 的官方去重逻辑，不会额外二次纠重。'
];

export function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
export function safeDiv(a, b) { return b ? a / b : 0; }
