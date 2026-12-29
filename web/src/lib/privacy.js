/**
 * Pure report privacy redaction helpers for frontend UI and JSON export.
 * Mirrors backend src/persona.mjs applyProfilePrivacy() without Node dependencies
 * so it works identically in both browser bundles and node:test suites.
 */

export const MONEY_RE = /(?:(?:[$¥￥€£]|USD|CNY|RMB)\s?\d[\d,]*(?:\.\d+)?[kKmM]?|\d[\d,]*(?:\.\d+)?\s?(?:dollars?|bucks?|eur|gbp|美元|美金|人民币|元|USD|CNY|RMB))/gi;
export const VENDOR_MODEL_RE = /\b(?:claude[\w.-]*|opus[\w.-]*|sonnet[\w.-]*|haiku[\w.-]*|gpt-[\w.-]+|o[134](?:-[\w.-]+)?|deepseek[\w.-]*|gemini[\w.-]*|glm[\w.-]*|minimax[\w.-]*|kimi[\w.-]*|mimo[\w.-]*|doubao[\w.-]*|hy4[\w.-]*)\b/gi;

export function redactText(text, { hideUsd = false, hideModels = false, models = [], lang = 'zh', redactVendors = false } = {}) {
  let out = String(text == null ? '' : text);
  if (hideUsd) out = out.replace(MONEY_RE, '••••');
  if (hideModels) {
    const ph = lang === 'en' ? 'Top Model' : '主力模型';
    if (Array.isArray(models)) {
      const sorted = models
        .filter(m => m && m.model)
        .map(m => String(m.model))
        .sort((a, b) => b.length - a.length);
      for (const name of sorted) {
        out = out.split(name).join(ph);
      }
    }
    if (redactVendors) {
      out = out.replace(VENDOR_MODEL_RE, ph);
    }
  }
  return out;
}

export function maskModelName(model, idx = 0, { hideModels = false, lang = 'zh' } = {}) {
  if (!hideModels) return String(model || '—');
  return lang === 'en' ? `Model #${idx + 1}` : `模型 #${idx + 1}`;
}

export function maskFamilyName(family, idx = 0, { hideModels = false, lang = 'zh' } = {}) {
  if (!hideModels) return String(family || '—');
  return lang === 'en' ? `Family #${idx + 1}` : `模型家族 #${idx + 1}`;
}

/**
 * Deeply redact a full AgentReceipt report object for JSON export or sharing.
 * Ensures Hide USD / Hide Models / Hide Personal (projects + quotes) leave zero leaked fields.
 */
