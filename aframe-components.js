// aframe-components.js - 3D components driven by NLP + inference output.
// Every component listens for the "sms-result" event emitted on the scene.

const VERDICT_COLORS = { FRAUD: "#ff1744", SUSPICIOUS: "#ff9100", SAFE: "#00e676" };
const SCREEN_COLORS = { FRAUD: "#7f0020", SUSPICIOUS: "#8a4b00", SAFE: "#0d4f1e" };
const ENTITY_COLORS = {
  MPESA_CODE: "#ffb300", PHONE: "#29b6f6", PAYBILL: "#ab47bc", TILL: "#ab47bc",
  AMOUNT: "#66bb6a", USSD: "#ec407a", URL: "#ff7043"
};

function bindResult(comp) {
  comp.onResult = comp.onResult.bind(comp);
  comp.el.sceneEl.addEventListener("sms-result", comp.onResult);
}
function unbindResult(comp) {
  comp.el.sceneEl.removeEventListener("sms-result", comp.onResult);
}
function clearChildren(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
}

// ---------- Starfield background ----------
AFRAME.registerComponent("starfield", {
  schema: { count: { default: 150 } },
  init: function () {
    for (let i = 0; i < this.data.count; i++) {
      const r = 22 + Math.random() * 8;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * (Math.PI / 2.2);
      const x = r * Math.sin(phi) * Math.cos(theta);
      const y = r * Math.cos(phi);
      const z = r * Math.sin(phi) * Math.sin(theta);
      const s = document.createElement("a-entity");
      s.setAttribute("geometry", "primitive: sphere; radius: " + (0.05 + Math.random() * 0.08) +
        "; segmentsWidth: 6; segmentsHeight: 6");
      s.setAttribute("material", "shader: flat; color: #ffffff");
      s.setAttribute("position", x + " " + y + " " + z);
      this.el.appendChild(s);
    }
  }
});

// ---------- Verdict glow: recolors a light or a surface; strobes on FRAUD ----------
AFRAME.registerComponent("verdict-glow", {
  init: function () {
    this.strobe = false;
    bindResult(this);
  },
  onResult: function (e) {
    const v = e.detail.result.verdict;
    const c = VERDICT_COLORS[v];
    const el = this.el;
    if (el.components.light) {
      this.strobe = (v === "FRAUD");
      el.setAttribute("light", "color", c);
      if (!this.strobe) el.setAttribute("light", "intensity", v === "SAFE" ? 0.9 : 1.3);
    } else {
      el.setAttribute("material", "color", c);
    }
  },
  tick: function (time) {
    if (!this.strobe) return;
    const l = this.el.getObject3D("light");
    if (l) l.intensity = 1.3 + 1.1 * Math.sin(time / 110);
  },
  remove: function () { unbindResult(this); }
});

// ---------- Giant verdict banner ----------
AFRAME.registerComponent("verdict-banner", {
  init: function () {
    this.el.setAttribute("text", { value: "AWAITING SMS", width: 10, align: "center", color: "#78909c" });
    this.el.setAttribute("animation",
      "property: scale; from: 0.2 0.2 0.2; to: 1 1 1; dur: 700; easing: easeOutElastic; startEvents: pop");
    bindResult(this);
  },
  onResult: function (e) {
    const v = e.detail.result.verdict;
    this.el.setAttribute("text", "value", v);
    this.el.setAttribute("text", "color", VERDICT_COLORS[v]);
    this.el.emit("pop");
  },
  remove: function () { unbindResult(this); }
});

