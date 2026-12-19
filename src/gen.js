const GEN = (function () {
  "use strict";
  // ================= utils =================
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) { const t = a % b; a = b; b = t; } return a || 1; };
  const fr = (n, d) => { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); return [n / g, d / g]; };
  const fv = (f) => f[0] / f[1];
  const abs = Math.abs;
  const M = "\u2212"; // signe moins typographique (texte)
  // LaTeX : fraction \dfrac{a}{b}
  const STR = (n) => n < 0 ? "-" + Math.abs(n) : String(n);
  const fsT = (n, d) => (d === 1) ? STR(n) : "\\dfrac{" + STR(n) + "}{" + d + "}";
  const fs = (f) => fsT(f[0], f[1]);
  // texte simple (SVG) : 3/10
  const fp = (n, d) => d === 1 ? (n < 0 ? M + Math.abs(n) : String(n)) : (n < 0 ? M + Math.abs(n) : String(n)) + "/" + d;
  // décimal à la française (texte et math)
  const d2 = (x) => { if (Number.isInteger(x)) return String(x).replace("-", M); return String(+(x.toFixed(6))).replace(".", ",").replace("-", M); };
  const ndp = (x) => { let s = String(x); if (s.indexOf(".") < 0) return 0; let t = s.split(".")[1]; while (t.length && t[t.length - 1] === "0") t = t.slice(0, -1); return t.length; };

  const S = (x) => x >= 0 ? " + " + d2(x) : " " + M + " " + d2(-x); // terme signé
  const P = (x) => x < 0 ? "(" + d2(x) + ")" : d2(x); // parenthèses si négatif

  function polyStr(a, b, c) { // LaTeX : ax^{2}+bx+c
    let out = "";
    const push = (k, sym) => {
      if (k === 0) return;
      const coef = (abs(k) === 1 && sym) ? "" : String(abs(k));
      const t = coef + sym;
      out = out === "" ? ((k < 0 ? "-" : "") + t) : out + (k < 0 ? " - " : " + ") + t;
    };
    push(a, "x^{2}"); push(b, "x"); push(c, "");
    return out === "" ? "0" : out;
  }

  // ================= RNG =================
  const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const mulberry32 = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const ri = (r, a, b) => a + Math.floor(r() * (b - a + 1));
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

  // ================= réponses =================
  const numAns = (v, display, note) => ({ type: "num", value: v, display: display || ("$" + d2(v) + "$"), note: note || null });
  const frAns = (f, note, irred) => {
    const v = fv(f);
    let extra = "";
    if (f[1] !== 1) {
      if (Math.abs(v * 10000 - Math.round(v * 10000)) < 1e-9) extra = "  (soit $" + d2(v) + "$)";
      else extra = "  (soit environ $" + d2(Math.round(v * 100) / 100) + "$)";
    }
    return { type: "num", value: v, display: "$" + fs(f) + "$" + extra, note: note || null, irred: !!irred && f[1] > 1 };
  };
  const pctAns = (v, note) => { const rv = Math.round(v * 10000) / 10000; return { type: "pct", value: rv, display: "$" + d2(rv) + "$ %", note: note || null }; };
  const txtAns = (variants, display, note) => ({ type: "txt", variants, display, note: note || null });

  // ================= SVG =================
  const FS = 'font-family="Segoe UI, Arial, sans-serif"';
  function svgLine(a, b) {
    const u = 40, O = 220, S2 = 440;
    let g = "";
    for (let i = -5; i <= 5; i++) {
      g += '<line x1="' + (O + i * u) + '" y1="0" x2="' + (O + i * u) + '" y2="' + S2 + '" stroke="#e2e8f0" stroke-width="1"/>';
      g += '<line x1="0" y1="' + (O + i * u) + '" x2="' + S2 + '" y2="' + (O + i * u) + '" stroke="#e2e8f0" stroke-width="1"/>';
    }
    let ticks = "";
    for (let i = -5; i <= 5; i++) {
      if (i === 0) continue;
      ticks += '<text x="' + (O + i * u) + '" y="' + (O + 14) + '" font-size="10" fill="#94a3b8" text-anchor="middle" ' + FS + '>' + i + '</text>';
      ticks += '<text x="' + (O - 8) + '" y="' + (O - i * u + 4) + '" font-size="10" fill="#94a3b8" text-anchor="end" ' + FS + '>' + i + '</text>';
    }
    const pts = [];
    for (const x of [-5.5, 5.5]) { const y = a * x + b; if (y >= -5.5 && y <= 5.5) pts.push([x, y]); }
    if (a !== 0) { for (const y of [-5.5, 5.5]) { const x = (y - b) / a; if (x >= -5.5 && x <= 5.5) pts.push([x, y]); } }
    const p = pts.slice(0, 2);
    const x1 = O + p[0][0] * u, y1 = O - p[0][1] * u, x2 = O + p[1][0] * u, y2 = O - p[1][1] * u;
    return '<svg viewBox="0 0 ' + S2 + ' ' + S2 + '" style="max-width:420px;width:100%;background:#fff" xmlns="http://www.w3.org/2000/svg">' + g +
      '<line x1="0" y1="' + O + '" x2="' + S2 + '" y2="' + O + '" stroke="#334155" stroke-width="1.5"/>' +
      '<line x1="' + O + '" y1="0" x2="' + O + '" y2="' + S2 + '" stroke="#334155" stroke-width="1.5"/>' + ticks +
      '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="#e11d48" stroke-width="2.5"/>' +
      '<text x="' + (S2 - 14) + '" y="' + (O - 8) + '" font-size="12" fill="#334155" ' + FS + '>x</text>' +
      '<text x="' + (O + 8) + '" y="12" font-size="12" fill="#334155" ' + FS + '>y</text></svg>';
  }
  function svgParabola(a, b) { // f(x) = (x-a)(x+b)
    const u = 40, O = 220, S2 = 440;
    let g = "";
    for (let i = -5; i <= 5; i++) {
      g += '<line x1="' + (O + i * u) + '" y1="0" x2="' + (O + i * u) + '" y2="' + S2 + '" stroke="#e2e8f0" stroke-width="1"/>';
      g += '<line x1="0" y1="' + (O + i * u) + '" x2="' + S2 + '" y2="' + (O + i * u) + '" stroke="#e2e8f0" stroke-width="1"/>';
    }
    let ticks = "";
    for (let i = -5; i <= 5; i++) {
      if (i === 0) continue;
      ticks += '<text x="' + (O + i * u) + '" y="' + (O + 14) + '" font-size="10" fill="#94a3b8" text-anchor="middle" ' + FS + '>' + i + '</text>';
      ticks += '<text x="' + (O - 8) + '" y="' + (O - i * u + 4) + '" font-size="10" fill="#94a3b8" text-anchor="end" ' + FS + '>' + i + '</text>';
    }
    const f = (x) => (x - a) * (x + b);
    let pl = "", prev = null;
    for (let x = -5.4; x <= 5.41; x += 0.1) {
      const y = f(+x.toFixed(1));
      if (abs(y) <= 5.8) { const px = O + x * u, py = O - y * u; pl += (prev ? " L" : "M") + px.toFixed(1) + " " + py.toFixed(1); prev = true; }
      else { prev = null; }
    }
    return '<svg viewBox="0 0 ' + S2 + ' ' + S2 + '" style="max-width:420px;width:100%;background:#fff" xmlns="http://www.w3.org/2000/svg">' + g +
      '<line x1="0" y1="' + O + '" x2="' + S2 + '" y2="' + O + '" stroke="#334155" stroke-width="1.5"/>' +
      '<line x1="' + O + '" y1="0" x2="' + O + '" y2="' + S2 + '" stroke="#334155" stroke-width="1.5"/>' + ticks +
      '<path d="' + pl + '" fill="none" stroke="#e11d48" stroke-width="2.5"/>' +
      '<text x="' + (S2 - 14) + '" y="' + (O - 8) + '" font-size="12" fill="#334155" ' + FS + '>x</text>' +
      '<text x="' + (O + 8) + '" y="12" font-size="12" fill="#334155" ' + FS + '>y</text></svg>';
  }
  function svgBoxplot(min, q1, med, q3, max) {
    const lo = Math.min(min - 2, 0), hi = max + 2;
    const W = 480, H = 150, u = (W - 80) / (hi - lo), X = (v) => 40 + (v - lo) * u, cy = 70, bh = 44;
    const step = (hi - lo) > 14 ? 2 : 1;
    let ticks = "";
    for (let v = Math.ceil(lo); v <= hi; v += step) {
      ticks += '<line x1="' + X(v) + '" y1="' + (cy - 4) + '" x2="' + X(v) + '" y2="' + (cy + 4) + '" stroke="#334155"/>' +
        '<text x="' + X(v) + '" y="' + (cy + 20) + '" font-size="11" fill="#475569" text-anchor="middle" ' + FS + '>' + v + '</text>';
    }
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" style="max-width:480px;width:100%;background:#fff" xmlns="http://www.w3.org/2000/svg">' +
      '<line x1="' + X(lo) + '" y1="' + cy + '" x2="' + X(hi) + '" y2="' + cy + '" stroke="#334155" stroke-width="1.5"/>' + ticks +
      '<line x1="' + X(min) + '" y1="' + (cy - 12) + '" x2="' + X(min) + '" y2="' + (cy + 12) + '" stroke="#334155" stroke-width="2.5"/>' +
      '<line x1="' + X(min) + '" y1="' + cy + '" x2="' + X(q1) + '" y2="' + cy + '" stroke="#334155" stroke-width="2"/>' +
      '<rect x="' + X(q1) + '" y="' + (cy - bh / 2) + '" width="' + (X(q3) - X(q1)) + '" height="' + bh + '" fill="#fecdd3" stroke="#e11d48" stroke-width="2"/>' +
      '<line x1="' + X(med) + '" y1="' + (cy - bh / 2) + '" x2="' + X(med) + '" y2="' + (cy + bh / 2) + '" stroke="#e11d48" stroke-width="3"/>' +
      '<line x1="' + X(q3) + '" y1="' + cy + '" x2="' + X(max) + '" y2="' + cy + '" stroke="#334155" stroke-width="2"/>' +
      '<line x1="' + X(max) + '" y1="' + (cy - 12) + '" x2="' + X(max) + '" y2="' + (cy + 12) + '" stroke="#334155" stroke-width="2.5"/></svg>';
  }
  function svgTree(pRoot, pRR, pRV, pVR, pVV, l1, l2, labR, labV) { // probabilités affichées [n,d] ou null
    const t = (f) => (f ? fp(f[0], f[1]) : "?");
    const W = 450, H = 320;
    const n = (x, y, c) => '<circle cx="' + x + '" cy="' + y + '" r="17" fill="#fff" stroke="#334155" stroke-width="1.5"/><text x="' + x + '" y="' + (y + 5) + '" font-size="13" font-weight="600" text-anchor="middle" fill="#0f172a" ' + FS + '>' + c + '</text>';
    const e = (x1, y1, x2, y2, lab, dy) => '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="#64748b" stroke-width="1.5"/>' +
      '<text x="' + ((x1 + x2) / 2) + '" y="' + ((y1 + y2) / 2 + dy) + '" font-size="13" fill="#0f172a" text-anchor="middle" ' + FS + '>' + lab + '</text>';
    const x0 = 40, y0 = 160, xA = 200, xB = 340;
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" style="max-width:450px;width:100%;background:#fff" xmlns="http://www.w3.org/2000/svg">' +
      e(x0, y0, xA, 80, t(pRoot), -8) + e(x0, y0, xA, 240, pRoot ? fp(pRoot[1] - pRoot[0], pRoot[1]) : "?", 22) +
      e(xA, 80, xB, 40, t(pRR), -8) + e(xA, 80, xB, 120, t(pRV), 22) +
      e(xA, 240, xB, 200, t(pVR), -8) + e(xA, 240, xB, 280, t(pVV), 22) +
      n(x0, y0, "") + n(xA, 80, labR) + n(xA, 240, labV) +
      n(xB, 40, labR) + n(xB, 120, labV) + n(xB, 200, labR) + n(xB, 280, labV) +
      '<text x="' + x0 + '" y="' + (y0 + 34) + '" font-size="11" fill="#64748b" text-anchor="middle" ' + FS + '>1er tirage</text>' +
      '<text x="' + (xA + 30) + '" y="34" font-size="11" fill="#64748b" text-anchor="middle" ' + FS + '>2e tirage</text>' +
      (l1 ? '<text x="' + x0 + '" y="' + (y0 - 26) + '" font-size="12" fill="#0f172a" text-anchor="middle" ' + FS + '>' + l1 + '</text>' : '') +
      (l2 ? '<text x="' + xB + '" y="16" font-size="12" fill="#0f172a" text-anchor="middle" ' + FS + '>' + l2 + '</text>' : '') +
      '</svg>';
  }

  // ================= THÈME 1 : calcul =================
  const T_CALCUL = [
    { id: "calc-somme-frac", gen(r, L) {
      const mx = L === "tech" ? 4 : L === "gen" ? 5 : 6;
      const b1 = pick(r, [2, 3, 4, 5].slice(0, mx - 1)), b2 = pick(r, [2, 3, 4, 5].slice(0, mx - 1));
      let a1; do { a1 = ri(r, 1, 2 * b1 - 1); } while (gcd(a1, b1) !== 1);
      let a2; do { a2 = ri(r, 1, 2 * b2 - 1); } while (gcd(a2, b2) !== 1);
      const k = ri(r, 2, L === "tech" ? 3 : 5);
      const mid = fr(a2 * k, b2), res = fr(a1 * b2 + a2 * k * b1, b1 * b2);
      return {
        p: "Calculer $A = " + fsT(a1, b1) + " + " + fsT(a2, b2) + " \\times " + k + "$.",
        ans: frAns(res),
        sol: ["La multiplication est prioritaire : $" + fsT(a2, b2) + " \\times " + k + " = " + fsT(a2 * k, b2) + (mid[1] !== b2 || mid[0] !== a2 * k ? " = " + fs(mid) : "") + "$.",
          "On met au même dénominateur : $A = \\dfrac{" + (a1 * b2) + " + " + (a2 * k * b1) + "}{" + (b1 * b2) + "} = " + fsT(a1 * b2 + a2 * k * b1, b1 * b2) + "$.",
          "On simplifie : $A = " + fs(res) + "$."]
      };
    } },
    { id: "calc-simpl-frac", gen(r) {
      let p, q; do { p = ri(r, 1, 9); q = ri(r, p + 1, 12); } while (gcd(p, q) !== 1);
      const g = ri(r, 2, 9), n = p * g, d = q * g;
      return {
        p: "Simplifier la fraction $" + fsT(n, d) + "$ pour obtenir une fraction irréductible.",
        ans: frAns(fr(p, q), null, true),
        sol: ["Le PGCD de $" + n + "$ et $" + d + "$ est $" + g + "$.",
          "On divise numérateur et dénominateur par $" + g + "$ : $\\dfrac{" + n + "}{" + d + "} = \\dfrac{" + p + "}{" + q + "}$."]
      };
    } },
    { id: "calc-sci", lv: ["spe", "gen"], gen(r) {
      const m = ri(r, 11, 99) / 10, e = pick(r, [-4, -3, -2, 2, 3, 4, 5]);
      const v = Number(m + "e" + e);
      return {
        p: "Donner l'écriture décimale de $" + d2(m) + " \\times 10^{" + e + "}$.",
        ans: numAns(v, "$" + d2(v) + "$"),
        sol: ["On déplace la virgule de $" + abs(e) + "$ rang(s) vers la " + (e > 0 ? "droite" : "gauche") + ".",
          "$" + d2(m) + " \\times 10^{" + e + "} = " + d2(v) + "$."]
      };
    } },
    { id: "calc-puissances", lv: ["spe", "gen"], gen(r) {
      let p2, p3;
      p2 = ri(r, -5, 2); p3 = ri(r, -3, 2);
      if (p2 === 0 && p3 === 0) p2 = -2;
      const a = p2 > 0 ? ri(r, p2, 5) : ri(r, 1, 4);
      const c = a - p2;
      const b = p3 > 0 ? ri(r, p3, 4) : ri(r, 1, 3);
      const d = b - p3;
      const num = Math.pow(2, Math.max(p2, 0)) * Math.pow(3, Math.max(p3, 0));
      const den = Math.pow(2, Math.max(-p2, 0)) * Math.pow(3, Math.max(-p3, 0));
      const res = fr(num, den);
      return {
        p: "Écrire sous forme d'une fraction irréductible :\n$E = \\dfrac{2^{" + a + "} \\times 3^{" + b + "}}{2^{" + c + "} \\times 3^{" + d + "}}$",
        ans: frAns(res, null, true),
        sol: ["$\\dfrac{2^{" + a + "}}{2^{" + c + "}} = 2^{" + a + " - " + c + "} = 2^{" + p2 + "}$.",
          "$\\dfrac{3^{" + b + "}}{3^{" + d + "}} = 3^{" + b + " - " + d + "} = 3^{" + p3 + "}$.",
          "$E = 2^{" + p2 + "} \\times 3^{" + p3 + "} = " + fs(res) + "$."]
      };
    } },
    { id: "calc-pow10", lv: ["gen", "tech"], gen(r) {
      const a = ri(r, -8, 8), b = ri(r, -8, 8);
      const op = pick(r, ["x", "d"]);
      const n = op === "x" ? a + b : a - b;
      return {
        p: "Compléter : $10^{" + a + "} " + (op === "x" ? "\\times" : "\\div") + " 10^{" + b + "} = 10^{n}$.\nDonner $n$.",
        ans: numAns(n, "$" + n + "$"),
        sol: ["$10^{" + a + "} " + (op === "x" ? "\\times" : "\\div") + " 10^{" + b + "} = 10^{" + a + (op === "x" ? " + " : " - ") + b + "}$.",
          "Donc $n = " + n + "$."]
      };
    } },
    { id: "calc-dev", lv: ["spe", "gen"], gen(r) {
      let a = ri(r, 1, 5), b = ri(r, 1, 5); if (a === b) b = (b % 5) + 1;
      const c1 = 2 * (a + b), c2 = a * a - b * b;
      const base = c2 >= 0 ? c1 + "x + " + c2 : c1 + "x - " + (-c2);
      const swapped = c2 >= 0 ? c2 + " + " + c1 + "x" : null;
      const variants = [c2 >= 0 ? c1 + "x+" + c2 : c1 + "x-" + (-c2)]; if (swapped) variants.push(c2 + "+" + c1 + "x");
      return {
        p: "Donner la forme développée et réduite de $A = (x + " + a + ")^{2} - (" + b + " - x)^{2}$.\n(Écrire par exemple $6x + 3$.)",
        ans: txtAns(variants, "$" + base + "$"),
        sol: ["$(x + " + a + ")^{2} = x^{2} + " + (2 * a) + "x + " + (a * a) + "$.",
          "$(" + b + " - x)^{2} = (x - " + b + ")^{2} = x^{2} - " + (2 * b) + "x + " + (b * b) + "$.",
          "$A = (x^{2} + " + (2 * a) + "x + " + (a * a) + ") - (x^{2} - " + (2 * b) + "x + " + (b * b) + ")$.",
          "$A = " + c1 + "x + (" + (a * a) + " - " + (b * b) + ") = " + base + "$."]
      };
    } },
    { id: "calc-dev-ident", gen(r) {
      const a = ri(r, 1, 9), sign = r() < 0.5 ? 1 : -1;
      const b = 2 * a;
      const mid = sign > 0 ? b + "x" : "-" + b + "x";
      const mid2 = sign > 0 ? "+" + b + "x" : "-" + b + "x";
      const src = sign > 0 ? "(x + " + a + ")^{2}" : "(x - " + a + ")^{2}";
      const variants = ["x^2" + mid2 + "+" + (a * a), (a * a) + "+" + mid2.replace("+", "") + "+x^2", "x^2" + (sign > 0 ? "+" + b : "-" + b) + "x+" + (a * a)];
      return {
        p: "Quand on développe $" + src + "$, quelle expression obtient-on ?\n(Écrire par exemple $x^{2} - 6x + 9$ avec le signe ^ pour la puissance.)",
        ans: txtAns(Array.from(new Set(variants)), "$x^{2} " + (sign > 0 ? "+" : "-") + " " + b + "x + " + (a * a) + "$"),
        sol: ["Identité remarquable : $(x " + (sign > 0 ? "+" : "-") + " a)^{2} = x^{2} " + (sign > 0 ? "+" : "-") + " 2ax + a^{2}$.",
          "Ici $a = " + a + "$ : $" + src + " = x^{2} " + (sign > 0 ? "+" : "-") + " " + b + "x + " + (a * a) + "$."]
      };
    } },
    { id: "calc-eq", gen(r, L) {
      const amax = L === "tech" ? 5 : L === "gen" ? 7 : 9;
      const a = ri(r, 2, amax), x0 = ri(r, -9, 9), b = ri(r, -9, 9);
      const c = b + a * x0;
      return {
        p: "Résoudre l'équation $" + polyStr(0, a, b) + " = " + c + "$.",
        ans: numAns(x0, "$" + d2(x0) + "$"),
        sol: ["On isole $" + a + "x$ : $" + a + "x = " + d2(c) + S(-b) + " = " + d2(c - b) + "$.",
          "$x = \\dfrac{" + (c - b) + "}{" + a + "} = " + d2(x0) + "$.",
          "Vérification : $" + a + " \\times " + P(x0) + S(b) + " = " + d2(c) + "$. \u2713"]
      };
    } },
    { id: "calc-eq-piege", lv: ["spe", "gen"], gen(r) {
      const k = ri(r, 2, 4), a = ri(r, 1, 6);
      if (r() < 0.4) {
        return {
          p: "Combien de solutions l'équation $" + k + "(x - " + a + ") - (" + k + "x - " + (k * a) + ") = 0$ admet-elle ?\nRépondre : aucune, une infinité, ou une seule.",
          ans: txtAns(["uneinfinite", "infinite", "infinité", "infinitédesolutions", "uneinfinité", "uneinfinitedesolutions", "infini", "infinidesolutions", "toutes"], "une infinité de solutions"),
          sol: ["On développe : $" + k + "x - " + (k * a) + " - " + k + "x + " + (k * a) + " = 0$.",
            "Les $" + k + "x$ se simplifient : il reste $0 = 0$, ce qui est toujours vrai.",
            "Tout nombre réel est solution : l'équation admet une infinité de solutions."]
        };
      }
      const b = ri(r, 1, 9);
      return {
        p: "Combien de solutions l'équation $" + k + "(x - " + a + ") - (" + k + "x + " + b + ") = 0$ admet-elle ?\nRépondre : aucune, une infinité, ou une seule.",
        ans: txtAns(["aucune", "aucunesolution", "0", "pasdesolution", "zero"], "aucune solution"),
        sol: ["On développe : $" + k + "x - " + (k * a) + " - " + k + "x - " + b + " = 0$.",
          "Les $" + k + "x$ se simplifient : il reste $-" + (k * a + b) + " = 0$, ce qui est faux.",
          "L'équation n'admet donc aucune solution."]
      };
    } },
    { id: "calc-ordre", gen(r) {
      let t1 = ri(r, 1, 9); if (t1 === 5) t1 = 6;
      let t2 = ri(r, 1, 9); if (t2 === 5) t2 = 4;
      const x = ri(r, 1, 9) + t1 / 10, y = ri(r, 1, 9) + t2 / 10;
      const rx = Math.round(x), ry = Math.round(y), v = rx * ry;
      return {
        p: "Sans calculatrice : en arrondissant chaque facteur à l'unité, donner un ordre de grandeur de $" + d2(x) + " \\times " + d2(y) + "$.",
        ans: numAns(v, "$" + v + "$", "résultat de l'arrondi des deux facteurs"),
        sol: ["$" + d2(x) + "$ est plus proche de $" + rx + "$, et $" + d2(y) + "$ est plus proche de $" + ry + "$.",
          "Donc $" + d2(x) + " \\times " + d2(y) + " \\approx " + rx + " \\times " + ry + " = " + v + "$.",
          "Le résultat exact ($" + d2(x * y) + "$) est bien du même ordre de grandeur."]
      };
    } },
    { id: "calc-racines", lv: ["spe"], gen(r) {
      const k = ri(r, 2, 6), m = ri(r, 2, 4);
      const b = k * m * m;
      if (r() < 0.5) {
        return {
          p: "Simplifier $\\sqrt{" + k + "} \\times \\sqrt{" + b + "}$ (donner un nombre entier ou une fraction).",
          ans: numAns(k * m, "$" + (k * m) + "$"),
          sol: ["$\\sqrt{" + k + "} \\times \\sqrt{" + b + "} = \\sqrt{" + k + " \\times " + b + "} = \\sqrt{" + (k * b) + "}$.",
            "$" + (k * b) + " = " + (k * k) + " \\times " + (m * m) + " = (" + (k * m) + ")^{2}$.",
            "Donc $\\sqrt{" + (k * b) + "} = " + (k * m) + "$."]
        };
      }
      let a = ri(r, 2, 9); if (a === k) a = a + 1;
      const A = Math.max(a, k), B = Math.min(a, k);
      return {
        p: "Développer $(\\sqrt{" + A + "} + \\sqrt{" + B + "})(\\sqrt{" + A + "} - \\sqrt{" + B + "})$ et donner le résultat.",
        ans: numAns(A - B, "$" + (A - B) + "$"),
        sol: ["Identité remarquable : $(a + b)(a - b) = a^{2} - b^{2}$ avec $a = \\sqrt{" + A + "}$ et $b = \\sqrt{" + B + "}$.",
          "Le produit vaut $(\\sqrt{" + A + "})^{2} - (\\sqrt{" + B + "})^{2} = " + A + " - " + B + " = " + (A - B) + "$."]
      };
    } },
    { id: "calc-frac-pow", lv: ["spe", "gen"], gen(r) {
      const b = ri(r, 2, 6); let a = ri(r, 1, b - 1); if (gcd(a, b) !== 1) a = a + 1 > b ? 1 : a + 1;
      const n = ri(r, 2, 3);
      const res = fr(Math.pow(a, n), Math.pow(b, n));
      return {
        p: "Donner $\\left(\\dfrac{" + a + "}{" + b + "}\\right)^{" + n + "}$ sous forme d'une fraction irréductible.",
        ans: frAns(res, null, true),
        sol: ["On applique la puissance au numérateur et au dénominateur :",
          "$\\left(\\dfrac{" + a + "}{" + b + "}\\right)^{" + n + "} = \\dfrac{" + a + "^{" + n + "}}{" + b + "^{" + n + "}} = \\dfrac{" + Math.pow(a, n) + "}{" + Math.pow(b, n) + "}$.",
          "Fraction irréductible : $" + fs(res) + "$."]
      };
    } },
    { id: "calc-frac-div", lv: ["spe", "gen"], gen(r) {
      const b = ri(r, 2, 7), d = ri(r, 2, 7);
      let a; do { a = ri(r, 1, 2 * b - 1); } while (gcd(a, b) !== 1);
      let c; do { c = ri(r, 1, 2 * d - 1); } while (gcd(c, d) !== 1);
      const res = fr(a * d, b * c);
      return {
        p: "Calculer $" + fsT(a, b) + " \\div " + fsT(c, d) + "$ et donner le résultat sous forme de fraction irréductible.",
        ans: frAns(res, null, true),
        sol: ["Diviser par une fraction, c'est multiplier par son inverse :",
          "$" + fsT(a, b) + " \\div " + fsT(c, d) + " = " + fsT(a, b) + " \\times " + fsT(d, c) + " = \\dfrac{" + (a * d) + "}{" + (b * c) + "}$.",
          "Fraction irréductible : $" + fs(res) + "$."]
      };
    } },
    { id: "calc-eq-produit", lv: ["spe", "gen"], gen(r) {
      let a = ri(r, 1, 6), b = ri(r, 1, 6); if (a === b) b = (b % 6) + 1;
      const biggest = Math.max(a, -b);
      return {
        p: "Résoudre $(x - " + a + ")(x + " + b + ") = 0$ et donner la plus grande solution.",
        ans: numAns(biggest, "$" + d2(biggest) + "$"),
        sol: ["Un produit de facteurs est nul si et seulement si l'un au moins des facteurs est nul.",
          "$x - " + a + " = 0$ donne $x = " + a + "$ ; $x + " + b + " = 0$ donne $x = -" + b + "$.",
          "Les solutions sont $" + a + "$ et $-" + b + "$ ; la plus grande est $" + d2(biggest) + "$."]
      };
    } },
    { id: "calc-coef-x", gen(r) {
      const a = ri(r, 1, 6), b = ri(r, 1, 6);
      return {
        p: "On considère $A(x) = (x + " + a + ")(x + " + b + ")$.\nDans la forme développée, quel est le coefficient de $x$ ?",
        ans: numAns(a + b, "$" + (a + b) + "$"),
        sol: ["On développe : $(x + " + a + ")(x + " + b + ") = x^{2} + " + b + "x + " + a + "x + " + (a * b) + "$.",
          "On regroupe : $x^{2} + " + (a + b) + "x + " + (a * b) + "$.",
          "Le coefficient de $x$ est $" + (a + b) + "$."]
      };
    } },
    { id: "calc-const", gen(r) {
      const a = ri(r, 1, 6), b = ri(r, 1, 6);
      return {
        p: "On considère $A(x) = (x + " + a + ")(x + " + b + ")$.\nQuel est le terme constant de la forme développée ?",
        ans: numAns(a * b, "$" + (a * b) + "$"),
        sol: ["Le terme constant est le produit des termes constants : $" + a + " \\times " + b + "$.",
          "$(x + " + a + ")(x + " + b + ") = x^{2} + " + (a + b) + "x + " + (a * b) + "$.",
          "Le terme constant vaut $" + (a * b) + "$."]
      };
    } },
    { id: "calc-conv", gen(r, L) {
      if (r() < 0.5) {
        const pool = L === "tech"
          ? [[1, 2], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [1, 10], [3, 10], [7, 10], [9, 10], [1, 20], [3, 20], [7, 20], [9, 20], [11, 20], [13, 20], [17, 20], [19, 20], [1, 50], [1, 25], [2, 25]]
          : [[1, 4], [3, 8], [7, 20], [1, 8], [3, 4], [2, 5], [1, 5], [9, 20], [3, 5], [1, 10], [13, 20], [17, 20], [1, 16], [3, 16], [5, 16], [7, 16], [1, 40], [3, 40], [7, 40], [9, 40], [11, 40], [13, 40], [17, 40], [19, 40], [21, 40], [23, 40], [27, 40], [29, 40], [31, 40], [37, 40], [39, 40]];
        const f = pick(r, pool);
        return {
          p: "Écrire $" + fs(f) + "$ sous forme décimale.",
          ans: numAns(fv(f), "$" + d2(fv(f)) + "$"),
          sol: ["On divise $" + f[0] + "$ par $" + f[1] + "$ : $" + fs(f) + " = " + d2(fv(f)) + "$."]
        };
      }
      const pairs = [[0, 375], [0, 625], [0, 125], [0, 5], [0, 45], [0, 35], [0, 85], [0, 15], [0, 65], [0, 875], [0, 2], [0, 4], [0, 6], [0, 8], [0, 25], [0, 75], [0, 55], [0, 95], [0, 12], [0, 68]].map(([a, b]) => a + b / 1000);
      const x = pick(r, pairs);
      const res = fr(Math.round(x * 1000), 1000);
      return {
        p: "Écrire $" + d2(x) + "$ sous forme d'une fraction irréductible.",
        ans: frAns(res, null, true),
        sol: ["$" + d2(x) + " = \\dfrac{" + Math.round(x * 1000) + "}{1000}$.",
          "On simplifie par " + gcd(Math.round(x * 1000), 1000) + " : $" + fs(res) + "$."]
      };
    } },
    { id: "calc-pow10-mult", lv: ["spe", "gen"], gen(r) {
      const m1 = ri(r, 11, 39) / 10, m2 = ri(r, 2, 5);
      const e1 = ri(r, 2, 5), e2 = ri(r, -4, -2);
      const p = Math.round(m1 * m2 * 100) / 100;
      const v = Number(p + "e" + (e1 + e2));
      return {
        p: "Donner l'écriture décimale de $" + d2(m1) + " \\times 10^{" + e1 + "} \\times " + m2 + " \\times 10^{" + e2 + "}$.",
        ans: numAns(v, "$" + d2(v) + "$"),
        sol: ["On regroupe : $(" + d2(m1) + " \\times " + m2 + ") \\times (10^{" + e1 + "} \\times 10^{" + e2 + "}) = " + d2(p) + " \\times 10^{" + (e1 + e2) + "}$.",
          "On déplace la virgule : $" + d2(v) + "$."]
      };
    } },
    { id: "calc-compare", gen(r, L) {
      const frPool = L === "tech" ? [[1, 2], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [1, 10], [3, 10], [7, 10], [1, 20], [3, 20], [7, 20], [9, 20], [1, 100], [1, 50], [1, 25]] : [[1, 5], [1, 8], [3, 8], [1, 3], [2, 3], [1, 4], [3, 4], [1, 10], [3, 10], [7, 10], [9, 10], [1, 20], [3, 20], [7, 20], [9, 20], [11, 20], [13, 20], [17, 20], [19, 20], [1, 25], [2, 25], [1, 50], [3, 50], [1, 40], [3, 40], [9, 40]];
      const f = pick(r, frPool);
      const dec = pick(r, [0.05, 0.15, 0.2, 0.21, 0.25, 0.3, 0.35, 0.4, 0.45, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95, 0.07, 0.13, 0.19, 0.23, 0.32, 0.42, 0.48, 0.52, 0.62, 0.72, 0.82, 0.92]);
      const pct = pick(r, [5, 10, 15, 19, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95]) / 100;
      const vals = [fv(f), dec, pct];
      if (new Set(vals.map((v) => v * 10000)).size < 3) return this.gen(r, L);
      const maxv = Math.max(...vals);
      const names = [fs(f), d2(dec), d2(pct * 100) + " \\%"];
      const idx = vals.indexOf(maxv);
      const ans = numAns(maxv, "$" + names[idx] + "$");
      ans.letters = ["A", "B", "C"][idx];
      return {
        p: "Voici trois nombres : $A = " + names[0] + "$, $B = " + names[1] + "$ et $C = " + names[2] + "$.\nDonner le plus grand des trois : la lettre ($A$, $B$ ou $C$), ou sa valeur (décimale, fraction ou pourcentage).",
        ans: ans,
        sol: ["On écrit les trois nombres sous la même forme (décimale) :",
          "$A = " + d2(fv(f)) + "$, $B = " + d2(dec) + "$, $C = " + d2(pct) + "$.",
          "Le plus grand est $" + ["A", "B", "C"][idx] + " = " + names[idx] + "$."]
      };
    } },
    { id: "calc-decomp", lv: ["spe", "gen"], gen(r) {
      const u = ri(r, 1, 9), t = ri(r, 0, 9), h = ri(r, 0, 9);
      if (t === 0 && h === 0) { return this.gen(r, L); }
      const v = u + t / 10 + h / 100;
      const terms = ["$" + u + "$"];
      if (t > 0) terms.push(t === 1 ? "$\\dfrac{1}{10}$" : "$\\dfrac{" + t + "}{10}$");
      if (h > 0) terms.push(h === 1 ? "$\\dfrac{1}{100}$" : "$\\dfrac{" + h + "}{100}$");
      return {
        p: "On considère $A = " + terms.join(" + ").replace(/\$\+\$/g, " + ") + "$.\nDonner l'écriture décimale de $A$.",
        ans: numAns(v, "$" + d2(v) + "$"),
        sol: ["$\\dfrac{" + t + "}{10} = " + d2(t / 10) + "$" + (h > 0 ? " et $\\dfrac{" + h + "}{100} = " + d2(h / 100) + "$" : "") + ".",
          "$A = " + u + (t > 0 ? " + " + d2(t / 10) : "") + (h > 0 ? " + " + d2(h / 100) : "") + " = " + d2(v) + "$."]
      };
    } },
    { id: "calc-ordre-grandeur", lv: ["spe", "gen"], gen(r) {
      const a = ri(r, 3, 12), off = ri(r, 2, 5);
      const b = a - off;
      const nb = pick(r, [b, -ri(r, 1, 5)]);
      return {
        p: "Le nombre $10^{" + a + "} + 10^{" + nb + "}$ est de l'ordre de $10^{n}$.\nDonner $n$.",
        ans: numAns(a, "$" + a + "$"),
        sol: ["$" + nb + " \\ll " + a + "$ : le terme $10^{" + nb + "}$ est négligeable devant $10^{" + a + "}$.",
          "$10^{" + a + "} + 10^{" + nb + "} \\approx 10^{" + a + "}$, donc $n = " + a + "$."]
      };
    } },
    { id: "calc-reduit", gen(r) {
      const ca = ri(r, 1, 4), cb = ri(r, 1, 4), den = pick(r, [2, 4]);
      const coef = ca + cb + 1 / den;
      const res = fr(den * (ca + cb) + 1, den);
      const src = (ca === 1 ? "x" : ca + "x") + " + " + (cb === 1 ? "x" : cb + "x") + " + \\dfrac{x}{" + den + "}";
      return {
        p: "Réduire l'expression $A = " + src + "$.\nQuel est le coefficient de $x$ ? (donner un décimal ou une fraction)",
        ans: numAns(coef, "$" + d2(coef) + "$  (soit $" + fs(res) + "$)"),
        sol: ["On regroupe les termes en $x$ : $" + (ca + cb) + "x + \\dfrac{x}{" + den + "}$.",
          "$" + (ca + cb) + " + \\dfrac{1}{" + den + "} = " + d2(coef) + "$.",
          "Donc $A = " + d2(coef) + "x$. Le coefficient de $x$ est $" + d2(coef) + "$."]
      };
    } },
    { id: "calc-eq-carre", gen(r) {
      const a = ri(r, 1, 6);
      const C = pick(r, [1, 4, 9, 16, 25, 36]);
      const s = Math.sqrt(C);
      const big = a + s;
      return {
        p: "Résoudre dans $\\mathbb{R}$ l'équation $(x - " + a + ")^{2} = " + C + "$ et donner la plus grande solution.",
        ans: numAns(big, "$" + big + "$"),
        sol: ["$(x - " + a + ")^{2} = " + C + "$ signifie $x - " + a + " = " + s + "$ ou $x - " + a + " = -" + s + "$.",
          "Première équation : $x = " + a + " + " + s + " = " + big + "$. Seconde : $x = " + a + " - " + s + " = " + (a - s) + "$.",
          "Les solutions sont $" + (a - s) + "$ et $" + big + "$ ; la plus grande est $" + big + "$."]
      };
    } },
    { id: "calc-duree", lv: ["spe", "gen"], gen(r) {
      if (r() < 0.5) {
        const pool = [100, 90, 150, 45, 75, 200, 40, 80, 20, 36, 52, 105];
        const c = pick(r, pool);
        const res = fr(c, 60);
        return {
          p: "Une durée de $" + c + "$ min correspond à combien d'heures ?\n(Donner une fraction comme $" + fs([3, 4]) + "$ ou un décimal comme $1{,}5$.)",
          ans: frAns(res),
          sol: ["$" + c + "$ min $= \\dfrac{" + c + "}{60}$ h.",
            "En simplifiant : $\\dfrac{" + c + "}{60} = " + fs(res) + "$ h" + (res[1] !== 1 ? " (soit environ $" + d2(fv(res)) + "$ h)" : "") + ".",
            "Attention : $" + d2(Math.floor(c / 60)) + "," + (c % 60) + "$ h serait faux, les minutes ne sont pas des centièmes d'heures !"]
        };
      }
      const h = ri(r, 1, 5), m = pick(r, [15, 30, 45, 10, 20, 40, 50]);
      const mins = h * 60 + m;
      return {
        p: "Convertir $" + h + "," + (m < 10 ? "0" + m : m) + "$ heures en minutes.",
        ans: numAns(mins, "$" + mins + "$ min"),
        sol: ["$" + h + "," + (m < 10 ? "0" + m : m) + "$ h $= " + h + "$ h $+ \\dfrac{" + m + "}{100}$ h.",
          "$\\dfrac{" + m + "}{100}$ h $= \\dfrac{" + m + "}{100} \\times 60 = " + (m * 60 / 100) + "$ min.",
          "Total : $" + h + " \\times 60 + " + (m * 60 / 100) + " = " + mins + "$ min."]
      };
    } },
  ];

  // ================= THÈME 2 : proportions =================
  const T_PROP = [
    { id: "prop-pct-de", gen(r, L) {
      const pool = L === "tech" ? [5, 10, 20, 25, 50, 75, 80, 90] : [5, 10, 15, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90];
      const p = pick(r, pool);
      const N = L === "tech" ? ri(r, 2, 60) * 20 : ri(r, 4, 200) * 20;
      const v = N * p / 100;
      const ctx = pick(r, [
        "Dans une ville de " + N + " habitants, " + p + " % ont moins de 18 ans. Combien d'habitants ont moins de 18 ans ?",
        "Un lycée compte " + N + " élèves. " + p + " % d'entre eux pratiquent un sport en club. Combien d'élèves pratiquent un sport en club ?",
        "Une salle de spectacle a " + N + " places. " + p + " % des places sont réservées aux abonnés. Combien de places sont réservées aux abonnés ?",
      ]);
      return {
        p: ctx,
        ans: numAns(v, "$" + v + "$"),
        sol: ["Prendre " + p + " % de " + N + ", c'est multiplier par $\\dfrac{" + p + "}{100}$.",
          "$" + N + " \\times \\dfrac{" + p + "}{100} = " + v + "$."]
      };
    } },
    { id: "prop-iceberg", lv: ["spe", "gen"], gen(r) {
      const p = pick(r, [1, 2, 4, 5, 10, 20, 25]);
      const T = ri(r, 4, 40) * 100;
      const V = T * p / 100;
      const ctx = pick(r, [
        "La partie émergée d'un iceberg représente environ " + p + " % de son volume total. La partie émergée mesure " + V + " m\u00B3. Quel est le volume total de l'iceberg ? (en m\u00B3)",
        "Un fleuriste vend " + p + " % de ses roses le samedi. Il en vend " + V + " ce samedi-là. Combien de roses avait-il au départ ?",
      ]);
      return {
        p: ctx,
        ans: numAns(T, "$" + T + "$"),
        sol: ["" + V + " représente " + p + " % du total $T$.",
          "Donc $T \\times \\dfrac{" + p + "}{100} = " + V + "$, c'est-à-dire $T = " + V + " \\times \\dfrac{100}{" + p + "}$.",
          "$T = " + T + "$."]
      };
    } },
    { id: "prop-part-to-pct", gen(r) {
      let N, k, v, tries = 0;
      do { N = pick(r, [20, 25, 40, 50, 80, 100, 200, 250, 400]); k = ri(r, 1, N - 1); v = k * 100 / N; tries++; } while ((ndp(v) > 1 || v > 100) && tries < 400);
      return {
        p: "Sur " + N + " élèves interrogés, " + k + " prennent le bus pour venir au lycée. Quel pourcentage cela représente-t-il ?",
        ans: pctAns(v),
        sol: ["La proportion est $" + fsT(k, N) + "$.",
          "Pour passer au pourcentage : $" + fsT(k, N) + " \\times 100 = " + d2(v) + "$.",
          "Cela représente " + d2(v) + " % des élèves."]
      };
    } },
    { id: "prop-pct-to-frac", gen(r, L) {
      const pool = L === "tech"
        ? [5, 10, 20, 25, 40, 50, 60, 75, 80, 15, 30, 35, 45, 55, 65, 70, 85, 90, 95, 12, 36, 64, 48, 68, 8, 16, 24, 32, 56, 72, 92, 4, 2, 96, 98, 44, 52, 28, 62, 82, 88]
        : [5, 10, 12, 15, 18, 20, 22, 24, 25, 26, 28, 30, 32, 34, 35, 36, 38, 40, 44, 45, 46, 48, 52, 54, 55, 56, 58, 60, 62, 64, 65, 68, 70, 72, 74, 75, 76, 78, 80, 82, 84, 85, 86, 88, 90, 92, 94, 95, 96];
      const p = pick(r, pool);
      const f = fr(p, 100);
      return {
        p: "Écrire $" + p + " \\%$ sous forme d'une fraction irréductible.",
        ans: frAns(f, null, true),
        sol: ["$" + p + " \\% = \\dfrac{" + p + "}{100}$.",
          "On simplifie par " + gcd(p, 100) + " : $" + fs(f) + "$."]
      };
    } },
    { id: "prop-frac-to-pct", gen(r, L) {
      const pool = L === "tech"
        ? [[1, 2], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [1, 10], [3, 10], [7, 10], [9, 10], [1, 20], [3, 20], [7, 20], [9, 20], [11, 20], [13, 20], [17, 20], [19, 20], [1, 50], [1, 25], [2, 25], [1, 100], [7, 100], [1, 8], [3, 8], [5, 8], [7, 8], [3, 25], [7, 25], [2, 50], [7, 50], [3, 100], [9, 100], [11, 100], [13, 100]]
        : [[1, 8], [3, 8], [5, 8], [7, 8], [1, 16], [3, 16], [5, 16], [7, 16], [9, 16], [11, 16], [13, 16], [15, 16], [1, 40], [3, 40], [7, 40], [9, 40], [11, 40], [13, 40], [17, 40], [19, 40], [21, 40], [23, 40], [27, 40], [29, 40], [31, 40], [37, 40], [39, 40], [1, 20], [3, 20], [7, 20], [9, 20], [11, 20], [13, 20], [17, 20], [19, 20], [1, 10], [3, 10], [7, 10], [9, 10]];
      const f = pick(r, pool);
      const v = fv(f) * 100;
      return {
        p: "Écrire $" + fs(f) + "$ sous forme de pourcentage.",
        ans: pctAns(v),
        sol: ["On divise $" + f[0] + "$ par $" + f[1] + "$ : $" + fs(f) + " = " + d2(fv(f)) + "$.",
          "En pourcentage : $" + d2(fv(f)) + " \\times 100 = " + d2(v) + " \\%$."]
      };
    } },
    { id: "prop-deux-niveaux", gen(r) {
      let N, p, q, c1, c2, tries = 0;
      do {
        N = ri(r, 4, 20) * 100; p = pick(r, [5, 10, 20, 25, 40, 50]); q = pick(r, [10, 20, 25, 40, 50, 60, 75, 80]);
        c1 = N * p / 100; c2 = c1 * q / 100; tries++;
      } while ((c1 % 1 !== 0 || c2 % 1 !== 0) && tries < 200);
      if (c1 % 1 !== 0 || c2 % 1 !== 0) { c1 = 500; c2 = 150; }
      return {
        p: "Dans un lycée de " + N + " élèves, " + p + " % des élèves sont inscrits au club théâtre. Parmi les inscrits, " + q + " % sont des filles.\nCombien de filles sont inscrites au club théâtre ?",
        ans: numAns(c2, "$" + c2 + "$"),
        sol: ["Nombre d'inscrits : $" + N + " \\times \\dfrac{" + p + "}{100} = " + c1 + "$ élèves.",
          "Parmi eux, " + q + " % sont des filles : $" + c1 + " \\times \\dfrac{" + q + "}{100} = " + c2 + "$.",
          "Il y a " + c2 + " filles inscrites."]
      };
    } },
    { id: "prop-tout-frac", gen(r) {
      let a, b; do { a = ri(r, 1, 5); b = ri(r, a + 1, 9); } while (gcd(a, b) !== 1);
      const T = ri(r, 4, 40) * b;
      const V = T * a / b;
      return {
        p: "Les " + a + "/" + b + " des spectateurs d'une salle ont acheté leur billet à tarif réduit, soit " + V + " spectateurs.\nCombien la salle compte-t-elle de spectateurs en tout ?",
        ans: numAns(T, "$" + T + "$"),
        sol: ["" + V + " spectateurs représentent $" + fsT(a, b) + "$ du total $T$.",
          "$T \\times " + fsT(a, b) + " = " + V + "$, donc $T = " + V + " \\times \\dfrac{" + b + "}{" + a + "}$.",
          "$T = " + T + "$ spectateurs."]
      };
    } },
    { id: "prop-reste", gen(r, L) {
      const pool = L === "tech" ? [10, 20, 25, 30, 40, 50, 60, 70, 75, 80] : [15, 20, 25, 30, 35, 40, 45, 55, 60, 65, 70, 75, 80, 85];
      const p = pick(r, pool);
      const N = ri(r, 6, 100) * 10;
      const v = N * (100 - p) / 100;
      return {
        p: "Pour un concert, " + N + " billets ont été vendus. " + p + " % sont des places assises, le reste des places debout.\nCombien de places debout ont été vendues ?",
        ans: numAns(v, "$" + v + "$"),
        sol: ["Les places debout représentent " + (100 - p) + " % du total $(100 - " + p + ")$.",
          "$" + N + " \\times \\dfrac{" + (100 - p) + "}{100} = " + v + "$.",
          "Il y a " + v + " places debout."]
      };
    } },
    { id: "prop-dessert", lv: ["spe", "gen"], gen(r) {
      let a, b, c, d; do { a = ri(r, 1, 4); b = ri(r, a + 1, 6); } while (gcd(a, b) !== 1);
      do { c = ri(r, 1, 4); d = ri(r, c + 1, 6); } while (gcd(c, d) !== 1);
      const N = ri(r, 5, 40) * b * d;
      const v = N * a * c / (b * d);
      return {
        p: "Dans un groupe de " + N + " touristes, " + a + "/" + b + " ont visité le musée et, parmi les visiteurs du musée, " + c + "/" + d + " ont pris l'audioguide.\nCombien de touristes ont pris l'audioguide ?",
        ans: numAns(v, "$" + v + "$"),
        sol: ["Visiteurs du musée : $" + N + " \\times \\dfrac{" + a + "}{" + b + "} = " + (N * a / b) + "$.",
          "Avec audioguide : $" + (N * a / b) + " \\times \\dfrac{" + c + "}{" + d + "} = " + v + "$.",
          "On peut aussi calculer d'un coup : $" + N + " \\times \\dfrac{" + a + "}{" + b + "} \\times \\dfrac{" + c + "}{" + d + "} = " + v + "$."]
      };
    } },
    { id: "prop-retrouve-cat", lv: ["spe", "gen"], gen(r) {
      let N, p, q, c1, tries = 0;
      do {
        N = ri(r, 6, 30) * 50; p = pick(r, [10, 20, 25, 40, 50, 60, 75]); q = pick(r, [20, 25, 40, 50, 60, 75, 80]);
        c1 = N * p / 100; tries++;
      } while ((c1 % 1 !== 0 || (c1 * q) % 100 !== 0) && tries < 200);
      const c2 = c1 * q / 100;
      return {
        p: "Dans une entreprise de " + N + " salariés, " + p + " % travaillent à distance. Parmi eux, " + q + " % sont des développeurs.\nCombien de développeurs travaillent à distance ?",
        ans: numAns(c2, "$" + c2 + "$"),
        sol: ["Travail à distance : $" + N + " \\times \\dfrac{" + p + "}{100} = " + c1 + "$ salariés.",
          "Développeurs parmi eux : $" + c1 + " \\times \\dfrac{" + q + "}{100} = " + c2 + "$.",
          "Il y a " + c2 + " développeurs en télétravail."]
      };
    } },
    { id: "prop-frac-de-frac", gen(r) {
      const words = { 2: "moitié", 3: "tiers", 4: "quart", 5: "cinquième", 6: "sixième" };
      const type = pick(r, [0, 0, 0, 1]);
      if (type === 0) {
        const b = ri(r, 2, 6), d = ri(r, 2, 6);
        const res = fr(1, b * d);
        return {
          p: "Le " + words[b] + " d'un " + words[d] + " correspond à quelle fraction ?",
          ans: frAns(res),
          sol: ["Prendre le " + words[b] + " d'un " + words[d] + ", c'est multiplier : $\\dfrac{1}{" + b + "} \\times \\dfrac{1}{" + d + "}$.",
            "$\\dfrac{1}{" + b + "} \\times \\dfrac{1}{" + d + "} = \\dfrac{1}{" + (b * d) + "}$."]
        };
      }
      const pool = [[80, [1, 4]], [75, [1, 3]], [60, [1, 2]], [40, [1, 2]], [50, [2, 3]], [25, [3, 4]], [30, [1, 2]], [20, [3, 5]], [80, [1, 5]], [90, [1, 2]]];
      const c = pick(r, pool);
      const res = fr(c[0] * c[1][0], 100 * c[1][1]);
      return {
        p: c[0] + " % du " + (c[1][1] === 2 ? "moitié" : c[1][1] === 3 ? "tiers" : c[1][1] === 4 ? "quart" : "cinquième") + " d'une classe correspondent à quelle fraction de la classe ?",
        ans: frAns(res),
        sol: ["$" + c[0] + " \\% = \\dfrac{" + c[0] + "}{100}$ et le " + (c[1][1] === 2 ? "moitié" : c[1][1] === 3 ? "tiers" : c[1][1] === 4 ? "quart" : "cinquième") + " $= " + fs(c[1]) + "$.",
          "On multiplie : $\\dfrac{" + c[0] + "}{100} \\times " + fs(c[1]) + " = " + fs(res) + "$."]
      };
    } },
  ];

  // ================= THÈME 3 : évolutions =================
  const T_EVO = [
    { id: "evo-cm-to-taux", gen(r, L) {
      const pool = L === "tech" ? [10, 20, 25, 50] : L === "gen" ? [5, 10, 12, 15, 20, 25, 30, 40, 50, 60, 70, 75, 80] : [5, 5.5, 8, 10, 12, 12.5, 15, 15.5, 20, 25, 28, 30, 35, 40, 45, 55, 60, 65, 84.5];
      const t = pick(r, pool);
      const down = r() < 0.5;
      const c = 1 + (down ? -1 : 1) * t / 100;
      const item = pick(r, ["article", "abonnement de salle de sport", "billet de train", "forfait de ski", "place de cinéma", "vélo électrique"]);
      return {
        p: "Le prix d'un " + item + " est multiplié par $" + d2(c) + "$.\nDe quel pourcentage son prix a-t-il " + (down ? "baissé" : "augmenté") + " ?",
        ans: pctAns(t),
        sol: ["Le coefficient multiplicateur est $CM = " + d2(c) + "$.",
          "Le taux d'évolution est $t = (CM - 1) \\times 100 = (" + d2(c) + " - 1) \\times 100 = " + d2(t) + "$.",
          "Le prix a " + (down ? "baissé" : "augmenté") + " de " + d2(t) + " %."]
      };
    } },
    { id: "evo-taux-to-cm", gen(r, L) {
      const pool = L === "tech" ? [10, 20, 25, 50, 100] : [5, 8, 10, 12, 15, 20, 25, 30, 35, 40, 45, 50, 60, 70];
      const t = pick(r, pool);
      const down = r() < 0.5;
      const c = 1 + (down ? -1 : 1) * t / 100;
      const item = pick(r, ["article", "abonnement de bus", "billet d'avion", "forfait de téléphonie", "place de théâtre", "planche de surf"]);
      return {
        p: "Le prix d'un " + item + " " + (down ? "baisse" : "augmente") + " de " + t + " %.\nPar quel nombre est-il multiplié ?",
        ans: numAns(c, "$" + d2(c) + "$"),
        sol: [(down ? "Une baisse" : "Une hausse") + " de " + t + " % correspond au coefficient multiplicateur $CM = 1 " + (down ? "-" : "+") + " \\dfrac{" + t + "}{100}$.",
          "$CM = " + d2(c) + "$.",
          "Le prix est multiplié par " + d2(c) + "."]
      };
    } },
    { id: "evo-successives", gen(r, L) {
      const pool = L === "tech" ? [10, 20, 25, 50] : [5, 10, 15, 20, 25, 30, 40];
      const t1 = pick(r, pool), t2 = pick(r, pool);
      const s2 = r() < 0.5 ? 1 : -1, s1 = r() < 0.5 ? 1 : -1;
      const c = (1 + s1 * t1 / 100) * (1 + s2 * t2 / 100);
      const g = (c - 1) * 100;
      if (ndp(g) > 2) return this.gen(r, L);
      return {
        p: "Le prix d'un article " + (s1 > 0 ? "augmente" : "baisse") + " de " + t1 + " %, puis " + (s2 > 0 ? "augmente" : "baisse") + " de " + t2 + " %.\nQuel est le taux d'évolution global ? (donner un nombre négatif en cas de baisse)",
        ans: pctAns(g),
        sol: ["On multiplie les coefficients multiplicateurs : $CM = (1 " + (s1 > 0 ? "+" : "-") + " \\dfrac{" + t1 + "}{100}) \\times (1 " + (s2 > 0 ? "+" : "-") + " \\dfrac{" + t2 + "}{100})$.",
          "$CM = " + d2(1 + s1 * t1 / 100) + " \\times " + d2(1 + s2 * t2 / 100) + " = " + d2(c) + "$.",
          "Taux global $= (CM - 1) \\times 100 = " + d2(g) + " \\%$ " + (g < 0 ? "(une baisse globale)" : "(une hausse globale)") + "."]
      };
    } },
    { id: "evo-aller-retour", gen(r) {
      const p = pick(r, [2, 4, 5, 8, 10, 20, 25, 50]);
      const c = (1 + p / 100) * (1 - p / 100);
      const g = (c - 1) * 100;
      const upFirst = r() < 0.5;
      const item = pick(r, ["article soldé", "forfait de téléphonie", "abonnement de salle de sport", "panier de légumes bio", "kit de bricolage"]);
      return {
        p: "Le prix d'un " + item + " " + (upFirst ? "augmente" : "baisse") + " de " + p + " %, puis " + (upFirst ? "baisse" : "augmente") + " de " + p + " % (le même pourcentage).\nQuel est le taux d'évolution global ? (nombre négatif si baisse)",
        ans: pctAns(g),
        sol: ["$CM = (1 + \\dfrac{" + p + "}{100}) \\times (1 - \\dfrac{" + p + "}{100}) = 1 - \\dfrac{" + (p * p) + "}{10000}$.",
          "$CM = " + d2(c) + "$.",
          "Taux global $= " + d2(g) + " \\%$ : on ne revient jamais exactement au point de départ."]
      };
    } },
    { id: "evo-compense", gen(r, L) {
      const cases = L === "tech"
        ? [["baisse", 20, 25], ["baisse", 50, 100], ["hausse", 25, 20], ["hausse", 100, 50]]
        : [
          ["baisse", 20, 25], ["baisse", 50, 100], ["baisse", 60, 150], ["baisse", 75, 300], ["baisse", 80, 400],
          ["hausse", 25, 20], ["hausse", 100, 50],
        ];
      const c = pick(r, cases);
      const item = pick(r, ["article", "abonnement de bus", "forfait de ski", "place de cinéma", "cotisation de club", "livre scolaire"]);
      return {
        p: "Le prix d'un " + item + " a " + (c[0] === "baisse" ? "baissé" : "augmenté") + " de " + c[1] + " %.\nDe quel pourcentage faut-il le faire varier pour revenir exactement au prix initial ?",
        ans: pctAns(c[2]),
        sol: ["Après la " + (c[0] === "baisse" ? "baisse" : "hausse") + ", le coefficient multiplicateur vaut $CM = " + d2(1 - c[1] / 100) + "$.",
          "Pour revenir au prix initial, il faut multiplier par l'inverse : $\\dfrac{1}{" + d2(1 - c[1] / 100) + "} = " + d2(100 / (100 - c[1])) + "$.",
          "Il faut donc une " + (c[0] === "baisse" ? "hausse" : "baisse") + " de $" + c[2] + "$ %."]
      };
    } },
    { id: "evo-initiale", gen(r) {
      const t = pick(r, [10, 20, 25, 50]);
      const N0 = ri(r, 2, 40) * 10;
      const V = N0 * (1 + t / 100);
      return {
        p: "Après une hausse de " + t + " %, le prix d'un article est de " + d2(V) + " €.\nQuel était son prix initial ?",
        ans: numAns(N0, "$" + d2(N0) + "$ €"),
        sol: ["Soit $P$ le prix initial : $P \\times (1 + \\dfrac{" + t + "}{100}) = " + d2(V) + "$.",
          "$P = \\dfrac{" + d2(V) + "}{" + d2(1 + t / 100) + "} = " + d2(N0) + "$.",
          "Le prix initial était de " + d2(N0) + " € (et pas " + d2(V * t / 100) + " € de moins !)."]
      };
    } },
    { id: "evo-finale", gen(r, L) {
      const pool = L === "tech" ? [10, 20, 25, 50] : [5, 10, 15, 20, 25, 30, 40, 50];
      const t = pick(r, pool);
      const down = r() < 0.4;
      const N0 = ri(r, 4, 80) * 10;
      const V = N0 * (1 + (down ? -1 : 1) * t / 100);
      return {
        p: "Un article coûte " + N0 + " €. Son prix " + (down ? "baisse" : "augmente") + " de " + t + " %.\nQuel est son nouveau prix ?",
        ans: numAns(V, "$" + d2(V) + "$ €"),
        sol: ["Coefficient multiplicateur : $CM = 1 " + (down ? "-" : "+") + " \\dfrac{" + t + "}{100} = " + d2(1 + (down ? -1 : 1) * t / 100) + "$.",
          "Nouveau prix $= " + N0 + " \\times " + d2(1 + (down ? -1 : 1) * t / 100) + " = " + d2(V) + "$ €."]
      };
    } },
    { id: "evo-deux-fois", gen(r) {
      const t = pick(r, [2, 4, 5, 10, 20, 25, 50]);
      const c = Math.pow(1 + t / 100, 2);
      const g = (c - 1) * 100;
      const item = pick(r, ["abonnement de streaming", "billet de train", "abonnement de piscine", "cotisation de club", "tarif de garderie", "place de cinéma"]);
      return {
        p: "Le prix d'un " + item + " augmente de " + t + " % chaque année.\nQuel est le taux d'évolution global après 2 ans ?",
        ans: pctAns(g),
        sol: ["Chaque année, le prix est multiplié par $" + d2(1 + t / 100) + "$.",
          "Sur 2 ans : $CM = " + d2(1 + t / 100) + "^{2} = " + d2(c) + "$.",
          "Taux global $= (" + d2(c) + " - 1) \\times 100 = " + d2(g) + " \\%$, et non " + (2 * t) + " %."]
      };
    } },
    { id: "evo-serie", gen(r) {
      const t = pick(r, [5, 10, 20, 25, 30, 40]);
      const down = r() < 0.35;
      const V1 = ri(r, 10, 100) * 10;
      const V2 = V1 * (1 + (down ? -1 : 1) * t / 100);
      return {
        p: "Une population passe de " + V1 + " habitants en 2020 à " + d2(V2) + " habitants en 2024.\nQuel est le taux d'évolution entre 2020 et 2024 ? (nombre négatif si baisse)",
        ans: pctAns(down ? -t : t),
        sol: ["$t = \\dfrac{V_{fin} - V_{ini}}{V_{ini}} \\times 100$.",
          "$t = \\dfrac{" + d2(V2) + " - " + V1 + "}{" + V1 + "} \\times 100 = " + d2(t) + "$.",
          "La population a " + (down ? "baissé" : "augmenté") + " de " + d2(t) + " %."]
      };
    } },
    { id: "evo-suite", gen(r, L) {
      const geo = r() < 0.5;
      const qpool = L === "tech" ? [0.8, 0.9, 1.1, 1.2] : [0.8, 0.9, 1.1, 1.2, 1.5, 0.5, 2];
      const y0 = 2025, ctx = pick(r, [["club de basket", "adhérents"], ["club de handball", "adhérents"], ["association environnementaliste", "membres"], ["chorale du lycée", "choristes"], ["club d'échecs", "adhérents"]]);
      if (geo) {
        const q = pick(r, qpool);
        const u0 = pick(r, [200, 300, 400, 500, 600, 1000, 1200, 50, 80]);
        const ask = pick(r, [1, 2]);
        let u = u0, steps = [];
        for (let i = 1; i <= ask; i++) { u = +(u * q).toFixed(6); steps.push("u_{" + i + "} = " + d2(u)); }
        return {
          p: "Un " + ctx[0] + " compte $" + u0 + "$ " + ctx[1] + " en 2025 et leur nombre augmente chaque année en étant multiplié par $" + d2(q) + "$.\nOn note $u_n$ le nombre de " + ctx[1] + " en 2025 + $n$. Calculer $u_{" + ask + "}$.",
          ans: numAns(u, "$" + d2(u) + "$"),
          sol: ["$u_{n+1} = " + d2(q) + " \\times u_n$ : chaque terme vaut le précédent multiplié par $" + d2(q) + "$.",
            steps.map((s2) => "$" + s2 + "$.").join(" "),
            "Donc $u_{" + ask + "} = " + d2(u) + "$ " + ctx[1] + (ask === 1 ? " en 2026." : " en 2027.")]
        };
      }
      const d = pick(r, [-10, -20, -15, -25, 10, 20, 15, 30]);
      const u0 = pick(r, [900, 800, 600, 750, 500, 400, 1000, 650]);
      const ask = pick(r, [1, 2]);
      let u = u0; const steps = [];
      for (let i = 1; i <= ask; i++) { u = u + d; steps.push("u_{" + i + "} = " + u); }
      return {
        p: "Un " + ctx[0] + " compte $" + u0 + "$ " + ctx[1] + " en 2025 et en " + (d < 0 ? "perd" : "gagne") + " $" + Math.abs(d) + "$ chaque année.\nOn note $u_n$ le nombre de " + ctx[1] + " en 2025 + $n$. Calculer $u_{" + ask + "}$.",
        ans: numAns(u, "$" + u + "$"),
        sol: ["$u_{n+1} = u_n " + (d < 0 ? "-" : "+") + " " + Math.abs(d) + "$.",
          steps.map((s2) => "$" + s2 + "$.").join(" "),
          "Donc $u_{" + ask + "} = " + u + "$ " + ctx[1] + (ask === 1 ? " en 2026." : " en 2027.")]
      };
    } },
  ];

  // ================= THÈME 4 : fonctions =================
  const T_FONC = [
    { id: "fonc-image", gen(r, L) {
      const amax = L === "tech" ? 2 : 3;
      const a = ri(r, 1, amax) * (r() < 0.5 ? 1 : -1), b = ri(r, -4, 4), c = ri(r, -6, 6);
      const k = L === "tech" ? ri(r, -1, 3) : ri(r, -3, 3);
      const v = a * k * k + b * k + c;
      const terms = [];
      if (a !== 0) terms.push({ coef: a, txt: (Math.abs(a) === 1 ? "" : Math.abs(a) + " \\times ") + P(k) + "^{2}" });
      if (b !== 0) terms.push({ coef: b, txt: (Math.abs(b) === 1 ? "" : Math.abs(b) + " \\times ") + P(k) });
      if (c !== 0) terms.push({ coef: c, txt: d2(Math.abs(c)) });
      let expr = "";
      terms.forEach((tm, i) => { expr += (i === 0 ? (tm.coef < 0 ? "-" : "") : (tm.coef < 0 ? " - " : " + ")) + tm.txt; });
      const vals = [];
      if (a !== 0) vals.push({ v: a * k * k, s: S(a * k * k) });
      if (b !== 0) vals.push({ v: b * k, s: S(b * k) });
      if (c !== 0) vals.push({ v: c, s: S(c) });
      return {
        p: "Soit $f$ la fonction définie par $f(x) = " + polyStr(a, b, c) + "$.\nCalculer $f(" + k + ")$.",
        ans: numAns(v, "$" + d2(v) + "$"),
        sol: ["On remplace $x$ par $" + k + "$ : $f(" + k + ") = " + expr + "$.",
          "$= " + vals[0].v + vals.slice(1).map((x) => x.s).join("") + " = " + d2(v) + "$."]
      };
    } },
    { id: "fonc-image-canon", lv: ["spe", "gen"], gen(r) {
      const a = ri(r, 1, 2), h = ri(r, -4, 4), c = ri(r, 2, 12);
      const up = r() < 0.5;
      const dx = pick(r, [0, 1, -1, 2, -2]);
      const v = c + (up ? 1 : -1) * a * dx * dx;
      const src = c + " " + (up ? "+" : "-") + " " + a + "(x " + (h >= 0 ? "- " + h : "+ " + (-h)) + ")^{2}";
      return {
        p: "Soit $f$ la fonction définie par $f(x) = " + src + "$.\nCalculer $f(" + (h + dx) + ")$.",
        ans: numAns(v, "$" + d2(v) + "$"),
        sol: ["On remplace $x$ par $" + (h + dx) + "$ : $(" + (h + dx) + " " + (h >= 0 ? "- " + h : "+ " + (-h)) + ")^{2} = " + (dx * dx) + "$.",
          "$f(" + (h + dx) + ") = " + c + " " + (up ? "+" : "-") + " " + a + " \\times " + (dx * dx) + " = " + d2(v) + "$."]
      };
    } },
    { id: "fonc-antecedent", gen(r, L) {
      const amax = L === "tech" ? 4 : 6;
      const a = ri(r, 2, amax) * (r() < 0.4 ? -1 : 1);
      const x0 = ri(r, -6, 6), b = ri(r, -5, 5);
      const y = a * x0 + b;
      return {
        p: "Soit $f$ la fonction définie par $f(x) = " + polyStr(0, a, b) + "$.\nDéterminer l'antécédent de $" + d2(y) + "$ par $f$.",
        ans: numAns(x0, "$" + d2(x0) + "$"),
        sol: ["Chercher l'antécédent de $" + d2(y) + "$, c'est résoudre $f(x) = " + d2(y) + "$.",
          "$" + a + "x" + S(b) + " = " + d2(y) + "$ donne $" + a + "x = " + d2(y) + S(-b) + " = " + d2(y - b) + "$.",
          "$x = \\dfrac{" + d2(y - b) + "}{" + a + "} = " + d2(x0) + "$."]
      };
    } },
    { id: "fonc-resout", gen(r, L) {
      const amax = L === "tech" ? 4 : 6;
      const a = ri(r, 2, amax), x0 = ri(r, -6, 6), b = ri(r, -5, 5);
      const k = a * x0 + b;
      return {
        p: "Soit $f$ la fonction définie par $f(x) = " + polyStr(0, a, b) + "$.\nRésoudre $f(x) = " + k + "$.",
        ans: numAns(x0, "$" + d2(x0) + "$"),
        sol: ["$" + a + "x" + S(b) + " = " + k + "$",
          "$" + a + "x = " + k + S(-b) + " = " + (k - b) + "$",
          "$x = \\dfrac{" + (k - b) + "}{" + a + "} = " + d2(x0) + "$."]
      };
    } },
    { id: "fonc-coef", gen(r) {
      const a = ri(r, -6, 6) || 3, b = ri(r, -7, 7);
      return {
        p: "Soit $f$ la fonction affine définie par $f(x) = " + polyStr(0, a, b) + "$.\nQuel est son coefficient directeur ?",
        ans: numAns(a, "$" + d2(a) + "$"),
        sol: ["Pour une fonction affine $f(x) = ax + b$, le coefficient directeur est $a$ et l'ordonnée à l'origine est $b$.",
          "Ici, le coefficient directeur vaut $" + d2(a) + "$."]
      };
    } },
    { id: "fonc-ordo", gen(r) {
      const a = ri(r, -6, 6) || 3, b = ri(r, -7, 7);
      return {
        p: "Soit $f$ la fonction affine définie par $f(x) = " + polyStr(0, a, b) + "$.\nQuelle est son ordonnée à l'origine ?",
        ans: numAns(b, "$" + d2(b) + "$"),
        sol: ["Pour une fonction affine $f(x) = ax + b$, l'ordonnée à l'origine est $b$ : c'est la valeur de $f(0)$.",
          "Ici, $f(0) = " + d2(b) + "$."]
      };
    } },
    { id: "fonc-2points", lv: ["spe", "gen"], gen(r) {
      const f = pick(r, [[1, 2], [-1, 2], [1, 3], [2, 3], [-1, 3], [1, 4], [3, 4], [2, 1], [3, 1], [1, 1], [-2, 1], [3, 2], [-1, 1], [1, -2], [-3, 2]]);
      const n = f[0] * (r() < 0.5 ? 1 : -1), d = f[1];
      const x1 = ri(r, -4, 3), y1 = ri(r, -4, 4);
      const x2 = x1 + d, y2 = y1 + n;
      return {
        p: "Une droite passe par les points $A(" + x1 + " ; " + y1 + ")$ et $B(" + x2 + " ; " + y2 + ")$.\nDonner son coefficient directeur.",
        ans: frAns(fr(n, d)),
        sol: ["Coefficient directeur : $a = \\dfrac{y_B - y_A}{x_B - x_A}$.",
          "$a = \\dfrac{" + y2 + " - " + P(y1) + "}{" + x2 + " - " + P(x1) + "} = \\dfrac{" + n + "}{" + d + "} = " + fs(fr(n, d)) + "$."]
      };
    } },
    { id: "fonc-lecture-svg", gen(r) {
      const a = ri(r, -3, 3) || 2, b = ri(r, -3, 3);
      const variant = pick(r, [0, 1, 2, 3]);
      let x0 = ri(r, -4, 4);
      while (Math.abs(a * x0 + b) > 5) x0 = ri(r, -4, 4);
      const y0 = a * x0 + b;
      let yq = ri(r, -5, 5); while ((yq - b) % a !== 0 || Math.abs(yq - b) / Math.abs(a) > 4) yq = ri(r, -5, 5);
      const xq = (yq - b) / a;
      let p, ans, sol;
      if (variant === 0) { p = "La droite ci-dessous représente une fonction $f$.\nDonner l'image de $" + x0 + "$ par $f$."; ans = numAns(y0, "$" + d2(y0) + "$"); sol = ["On part du point de la droite d'abscisse $" + x0 + "$.", "Son ordonnée est $" + d2(y0) + "$ : donc $f(" + x0 + ") = " + d2(y0) + "$."]; }
      else if (variant === 1) { p = "La droite ci-dessous représente une fonction $f$.\nDonner l'antécédent de $" + d2(yq) + "$ par $f$."; ans = numAns(xq, "$" + d2(xq) + "$"); sol = ["On cherche le point de la droite d'ordonnée $" + d2(yq) + "$.", "Son abscisse est $" + d2(xq) + "$ : l'antécédent de $" + d2(yq) + "$ est $" + d2(xq) + "$."]; }
      else if (variant === 2) { p = "La droite ci-dessous représente une fonction $f$.\nDonner le coefficient directeur de $f$."; ans = numAns(a, "$" + d2(a) + "$"); sol = ["La droite coupe l'axe des ordonnées en $" + d2(b) + "$ : c'est l'ordonnée à l'origine.", "En avançant de 1 vers la droite, on " + (a > 0 ? "monte" : "descend") + " de $" + Math.abs(a) + "$ : le coefficient directeur est $" + d2(a) + "$."]; }
      else { p = "La droite ci-dessous représente une fonction $f$.\nDonner l'ordonnée à l'origine de $f$."; ans = numAns(b, "$" + d2(b) + "$"); sol = ["L'ordonnée à l'origine est l'ordonnée du point d'abscisse $0$.", "La droite coupe l'axe des ordonnées en $" + d2(b) + "$."]; }
      return { p, fig: svgLine(a, b), ans, sol };
    } },
    { id: "fonc-affine-expr", lv: ["spe"], gen(r) {
      const a = pick(r, [-3, -2, -1, 1, 2, 3]), b = ri(r, -5, 5);
      const disp = polyStr(0, a, b);
      const term = a === 1 ? "x" : a === -1 ? "-x" : a + "x";
      const v1 = term + (b > 0 ? "+" + b : b < 0 ? "" + b : "");
      const v2 = b === 0 ? term : (b > 0 ? b + "+" : b + "") + term;
      const v3 = b === 0 ? term : term + (b > 0 ? "+" + b : "" + b);
      return {
        p: "La droite ci-dessous représente une fonction affine $f$.\nDonner une expression algébrique de $f(x)$.\n(Écrire par exemple $-10x + 30$ ou $30 - 10x$.)",
        fig: svgLine(a, b),
        ans: txtAns([v1, v2, v3], "$f(x) = " + disp + "$", "ex : $-10x + 30$ ou $30 - 10x$"),
        sol: ["L'ordonnée à l'origine se lit sur l'axe des ordonnées : $b = " + d2(b) + "$.",
          "Le coefficient directeur : en avançant de 1 vers la droite, on " + (a > 0 ? "monte" : "descend") + " de $" + Math.abs(a) + "$, donc $a = " + d2(a) + "$.",
          "$f(x) = " + disp + "$."]
      };
    } },
    { id: "fonc-parabole-svg", lv: ["spe", "gen"], gen(r) {
      let a, b;
      do { a = ri(r, 1, 4); b = ri(r, 1, 4); } while (a * b > 5);
      const variant = pick(r, [0, 1, 2]);
      const f0 = -a * b;
      let p, ans, sol;
      if (variant === 0) { p = "La courbe ci-dessous représente la fonction $f$.\nDonner la plus grande abscisse des points d'intersection de la courbe avec l'axe des abscisses."; ans = numAns(a, "$" + a + "$"); sol = ["La courbe coupe l'axe des abscisses aux points d'abscisses $" + a + "$ et $-" + b + "$.", "La plus grande est $" + a + "$."]; }
      else if (variant === 1) { p = "La courbe ci-dessous représente la fonction $f$.\nDonner $f(0)$, c'est-à-dire l'image de $0$ par $f$."; ans = numAns(f0, "$" + f0 + "$"); sol = ["$f(0)$ est l'ordonnée du point de la courbe d'abscisse $0$.", "On lit directement : $f(0) = " + f0 + "$."]; }
      else { p = "La courbe ci-dessous représente la fonction $f$.\nDonner l'antécédent négatif de $0$ par $f$."; ans = numAns(-b, "$-" + b + "$"); sol = ["Les antécédents de $0$ sont les abscisses des points d'intersection avec l'axe des abscisses.", "On lit $" + a + "$ et $-" + b + "$ ; l'antécédent négatif est $-" + b + "$."]; }
      return { p, fig: svgParabola(a, b), ans, sol };
    } },
    { id: "fonc-sens", gen(r) {
      const a = ri(r, 1, 7) * (r() < 0.5 ? 1 : -1), b = ri(r, -7, 7);
      return {
        p: "La fonction affine $f$ est définie par $f(x) = " + polyStr(0, a, b) + "$.\nEst-elle croissante ou décroissante sur $\\mathbb{R}$ ? (répondre : croissante ou décroissante)",
        ans: txtAns(a > 0 ? ["croissante"] : ["decroissante", "d\u00E9croissante"], a > 0 ? "croissante" : "décroissante"),
        sol: ["Le sens de variation d'une fonction affine dépend du signe de son coefficient directeur $a$.",
          "Ici $a = " + d2(a) + (a > 0 ? " > 0" : " < 0") + "$, donc $f$ est " + (a > 0 ? "croissante" : "décroissante") + " sur $\\mathbb{R}$."]
      };
    } },
    { id: "fonc-retrouve", lv: ["spe", "gen"], gen(r) {
      const f = pick(r, [[1, 2], [2, 3], [1, 3], [2, 1], [1, 1], [3, 1], [3, 2], [-1, 2], [-2, 1]]);
      const n = f[0] * (r() < 0.5 ? 1 : -1), d = f[1];
      const x1 = ri(r, -4, 3), x2 = x1 + d;
      const y1 = ri(r, -4, 4), y2 = y1 + n;
      return {
        p: "$f$ est une fonction affine telle que $f(" + x1 + ") = " + y1 + "$ et $f(" + x2 + ") = " + y2 + "$.\nDonner le coefficient directeur de $f$.",
        ans: frAns(fr(n, d)),
        sol: ["$a = \\dfrac{f(x_2) - f(x_1)}{x_2 - x_1}$.",
          "$a = \\dfrac{" + y2 + " - " + P(y1) + "}{" + x2 + " - " + P(x1) + "} = \\dfrac{" + n + "}{" + d + "} = " + fs(fr(n, d)) + "$."]
      };
    } },
  ];

  // ================= THÈME 5 : statistiques =================
  const T_STATS = [
    { id: "stats-moy", gen(r, L) {
      const n = L === "tech" ? ri(r, 4, 5) : ri(r, 4, 6), vmax = L === "tech" ? 12 : 20;
      const vals = [];
      for (let i = 0; i < n; i++) vals.push(ri(r, 2, vmax));
      const s = vals.reduce((x, y) => x + y, 0);
      const m = s / n;
      return {
        p: "Calculer la moyenne des notes suivantes :\n" + vals.join(" ; "),
        ans: numAns(m, "$" + d2(m) + "$"),
        sol: ["On calcule la somme : $" + vals.join(" + ") + " = " + s + "$.",
          "Moyenne $= \\dfrac{" + s + "}{" + n + "} = " + d2(m) + "$."]
      };
    } },
    { id: "stats-moy-pond", gen(r, L) {
      const nb = L === "tech" ? 3 : ri(r, 3, 4);
      const emax = L === "tech" ? 5 : 12;
      let vals, eff, s, se, m, tries = 0;
      do {
        vals = []; eff = [];
        for (let i = 0; i < nb; i++) { vals.push(ri(r, 2, 18)); eff.push(ri(r, 2, emax)); }
        s = vals.reduce((x, y, i) => x + y * eff[i], 0);
        se = eff.reduce((x, y) => x + y, 0);
        m = s / se; tries++;
      } while ((ndp(m) > 2 || se > 40) && tries < 200);
      return {
        p: "Un professeur regroupe les notes dans le tableau suivant :\n" + vals.map((v, i) => v + " (effectif " + eff[i] + ")").join(" ; ") + ".\nCalculer la moyenne pondérée.",
        table: { headers: ["Note", ...vals.map(String)], rows: [["Effectif", ...eff.map(String)]] },
        ans: numAns(m, "$" + d2(m) + "$"),
        sol: ["Somme des produits note × effectif : $" + vals.map((v, i) => v + " \\times " + eff[i]).join(" + ") + " = " + s + "$.",
          "Effectif total : $" + eff.join(" + ") + " = " + se + "$.",
          "Moyenne $= \\dfrac{" + s + "}{" + se + "} = " + d2(m) + "$."]
      };
    } },
    { id: "stats-med", gen(r, L) {
      const n = pick(r, L === "tech" ? [5, 7, 9] : [5, 6, 7, 8, 9]);
      const vmax = L === "tech" ? 12 : 20;
      const vals = [];
      for (let i = 0; i < n; i++) vals.push(ri(r, 1, vmax));
      const sorted = vals.slice().sort((x, y) => x - y);
      let med;
      if (n % 2 === 1) med = sorted[(n - 1) / 2];
      else med = (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
      return {
        p: "Déterminer la médiane de la série suivante :\n" + vals.join(" ; "),
        ans: numAns(med, "$" + d2(med) + "$"),
        sol: ["On range les valeurs dans l'ordre croissant : " + sorted.join(" ; ") + ".",
          n % 2 === 1 ? "L'effectif $" + n + "$ est impair : la médiane est la " + ((n + 1) / 2) + "ᵉ valeur." : "L'effectif $" + n + "$ est pair : la médiane est la moyenne des " + (n / 2) + "ᵉ et " + (n / 2 + 1) + "ᵉ valeurs ($" + sorted[n / 2 - 1] + "$ et $" + sorted[n / 2] + "$).",
          "Médiane $= " + (n % 2 === 1 ? d2(med) : "\\dfrac{" + sorted[n / 2 - 1] + " + " + sorted[n / 2] + "}{2} = " + d2(med)) + "$."]
      };
    } },
    { id: "stats-q1", gen(r, L) {
      const n = ri(r, L === "tech" ? 6 : 7, L === "spe" ? 12 : 11);
      const vmax = L === "tech" ? 15 : 20;
      const vals = [];
      for (let i = 0; i < n; i++) vals.push(ri(r, 1, vmax));
      const sorted = vals.slice().sort((x, y) => x - y);
      const askQ3 = r() < 0.5;
      const num = askQ3 ? 3 : 1;
      const raw = (num * n) / 4;
      const rk = Math.ceil(raw);
      const val = sorted[rk - 1];
      return {
        p: "Déterminer le " + (askQ3 ? "troisième quartile $Q_3$" : "premier quartile $Q_1$") + " de la série suivante :\n" + vals.join(" ; "),
        ans: numAns(val, "$" + val + "$"),
        sol: ["L'effectif total est $N = " + n + "$.",
          (askQ3
            ? "Pour $Q_3$, on calcule $\\dfrac{3 \\times " + n + "}{4} = " + d2(raw) + "$ puis on prend l'entier supérieur ou égal : $" + rk + "$."
            : "Pour $Q_1$, on calcule $\\dfrac{" + n + "}{4} = " + d2(raw) + "$ puis on prend l'entier supérieur ou égal : $" + rk + "$."),
          "Dans la série ordonnée (" + sorted.join(" ; ") + "), la valeur du rang $" + rk + "$ est $" + val + "$ : donc $Q_" + num + " = " + val + "$."]
      };
    } },
    { id: "stats-etendue", gen(r) {
      const vals = [];
      for (let i = 0; i < ri(r, 5, 8); i++) vals.push(ri(r, 1, 20));
      const mn = Math.min(...vals), mx = Math.max(...vals);
      return {
        p: "Donner l'étendue de la série suivante :\n" + vals.join(" ; "),
        ans: numAns(mx - mn, "$" + (mx - mn) + "$"),
        sol: ["Étendue = valeur maximale - valeur minimale.",
          "$= " + mx + " - " + mn + " = " + (mx - mn) + "$."]
      };
    } },
    { id: "stats-retrouve", lv: ["spe", "gen"], gen(r, L) {
      const known = [];
      for (let i = 0; i < 3; i++) known.push(ri(r, 5, 18));
      const x = ri(r, 4, 20);
      const m = (known.reduce((a, b) => a + b, 0) + x) / 4;
      if (ndp(m) > 2) return this.gen(r, L);
      return {
        p: "Un élève a obtenu " + known.join(", ") + " et une dernière note inconnue $x$.\nSa moyenne vaut " + d2(m) + ".\nQuelle est la valeur de $x$ ?",
        ans: numAns(x, "$" + x + "$"),
        sol: ["La moyenne de 4 notes vaut " + d2(m) + ", donc la somme des 4 notes vaut $4 \\times " + d2(m) + " = " + d2(4 * m) + "$.",
          "Somme des 3 notes connues : $" + known.join(" + ") + " = " + known.reduce((a, b) => a + b, 0) + "$.",
          "$x = " + d2(4 * m) + " - " + known.reduce((a, b) => a + b, 0) + " = " + x + "$."]
      };
    } },
    { id: "stats-box-svg", gen(r) {
      let min, q1, med, q3, max;
      do {
        min = ri(r, 0, 10); q1 = min + ri(r, 1, 4); med = q1 + ri(r, 1, 4); q3 = med + ri(r, 1, 4); max = q3 + ri(r, 1, 5);
      } while (max > 24);
      const variant = pick(r, [0, 1, 2, 3]);
      let p, ans, sol;
      if (variant === 0) { p = "La boîte à moustaches ci-dessous résume une série statistique.\nDonner la médiane."; ans = numAns(med, "$" + med + "$"); sol = ["La médiane est la valeur au niveau du trait vertical qui coupe la boîte en deux.", "On lit : $" + med + "$."]; }
      else if (variant === 1) { p = "La boîte à moustaches ci-dessous résume une série statistique.\nDonner le premier quartile $Q_1$."; ans = numAns(q1, "$" + q1 + "$"); sol = ["$Q_1$ est la bordure gauche de la boîte : 25 % des valeurs sont en dessous.", "On lit : $Q_1 = " + q1 + "$."]; }
      else if (variant === 2) { p = "La boîte à moustaches ci-dessous résume une série statistique.\nDonner l'écart interquartile $Q_3 - Q_1$."; ans = numAns(q3 - q1, "$" + (q3 - q1) + "$"); sol = ["On lit $Q_1 = " + q1 + "$ et $Q_3 = " + q3 + "$ sur les bords de la boîte.", "Écart interquartile $= " + q3 + " - " + q1 + " = " + (q3 - q1) + "$."]; }
      else { p = "La boîte à moustaches ci-dessous résume une série statistique.\nDonner l'étendue de la série."; ans = numAns(max - min, "$" + (max - min) + "$"); sol = ["Les moustaches s'étendent de la valeur minimale (" + min + ") à la valeur maximale (" + max + ").", "Étendue $= " + max + " - " + min + " = " + (max - min) + "$."]; }
      return { p, fig: svgBoxplot(min, q1, med, q3, max), ans, sol };
    } },
    { id: "stats-compte", gen(r) {
      const vals = [];
      for (let i = 0; i < ri(r, 7, 9); i++) vals.push(ri(r, 1, 20));
      const m = ri(r, 5, 15);
      const cnt = vals.filter((v) => v > m).length;
      return {
        p: "Combien de valeurs de la série suivante sont strictement supérieures à " + m + " ?\n" + vals.join(" ; "),
        ans: numAns(cnt, "$" + cnt + "$"),
        sol: ["On barre les valeurs inférieures ou égales à " + m + " et on compte les autres.",
          "Les valeurs supérieures à " + m + " sont : " + (vals.filter((v) => v > m).join(" ; ") || "aucune") + ".",
          "Il y en a $" + cnt + "$."]
      };
    } },
    { id: "stats-ajout", lv: ["spe", "gen"], gen(r, L) {
      const n = ri(r, 3, 6), vals = [];
      for (let i = 0; i < n; i++) vals.push(ri(r, 4, 18));
      const m = vals.reduce((a, b) => a + b, 0) / n;
      if (ndp(m) > 2) return this.gen(r, L);
      const v = ri(r, 4, 20);
      const m2 = (vals.reduce((a, b) => a + b, 0) + v) / (n + 1);
      if (ndp(m2) > 2) return this.gen(r, L);
      return {
        p: "La moyenne de " + n + " notes est " + d2(m) + ".\nOn ajoute une note de " + v + " à la série.\nQuelle est la nouvelle moyenne ?",
        ans: numAns(m2, "$" + d2(m2) + "$"),
        sol: ["La somme des " + n + " notes vaut $" + n + " \\times " + d2(m) + " = " + d2(n * m) + "$.",
          "Après ajout de " + v + ", la somme vaut $" + d2(n * m) + " + " + v + " = " + d2(n * m + v) + "$, pour " + (n + 1) + " notes.",
          "Nouvelle moyenne $= \\dfrac{" + d2(n * m + v) + "}{" + (n + 1) + "} = " + d2(m2) + "$."]
      };
    } },
    { id: "stats-commune", lv: ["spe", "gen"], gen(r) {
      const same = pick(r, ["med", "moy"]);
      if (same === "med") {
        const med = ri(r, 2, 8);
        const lo = [med - 2, med - 1, med + 3], hi = [med - 3, med, med + 1];
        const A = [lo[0], med, lo[2]], B = [hi[0], med, hi[2]];
        return {
          p: "Voici deux séries de valeurs :\nSérie A : " + A.join(" ; ") + "\nSérie B : " + B.join(" ; ") + "\nQuelle caractéristique les deux séries ont-elles en commun : la même moyenne ou la même médiane ? (répondre : moyenne ou médiane)",
          ans: txtAns(["mediane", "médiane", "lameme médiane", "la médiane"], "la même médiane ($" + med + "$)"),
          sol: ["Série A : moyenne $= \\dfrac{" + A.join(" + ") + "}{3} = " + d2((A[0] + A[1] + A[2]) / 3) + "$, médiane $= " + med + "$.",
            "Série B : moyenne $= \\dfrac{" + B.join(" + ") + "}{3} = " + d2((B[0] + B[1] + B[2]) / 3) + "$, médiane $= " + med + "$.",
            "Les médianes sont égales ($" + med + "$), pas les moyennes."]
        };
      }
      const m = ri(r, 3, 8);
      const B = [m - 2, m, m + 2];
      const off = pick(r, [-2, -1, 1, 2]);
      const A = [m - 2 + off, m, m + 2 - off];
      if (off === 0) return this.gen(r, L);
      return {
        p: "Voici deux séries de valeurs :\nSérie A : " + A.join(" ; ") + "\nSérie B : " + B.join(" ; ") + "\nQuelle caractéristique les deux séries ont-elles en commun : la même moyenne ou la même médiane ? (répondre : moyenne ou médiane)",
        ans: txtAns(["moyenne", "la même moyenne", "la moyenne"], "la même moyenne ($" + m + "$)"),
        sol: ["Série A : moyenne $= \\dfrac{" + A.join(" + ") + "}{3} = " + m + "$, médiane $= " + A.slice().sort((x, y) => x - y)[1] + "$.",
          "Série B : moyenne $= \\dfrac{" + B.join(" + ") + "}{3} = " + m + "$, médiane $= " + B.slice().sort((x, y) => x - y)[1] + "$.",
          "Les moyennes sont égales ($" + m + "$), pas les médianes."]
      };
    } },
  ];

  // ================= THÈME 6 : probabilités =================
  const T_PROBA = [
    { id: "proba-simple", gen(r, L) {
      const mx = L === "tech" ? 5 : 8;
      const red = ri(r, 1, mx), green = ri(r, 1, mx), blue = ri(r, 1, mx);
      const t = red + green + blue;
      const target = pick(r, [["rouge", red], ["verte", green], ["bleue", blue]]);
      const cnt = target[1];
      const pl = cnt > 1 ? "s" : "";
      const rf = fr(cnt, t);
      return {
        p: "Une urne contient " + red + " boule" + (red > 1 ? "s" : "") + " rouge" + (red > 1 ? "s" : "") + ", " + green + " boule" + (green > 1 ? "s" : "") + " verte" + (green > 1 ? "s" : "") + " et " + blue + " boule" + (blue > 1 ? "s" : "") + " bleue" + (blue > 1 ? "s" : "") + ", indiscernables au toucher.\nOn tire une boule au hasard. Quelle est la probabilité qu'elle soit " + target[0] + " ?",
        ans: frAns(rf),
        sol: ["Il y a $" + t + "$ issues possibles, toutes équiprobables.",
          "Il y a " + cnt + " boule" + pl + " " + target[0] + (cnt > 1 ? "s" : "") + " : $" + cnt + "$ issue" + pl + " favorable" + pl + ".",
          "$P = \\dfrac{\\text{issues favorables}}{\\text{issues possibles}} = \\dfrac{" + cnt + "}{" + t + "}" + (fs(rf) !== cnt + "/" + t ? " = " + fs(rf) : "") + "$."]
      };
    } },
    { id: "proba-contraire", gen(r) {
      const t = pick(r, [4, 5, 8, 10, 20, 25, 40, 50]);
      const a = ri(r, 1, t - 1);
      const f = fr(a, t);
      const res = fr(t - a, t);
      return {
        p: "Un événement $A$ a pour probabilité $" + fs(f) + "$.\nQuelle est la probabilité de l'événement contraire $\\overline{A}$ ?",
        ans: frAns(res),
        sol: ["$P(\\overline{A}) = 1 - P(A)$.",
          "$P(\\overline{A}) = 1 - " + fs(f) + " = " + fs(res) + "$."]
      };
    } },
    { id: "proba-union", gen(r, L) {
      const pool = L === "tech" ? [10, 20] : [20, 25, 40, 50, 100];
      const t = pick(r, pool);
      let a, b, i, tries = 0;
      do {
        a = ri(r, 2, Math.floor(t * 0.6)); b = ri(r, 2, Math.floor(t * 0.6));
        const lo = Math.max(1, a + b - t);
        i = (lo <= Math.min(a, b) - 1) ? ri(r, lo, Math.min(a, b) - 1) : -1;
        tries++;
      } while (i < 0 && tries < 200);
      if (i < 0) { a = 3; b = 3; i = 1; }
      const res = fr(a + b - i, t);
      return {
        p: "Dans une classe, la probabilité qu'un élève choisi au hasard aime le foot est $\\dfrac{" + a + "}{" + t + "}$, qu'il aime le tennis est $\\dfrac{" + b + "}{" + t + "}$ et qu'il aime les deux est $\\dfrac{" + i + "}{" + t + "}$.\nQuelle est la probabilité qu'il aime le foot ou le tennis ?",
        ans: frAns(res),
        sol: ["$P(A \\cup B) = P(A) + P(B) - P(A \\cap B)$.",
          "$P(A \\cup B) = \\dfrac{" + a + "}{" + t + "} + \\dfrac{" + b + "}{" + t + "} - \\dfrac{" + i + "}{" + t + "} = \\dfrac{" + (a + b - i) + "}{" + t + "}$.",
          "On retire l'intersection car elle était comptée deux fois : $P = " + fs(res) + "$."]
      };
    } },
    { id: "proba-tableau", gen(r, L) {
      const N = L === "tech" ? ri(r, 2, 10) * 10 : ri(r, 10, 30) * 10;
      const esp = L === "tech" ? ri(r, 1, N / 10 - 1) * 10 : ri(r, 3, N / 10 - 3) * 10;
      return {
        p: "Dans un lycée de " + N + " élèves, " + esp + " élèves sont des filles qui étudient l'espagnol.\nOn choisit un élève au hasard : quelle est la probabilité que ce soit une fille qui étudie l'espagnol ?",
        table: { headers: ["", "Espagnol", "Autre langue", "Total"], rows: [["Filles", "" + esp, "…", "…"], ["Garçons", "…", "…", "…"], ["Total", "…", "…", "" + N]] },
        ans: frAns(fr(esp, N)),
        sol: ["Tous les élèves ont la même probabilité d'être choisis : $" + N + "$ cas possibles.",
          "Il y a " + esp + " élèves qui sont des filles étudiant l'espagnol.",
          "$P = \\dfrac{" + esp + "}{" + N + "} = " + fs(fr(esp, N)) + "$."]
      };
    } },
    { id: "proba-arbre-remise", gen(r, L) {
      const mx = L === "tech" ? 4 : 7;
      const red = ri(r, 1, mx), other = ri(r, 1, mx);
      const t = red + other;
      const variant = r() < 0.5;
      const res = variant ? fr(red * red, t * t) : fr(t * t - red * red, t * t);
      const frR = fr(red * red, t * t);
      return {
        p: "Une urne contient " + red + " boules rouges et " + other + " boules bleues.\nOn tire successivement deux boules AVEC REMISE.\nQuelle est la probabilité " + (variant ? "d'obtenir deux boules rouges ?" : "d'obtenir au moins une boule bleue ?"),
        fig: svgTree(fr(red, t), fr(red, t), fr(other, t), fr(red, t), fr(other, t), "Tirage n°1", "Tirage n°2", "R", "B"),
        ans: frAns(res),
        sol: variant ? [
          "$P(R \\cap R) = P(R) \\times P(R)$ car les tirages sont indépendants (remise).",
          "$P = \\dfrac{" + red + "}{" + t + "} \\times \\dfrac{" + red + "}{" + t + "} = \\dfrac{" + (red * red) + "}{" + (t * t) + "}" + (fs(frR) !== (red * red) + "/" + (t * t) ? " = " + fs(frR) : "") + "$."
        ] : [
          "L'événement contraire est : « les deux boules sont rouges ».",
          "$P(\\text{deux rouges}) = \\dfrac{" + red + "}{" + t + "} \\times \\dfrac{" + red + "}{" + t + "} = " + fs(frR) + "$.",
          "$P(\\text{au moins une bleue}) = 1 - " + fs(frR) + " = " + fs(res) + "$."
        ]
      };
    } },
    { id: "proba-sans-remise", lv: ["spe", "gen"], gen(r) {
      const red = ri(r, 2, 7), other = ri(r, 1, 7);
      const t = red + other;
      const res = fr(red * (red - 1), t * (t - 1));
      return {
        p: "Une urne contient " + red + " boules rouges et " + other + " boules vertes.\nOn tire successivement deux boules SANS REMISE.\nQuelle est la probabilité d'obtenir deux boules rouges ?",
        fig: svgTree(fr(red, t), fr(red - 1, t - 1), fr(other, t - 1), fr(red, t - 1), fr(other - 1, t - 1), "Tirage n°1", "Tirage n°2", "R", "V"),
        ans: frAns(res),
        sol: ["Au 1er tirage : $P(R) = \\dfrac{" + red + "}{" + t + "}$.",
          "Au 2e tirage, il reste " + (t - 1) + " boules dont " + (red - 1) + (red - 1 > 1 ? " rouges" : " rouge") + " : $P(R) = \\dfrac{" + (red - 1) + "}{" + (t - 1) + "}$.",
          "$P(\\text{deux rouges}) = \\dfrac{" + red + "}{" + t + "} \\times \\dfrac{" + (red - 1) + "}{" + (t - 1) + "} = \\dfrac{" + (red * (red - 1)) + "}{" + (t * (t - 1)) + "}" + (fs(res) !== (red * (red - 1)) + "/" + (t * (t - 1)) ? " = " + fs(res) : "") + "$."]
      };
    } },
    { id: "proba-cond", lv: ["spe", "gen"], gen(r) {
      const t = pick(r, [26, 40, 50, 100]);
      if (t === 26) {
        return {
          p: "Un singe choisit au hasard une lettre de l'alphabet (26 lettres, dont les voyelles A, E, I, O, U, Y).\nSoit $M$ : « la lettre fait partie du mot SINGE » et $V$ : « la lettre est une voyelle ».\nQuelle est la probabilité $P_M(V)$ que la lettre soit une voyelle sachant qu'elle fait partie du mot SINGE ?",
          ans: frAns(fr(2, 5)),
          sol: ["Le mot SINGE contient 5 lettres : S, I, N, G, E.",
            "Parmi elles, 2 sont des voyelles : I et E.",
            "$P_M(V) = \\dfrac{2}{5}$."]
        };
      }
      const a = ri(r, 4, t / 4), i = ri(r, 1, a - 1);
      const res = fr(i, a);
      const ctx = pick(r, [
        ["Dans un groupe de " + t + " personnes, " + a + " font de la musique et, parmi ces musiciens, " + i + " jouent du piano.\nOn choisit au hasard une personne qui fait de la musique : quelle est la probabilité qu'elle joue du piano ?", "musique", "jouer du piano"],
        ["Sur " + t + " spectateurs d'un festival, " + a + " ont acheté un pass 3 jours et, parmi eux, " + i + " ont assisté aux trois concerts.\nOn choisit au hasard un spectateur qui a acheté un pass 3 jours : quelle est la probabilité qu'il ait assisté aux trois concerts ?", "pass 3 jours", "avoir assisté aux trois concerts"],
        ["Dans une classe de " + t + " élèves, " + a + " sont inscrits au club photo et, parmi eux, " + i + " participent au concours annuel.\nOn choisit au hasard un élève du club photo : quelle est la probabilité qu'il participe au concours annuel ?", "club photo", "participer au concours"],
      ]);
      return {
        p: ctx[0],
        ans: frAns(res),
        sol: ["On sait que $" + fsT(i, t) + "$ des personnes sont dans les deux catégories à la fois, et que $" + fsT(a, t) + "$ sont dans la catégorie restreinte (« " + ctx[1] + " »).",
          "Parmi les $" + a + "$ cas de la catégorie restreinte, $" + i + "$ conviennent : $P = \\dfrac{" + i + "}{" + a + "}$.",
          "La probabilité vaut $" + fs(res) + "$."]
      };
    } },
    { id: "proba-plausible", gen(r) {
      const valid = pick(r, [0.05, 0.15, 0.35, 0.55, 0.65, 0.85]);
      const bad1 = pick(r, [-0.3, -0.25, -0.05, -1.2]);
      const bad2 = pick(r, [1.2, 1.5, 2.4, 3.75]);
      const arr = r() < 0.5 ? [bad1, valid, bad2] : [bad2, bad1, valid];
      return {
        p: "Parmi les nombres suivants, lequel peut être la probabilité d'un événement ?\n$" + arr.map(d2).join("$ ; $") + "$\n(Donner ce nombre.)",
        ans: txtAns([d2(valid).replace(",", "."), String(valid)], d2(valid)),
        sol: ["Une probabilité est toujours comprise entre $0$ et $1$ inclus.",
          "$" + d2(bad1) + " < 0$ et $" + d2(bad2) + " > 1$ : ils sont impossibles.",
          "Seul $" + d2(valid) + "$ convient."]
      };
    } },
    { id: "proba-au-moins", lv: ["spe", "gen"], gen(r) {
      const f = pick(r, [[1, 2], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [1, 3], [2, 3], [1, 10], [3, 10], [7, 10], [3, 8], [5, 8], [1, 8], [5, 6], [1, 6]]);
      const p = fv(f);
      const res = fr(f[1] * f[1] - (f[1] - f[0]) * (f[1] - f[0]), f[1] * f[1]);
      const frR = fr((f[1] - f[0]) * (f[1] - f[0]), f[1] * f[1]);
      const ctx = pick(r, [
        ["Lors d'un entraînement de basket, Léa tire deux fois ; chaque panier a une probabilité"],
        ["Un archer tire deux flèches ; chaque flèche a une probabilité"],
        ["Un candidat passe deux oraux ; pour chaque oral, il a une probabilité"],
        ["Un joueur tente deux penalties ; chaque penalty a une probabilité"],
        ["Une développeuse lance deux fois ses tests ; à chaque lancement, les tests ont une probabilité"],
      ]);
      return {
        p: ctx[0] + " $" + fs(f) + "$ de réussite, et les deux essais sont indépendants.\nQuelle est la probabilité qu'elle réussisse au moins une fois ?",
        ans: frAns(res),
        sol: ["L'événement contraire est « elle rate ses deux essais ».",
          "$P(\\text{rater un essai}) = 1 - " + fs(f) + " = " + fs(fr(f[1] - f[0], f[1])) + "$, donc $P(\\text{rater les deux}) = " + fs(frR) + "$.",
          "$P(\\text{au moins une réussite}) = 1 - " + fs(frR) + " = " + fs(res) + "$."]
      };
    } },
    { id: "proba-des", gen(r, L) {
      if (L === "tech") {
        const cases = [
          ["un multiple de 3", fr(2, 6), "Les multiples de 3 sont 3 et 6 : $2$ cas favorables."],
          ["un nombre strictement supérieur à 4", fr(1, 3), "Les faces 5 et 6 conviennent : $2$ cas favorables."],
          ["un nombre pair ou égal à 3", fr(2, 3), "Les faces 2, 3, 4 et 6 conviennent : $4$ cas favorables."],
          ["un nombre plus petit ou égal à 2", fr(1, 3), "Les faces 1 et 2 conviennent : $2$ cas favorables."],
          ["un nombre impair", fr(1, 2), "Les faces 1, 3 et 5 conviennent : $3$ cas favorables."],
          ["un nombre au moins égal à 5", fr(1, 3), "Les faces 5 et 6 conviennent : $2$ cas favorables."],
          ["un nombre strictement inférieur à 5", fr(2, 3), "Les faces 1, 2, 3 et 4 conviennent : $4$ cas favorables."],
          ["un multiple de 2 ou de 3", fr(2, 3), "Les faces 2, 3, 4 et 6 conviennent : $4$ cas favorables."],
          ["un multiple de 5", fr(1, 6), "Seule la face 5 convient : $1$ cas favorable."],
          ["un nombre égal à 3 ou à 5", fr(1, 3), "Les faces 3 et 5 conviennent : $2$ cas favorables."],
          ["un nombre au plus égal à 3", fr(1, 2), "Les faces 1, 2 et 3 conviennent : $3$ cas favorables."],
          ["un nombre strictement supérieur à 2 et strictement inférieur à 6", fr(1, 2), "Les faces 3, 4 et 5 conviennent : $3$ cas favorables."],
          ["un multiple de 4", fr(1, 6), "Seule la face 4 convient : $1$ cas favorable."],
          ["un nombre strictement supérieur à 3", fr(1, 2), "Les faces 4, 5 et 6 conviennent : $3$ cas favorables."],
          ["le nombre 6", fr(1, 6), "Seule la face 6 convient : $1$ cas favorable."],
          ["un nombre différent de 6", fr(5, 6), "Les faces 1, 2, 3, 4 et 5 conviennent : $5$ cas favorables."],
          ["un nombre différent de 1", fr(5, 6), "Les faces 2, 3, 4, 5 et 6 conviennent : $5$ cas favorables."],
          ["un nombre qui n'est pas un multiple de 3", fr(2, 3), "Les faces 1, 2, 4 et 5 conviennent : $4$ cas favorables."],
          ["un nombre supérieur ou égal à 2", fr(5, 6), "Les faces 2, 3, 4, 5 et 6 conviennent : $5$ cas favorables."],
          ["un nombre inférieur ou égal à 1", fr(1, 6), "Seule la face 1 convient : $1$ cas favorable."],
          ["un nombre pair et multiple de 3", fr(1, 6), "Seule la face 6 convient : $1$ cas favorable."],
          ["un nombre impair et strictement inférieur à 5", fr(1, 3), "Les faces 1 et 3 conviennent : $2$ cas favorables."],
          ["un nombre premier", fr(1, 2), "Les faces 2, 3 et 5 sont premières : $3$ cas favorables."],
          ["un nombre strictement compris entre 1 et 6", fr(2, 3), "Les faces 2, 3, 4 et 5 conviennent : $4$ cas favorables."],
          ["un nombre égal à 1, à 2 ou à 3", fr(1, 2), "Les faces 1, 2 et 3 conviennent : $3$ cas favorables."],
          ["un nombre pair ou impair", fr(1, 1), "Toutes les faces conviennent : $6$ cas favorables."],
          ["un nombre strictement inférieur à 3", fr(1, 3), "Les faces 1 et 2 conviennent : $2$ cas favorables."],
          ["un nombre supérieur ou égal à 4", fr(1, 2), "Les faces 4, 5 et 6 conviennent : $3$ cas favorables."],
          ["un nombre égal à 2 ou à 5", fr(1, 3), "Les faces 2 et 5 conviennent : $2$ cas favorables."],
        ];
        const c = pick(r, cases);
        return {
          p: "On lance un dé équilibré à 6 faces.\nQuelle est la probabilité d'obtenir " + c[0] + " ?",
          ans: frAns(c[1]),
          sol: ["Il y a $6$ résultats possibles, tous équiprobables.",
            c[2],
            "$P = \\dfrac{" + c[1][0] + "}{" + c[1][1] + "}" + (fs(c[1]) !== c[1][0] + "/" + c[1][1] ? " = " + fs(c[1]) : "") + "$."]
        };
      }
      const variant = pick(r, [0, 0, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8]);
      if (variant === 0) {
        const s = pick(r, [[2, 1], [3, 2], [4, 3], [5, 4], [6, 5], [7, 6], [8, 5], [9, 4], [10, 3], [11, 2], [12, 1]]);
        const res = fr(s[1], 36);
        return {
          p: "On lance deux dés équilibrés à 6 faces et on additionne les nombres obtenus.\nQuelle est la probabilité que la somme soit égale à $" + s[0] + "$ ?",
          ans: frAns(res),
          sol: ["Il y a $6 \\times 6 = 36$ résultats possibles, tous équiprobables.",
            "Les résultats donnant une somme de $" + s[0] + "$ sont : " + pairsForSum(s[0]) + " (soit $" + s[1] + "$ cas).",
            "$P = \\dfrac{" + s[1] + "}{36} = " + fs(res) + "$."]
        };
      }
      if (variant === 1) {
        return {
          p: "On lance deux dés équilibrés à 6 faces et on additionne les nombres obtenus.\nQuelle est la probabilité que la somme soit un nombre pair ?",
          ans: frAns(fr(1, 2)),
          sol: ["Il y a $6 \\times 6 = 36$ résultats possibles, tous équiprobables.",
            "Pour que la somme soit paire, il faut deux nombres pairs ($3 \\times 3 = 9$ cas) ou deux nombres impairs ($3 \\times 3 = 9$ cas).",
            "$P = \\dfrac{9 + 9}{36} = \\dfrac{18}{36} = \\dfrac{1}{2}$."]
        };
      }
      if (variant === 2) {
        return {
          p: "On lance deux dés équilibrés à 6 faces et on additionne les nombres obtenus.\nQuelle est la probabilité que la somme soit supérieure ou égale à 11 ?",
          ans: frAns(fr(3, 36)),
          sol: ["Il y a 36 résultats possibles, tous équiprobables.",
            "Une somme supérieure ou égale à 11 : somme $= 11$ ($2$ cas) ou somme $= 12$ ($1$ cas).",
            "$P = \\dfrac{2 + 1}{36} = \\dfrac{3}{36} = \\dfrac{1}{12}$."]
        };
      }
      if (variant === 3) {
        return {
          p: "On lance deux dés équilibrés à 6 faces et on additionne les nombres obtenus.\nQuelle est la probabilité que la somme soit inférieure ou égale à 4 ?",
          ans: frAns(fr(6, 36)),
          sol: ["Il y a 36 résultats possibles, tous équiprobables.",
            "Somme $= 2$ ($1$ cas), $= 3$ ($2$ cas) ou $= 4$ ($3$ cas) : $6$ cas au total.",
            "$P = \\dfrac{6}{36} = \\dfrac{1}{6}$."]
        };
      }
      if (variant === 4) {
        return {
          p: "On lance deux dés équilibrés à 6 faces et on additionne les nombres obtenus.\nQuelle est la probabilité d'obtenir un double ?",
          ans: frAns(fr(6, 36)),
          sol: ["Il y a 36 résultats possibles, tous équiprobables.",
            "Les doubles sont $(1;1)$, $(2;2)$, ..., $(6;6)$ : $6$ cas.",
            "$P = \\dfrac{6}{36} = \\dfrac{1}{6}$."]
        };
      }
      const cases = [
        ["un multiple de 3", fr(2, 6), "Les multiples de 3 sont 3 et 6 : $2$ cas favorables."],
        ["un nombre strictement supérieur à 4", fr(1, 3), "Les faces 5 et 6 conviennent : $2$ cas favorables."],
        ["un nombre pair ou égal à 3", fr(2, 3), "Les faces 2, 3, 4 et 6 conviennent : $4$ cas favorables."],
        ["un nombre plus petit ou égal à 2", fr(1, 3), "Les faces 1 et 2 conviennent : $2$ cas favorables."],
        ["un nombre impair", fr(1, 2), "Les faces 1, 3 et 5 conviennent : $3$ cas favorables."],
        ["un nombre au moins égal à 5", fr(1, 3), "Les faces 5 et 6 conviennent : $2$ cas favorables."],
        ["un multiple de 2 ou de 3", fr(2, 3), "Les faces 2, 3, 4 et 6 conviennent : $4$ cas favorables."],
        ["un nombre premier", fr(1, 2), "Les faces 2, 3 et 5 sont premières : $3$ cas favorables."],
      ];
      const c = pick(r, cases);
      return {
        p: "On lance un dé équilibré à 6 faces.\nQuelle est la probabilité d'obtenir " + c[0] + " ?",
        ans: frAns(c[1]),
        sol: ["Il y a $6$ résultats possibles, tous équiprobables.",
          c[2],
          "$P = \\dfrac{" + c[1][0] + "}{" + c[1][1] + "}" + (fs(c[1]) !== c[1][0] + "/" + c[1][1] ? " = " + fs(c[1]) : "") + "$."]
      };
    } },
  ];
  function pairsForSum(s) {
    const out = [];
    for (let i = 1; i <= 6; i++) { const j = s - i; if (j >= 1 && j <= 6) out.push("(" + i + " ; " + j + ")"); }
    return out.join(", ");
  }

  const LEVELS = [
    { key: "spe", name: "Spécialité maths", icon: "\uD83E\uDD47", desc: "Voie générale, avec spécialité mathématiques." },
    { key: "gen", name: "Sans spécialité", icon: "\uD83D\uDCD8", desc: "Voie générale, sans spécialité mathématiques." },
    { key: "tech", name: "Voie technologique", icon: "\uD83E\uDDF0", desc: "Première technologique, toutes séries." },
  ];
  const THEMES = [
    { key: "calcul", name: "Calcul numérique et algébrique", icon: "\uD83E\uDDEE", desc: "Fractions, puissances, écritures décimale et scientifique, développements, équations.", templates: T_CALCUL },
    { key: "prop", name: "Proportions et pourcentages", icon: "\uD83D\uDCC9", desc: "Appliquer ou retrouver une proportion, pourcentages, fractions de fractions.", templates: T_PROP },
    { key: "evo", name: "Évolutions et suites", icon: "\uD83D\uDCC8", desc: "Coefficient multiplicateur, taux d'évolution, évolutions successives, suites.", templates: T_EVO },
    { key: "fonc", name: "Fonctions et représentations", icon: "\uD83D\uDCCB", desc: "Images, antécédents, lecture graphique, fonctions affines, variations.", templates: T_FONC },
    { key: "stats", name: "Statistiques", icon: "\uD83D\uDCCA", desc: "Moyenne, médiane, quartiles, étendue, boîtes à moustaches.", templates: T_STATS },
    { key: "proba", name: "Probabilités", icon: "\uD83C\uDFB2", desc: "Contraire, réunion, arbres pondérés, tableaux, probabilités conditionnelles.", templates: T_PROBA },
  ];

  const BANK_SIZE = 200;
  const BANK = {}; // BANK[level][themeKey]
  (function buildBank() {
    for (const level of LEVELS) {
      BANK[level.key] = {};
      for (const theme of THEMES) {
        const tpls = theme.templates.filter((t) => !t.lv || t.lv.indexOf(level.key) >= 0);
        const used = new Set();
        const arr = [];
        for (let slot = 0; slot < BANK_SIZE; slot++) {
          let q = null;
          for (let attempt = 0; attempt < 50 && !q; attempt++) {
            const seed = hashStr(level.key + "#" + theme.key + "#" + slot + "#" + attempt);
            const rng = mulberry32(seed);
            const tpl = tpls[slot % tpls.length];
            let cand = null;
            try { cand = tpl.gen(rng, level.key); } catch (e) { cand = null; }
            if (!cand || !cand.p || !cand.ans || !cand.sol || !cand.sol.length) continue;
            const key = cand.p + "|" + (cand.fig || "") + "|" + (cand.table ? JSON.stringify(cand.table) : "") + "|" + cand.ans.type + "|" + cand.ans.value;
            if (used.has(key)) continue;
            used.add(key);
            cand.id = level.key + "-" + theme.key + "-" + slot;
            cand.theme = theme.key;
            cand.level = level.key;
            cand.tpl = tpl.id;
            q = cand;
          }
          if (!q) {
            const seed = hashStr(level.key + "#" + theme.key + "#x" + slot);
            const tpl = tpls[slot % tpls.length];
            q = tpl.gen(mulberry32(seed), level.key);
            q.id = level.key + "-" + theme.key + "-" + slot; q.theme = theme.key; q.level = level.key; q.tpl = tpl.id;
          }
          arr.push(q);
        }
        BANK[level.key][theme.key] = arr;
      }
    }
  })();

  function getQuestion(id) {
    const parts = id.split("-");
    if (parts.length === 3) {
      const lv = BANK[parts[0]];
      return lv && lv[parts[1]] ? lv[parts[1]][+parts[2]] : null;
    }
    return null;
  }

  // ================= vérification des réponses =================
  function normTxt(s) {
    return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .replace(/\u2212/g, "-").replace(/\u00b2/g, "^2").replace(/\u00b3/g, "^3")
      .replace(/\s+/g, "").replace(/,/g, ".").replace(/\*/g, "");
  }
  function checkAnswer(ans, raw) {
    let s = String(raw == null ? "" : raw).trim().replace(/\u2212/g, "-").replace(/\s+/g, "").replace(/,/g, ".").replace(/\u20AC/g, "").replace(/euros?$/i, "").replace(/km3$/i, "").replace(/min$/i, "");
    if (!s) return false;
    if (ans.type === "num" || ans.type === "pct") {
      if (ans.letters) {
        const sl = s.toLowerCase().replace(/^la?lettre/, "").replace(/\.+$/, "").trim();
        if (sl === String(ans.letters).toLowerCase()) return true;
      }
      const hadPct = /%$/.test(s);
      s = s.replace(/%$/, "");
      if (ans.irred) {
        const mI = s.match(/^(-?\d+)\/(-?\d+)$/);
        if (!mI) return false;
        if (gcd(Number(mI[1]), Number(mI[2])) !== 1) return false;
      }
      let v = null;
      const m = s.match(/^(-?\d*\.?\d+)\/(\d*\.?\d+)$/);
      if (m) v = Number(m[1]) / Number(m[2]);
      else if (/^-?\d*\.?\d+$/.test(s)) v = Number(s);
      if (v == null || isNaN(v)) return false;
      if (hadPct && ans.type === "num") v = v / 100;
      const tol = Math.max(0.0051, Math.abs(ans.value) * 1e-9);
      return Math.abs(v - ans.value) <= tol;
    }
    const sv = normTxt(s).replace(/^(f\(x\)|fx|y)=/, "");
    return (ans.variants || []).some((x) => normTxt(x).replace(/^(f\(x\)|fx|y)=/, "") === sv);
  }
  function answerState(ans, raw) {
    if (!ans || !ans.irred) return checkAnswer(ans, raw) ? "ok" : "faux";
    if (checkAnswer(ans, raw)) return "ok";
    let s = String(raw == null ? "" : raw).trim().replace(/\u2212/g, "-").replace(/\s+/g, "").replace(/,/g, ".");
    const tol = Math.max(0.0051, Math.abs(ans.value) * 1e-9);
    const mI = s.match(/^(-?\d+)\/(-?\d+)$/);
    if (mI) {
      const v = Number(mI[1]) / Number(mI[2]);
      if (Math.abs(v - ans.value) <= tol) return gcd(Number(mI[1]), Number(mI[2])) === 1 ? "faux" : "non-simplifie";
      return "faux";
    }
    if (/^-?\d*\.?\d+$/.test(s) && Math.abs(Number(s) - ans.value) <= tol) return "pas-une-fraction";
    return "faux";
  }

  function fmtHint(ans) {
    if (ans.type === "pct") return "Réponse en pourcentage (ex : $12{,}5$ ; mettre le signe $-$ si baisse).";
    if (ans.type === "num") return ans.irred
      ? "Réponse : fraction irréductible, simplifiée au maximum (ex : $3/4$ ; une fraction non simplifiée ou un décimal sera refusé)."
      : "Réponse : nombre décimal (ex : $2{,}5$) ou fraction (ex : $13/2$).";
    return "Réponse exacte attendue" + (ans.note ? " " + ans.note : "") + ".";
  }

  return { LEVELS, THEMES, BANK_SIZE, getQuestion, checkAnswer, answerState, fmtHint, BANK };
})();

export { GEN };