export function applyReportPrivacy(report, { hideUsd = false, hideModels = false, hidePersonal = false, hideProjects, hideQuotes } = {}) {
  if (!report || typeof report !== 'object') return report;
  const effHideProjects = hideProjects !== undefined ? Boolean(hideProjects) : Boolean(hidePersonal);
  const effHideQuotes = hideQuotes !== undefined ? Boolean(hideQuotes) : Boolean(hidePersonal);
  const r = structuredClone ? structuredClone(report) : JSON.parse(JSON.stringify(report));

  const modelNamesRanked = Array.isArray(r.models)
    ? r.models.filter(m => m && m.model).map(m => String(m.model))
    : [];
  const modelMap = new Map(modelNamesRanked.map((m, i) => [m, `Model #${i + 1}`]));
  const modelNamesByLen = modelNamesRanked.slice().sort((a, b) => b.length - a.length);
  const familyNames = Array.isArray(r.families)
    ? r.families.filter(f => f && f.family).map(f => String(f.family))
    : [];
  const familyMap = new Map(familyNames.map((f, i) => [f, `Family #${i + 1}`]));

  const scrubStr = s => {
    if (s == null) return s;
    let out = String(s);
    if (hideUsd) out = out.replace(MONEY_RE, '••••');
    if (hideModels) {
      for (const name of modelNamesByLen) out = out.split(name).join(modelMap.get(name) || 'Model');
      out = out.replace(VENDOR_MODEL_RE, 'Model');
    }
    return out;
  };
  const scrubArr = arr => (Array.isArray(arr) ? arr.map(scrubStr) : arr);

  if (hideUsd) {
    if (r.meta) r.meta.paid = null;
    if (r.totals) {
      r.totals.cost = null;
      r.totals.avg_cost_per_active_day = null;
      if (r.totals.peak_day && typeof r.totals.peak_day === 'object') r.totals.peak_day.cost = null;
      if (r.totals.peak_month && typeof r.totals.peak_month === 'object') r.totals.peak_month.cost = null;
    }
    if (Array.isArray(r.agents)) {
      for (const a of r.agents) {
        if (!a || typeof a !== 'object') continue;
        a.cost = null;
        a.share_cost = null;
        a.monthly_avg_cost = null;
        if (Array.isArray(a.monthly_cost)) a.monthly_cost = a.monthly_cost.map(() => null);
      }
    }
    if (r.monthly && Array.isArray(r.monthly.cost_total)) r.monthly.cost_total = r.monthly.cost_total.map(() => null);
    if (Array.isArray(r.daily)) {
      for (const d of r.daily) {
        if (d && typeof d === 'object') d.cost = null;
      }
    }
    if (r.superlatives && typeof r.superlatives === 'object') r.superlatives.peak_cost_day = null;
    if (r.first_use?.decade && typeof r.first_use.decade === 'object') r.first_use.decade.cost = null;
    if (Array.isArray(r.audit?.sources)) {
      for (const s of r.audit.sources) {
        if (s && typeof s === 'object') s.cost = null;
      }
    }
  }

  if (hideModels) {
    if (r.totals) r.totals.top_model = modelMap.get(r.totals.top_model) || 'Model #1';
    if (Array.isArray(r.models)) {
      r.models.forEach((m, i) => {
        if (!m || typeof m !== 'object') return;
        m.model = modelMap.get(m.model) || `Model #${i + 1}`;
        m.family = familyMap.get(m.family) || `Family #${i + 1}`;
      });
    }
    if (Array.isArray(r.families)) {
      r.families.forEach((f, i) => {
        if (f && typeof f === 'object') f.family = familyMap.get(f.family) || `Family #${i + 1}`;
      });
    }
    if (Array.isArray(r.agents)) {
      for (const a of r.agents) {
        if (a && Array.isArray(a.top_models)) {
          a.top_models.forEach((tm, i) => {
            if (!tm || typeof tm !== 'object') return;
            tm.model = modelMap.get(tm.model) || `Model #${i + 1}`;
            tm.family = familyMap.get(tm.family) || `Family #${i + 1}`;
          });
        }
      }
    }
  }

  if (hideUsd || hideModels) {
    if (r.persona && typeof r.persona === 'object') {
      r.persona.tagline = scrubStr(r.persona.tagline);
      r.persona.tagline_en = scrubStr(r.persona.tagline_en);
      r.persona.traits = scrubArr(r.persona.traits);
      r.persona.traits_en = scrubArr(r.persona.traits_en);
      if (Array.isArray(r.persona.evidence)) {
        for (const ev of r.persona.evidence) {
          if (!ev || typeof ev !== 'object') continue;
          ev.value = scrubStr(ev.value);
          ev.detail = scrubStr(ev.detail);
          ev.detail_en = scrubStr(ev.detail_en);
        }
      }
      if (r.persona.secondary && typeof r.persona.secondary === 'object') {
        r.persona.secondary.reason = scrubStr(r.persona.secondary.reason);
        r.persona.secondary.reason_en = scrubStr(r.persona.secondary.reason_en);
      }
      if (Array.isArray(r.persona.scores)) {
        for (const sc of r.persona.scores) {
          if (!sc || typeof sc !== 'object') continue;
          sc.matched_rule = scrubStr(sc.matched_rule);
          sc.matched_rule_en = scrubStr(sc.matched_rule_en);
        }
      }
      if (Array.isArray(r.persona.catalog)) {
        for (const ct of r.persona.catalog) {
          if (!ct || typeof ct !== 'object') continue;
          ct.matched_rule = scrubStr(ct.matched_rule);
          ct.matched_rule_en = scrubStr(ct.matched_rule_en);
        }
      }
    }
    if (r.punchlines && typeof r.punchlines === 'object') {
      r.punchlines.zh = scrubArr(r.punchlines.zh);
      r.punchlines.en = scrubArr(r.punchlines.en);
    }
    if (Array.isArray(r.agents)) {
      for (const a of r.agents) {
        if (!a || typeof a !== 'object') continue;
        if (a.description) a.description = scrubStr(a.description);
        if (a.description_en) a.description_en = scrubStr(a.description_en);
      }
    }
    if (Array.isArray(r.first_use?.encounters)) {
      for (const e of r.first_use.encounters) {
        if (e && e.note) e.note = scrubStr(e.note);
      }
    }
    if (Array.isArray(r.audit?.sources)) {
      for (const s of r.audit.sources) {
        if (s && s.note) s.note = scrubStr(s.note);
      }
    }
  }

  if (r.profile && typeof r.profile === 'object') {
    if (effHideProjects && r.profile.focus && Array.isArray(r.profile.focus.projects)) {
      r.profile.focus.projects = r.profile.focus.projects.map(p => (p && typeof p === 'object' ? { ...p, name: null } : p));
      if (r.profile.privacy && typeof r.profile.privacy === 'object') {
        r.profile.privacy.projects_mode = 'anonymized';
      }
    }
    if (effHideQuotes && r.profile.collaboration && typeof r.profile.collaboration === 'object') {
      r.profile.collaboration.quotes = [];
      if (r.profile.privacy && typeof r.profile.privacy === 'object') {
        r.profile.privacy.quotes_included = false;
      }
      if (r.profile.coverage?.capabilities && typeof r.profile.coverage.capabilities === 'object') {
        r.profile.coverage.capabilities.quotes = false;
      }
    }
    if (hideUsd || hideModels) {
      if (Array.isArray(r.profile.collaboration?.quotes)) {
        for (const q of r.profile.collaboration.quotes) {
          if (q && typeof q === 'object' && q.text != null) q.text = scrubStr(q.text);
        }
      }
      if (Array.isArray(r.profile.collaboration?.style_tags)) {
        for (const tag of r.profile.collaboration.style_tags) {
          if (!tag || typeof tag !== 'object') continue;
          if (tag.evidence != null) tag.evidence = scrubStr(tag.evidence);
          if (tag.evidence_en != null) tag.evidence_en = scrubStr(tag.evidence_en);
        }
      }
      if (Array.isArray(r.profile.focus?.projects)) {
        for (const p of r.profile.focus.projects) {
          if (p && typeof p === 'object' && p.name != null) p.name = scrubStr(p.name);
        }
      }
      if (Array.isArray(r.profile.focus?.keywords)) {
        for (const kw of r.profile.focus.keywords) {
          if (kw && typeof kw === 'object' && kw.term != null) kw.term = scrubStr(kw.term);
        }
      }
      if (r.profile.narrative?.roasts && typeof r.profile.narrative.roasts === 'object') {
        r.profile.narrative.roasts.zh = scrubArr(r.profile.narrative.roasts.zh);
        r.profile.narrative.roasts.en = scrubArr(r.profile.narrative.roasts.en);
      }
      if (r.profile.narrative?.ai_letter && typeof r.profile.narrative.ai_letter === 'object') {
        const lt = r.profile.narrative.ai_letter;
        if (lt.title != null) lt.title = scrubStr(lt.title);
        if (lt.title_en != null) lt.title_en = scrubStr(lt.title_en);
        lt.paragraphs = scrubArr(lt.paragraphs);
        lt.paragraphs_en = scrubArr(lt.paragraphs_en);
        if (lt.signoff != null) lt.signoff = scrubStr(lt.signoff);
        if (lt.signoff_en != null) lt.signoff_en = scrubStr(lt.signoff_en);
      }
      if (Array.isArray(r.profile.narrative?.achievements)) {
        for (const a of r.profile.narrative.achievements) {
          if (!a || typeof a !== 'object') continue;
          a.evidence = scrubStr(a.evidence);
          a.evidence_en = scrubStr(a.evidence_en);
        }
      }
      if (Array.isArray(r.profile.narrative?.monthly_highlights)) {
        for (const h of r.profile.narrative.monthly_highlights) {
          if (!h || typeof h !== 'object') continue;
          h.summary = scrubStr(h.summary);
          h.summary_en = scrubStr(h.summary_en);
        }
      }
      if (Array.isArray(r.profile.collaboration?.agent_migrations)) {
        for (const m of r.profile.collaboration.agent_migrations) {
          if (!m || typeof m !== 'object') continue;
          m.summary = scrubStr(m.summary);
          m.summary_en = scrubStr(m.summary_en);
        }
      }
    }
  }
  return r;
}