// ---------- Phone: SMS screen, halo ring, wireframe outline, scanning beam ----------
AFRAME.registerComponent("sms-phone", {
  init: function () {
    this.screen = document.createElement("a-plane");
    this.screen.setAttribute("width", 0.95);
    this.screen.setAttribute("height", 1.8);
    this.screen.setAttribute("position", "0 0 0.07");
    this.screen.setAttribute("color", "#263238");

    this.msg = document.createElement("a-entity");
    this.msg.setAttribute("position", "-0.43 0.8 0.08");
    this.msg.setAttribute("text", {
      value: "Waiting for an SMS...", width: 0.9, wrapCount: 22,
      color: "#ffffff", align: "left", anchor: "left", baseline: "top"
    });

    this.outline = document.createElement("a-box");
    this.outline.setAttribute("width", 1.22);
    this.outline.setAttribute("height", 2.12);
    this.outline.setAttribute("depth", 0.2);
    this.outline.setAttribute("material", "wireframe: true; color: #00e5ff");

    this.halo = document.createElement("a-entity");
    this.halo.setAttribute("geometry", "primitive: ring; radiusInner: 1.35; radiusOuter: 1.45; thetaLength: 280");
    this.halo.setAttribute("material", "shader: flat; color: #00e5ff; side: double");
    this.halo.setAttribute("position", "0 0 -0.2");
    this.halo.setAttribute("animation",
      "property: rotation; from: 0 0 0; to: 0 0 360; loop: true; dur: 6000; easing: linear");

    this.scanner = document.createElement("a-plane");
    this.scanner.setAttribute("width", 0.95);
    this.scanner.setAttribute("height", 0.06);
    this.scanner.setAttribute("material", "shader: flat; color: #00e5ff; opacity: 0.85; transparent: true");
    this.scanner.setAttribute("position", "0 0.9 0.09");
    this.scanner.setAttribute("visible", false);
    this.scanner.setAttribute("animation",
      "property: position; from: 0 0.9 0.09; to: 0 -0.9 0.09; dur: 900; easing: linear; startEvents: scan");
    const sc = this.scanner;
    sc.addEventListener("animationcomplete", function () { sc.setAttribute("visible", false); });

    this.el.appendChild(this.screen);
    this.el.appendChild(this.msg);
    this.el.appendChild(this.outline);
    this.el.appendChild(this.halo);
    this.el.appendChild(this.scanner);
    bindResult(this);
  },
  onResult: function (e) {
    const d = e.detail, v = d.result.verdict;
    this.msg.setAttribute("text", "value", "From: " + d.sender + "\n\n" + d.text);
    this.scanner.setAttribute("visible", true);
    this.scanner.emit("scan");
    const self = this;
    setTimeout(function () {
      self.screen.setAttribute("color", SCREEN_COLORS[v]);
      self.outline.setAttribute("material", "color", VERDICT_COLORS[v]);
      self.halo.setAttribute("material", "color", VERDICT_COLORS[v]);
    }, 900);
  },
  remove: function () { unbindResult(this); }
});

// ---------- Token board: cards fly in; suspicious ones glow crimson and pulse ----------
AFRAME.registerComponent("token-board", {
  init: function () { bindResult(this); },
  onResult: function (e) {
    const d = e.detail;
    clearChildren(this.el);

    const flagged = new Set();
    d.analysis.coercion.matched.forEach(function (m) {
      m.phrase.split(" ").forEach(function (w) { flagged.add(w); });
    });

    d.analysis.rawTokens.slice(0, 16).forEach((tok, i) => {
      const bad = flagged.has(NLPEngine.normalizeSheng(tok));

      const card = document.createElement("a-entity");
      card.setAttribute("position", (i % 4) * 0.95 + " " + (-Math.floor(i / 4) * 0.4) + " 0");
      card.setAttribute("scale", "0.001 0.001 0.001");
      card.setAttribute("animation",
        "property: scale; to: 1 1 1; dur: 350; delay: " + (i * 70) + "; easing: easeOutBack");

      const bg = document.createElement("a-plane");
      bg.setAttribute("width", 0.85);
      bg.setAttribute("height", 0.3);
      bg.setAttribute("material", "shader: flat; color: " + (bad ? "#c2002f" : "#1c2740"));
      if (bad) {
        bg.setAttribute("animation__pulse",
          "property: scale; from: 1 1 1; to: 1.12 1.25 1; dir: alternate; loop: true; dur: 500; easing: easeInOutSine");
      }

      const txt = document.createElement("a-entity");
      txt.setAttribute("position", "0 0 0.01");
      txt.setAttribute("text", {
        value: tok.slice(0, 10), width: 3, align: "center", color: bad ? "#ffffff" : "#b0bec5"
      });

      card.appendChild(bg);
      card.appendChild(txt);
      this.el.appendChild(card);
    });
  },
  remove: function () { unbindResult(this); }
});

