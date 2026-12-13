// Uploaded essays have OCR page boundaries. Compare only whitespace, never replace words,
// punctuation, spelling or case. Return the actual substring for redpen and the evidence check.
function locate(answer, quote) {
  if (typeof quote !== 'string' || !quote.trim() || quote.length > 1000) return null;
  if (answer.includes(quote)) return quote;
  const escaped = quote
    .trim()
    .split(/\s+/)
    .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp(escaped.join('\\s+')).exec(answer)?.[0] ?? null;
}

function unavailable(id) {
  return {
    competency_id: id,
    status: 'nicht_beurteilbar',
    level: null,
    points: null,
    quote: null,
    reason: 'Für diesen Punkt war kein sicherer Beleg zuzuordnen.',
    next_action: null,
    evidence_ids: [],
  };
}

// A faulty item must not throw away the rest. The shared validator still verifies
// every scored criterion, quote, reference, correction and the final total.
export function validateExternal(value, context, answer, validate) {
  if (
    !Array.isArray(value.criteria) ||
    !Array.isArray(value.language_errors) ||
    !Array.isArray(value.style_suggestions)
  )
    throw Error('Auswertungsformat');
  const ids = Object.keys(context.weights);
  const base = {
    ...value,
    criteria: [],
    language_errors: [],
    style_suggestions: [],
    revision_comparison: null,
    expert_hint:
      typeof value.expert_hint === 'string' && value.expert_hint.trim() && value.expert_hint.length <= 1000
        ? value.expert_hint
        : null,
  };
  const check = (v, weights) => validate(v, { ...context, weights }, answer, { daily: true });
  // Check global feedback once before isolating individual failures.
  check(base, {});
  let omitted = 0;
  const valid = [];
  const criteria = ids.map((id) => {
    const candidates = value.criteria.filter((x) => x?.competency_id === id);
    if (candidates.length === 1) {
      const c = { ...candidates[0] };
      if (typeof c.next_action === 'string' && !c.next_action.trim()) c.next_action = null;
      if (Array.isArray(c.evidence_ids)) c.evidence_ids = [...new Set(c.evidence_ids)];
      if (c.status === 'beobachtet') c.quote = locate(answer, c.quote);
      else if (['nicht_gefordert', 'nicht_beurteilbar', 'nicht_gezeigt'].includes(c.status)) {
        c.quote = null;
        c.level = null;
        c.points = c.status === 'nicht_gezeigt' ? 0 : null;
      }
      try {
        check({ ...base, criteria: [c] }, { [id]: context.weights[id] });
        valid.push(c);
        return c;
      } catch {
        /* Leave this criterion open, without attributing unsupported sources. */
      }
    }
    omitted++;
    return unavailable(id);
  });
  const clean = { ...base, criteria: valid };
  for (const [key, limit] of [
    ['language_errors', 40],
    ['style_suggestions', 6],
  ]) {
    const entries = value[key];
    for (const entry of entries.slice(0, limit)) {
      const quote = locate(answer, entry?.quote);
      if (!quote || /\[unklar\]/i.test(quote)) {
        omitted++;
        continue;
      }
      const item = { ...entry, quote };
      try {
        check({ ...base, [key]: [item] }, {});
        clean[key].push(item);
      } catch {
        omitted++;
      }
    }
    omitted += Math.max(0, entries.length - limit);
  }
  const weights = Object.fromEntries(valid.map((c) => [c.competency_id, context.weights[c.competency_id]]));
  const result = check(clean, weights);
  if (!valid.length && !result.language_errors.length && !result.style_suggestions.length)
    throw Error('Keine prüfbaren Belege');
  if (valid.length !== ids.length) {
    result.total = null;
    result.criteria = criteria.map((c) => ({ ...c, weight: context.weights[c.competency_id] }));
  }
  if (omitted)
    result.reviewNotice =
      'Einzelne Hinweise ließen sich nicht sicher belegen. Du siehst die überprüfbaren Teile der Korrektur.';
  return result;
}
