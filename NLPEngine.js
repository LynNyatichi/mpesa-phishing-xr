// NLPEngine.js - client-side NLP for M-Pesa SMS phishing detection
const NLPEngine = (() => {

  // ---------- 1. LEXICONS ----------
  const STOPWORDS = new Set([
    "the","a","an","is","are","was","to","of","and","or","in","on","at","for",
    "your","you","this","that","it","be","has","have","with","from","by",
    "na","ya","wa","kwa","la","ni","hii","huu","hiyo","yako","yangu","kuwa",
    "katika","za","cha","pia"
  ]);

  const SHENG_MAP = {
    "doh": "money", "mshiko": "money", "pesa": "money", "hela": "money",
    "tuma": "send", "kutuma": "send", "send": "send",
    "rudisha": "reverse", "reverse": "reverse", "reversed": "reverse",
    "umeshinda": "won", "ushindi": "won", "zawadi": "prize",
    "haraka": "urgent", "sasa": "now", "mara": "now", "immediately": "urgent",
    "piga": "call", "simu": "phone", "namba": "number", "nambari": "number",
    "imefungwa": "blocked", "blocked": "blocked", "suspended": "blocked",
    "siri": "secret", "pin": "pin"
  };

  // ---------- 2. TOKENIZER ----------
  function tokenize(text) {
    return text.toLowerCase().match(/[a-z0-9']+/g) || [];
  }

  function removeStopwords(tokens) {
    return tokens.filter(function (t) { return !STOPWORDS.has(t); });
  }

  // ---------- 3. LIGHT STEMMER ----------
  function stem(token) {
    if (token.length <= 4) return token;
    if (token.startsWith("ku") && token.length > 5) token = token.slice(2);
    const suffixes = ["ing", "ed", "es", "s"];
    for (const suf of suffixes) {
      if (token.endsWith(suf) && token.length - suf.length >= 3) {
        return token.slice(0, -suf.length);
      }
    }
    return token;
  }

  function normalizeSheng(token) {
    return SHENG_MAP[token] || token;
  }

  // ---------- 4. REGEX NER ----------
  const PATTERNS = {
    MPESA_CODE: /\b(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{10}\b/g,
    PHONE: /(?:\+?254|0)[\s-]?[17]\d{2}[\s-]?\d{3}[\s-]?\d{3}/g,
    PAYBILL: /pay\s?bill(?:\s?(?:no|number)\.?)?\s*:?\s*(\d{5,7})/gi,
    TILL: /till(?:\s?(?:no|number)\.?)?\s*:?\s*(\d{5,7})/gi,
    AMOUNT: /\b(?:ksh|kshs|kes)\.?\s?([\d,]+(?:\.\d{1,2})?)/gi,
    USSD: /\*\d{2,4}(?:\*\w+)*#/g,
    URL: /https?:[^\s]+|\b[\w-]+\.(?:com|co\.ke|net|xyz|top|info|link)\S*/gi
  };

  function extractEntities(text) {
    const entities = [];
    for (const [type, regex] of Object.entries(PATTERNS)) {
      regex.lastIndex = 0;
      let m;
      while ((m = regex.exec(text)) !== null) {
        entities.push({
          type: type,
          value: m[1] || m[0],
          raw: m[0],
          start: m.index,
          end: m.index + m[0].length
        });
      }
    }
    return entities.sort(function (a, b) { return a.start - b.start; });
  }
  // ---------- 4b. N-GRAMS ----------
  function ngrams(tokens, n) {
    const out = [];
    for (let i = 0; i <= tokens.length - n; i++) {
      out.push(tokens.slice(i, i + n).join(" "));
    }
    return out;
  }

  // ---------- 4c. COERCION / URGENCY SCORER ----------
  // Phrases are in "normalized" form (after the Sheng map), e.g. "reverse immediately" becomes "reverse urgent"
  const COERCION_LEXICON = {
    "urgent": 0.4, "blocked": 0.5, "won": 0.5, "prize": 0.5,
    "secret": 0.3, "pin": 0.4,
    "reverse urgent": 0.9, "account blocked": 0.85, "send pin": 0.95,
    "won prize": 0.8, "send money": 0.6, "call number": 0.4
  };

  function fuzzyLevel(s) {
    const low = s <= 0.3 ? 1 : s >= 0.5 ? 0 : (0.5 - s) / 0.2;
    const high = s <= 0.5 ? 0 : s >= 0.8 ? 1 : (s - 0.5) / 0.3;
    const medium = s <= 0.3 || s >= 0.8 ? 0 : s <= 0.55 ? (s - 0.3) / 0.25 : (0.8 - s) / 0.25;
    return { low: +low.toFixed(2), medium: +medium.toFixed(2), high: +high.toFixed(2) };
  }

  function scoreCoercion(tokens) {
    const grams = new Set(tokens.concat(ngrams(tokens, 2), ngrams(tokens, 3)));
    const matched = [];
    let remaining = 1;
    for (const g of grams) {
      if (COERCION_LEXICON[g] !== undefined) {
        matched.push({ phrase: g, weight: COERCION_LEXICON[g] });
        remaining *= (1 - COERCION_LEXICON[g]);
      }
    }
    const score = +(1 - remaining).toFixed(2);
    return { score: score, matched: matched, fuzzy: fuzzyLevel(score) };
  }
  // ---------- 5. FULL PIPELINE ----------
    function analyze(text) {
    const entities = extractEntities(text);
    const rawTokens = tokenize(text);
    const noStop = removeStopwords(rawTokens);
    const normalized = noStop.map(normalizeSheng);
    const stemmed = normalized.map(stem);
    const bigrams = ngrams(normalized, 2);
    const trigrams = ngrams(normalized, 3);
    const coercion = scoreCoercion(normalized);
    return { original: text, entities, rawTokens, noStop, normalized, stemmed, bigrams, trigrams, coercion };
  }

  return { tokenize, removeStopwords, stem, normalizeSheng, extractEntities, ngrams, scoreCoercion, analyze };
})();

console.log("NLPEngine.js loaded");