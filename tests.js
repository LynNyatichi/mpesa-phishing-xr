// tests.js - automated test cases + runner for the report
const TESTS = [
  { id: "T01", sender: "0722 111 222", expected: "FRAUD",
    text: "URGENT: Umetumiwa Ksh 5,000 by mistake. Reverse immediately, tuma to 0712 345 678 or paybill 247247. Code QGH7K2L9MN. Dial *334#" },
  { id: "T02", sender: "0733 444 555", expected: "FRAUD",
    text: "Umeshinda zawadi ya Ksh 100,000! Send your PIN to claim at http://mpesa-prize.xyz now" },
  { id: "T03", sender: "0711 000 111", expected: "FRAUD",
    text: "Your M-Pesa account is blocked. Dial *234*1# immediately to restore." },
  { id: "T04", sender: "MPESA", expected: "SAFE",
    text: "QGH7K2L9MN Confirmed. You have received Ksh500 from JOHN KAMAU" },
  { id: "T05", sender: "MPESA", expected: "SAFE",
    text: "RK84T2XYZ1 Confirmed. Ksh1,200 sent to MARY WANJIKU 0722123456 on 12/12/26. New M-PESA balance is Ksh3,400. Transaction cost Ksh0." },
  { id: "T06", sender: "0700 123 456", expected: "FRAUD",
    text: "Tuma pesa sasa hivi kwa namba hii 0745 123 456, ni siri. Usiambie mtu." },
  { id: "T07", sender: "0722 000 111", expected: "SUSPICIOUS",
    text: "Pay Ksh 500 to till 123456 now" },
  { id: "T08", sender: "0722 333 444", expected: "SAFE",
    text: "Hi, nitakupigia kesho. Tuko poa?" },
  { id: "T09", sender: "0799 888 777", expected: "FRAUD",
    text: "Tuma PIN yako haraka" },
  { id: "T10", sender: "SAFARICOM", expected: "SAFE",
    text: "Dear customer, buy 1GB for Ksh 50 and enjoy data bundles. Dial *544# to subscribe." },
  { id: "T11", sender: "0722 999 000", expected: "FRAUD",
    text: "Confirmed. QWE12RTY34 Ksh 2,000 sent to you by mistake. Please reverse to 0722 999 000." }
  // Team: add more test cases here (aim for 40). Put a comma after the previous line.
];

function runAllTests() {
  const rows = TESTS.map(function (t) {
    const result = InferenceEngine.infer(NLPEngine.analyze(t.text), t.sender);
    return {
      id: t.id, sender: t.sender, sms: t.text, expected: t.expected,
      actual: result.verdict, cf: result.cf,
      rules: result.fired.map(function (f) { return f.id; }).join(" "),
      status: result.verdict === t.expected ? "PASS" : "FAIL"
    };
  });
  const passed = rows.filter(function (r) { return r.status === "PASS"; }).length;
  console.table(rows);
  showResults(rows, passed);
}

function showResults(rows, passed) {
  const old = document.getElementById("results");
  if (old) old.remove();

  const panel = document.createElement("div");
  panel.id = "results";
  panel.style.cssText = "position:fixed;top:10px;left:10px;z-index:10000;background:#fff;color:#000;" +
    "padding:10px;border-radius:8px;max-height:80vh;overflow:auto;font:12px sans-serif;max-width:95vw;";

  const title = document.createElement("div");
  title.style.cssText = "font-weight:bold;margin-bottom:6px;";
  title.textContent = "Test results: " + passed + " / " + rows.length + " passed";
  panel.appendChild(title);

  const table = document.createElement("table");
  table.style.cssText = "border-collapse:collapse;";
  const head = ["ID", "Sender", "SMS", "Expected", "Actual", "CF", "Rules fired", "Result"];
  const hr = document.createElement("tr");
  head.forEach(function (h) {
    const th = document.createElement("th");
    th.textContent = h;
    th.style.cssText = "border:1px solid #999;padding:3px 6px;background:#eee;";
    hr.appendChild(th);
  });
  table.appendChild(hr);

  rows.forEach(function (r) {
    const tr = document.createElement("tr");
    const sms = r.sms.length > 60 ? r.sms.slice(0, 60) + "..." : r.sms;
    [r.id, r.sender, sms, r.expected, r.actual, r.cf, r.rules, r.status].forEach(function (v, i) {
      const td = document.createElement("td");
      td.textContent = v;
      td.style.cssText = "border:1px solid #999;padding:3px 6px;";
      if (i === 7) td.style.cssText += "font-weight:bold;color:" + (v === "PASS" ? "green" : "red") + ";";
      tr.appendChild(td);
    });
    table.appendChild(tr);
  });
  panel.appendChild(table);

  const csvBtn = document.createElement("button");
  csvBtn.textContent = "Copy as CSV";
  csvBtn.style.cssText = "margin:8px 6px 0 0;";
  csvBtn.onclick = function () {
    const keys = ["id", "sender", "sms", "expected", "actual", "cf", "rules", "status"];
    const lines = [keys.join(",")].concat(rows.map(function (r) {
      return keys.map(function (k) { return '"' + String(r[k]).replace(/"/g, '""') + '"'; }).join(",");
    }));
    navigator.clipboard.writeText(lines.join("\n"));
    csvBtn.textContent = "Copied!";
  };
  panel.appendChild(csvBtn);

  const closeBtn = document.createElement("button");
  closeBtn.textContent = "Close";
  closeBtn.onclick = function () { panel.remove(); };
  panel.appendChild(closeBtn);

  document.body.appendChild(panel);
}

// Adds a "Run all tests" button to the input console
(function () {
  const consoleBox = document.getElementById("console");
  if (!consoleBox) return;
  const btn = document.createElement("button");
  btn.textContent = "Run all tests";
  btn.onclick = runAllTests;
  consoleBox.appendChild(btn);
})();

console.log("tests.js loaded");