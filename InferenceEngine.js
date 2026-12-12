// InferenceEngine.js - forward chaining with certainty factors
const InferenceEngine = (() => {
  let RULES = [];

  async function load(url) {
    const res = await fetch(url || "kb.json");
    const kb = await res.json();
    RULES = kb.rules;
    return RULES.length;
  }

  function senderType(sender) {
    const s = (sender || "").replace(/[\s-]/g, "");
    return /^(\+?254|0)?[17]\d{8}$/.test(s) ? "personal" : "shortcode";
  }

  // Turn NLPEngine output into true/false facts
  function buildFacts(a, sender) {
    const has = function (t) { return a.entities.some(function (e) { return e.type === t; }); };
    const inc = function (w) { return a.normalized.includes(w); };
    const st = senderType(sender);
    return {
      sender_personal: st === "personal",
      sender_shortcode: st === "shortcode",
      has_url: has("URL"),
      has_phone: has("PHONE"),
      has_paybill: has("PAYBILL"),
      has_till: has("TILL"),
      has_ussd: has("USSD"),
      has_mpesa_code: has("MPESA_CODE"),
      has_amount: has("AMOUNT"),
      coercion_high: a.coercion.fuzzy.high >= 0.5,
      coercion_medium: a.coercion.fuzzy.medium >= 0.5,
      asks_pin: inc("pin") && inc("send"),
      mentions_reverse: inc("reverse"),
      mentions_prize: inc("won") || inc("prize"),
      mentions_blocked: inc("blocked"),
      mentions_send: inc("send"),
      mentions_call: inc("call"),
      mentions_secret: inc("secret"),
      mentions_money: inc("money"),
      has_confirmed: inc("confirmed"),
      has_balance: inc("balance")
    };
  }

  // Standard certainty factor combination (MYCIN style)
  function combineCF(a, b) {
    if (a >= 0 && b >= 0) return a + b * (1 - a);
    if (a <= 0 && b <= 0) return a + b * (1 + a);
    return (a + b) / (1 - Math.min(Math.abs(a), Math.abs(b)));
  }

  function matches(rule, facts) {
    return rule.if.every(function (c) {
      return c.startsWith("!") ? !facts[c.slice(1)] : facts[c];
    });
  }

  function infer(analysis, sender) {
    const facts = buildFacts(analysis, sender);

    // Conflict resolution: priority, then specificity (more conditions), then strength of CF
    const agenda = RULES.filter(function (r) { return matches(r, facts); })
      .sort(function (x, y) {
        return (y.priority - x.priority) ||
               (y.if.length - x.if.length) ||
               (Math.abs(y.cf) - Math.abs(x.cf));
      });

    let cf = 0;
    const fired = [];
    for (const r of agenda) {
      cf = combineCF(cf, r.cf);
      fired.push({ id: r.id, cf: r.cf, running: +cf.toFixed(2), why: r.why });
    }

    const verdict = cf >= 0.7 ? "FRAUD" : cf >= 0.4 ? "SUSPICIOUS" : "SAFE";
    return { facts: facts, fired: fired, cf: +cf.toFixed(2), verdict: verdict };
  }

  return { load, infer, buildFacts, combineCF };
})();

console.log("InferenceEngine.js loaded");