// ---------- Entity chips: NER results, one color per entity type ----------
AFRAME.registerComponent("entity-chips", {
  init: function () { bindResult(this); },
  onResult: function (e) {
    clearChildren(this.el);
    e.detail.analysis.entities.slice(0, 6).forEach((ent, i) => {
      const c = ENTITY_COLORS[ent.type] || "#b0bec5";

      const chip = document.createElement("a-entity");
      chip.setAttribute("position", (i % 3) * 1.25 + " " + (-Math.floor(i / 3) * 0.55) + " 0");
      chip.setAttribute("scale", "0.001 0.001 0.001");
      chip.setAttribute("animation",
        "property: scale; to: 1 1 1; dur: 350; delay: " + (300 + i * 120) + "; easing: easeOutBack");

      const bg = document.createElement("a-plane");
      bg.setAttribute("width", 1.15);
      bg.setAttribute("height", 0.45);
      bg.setAttribute("material", "shader: flat; color: " + c);

      const txt = document.createElement("a-entity");
      txt.setAttribute("position", "0 0 0.01");
      txt.setAttribute("text", {
        value: ent.type + "\n" + String(ent.value).slice(0, 14),
        width: 2.2, align: "center", color: "#0b1020"
      });

      chip.appendChild(bg);
      chip.appendChild(txt);
      this.el.appendChild(chip);
    });
  },
  remove: function () { unbindResult(this); }
});

// ---------- Rule chain: one glowing orb per fired rule, revealed in order ----------
AFRAME.registerComponent("rule-orbs", {
  init: function () { bindResult(this); },
  onResult: function (e) {
    clearChildren(this.el);
    const fired = e.detail.result.fired.slice(0, 10);
    const n = fired.length;

    fired.forEach((f, i) => {
      const c = f.cf >= 0 ? "#ff3d5a" : "#00e676";
      const orb = document.createElement("a-entity");
      orb.setAttribute("position", ((i - (n - 1) / 2) * 0.6) + " 0 0");
      orb.setAttribute("scale", "0.001 0.001 0.001");
      orb.setAttribute("animation",
        "property: scale; to: 1 1 1; dur: 400; delay: " + (i * 250) + "; easing: easeOutBack");
      if (i > 0) {
        orb.setAttribute("line", "start: -0.6 0 0; end: 0 0 0; color: #ffffff; opacity: 0.5");
      }

      const sphere = document.createElement("a-entity");
      sphere.setAttribute("geometry", "primitive: sphere; radius: " + (0.12 + Math.abs(f.cf) * 0.12) +
        "; segmentsWidth: 16; segmentsHeight: 16");
      sphere.setAttribute("material", "color: " + c + "; emissive: " + c + "; emissiveIntensity: 0.9");

      const label = document.createElement("a-entity");
      label.setAttribute("position", "0 -0.32 0");
      label.setAttribute("text", {
        value: f.id + " " + (f.cf > 0 ? "+" : "") + f.cf, width: 1.6, align: "center", color: "#ffffff"
      });

      orb.appendChild(sphere);
      orb.appendChild(label);
      this.el.appendChild(orb);
    });
  },
  remove: function () { unbindResult(this); }
});

