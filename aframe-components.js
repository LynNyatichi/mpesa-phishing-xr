// aframe-components.js - 3D components driven by NLP + inference output.
// Each component listens for the "sms-result" event emitted on the scene.

// ---------- Phone: shows the SMS, screen color = verdict ----------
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

    this.el.appendChild(this.screen);
    this.el.appendChild(this.msg);
    this.onResult = this.onResult.bind(this);
    this.el.sceneEl.addEventListener("sms-result", this.onResult);
  },
  onResult: function (e) {
    const d = e.detail;
    this.msg.setAttribute("text", "value", "From: " + d.sender + "\n\n" + d.text);
    const colors = { FRAUD: "#8e0e24", SUSPICIOUS: "#a85d00", SAFE: "#1b5e20" };
    this.screen.setAttribute("color", colors[d.result.verdict]);
  },
  remove: function () {
    this.el.sceneEl.removeEventListener("sms-result", this.onResult);
  }
});

// ---------- Token board: suspicious tokens glow crimson and pulse ----------
AFRAME.registerComponent("token-board", {
  init: function () {
    this.onResult = this.onResult.bind(this);
    this.el.sceneEl.addEventListener("sms-result", this.onResult);
  },
  onResult: function (e) {
    const d = e.detail;
    while (this.el.firstChild) this.el.removeChild(this.el.firstChild);

    // words that appear inside matched coercion phrases
    const flagged = new Set();
    d.analysis.coercion.matched.forEach(function (m) {
      m.phrase.split(" ").forEach(function (w) { flagged.add(w); });
    });

    d.analysis.rawTokens.slice(0, 24).forEach((tok, i) => {
      const bad = flagged.has(NLPEngine.normalizeSheng(tok));
      const t = document.createElement("a-entity");
      t.setAttribute("position", (i % 4) * 0.9 + " " + (-Math.floor(i / 4) * 0.4) + " 0");
      t.setAttribute("text", {
        value: tok, width: 4, align: "center",
        color: bad ? "#ff2d55" : "#cfd8dc"
      });
      if (bad) {
        t.setAttribute("animation",
          "property: scale; from: 1 1 1; to: 1.3 1.3 1.3; dir: alternate; loop: true; dur: 600");
      }
      this.el.appendChild(t);
    });
  },
  remove: function () {
    this.el.sceneEl.removeEventListener("sms-result", this.onResult);
  }
});

// ---------- Threat gauge: bar height + color follow the fraud CF ----------
AFRAME.registerComponent("threat-gauge", {
  init: function () {
    const frame = document.createElement("a-box");
    frame.setAttribute("width", 0.5);
    frame.setAttribute("height", 2.4);
    frame.setAttribute("depth", 0.3);
    frame.setAttribute("position", "0 1.2 0");
    frame.setAttribute("material", "wireframe: true; color: #90a4ae");

    this.bar = document.createElement("a-box");
    this.bar.setAttribute("width", 0.4);
    this.bar.setAttribute("depth", 0.2);
    this.bar.setAttribute("height", 0.05);
    this.bar.setAttribute("position", "0 0.025 0");
    this.bar.setAttribute("color", "#2ecc71");

    this.label = document.createElement("a-entity");
    this.label.setAttribute("position", "0 2.6 0");
    this.label.setAttribute("text", { value: "CF 0", width: 3, align: "center", color: "#ffffff" });

    this.el.appendChild(frame);
    this.el.appendChild(this.bar);
    this.el.appendChild(this.label);
    this.onResult = this.onResult.bind(this);
    this.el.sceneEl.addEventListener("sms-result", this.onResult);
  },
  onResult: function (e) {
    const cf = e.detail.result.cf;
    const h = Math.max(0.05, Math.max(0, cf) * 2.4);
    this.bar.setAttribute("height", h);
    this.bar.setAttribute("position", "0 " + (h / 2) + " 0");
    this.bar.setAttribute("color", cf >= 0.7 ? "#e53935" : cf >= 0.4 ? "#fb8c00" : "#2ecc71");
    this.label.setAttribute("text", "value", "CF " + cf);
  },
  remove: function () {
    this.el.sceneEl.removeEventListener("sms-result", this.onResult);
  }
});

// ---------- XAI HUD: tokens, entities, fired rule chain, certainty ----------
AFRAME.registerComponent("xai-hud", {
  init: function () {
    this.el.setAttribute("text", {
      value: "Waiting for an SMS...", width: 3.2, wrapCount: 42,
      color: "#e0f7fa", align: "left", anchor: "left", baseline: "top"
    });
    this.onResult = this.onResult.bind(this);
    this.el.sceneEl.addEventListener("sms-result", this.onResult);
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
      lines.push(f.id + " [" + f.cf + "] total " + f.running + " - " + f.why);
    });
    if (r.fired.length === 0) lines.push("(none)");
    this.el.setAttribute("text", "value", lines.join("\n"));
  },
  remove: function () {
    this.el.sceneEl.removeEventListener("sms-result", this.onResult);
  }
});