// ---------- Threat gauge: glowing bar that rises smoothly ----------
AFRAME.registerComponent("threat-gauge", {
  init: function () {
    const frame = document.createElement("a-box");
    frame.setAttribute("width", 0.6);
    frame.setAttribute("height", 2.4);
    frame.setAttribute("depth", 0.4);
    frame.setAttribute("position", "0 1.2 0");
    frame.setAttribute("material", "wireframe: true; color: #90a4ae");
    this.el.appendChild(frame);

    // threshold marks at CF 0.4 and 0.7
    [0.4, 0.7].forEach((v) => {
      const mark = document.createElement("a-box");
      mark.setAttribute("width", 0.7);
      mark.setAttribute("height", 0.02);
      mark.setAttribute("depth", 0.02);
      mark.setAttribute("position", "0 " + (v * 2.4) + " 0");
      mark.setAttribute("material", "shader: flat; color: #ffffff");
      this.el.appendChild(mark);

      const t = document.createElement("a-entity");
      t.setAttribute("position", "-0.4 " + (v * 2.4) + " 0");
      t.setAttribute("text", { value: String(v), width: 1, anchor: "right", align: "right", color: "#ffffff" });
      this.el.appendChild(t);
    });

    this.bar = document.createElement("a-cylinder");
    this.bar.setAttribute("radius", 0.2);
    this.bar.setAttribute("height", 0.05);
    this.bar.setAttribute("position", "0 0.025 0");
    this.bar.setAttribute("material", "color: #00e676; emissive: #00e676; emissiveIntensity: 0.7");
    this.el.appendChild(this.bar);

    this.label = document.createElement("a-entity");
    this.label.setAttribute("position", "0 2.75 0");
    this.label.setAttribute("text", { value: "CF 0", width: 3, align: "center", color: "#ffffff" });
    this.el.appendChild(this.label);

    this.h = 0.05;
    this.target = 0.05;
    bindResult(this);
  },
  onResult: function (e) {
    const r = e.detail.result;
    const c = VERDICT_COLORS[r.verdict];
    this.target = Math.max(0.05, Math.max(0, r.cf) * 2.4);
    this.bar.setAttribute("material", "color: " + c + "; emissive: " + c + "; emissiveIntensity: 0.7");
    this.label.setAttribute("text", "value", "CF " + r.cf);
    this.label.setAttribute("text", "color", c);
  },
  tick: function (time, dt) {
    if (Math.abs(this.target - this.h) < 0.002) return;
    this.h += (this.target - this.h) * Math.min(1, dt / 180);
    this.bar.setAttribute("height", this.h);
    this.bar.setAttribute("position", "0 " + (this.h / 2) + " 0");
  },
  remove: function () { unbindResult(this); }
});

// ---------- XAI HUD: tokens, entities, fired rule chain, certainty ----------
AFRAME.registerComponent("xai-hud", {
  init: function () {
    this.el.setAttribute("text", {
      value: "Waiting for an SMS...", width: 3.4, wrapCount: 56,
      color: "#e0f7fa", align: "left", anchor: "left", baseline: "top"
    });
    bindResult(this);
  },
  onResult: function (e) {
    const d = e.detail, r = d.result, a = d.analysis;
    const ents = a.entities.map(function (x) { return x.type + "=" + x.value; }).join(", ") || "none";
    const lines = [
      "VERDICT: " + r.verdict + "  (CF " + r.cf + ")",
      "Sender: " + d.sender,
      "",
      "TOKENS: " + a.normalized.join(" ").slice(0, 110),
      "ENTITIES: " + ents.slice(0, 110),
      "COERCION: " + a.coercion.score + "  (low " + a.coercion.fuzzy.low +
        ", med " + a.coercion.fuzzy.medium + ", high " + a.coercion.fuzzy.high + ")",
      "",
      "RULES FIRED:"
    ];
    r.fired.slice(0, 8).forEach(function (f) {
      lines.push(f.id + " [" + f.cf + "] =" + f.running + "  " + f.why.slice(0, 30));
    });
    if (r.fired.length === 0) lines.push("(none)");
    this.el.setAttribute("text", "value", lines.join("\n"));
  },
  remove: function () { unbindResult(this); }
});