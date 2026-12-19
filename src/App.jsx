import React, { useState, useEffect, useRef } from "react";
import { GEN } from "./gen";
import { supabase, supabaseConfigured } from "./supabaseClient";

const SKEY = "automatismes_premiere_v3";
const QUIZ_LEN = 8;

// ---------- Rendu LaTeX (sous-ensemble utilisé par le générateur) ----------
function escHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function readGroups(s, start, count) {
  const groups = [];
  let i = start;
  for (let k = 0; k < count; k++) {
    while (i < s.length && s[i] === " ") i++;
    if (i >= s.length) break;
    if (s[i] === "{") {
      let depth = 1, j = i + 1;
      while (j < s.length) {
        if (s[j] === "{") depth++;
        else if (s[j] === "}") { depth--; if (depth === 0) break; }
        j++;
      }
      groups.push(s.slice(i + 1, j));
      i = j + 1;
    } else {
      groups.push(s[i]);
      i++;
    }
  }
  return { groups, end: i };
}
function texToHtml(src) {
  function parse(s) {
    let o = "";
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (c === "\\") {
        const m = /^\\([a-zA-Z]+|.)/.exec(s.slice(i));
        if (!m) { i++; continue; }
        const cmd = m[1];
        i += m[0].length;
        if (cmd === "dfrac" || cmd === "frac" || cmd === "tfrac") {
          const g = readGroups(s, i, 2);
          if (g.groups.length === 2) {
            o += '<span class="lm-frac"><span class="lm-num">' + parse(g.groups[0]) + '</span><span class="lm-den">' + parse(g.groups[1]) + "</span></span>";
            i = g.end;
          }
        } else if (cmd === "sqrt") {
          const g = readGroups(s, i, 1);
          if (g.groups.length) { o += '<span class="lm-sqrt">\u221A<span class="lm-rad">' + parse(g.groups[0]) + "</span></span>"; i = g.end; }
        } else if (cmd === "text") {
          const g = readGroups(s, i, 1);
          if (g.groups.length) { o += '<span class="lm-text">' + escHtml(g.groups[0]) + "</span>"; i = g.end; }
        } else if (cmd === "overline" || cmd === "bar") {
          const g = readGroups(s, i, 1);
          if (g.groups.length) { o += '<span style="text-decoration:overline">' + parse(g.groups[0]) + "</span>"; i = g.end; }
        } else if (cmd === "mathbb") {
          const g = readGroups(s, i, 1);
          if (g.groups.length) { o += g.groups[0] === "R" ? "\u211D" : escHtml(g.groups[0]); i = g.end; }
        } else if (cmd === "left" || cmd === "right") {
          const d = s[i]; i++;
          if (d === "(") o += "("; else if (d === ")") o += ")"; else if (d === "|") o += "|"; else if (d !== ".") o += escHtml(d);
        } else if (cmd === "times") o += " \u00D7 ";
        else if (cmd === "div") o += " \u00F7 ";
        else if (cmd === "cdot") o += " \u00B7 ";
        else if (cmd === "cup") o += " \u222A ";
        else if (cmd === "cap") o += " \u2229 ";
        else if (cmd === "approx") o += " \u2248 ";
        else if (cmd === "le") o += " \u2264 ";
        else if (cmd === "ge") o += " \u2265 ";
        else if (cmd === "ne") o += " \u2260 ";
        else if (cmd === "in") o += " \u2208 ";
        else if (cmd === "infty") o += "\u221E";
        else if (cmd === "pi") o += "\u03C0";
        else if (cmd === "%") o += "%";
        else if (cmd === "," || cmd === ";" || cmd === ":") o += "\u2009";
        else if (cmd === "quad") o += "\u2003";
        else if (cmd === " ") o += " ";
        else o += escHtml(cmd);
        continue;
      }
      if (c === "^" || c === "_") {
        i++;
        let content;
        if (s[i] === "{") { const g = readGroups(s, i, 1); content = g.groups[0]; i = g.end; }
        else { content = s[i] || ""; i++; }
        o += c === "^" ? "<sup>" + parse(content) + "</sup>" : "<sub>" + parse(content) + "</sub>";
        continue;
      }
      if (c === "{") { const g = readGroups(s, i, 1); o += parse(g.groups[0]); i = g.end; continue; }
      if (c === "}") { i++; continue; }
      if (c === "+" || c === "=" || c === "<" || c === ">") {
        const sp = i === 0 ? "" : " ";
        o += sp + (c === "<" ? "&lt;" : c === ">" ? "&gt;" : c) + " ";
        i++; continue;
      }
      if (c === "-") { o += (i === 0 ? "\u2212" : " \u2212 "); i++; continue; }
      if (c === "\u2212") { o += "\u2212"; i++; continue; }
      if (c === " ") { i++; continue; }
      if (/[a-zA-Z]/.test(c)) { o += "<i>" + escHtml(c) + "</i>"; i++; continue; }
      o += escHtml(c);
      i++;
    }
    return o;
  }
  return parse(String(src || ""));
}
function MathText({ text, className }) {
  const parts = String(text == null ? "" : text).split(/\$([^$]+)\$/g);
  const out = [];
  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 1) out.push(<span key={i} className="lm" dangerouslySetInnerHTML={{ __html: texToHtml(parts[i]) }} />);
    else if (parts[i]) out.push(<span key={i}>{parts[i]}</span>);
  }
  return <span className={className} style={{ whiteSpace: "pre-line" }}>{out}</span>;
}

// ---------- Progression : cache local + synchronisation Supabase ----------
let storageAvailable = true;
function emptyLevel() { return { seen: {}, wrong: {}, hist: [], stats: { tot: 0, ok: 0, th: {} } }; }
function freshState() {
  const data = {};
  GEN.LEVELS.forEach((lv) => { data[lv.key] = emptyLevel(); });
  return { current: GEN.LEVELS[0].key, data, lastTs: 0 };
}
function normLevel(d) {
  d = d && typeof d === "object" ? d : {};
  const st = d.stats && typeof d.stats === "object" ? d.stats : null;
  const stats = st && typeof st.tot === "number"
    ? { tot: st.tot, ok: typeof st.ok === "number" ? st.ok : 0, th: st.th && typeof st.th === "object" ? st.th : {} }
    : { tot: 0, ok: 0, th: {} };
  return {
    seen: d.seen && typeof d.seen === "object" ? d.seen : {},
    wrong: d.wrong && typeof d.wrong === "object" ? d.wrong : {},
    hist: Array.isArray(d.hist) ? d.hist.slice(-8) : [],
    stats,
  };
}
function normState(s) {
  const data = {};
  GEN.LEVELS.forEach((lv) => { data[lv.key] = normLevel(s && s.data && typeof s.data === "object" ? s.data[lv.key] : null); });
  const cur = s && GEN.LEVELS.some((lv) => lv.key === s.current) ? s.current : GEN.LEVELS[0].key;
  return { current: cur, data, lastTs: (s && typeof s.lastTs === "number") ? s.lastTs : 0 };
}
function cacheKey(userId) { return SKEY + "::u" + userId; }
function readCache(userId) {
  try {
    const raw = window.localStorage.getItem(cacheKey(userId));
    return raw ? normState(JSON.parse(raw)) : null;
  } catch (e) { return null; }
}
function writeCache(userId, st) {
  try { window.localStorage.setItem(cacheKey(userId), JSON.stringify(st)); } catch (e) { storageAvailable = false; }
}
async function loadRemoteState(userId) {
  const { data, error } = await supabase.from("progress").select("state").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data && data.state ? normState(data.state) : null;
}
async function upsertRemoteState(userId, st) {
  const { error } = await supabase.from("progress").upsert(
    { user_id: userId, state: st, updated_at: new Date().toISOString() },
    { onConflict: "user_id" }
  );
  if (error) throw error;
}

const THEME_MAP = {};
GEN.THEMES.forEach((t) => { THEME_MAP[t.key] = t; });
const LEVEL_MAP = {};
GEN.LEVELS.forEach((lv) => { LEVEL_MAP[lv.key] = lv; });

function shuffleA(a) {
  const arr = a.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Tire 8 questions jamais vues, en alternant les thèmes pour varier
function pickIds(level, seen, themeKeys, count) {
  const queues = themeKeys.map((k) =>
    shuffleA(GEN.BANK[level][k].filter((q) => !seen[q.id]).map((q) => q.id))
  );
  const ids = [];
  let guard = 0;
  while (ids.length < count && guard++ < 500) {
    let progressed = false;
    for (const qi of shuffleA(queues.map((_, i) => i))) {
      if (queues[qi].length) {
        ids.push(queues[qi].pop());
        progressed = true;
        if (ids.length === count) break;
      }
    }
    if (!progressed) break;
  }
  return shuffleA(ids);
}

const fmtDate = (ts) => new Date(ts).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

// ===================== Petits composants =====================
function StatCard({ icon, label, value, sub }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="text-2xl">{icon}</div>
      <div className="mt-1 text-2xl font-bold text-slate-800">{value}</div>
      <div className="text-xs font-medium text-slate-500">{label}</div>
      {sub ? <div className="mt-1 text-[11px] text-slate-400">{sub}</div> : null}
    </div>
  );
}

function ProgressBar({ value, max, color }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
      <div className={"h-full rounded-full transition-all " + (color || "bg-indigo-500")} style={{ width: pct + "%" }} />
    </div>
  );
}

function DataTable({ table }) {
  return (
    <div className="my-3 overflow-x-auto">
      <table className="min-w-[320px] border-collapse text-sm">
        <tbody>
          <tr>
            {table.headers.map((h, i) => (
              <th key={i} className="border border-slate-300 bg-slate-100 px-3 py-1.5 font-semibold text-slate-700">{h}</th>
            ))}
          </tr>
          {table.rows.map((row, ri) => (
            <tr key={ri}>
              {row.map((cell, ci) => (
                <td key={ci} className={"border border-slate-300 px-3 py-1.5 text-center " + (ci === 0 ? "bg-slate-50 font-semibold text-slate-700" : "text-slate-800")}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Prompt({ text }) {
  return (
    <div className="text-[15px] leading-relaxed text-slate-800"><MathText text={text} /></div>
  );
}

function SolutionBox({ q }) {
  return (
    <div className="mt-3 rounded-xl border border-indigo-100 bg-indigo-50/60 p-4">
      <div className="text-sm font-bold text-indigo-700">📝 Détail du calcul</div>
      <ol className="mt-2 space-y-1.5 text-sm text-slate-700">
        {q.sol.map((s, i) => (
          <li key={i} className="flex gap-2">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-500 text-[10px] font-bold text-white">{i + 1}</span>
            <span className="min-w-0 flex-1"><MathText text={s} /></span>
          </li>
        ))}
      </ol>
      <div className="mt-3 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-indigo-700">
        Réponse : <MathText text={q.ans.display} />
      </div>
    </div>
  );
}

// ===================== Sélecteur de niveau =====================
function LevelPicker({ current, data, onSelect }) {
  return (
    <div>
      <h2 className="mb-3 text-lg font-bold text-slate-800">Ton niveau</h2>
      <div className="grid gap-3 md:grid-cols-3">
        {GEN.LEVELS.map((lv) => {
          const d = data[lv.key];
          const seenCount = Object.keys(d.seen).length;
          const total = GEN.BANK_SIZE * GEN.THEMES.length;
          const active = lv.key === current;
          return (
            <button
              key={lv.key}
              onClick={() => onSelect(lv.key)}
              className={
                "rounded-2xl p-4 text-left shadow-sm transition " +
                (active
                  ? "border-2 border-indigo-600 bg-indigo-50 ring-2 ring-indigo-200"
                  : "border border-slate-200 bg-white hover:border-indigo-300 hover:shadow-md")
              }
            >
              <div className="flex items-center justify-between">
                <span className="text-2xl">{lv.icon}</span>
                {active && <span className="rounded-full bg-indigo-600 px-2.5 py-1 text-[10px] font-bold text-white">NIVEAU CHOISI</span>}
              </div>
              <div className="mt-2 font-bold text-slate-800">{lv.name}</div>
              <div className="mt-1 text-xs leading-relaxed text-slate-500">{lv.desc}</div>
              <div className="mt-3 text-[11px] font-medium text-slate-400">{seenCount} / {total} questions travaillées</div>
              <div className="mt-1"><ProgressBar value={seenCount} max={total} /></div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ===================== Écran d'accueil =====================
function Home({ level, store, onStart, onResetTheme, onResetAll, onRemoveWrong, onSelectLevel }) {
  const cur = store.data[level];
  const total = GEN.BANK_SIZE * GEN.THEMES.length;
  const totalSeen = Object.keys(cur.seen).length;
  const totalWrong = Object.keys(cur.wrong).length;
  const unseenAll = GEN.THEMES.reduce((acc, t) => acc + GEN.BANK[level][t.key].filter((q) => !cur.seen[q.id]).length, 0);
  const last = cur.hist[cur.hist.length - 1];
  const lvName = LEVEL_MAP[level].name;

  return (
    <div className="space-y-6">
      {!storageAvailable && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          ⚠️ Le stockage local n'est pas disponible dans ce contexte : la progression ne sera pas conservée d'une session à l'autre.
        </div>
      )}

      <LevelPicker current={level} data={store.data} onSelect={onSelectLevel} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard icon="📚" label="Questions déjà travaillées" value={totalSeen + " / " + total} sub={lvName + " · banque de " + total + " questions"} />
        <StatCard icon="✅" label="Quiz terminés" value={cur.hist.length} />
        <StatCard icon="❌" label="Erreurs à revoir" value={totalWrong} />
        <StatCard icon="🏆" label="Dernier score" value={last ? last.score + "/" + last.total : "·"} sub={last ? last.label : undefined} />
      </div>

      <div className="rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 p-5 text-white shadow-md">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="text-lg font-bold">🎲 Mélange tous thèmes</div>
            <div className="mt-1 text-sm text-indigo-100">{QUIZ_LEN} questions tirées au hasard parmi les 6 thèmes du niveau {lvName}, jamais tombées pour toi.</div>
            <div className="mt-1 text-xs text-indigo-200">{unseenAll} questions jamais vues. {cur.hist.length > 0 ? "Varie les plaisirs !" : "C'est parti !"}</div>
          </div>
          <button
            onClick={() => onStart(GEN.THEMES.map((t) => t.key), "new", "Tous les thèmes")}
            disabled={unseenAll === 0}
            className="shrink-0 rounded-xl bg-white px-5 py-3 text-sm font-bold text-indigo-700 shadow transition hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {unseenAll === 0 ? "Toutes les questions ont été vues 🎉" : "Lancer un quiz de " + QUIZ_LEN + " questions →"}
          </button>
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-lg font-bold text-slate-800">Choisis un thème</h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {GEN.THEMES.map((t) => {
            const bank = GEN.BANK[level][t.key];
            const seenCount = bank.filter((q) => cur.seen[q.id]).length;
            const wrongCount = bank.filter((q) => cur.wrong[q.id]).length;
            const unseen = bank.length - seenCount;
            return <ThemeCard key={t.key} theme={t} seenCount={seenCount} total={bank.length} wrongCount={wrongCount} unseen={unseen} onStart={onStart} onResetTheme={onResetTheme} />;
          })}
        </div>
      </div>

      <WrongAnswersSection level={level} cur={cur} onStart={onStart} onRemoveWrong={onRemoveWrong} />

      {cur.hist.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold text-slate-800">Historique</h2>
          <div className="mt-3 space-y-2">
            {cur.hist.slice().reverse().map((h, i) => (
              <div key={i} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
                <span className="text-slate-600">{h.label} <span className="text-slate-400">· {fmtDate(h.ts)}</span></span>
                <span className={"font-bold " + (h.score / h.total >= 0.75 ? "text-emerald-600" : h.score / h.total >= 0.5 ? "text-amber-600" : "text-rose-600")}>{h.score} / {h.total}</span>
              </div>
            ))}
          </div>
          <div className="mt-4">
            <ResetButton label={"Effacer toute la progression du niveau " + lvName} confirmLabel="Vraiment tout effacer ?" onConfirm={onResetAll} />
          </div>
        </div>
      )}
    </div>
  );
}

function ThemeCard({ theme, seenCount, total, wrongCount, unseen, onStart, onResetTheme }) {
  return (
    <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
      <div className="flex items-start justify-between">
        <div className="text-3xl">{theme.icon}</div>
        {wrongCount > 0 && (
          <span className="rounded-full bg-rose-100 px-2.5 py-1 text-xs font-semibold text-rose-600">{wrongCount} erreur{wrongCount > 1 ? "s" : ""}</span>
        )}
      </div>
      <div className="mt-2 font-bold text-slate-800">{theme.name}</div>
      <div className="mt-1 text-xs leading-relaxed text-slate-500">{theme.desc}</div>
      <div className="mt-4 text-xs font-medium text-slate-500">Questions vues : {seenCount} / {total}</div>
      <div className="mt-1"><ProgressBar value={seenCount} max={total} /></div>
      <div className="mt-4">
        {unseen > 0 ? (
          <button
            onClick={() => onStart([theme.key], "new", theme.name)}
            className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow transition hover:bg-indigo-700"
          >
            S'entraîner ({Math.min(QUIZ_LEN, unseen)} question{Math.min(QUIZ_LEN, unseen) > 1 ? "s" : ""})
          </button>
        ) : (
          <div className="rounded-xl bg-emerald-50 px-4 py-2.5 text-center text-sm font-semibold text-emerald-700">
            🎉 Banque terminée !
            <button onClick={() => onResetTheme(theme.key)} className="mt-2 block w-full rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 shadow-sm hover:bg-emerald-100">
              ↺ Réinitialiser les {total} questions
            </button>
          </div>
        )}
        {unseen > 0 && (
          <button onClick={() => onResetTheme(theme.key)} className="mt-2 w-full text-[11px] text-slate-400 hover:text-slate-600">
            ↺ réinitialiser ce thème
          </button>
        )}
      </div>
    </div>
  );
}

function ResetButton({ label, confirmLabel, onConfirm }) {
  const [confirming, setConfirming] = useState(false);
  if (confirming) {
    return (
      <div className="flex gap-2">
        <button onClick={onConfirm} className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700">{confirmLabel}</button>
        <button onClick={() => setConfirming(false)} className="rounded-lg bg-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-300">Annuler</button>
      </div>
    );
  }
  return (
    <button onClick={() => setConfirming(true)} className="text-[11px] text-slate-400 hover:text-rose-500">{label}</button>
  );
}

function WrongAnswersSection({ level, cur, onStart, onRemoveWrong }) {
  const wrongIds = Object.keys(cur.wrong);
  if (wrongIds.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold text-slate-800">Mes erreurs</h2>
        <div className="mt-2 text-sm text-slate-500">Aucune erreur enregistrée 🎉 Les questions ratées apparaîtront ici, pour les refaire autant de fois que nécessaire.</div>
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-rose-200 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-800">Mes erreurs <span className="rounded-full bg-rose-100 px-2.5 py-1 text-xs font-semibold text-rose-600">{wrongIds.length}</span></h2>
          <div className="mt-1 text-sm text-slate-500">Refais-les jusqu'à les réussir : une bonne réponse les fait disparaître de cette liste.</div>
        </div>
        <button
          onClick={() => onStart(null, "wrong", "Mes erreurs")}
          className="shrink-0 rounded-xl bg-rose-600 px-5 py-3 text-sm font-bold text-white shadow transition hover:bg-rose-700"
        >
          Refaire mes erreurs ({Math.min(QUIZ_LEN, wrongIds.length)} question{Math.min(QUIZ_LEN, wrongIds.length) > 1 ? "s" : ""}) →
        </button>
      </div>
      <div className="mt-4 space-y-3">
        {wrongIds.map((id) => {
          const q = GEN.getQuestion(id);
          if (!q) return null;
          const t = THEME_MAP[q.theme];
          return (
            <div key={id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-[11px] font-semibold text-indigo-500">{t.icon} {t.name}</span>
                  <div className="mt-1 text-sm text-slate-700"><MathText text={q.p} /></div>
                  <div className="mt-2 text-xs">
                    <span className="text-rose-600">Ta réponse : {cur.wrong[id].given || "(sans réponse)"} </span>
                    <span className="text-slate-400">·</span>
                    <span className="text-emerald-700"> Réponse : <MathText text={q.ans.display} /></span>
                  </div>
                </div>
                <button onClick={() => onRemoveWrong(id)} title="Retirer de la liste" className="shrink-0 rounded-full p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600">✕</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ===================== Écran de quiz =====================
function QuizScreen({ quiz, onInput, onValidate, onSkip, onNext, onQuit }) {
  const q = GEN.getQuestion(quiz.ids[quiz.idx]);
  const result = quiz.results[quiz.idx];
  const score = quiz.results.filter((r) => r && r.ok).length;
  const total = quiz.ids.length;
  if (!q) return null;
  const theme = THEME_MAP[q.theme];
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button onClick={onQuit} className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-200">← Quitter</button>
          <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700">{LEVEL_MAP[quiz.level].icon} {quiz.label}</span>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="font-semibold text-slate-600">Question {quiz.idx + 1} / {total}</span>
          <span className="rounded-full bg-emerald-100 px-3 py-1 font-bold text-emerald-700">✓ {score}</span>
        </div>
      </div>
      <ProgressBar value={quiz.idx + (result ? 1 : 0)} max={total} color="bg-emerald-500" />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="text-xs font-semibold text-indigo-500">{theme.icon} {theme.name}</div>
        <div className="mt-3"><Prompt text={q.p} /></div>
        {q.fig && <div className="mt-4 flex justify-center" dangerouslySetInnerHTML={{ __html: q.fig }} />}
        {q.table && <DataTable table={q.table} />}
        <div className="mt-4 text-xs text-slate-500">💡 <MathText text={GEN.fmtHint(q.ans)} /></div>

        {!result ? (
          <div className="mt-5 space-y-3">
            <form onSubmit={(e) => { e.preventDefault(); onValidate(); }} className="flex flex-col gap-3 sm:flex-row">
              <input
                autoFocus
                value={quiz.input}
                onChange={(e) => onInput(e.target.value)}
                placeholder="Ta réponse (ex : 3/4, 12,5, 15%...)"
                className="flex-1 rounded-xl border-2 border-slate-200 px-4 py-3 text-lg outline-none focus:border-indigo-400"
              />
              <button type="submit" className="rounded-xl bg-indigo-600 px-6 py-3 font-bold text-white shadow transition hover:bg-indigo-700">
                Valider
              </button>
            </form>
            <button onClick={onSkip} className="text-xs font-medium text-slate-400 hover:text-slate-600">Je ne sais pas 🙈 (voir la solution)</button>
          </div>
        ) : (
          <div className="mt-5">
            <div className={
              "rounded-xl px-4 py-3 text-sm font-semibold " +
              (result.skipped ? "bg-amber-100 text-amber-800" : result.ok ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800")
            }>
              {result.ok ? (
                <span>✅ Bonne réponse !</span>
              ) : result.skipped ? (
                <span>🙈 La bonne réponse était : <MathText text={q.ans.display} /></span>
              ) : (
                <span>
                  ❌ Incorrect : la bonne réponse est <MathText text={q.ans.display} /> <span className="ml-1 font-normal">tu as répondu : {result.given || "(vide)"}</span>
                  {!result.skipped && (result.st === "non-simplifie" || result.st === "pas-une-fraction") && (
                    <span className="mt-1 block rounded-lg bg-amber-50 px-2 py-1 font-normal text-amber-700">
                      💡 Ta valeur est juste, mais on attend la fraction irréductible, simplifiée au maximum.
                    </span>
                  )}
                </span>
              )}
            </div>
            <SolutionBox q={q} />
            <div className="mt-5 flex justify-end">
              <button
                onClick={onNext}
                className="rounded-xl bg-slate-800 px-6 py-3 text-sm font-bold text-white shadow transition hover:bg-slate-900"
              >
                {quiz.idx === total - 1 ? "Voir mon score 🏁" : "Question suivante →"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ===================== Écran de résultat =====================
function ResultScreen({ quiz, onReplay, onHome }) {
  const total = quiz.results.length;
  const score = quiz.results.filter((r) => r.ok).length;
  const pct = total > 0 ? score / total : 0;
  const msg = score === total ? "Parfait, aucun automatisme ne te résiste ! 🏆"
    : pct >= 0.75 ? "Très bien joué ! 👏"
    : pct >= 0.5 ? "Pas mal : les automatismes se construisent par la répétition 💪"
    : "Continue à t'entraîner, ça va rentrer ! 📚";
  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 p-8 text-center text-white shadow-md">
        <div className="text-sm font-medium text-indigo-100">{LEVEL_MAP[quiz.level].icon} {LEVEL_MAP[quiz.level].name} · {quiz.label}</div>
        <div className="mt-2 text-6xl font-black">{score}<span className="text-3xl font-bold text-indigo-200">/{total}</span></div>
        <div className="mt-3 text-sm text-indigo-100">{msg}</div>
        <div className="mt-1 text-xs text-indigo-200">Les questions ratées sont dans « Mes erreurs » sur l'accueil, prêtes à être refaites.</div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <button onClick={onReplay} className="flex-1 rounded-xl bg-indigo-600 px-6 py-3 font-bold text-white shadow transition hover:bg-indigo-700">
          ↻ Recommencer un quiz
        </button>
        <button onClick={onHome} className="flex-1 rounded-xl bg-white px-6 py-3 font-bold text-slate-700 shadow ring-1 ring-slate-200 transition hover:bg-slate-50">
          Accueil
        </button>
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-bold text-slate-800">Récapitulatif</h2>
        {quiz.results.map((r, i) => {
          const q = GEN.getQuestion(r.id);
          if (!q) return null;
          const t = THEME_MAP[q.theme];
          return (
            <details key={i} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <summary className={"flex cursor-pointer items-start gap-3 text-sm font-semibold " + (r.ok ? "text-emerald-700" : "text-rose-700")}>
                <span>{r.ok ? "✅" : r.skipped ? "🙈" : "❌"}</span>
                <span className="min-w-0 flex-1">
                  <span className="text-[11px] font-semibold text-indigo-500">{t.icon} {t.name} · Question {i + 1}</span>
                  <span className="mt-0.5 block font-normal text-slate-700"><MathText text={q.p} /></span>
                </span>
              </summary>
              <div className="mt-3 text-xs text-slate-500">
                Ta réponse : <span className="font-semibold text-slate-700">{r.given || "(vide)"}</span> · Réponse : <span className="font-semibold text-emerald-700"><MathText text={q.ans.display} /></span>
              </div>
              <SolutionBox q={q} />
            </details>
          );
        })}
      </div>
    </div>
  );
}

// ===================== Connexion =====================
const AUTH_DOMAIN = "eleves.automatismes.app";
function normLogin(u) {
  return String(u || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, ".").replace(/[^a-z0-9.-]/g, "").replace(/\.{2,}/g, ".").replace(/^\.+|\.+$/g, "");
}
function authEmail(u) { return normLogin(u) + "@" + AUTH_DOMAIN; }
function frAuthError(m) {
  if (m === "Invalid login credentials") return "Identifiant ou mot de passe incorrect.";
  if (m === "User already registered") return "Ce compte existe déjà. Connecte-toi ou change d'identifiant.";
  if (/at least 6 characters/i.test(m)) return "Le mot de passe doit contenir au moins 6 caractères.";
  return m;
}

function LoginScreen() {
  const [mode, setMode] = useState("login");
  const [login, setLogin] = useState("");
  const [pass, setPass] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setErr("");
    const norm = normLogin(login);
    if (!norm || !pass) { setErr("Merci de remplir les deux champs."); return; }
    if (mode === "signup") {
      if (norm.length < 3) { setErr("L'identifiant doit contenir au moins 3 caractères."); return; }
      if (pass.length < 6) { setErr("Le mot de passe doit contenir au moins 6 caractères."); return; }
    }
    setBusy(true);
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email: authEmail(norm), password: pass });
        if (error) setErr(frAuthError(error.message));
      } else {
        const displayName = login.trim().replace(/\s+/g, " ");
        const { data, error } = await supabase.auth.signUp({
          email: authEmail(norm),
          password: pass,
          options: { data: { username: norm, display_name: displayName } },
        });
        if (error) setErr(frAuthError(error.message));
        else if (data && data.user && !data.session) {
          setErr("Compte créé, mais la connexion est bloquée : le professeur doit désactiver la confirmation par e-mail dans Supabase (Authentication, Providers, Email).");
        }
      }
    } catch (e2) { setErr("Impossible de joindre le serveur. Vérifie ta connexion internet."); }
    setBusy(false);
  }
  return (
    <div className="space-y-6">
      <header className="rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 p-6 text-white shadow-md">
        <h1 className="text-2xl font-black md:text-3xl">🎯 Automatismes · Première (EAM)</h1>
        <p className="mt-1 text-sm text-indigo-100">
          Entraînement aux automatismes de l'épreuve anticipée de mathématiques. Connecte-toi pour retrouver ta progression sur tous tes appareils.
        </p>
      </header>
      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-md">
        <div className="mb-4 flex rounded-xl bg-slate-100 p-1 text-sm font-bold">
          <button
            onClick={() => { setMode("login"); setErr(""); }}
            className={"flex-1 rounded-lg px-3 py-2 transition " + (mode === "login" ? "bg-white text-indigo-700 shadow" : "text-slate-500")}
          >
            Se connecter
          </button>
          <button
            onClick={() => { setMode("signup"); setErr(""); }}
            className={"flex-1 rounded-lg px-3 py-2 transition " + (mode === "signup" ? "bg-white text-indigo-700 shadow" : "text-slate-500")}
          >
            Créer un compte
          </button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-500">
              {mode === "login" ? "Identifiant" : "Nom et prénom (ton identifiant)"}
            </label>
            <input
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              autoComplete="username"
              placeholder={mode === "login" ? "ex. marie.dupont" : "ex. Marie Dupont"}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-500">Mot de passe</label>
            <input
              type="password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
            />
          </div>
          {err && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{err}</div>
          )}
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-indigo-600 px-4 py-3 font-bold text-white shadow transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {busy ? "Connexion…" : mode === "login" ? "Entrer dans l'application →" : "Créer mon compte et entrer →"}
          </button>
        </form>
        <p className="mt-4 text-center text-[11px] leading-relaxed text-slate-400">
          Ta progression est synchronisée : tu peux commencer sur ton téléphone et continuer sur un ordinateur.
        </p>
      </div>
    </div>
  );
}

// ===================== Tableau de bord admin =====================
function sumAnswered(st) { return GEN.LEVELS.reduce((s, lv) => s + st.data[lv.key].stats.tot, 0); }

function AdminStudentRow({ p, st, onReset }) {
  const levels = GEN.LEVELS.map((lv) => ({ lv, d: st.data[lv.key] }));
  const answered = levels.reduce((s, x) => s + x.d.stats.tot, 0);
  const okCount = levels.reduce((s, x) => s + x.d.stats.ok, 0);
  const wrongCount = levels.reduce((s, x) => s + Object.keys(x.d.wrong).length, 0);
  const acc = answered > 0 ? Math.round((okCount / answered) * 100) : null;
  const lastTs = st.lastTs || 0;
  return (
    <details className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-slate-800">👤 {p.display_name}</span>
        <span className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span className="rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-600">{answered} question{answered > 1 ? "s" : ""} répondue{answered > 1 ? "s" : ""}</span>
          {acc !== null && (
            <span className={"rounded-full px-2.5 py-1 font-bold " + (acc >= 70 ? "bg-emerald-100 text-emerald-700" : acc >= 40 ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700")}>{acc} % de réussite</span>
          )}
          <span>{lastTs ? "dernière activité le " + fmtDate(lastTs) : "jamais utilisé"}</span>
        </span>
      </summary>
      <div className="mt-4 space-y-4 border-t border-slate-100 pt-4">
        {answered === 0 && lastTs === 0 && (
          <p className="text-sm text-slate-400">Cet élève ne s'est pas encore entraîné.</p>
        )}
        {levels.map(({ lv, d }) => {
          const lvTot = d.stats.tot;
          const lvOk = d.stats.ok;
          const lvWrong = Object.keys(d.wrong).length;
          if (lvTot === 0 && lvWrong === 0 && Object.keys(d.seen).length === 0) return null;
          return (
            <div key={lv.key} className="rounded-xl bg-slate-50 p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold text-slate-700">{lv.name}</span>
                <span className="text-xs font-semibold text-slate-500">
                  {lvTot} répondue{lvTot > 1 ? "s" : ""} · {lvTot > 0 ? Math.round((lvOk / lvTot) * 100) : 0} % de réussite · {lvWrong} erreur{lvWrong > 1 ? "s" : ""} à revoir
                </span>
              </div>
              <div className="grid gap-2 md:grid-cols-2">
                {GEN.THEMES.map((t) => {
                  const s = d.stats.th[t.key];
                  const seenN = GEN.BANK[lv.key][t.key].filter((q) => d.seen[q.id]).length;
                  if (!s && !seenN) return null;
                  const pct = s && s.tot > 0 ? Math.round((s.ok / s.tot) * 100) : 0;
                  return (
                    <div key={t.key} className="rounded-lg bg-white px-3 py-2">
                      <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-500">
                        <span>{t.name}</span>
                        <span>{s && s.tot > 0 ? pct + " % (" + s.ok + "/" + s.tot + ")" : "non travaillé"}</span>
                      </div>
                      <ProgressBar value={s ? s.ok : 0} max={s ? s.tot : 1} color={pct >= 70 ? "bg-emerald-500" : pct >= 40 ? "bg-amber-500" : "bg-red-500"} />
                    </div>
                  );
                })}
              </div>
              {lvWrong > 0 && (
                <details className="mt-3 rounded-lg border border-slate-200 bg-white p-2">
                  <summary className="cursor-pointer text-xs font-bold text-slate-600">Erreurs à revoir ({lvWrong})</summary>
                  <div className="mt-2 space-y-2">
                    {Object.keys(d.wrong).filter((id) => id.indexOf(lv.key + "-") === 0).map((id) => {
                      const q = GEN.getQuestion(id);
                      if (!q) return null;
                      const w = d.wrong[id];
                      return (
                        <div key={id} className="rounded-lg bg-slate-50 p-2 text-xs">
                          <div className="text-slate-600"><MathText text={q.p} /></div>
                          <div className="mt-1">
                            Réponse donnée : <span className="font-semibold text-red-600">{w.given || "(vide)"}</span>
                            {" · "}Réponse correcte : <span className="font-semibold text-emerald-700"><MathText text={q.ans.display} /></span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </details>
              )}
            </div>
          );
        })}
        <div className="flex flex-wrap gap-2 pt-1">
          <button
            onClick={() => { if (window.confirm("Réinitialiser toute la progression de " + p.display_name + " ?")) onReset(p.id); }}
            className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-700 transition hover:bg-amber-100"
          >
            ↺ Réinitialiser la progression
          </button>
        </div>
      </div>
    </details>
  );
}

function AdminScreen({ rows, onReset, onRefresh, loading }) {
  const sorted = rows.slice().sort((a, b) => (b.state.lastTs || 0) - (a.state.lastTs || 0) || sumAnswered(b.state) - sumAnswered(a.state));
  const tot = rows.reduce((s, r) => s + sumAnswered(r.state), 0);
  return (
    <div className="space-y-5">
      <header className="rounded-2xl bg-gradient-to-r from-slate-800 to-slate-700 p-5 text-white shadow-md">
        <h2 className="text-xl font-black md:text-2xl">🛡 Tableau de bord professeur</h2>
        <p className="mt-1 text-sm text-slate-300">
          {rows.length} compte{rows.length > 1 ? "s" : ""} élève{rows.length > 1 ? "s" : ""} · {tot} question{tot > 1 ? "s" : ""} répondue{tot > 1 ? "s" : ""} au total.
          Déplie un élève pour voir sa réussite thème par thème et ses erreurs.
        </p>
      </header>
      <div className="flex justify-end">
        <button onClick={onRefresh} className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50">
          ↻ Actualiser
        </button>
      </div>
      {loading && <p className="text-center text-sm text-slate-400">Chargement…</p>}
      {rows.length === 0 && !loading && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
          Aucun compte élève pour l'instant. Les élèves créent leur compte depuis l'écran de connexion.
        </div>
      )}
      <div className="space-y-3">
        {sorted.map((r) => <AdminStudentRow key={r.profile.id} p={r.profile} st={r.state} onReset={onReset} />)}
      </div>
    </div>
  );
}

function ConfigScreen() {
  return (
    <div className="min-h-screen bg-slate-100">
      <div className="mx-auto max-w-xl px-4 py-10">
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-amber-800">
          <h1 className="text-lg font-bold">Configuration manquante</h1>
          <p className="mt-2 text-sm leading-relaxed">
            Renseigne les variables <b>VITE_SUPABASE_URL</b> et <b>VITE_SUPABASE_ANON_KEY</b> : fichier .env en local,
            ou Settings, Environment Variables sur Vercel, puis redéploie l'application. Voir le README du projet.
          </p>
        </div>
      </div>
    </div>
  );
}

// ===================== Application =====================
export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [store, setStore] = useState(null);
  const [syncError, setSyncError] = useState(false);
  const [route, setRoute] = useState("home");
  const [quiz, setQuiz] = useState(null);
  const [adminRows, setAdminRows] = useState([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const saveTimer = useRef(null);
  const level = store ? store.current : GEN.LEVELS[0].key;

  // Session : restoration au chargement + écoute des changements
  useEffect(() => {
    if (!supabaseConfigured) return;
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setAuthReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((_ev, s) => { setSession(s); });
    return () => { if (sub && sub.subscription) sub.subscription.unsubscribe(); };
  }, []);

  // Profil + progression : fusion cache local et serveur (le plus récent gagne)
  useEffect(() => {
    let cancelled = false;
    if (!supabaseConfigured) return;
    if (!session || !session.user) { setProfile(null); setStore(null); return; }
    const uid = session.user.id;
    (async () => {
      let p = null;
      try {
        const { data } = await supabase.from("profiles").select("*").eq("id", uid).maybeSingle();
        p = data;
      } catch (e) {}
      if (cancelled) return;
      const meta = session.user.user_metadata || {};
      setProfile(p || { id: uid, username: meta.username || "compte", display_name: meta.display_name || "Compte", role: "student" });
      const cache = readCache(uid);
      let remote = null;
      let remoteOk = true;
      try { remote = await loadRemoteState(uid); } catch (e) { remoteOk = false; }
      if (cancelled) return;
      let st = null;
      if (remoteOk && remote) st = remote.lastTs >= (cache ? cache.lastTs : 0) ? remote : cache;
      else if (remoteOk && cache) st = cache;
      else if (!remoteOk && cache) st = cache;
      else st = freshState();
      setSyncError(!remoteOk);
      setStore(st);
      if (remoteOk && (!remote || (cache && cache.lastTs > remote.lastTs))) {
        try { await upsertRemoteState(uid, st); } catch (e) {}
      }
    })();
    return () => { cancelled = true; };
  }, [session]);

  // Sauvegarde : cache local immédiat + envoi serveur différé
  useEffect(() => {
    if (!session || !session.user || !store) return;
    const uid = session.user.id;
    writeCache(uid, store);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try { await upsertRemoteState(uid, store); setSyncError(false); } catch (e) { setSyncError(true); }
    }, 700);
    return () => { if (saveTimer.current) clearTimeout(saveTimer.current); };
  }, [session, store]);

  async function handleLogout() {
    try { await supabase.auth.signOut(); } catch (e) {}
    setStore(null);
    setProfile(null);
    setQuiz(null);
    setRoute("home");
  }

  async function refreshAdmin() {
    setAdminLoading(true);
    try {
      const [pr, pg] = await Promise.all([
        supabase.from("profiles").select("*"),
        supabase.from("progress").select("user_id, state"),
      ]);
      const byUser = {};
      (pg.data || []).forEach((r) => { byUser[r.user_id] = r.state; });
      setAdminRows((pr.data || []).filter((u) => u.role !== "admin").map((u) => ({ profile: u, state: normState(byUser[u.id] || null) })));
    } catch (e) {}
    setAdminLoading(false);
  }
  useEffect(() => {
    if (route === "admin" && profile && profile.role === "admin") refreshAdmin();
  }, [route, profile]);

  async function resetStudent(uid) {
    try {
      await supabase.from("progress").upsert(
        { user_id: uid, state: freshState(), updated_at: new Date().toISOString() },
        { onConflict: "user_id" }
      );
      await refreshAdmin();
    } catch (e) {}
  }

  function selectLevel(lv) {
    setStore((s) => ({ ...s, current: lv }));
  }

  function startQuiz(themeKeys, mode, label) {
    const lv = store.current;
    const cur = store.data[lv];
    if (mode === "wrong") {
      const ids = shuffleA(Object.keys(cur.wrong)).slice(0, QUIZ_LEN);
      if (ids.length === 0) return;
      setQuiz({ ids, idx: 0, results: [], mode, label, level: lv, input: "", lastThemeKeys: null });
      setRoute("quiz");
      return;
    }
    const ids = pickIds(lv, cur.seen, themeKeys, QUIZ_LEN);
    if (ids.length === 0) return;
    setStore((s) => {
      const seenUpdate = {};
      ids.forEach((id) => { seenUpdate[id] = 1; });
      return { ...s, data: { ...s.data, [lv]: { ...s.data[lv], seen: { ...s.data[lv].seen, ...seenUpdate } } } };
    });
    setQuiz({ ids, idx: 0, results: [], mode, label, level: lv, input: "", lastThemeKeys: themeKeys });
    setRoute("quiz");
  }

  function validate(given, skipped) {
    const q = GEN.getQuestion(quiz.ids[quiz.idx]);
    const ok = !skipped && GEN.checkAnswer(q.ans, given);
    const result = { id: q.id, ok, given: given || "", skipped: !!skipped, st: GEN.answerState(q.ans, given || "") };
    setQuiz({ ...quiz, results: quiz.results.slice(0, quiz.idx).concat([result]), input: given || "" });
    const lv = quiz.level;
    const thKey = q.id.split("-")[1];
    setStore((s) => {
      const wrong = { ...s.data[lv].wrong };
      if (!ok) wrong[q.id] = { given: given || "", ts: Date.now() };
      else delete wrong[q.id];
      const stats = { ...s.data[lv].stats, th: { ...s.data[lv].stats.th } };
      stats.tot = (stats.tot || 0) + 1;
      if (ok) stats.ok = (stats.ok || 0) + 1;
      const t0 = stats.th[thKey] || { tot: 0, ok: 0 };
      stats.th[thKey] = { tot: t0.tot + 1, ok: t0.ok + (ok ? 1 : 0) };
      return { ...s, lastTs: Date.now(), data: { ...s.data, [lv]: { ...s.data[lv], wrong, stats } } };
    });
  }

  function next() {
    if (quiz.idx >= quiz.ids.length - 1) {
      const score = quiz.results.filter((r) => r.ok).length;
      const lv = quiz.level;
      setStore((s) => ({
        ...s,
        data: {
          ...s.data,
          [lv]: {
            ...s.data[lv],
            hist: [...s.data[lv].hist, { label: quiz.label, score, total: quiz.ids.length, ts: Date.now() }].slice(-8),
          },
        },
      }));
      setRoute("result");
    } else {
      setQuiz({ ...quiz, idx: quiz.idx + 1, input: "" });
    }
  }

  const lmCss = `
        .lm{font-family:"Latin Modern Math","STIX Two Math","Cambria Math",Georgia,serif;line-height:1.7}
        .lm i{padding:0 0.02em}
        .lm .lm-frac{display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;margin:0 2px;line-height:1.05;font-size:0.92em;position:relative;top:-0.1em}
        .lm .lm-num{padding:0 3px;border-bottom:1px solid currentColor}
        .lm .lm-den{padding:0 3px}
        .lm .lm-sqrt{white-space:nowrap}
        .lm .lm-rad{border-top:1px solid currentColor;padding:0 2px;margin-left:-1px}
        .lm .lm-text{font-style:normal}
        .lm sup,.lm sub{font-size:0.72em}
      `;

  if (!supabaseConfigured) return <ConfigScreen />;
  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-100"><div className="flex min-h-screen items-center justify-center text-sm font-semibold text-slate-400">Chargement…</div></div>
    );
  }
  if (!session || !profile) {
    return (
      <div className="min-h-screen bg-slate-100">
        <style>{lmCss}</style>
        <div className="mx-auto max-w-3xl px-4 py-6 md:py-10">
          <LoginScreen />
        </div>
      </div>
    );
  }
  if (!store) {
    return (
      <div className="min-h-screen bg-slate-100"><div className="flex min-h-screen items-center justify-center text-sm font-semibold text-slate-400">Chargement de ta progression…</div></div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <style>{lmCss}</style>
      <div className="mx-auto max-w-3xl px-4 py-6 md:py-10">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <div className="text-sm font-bold text-slate-700">👤 {profile.display_name}{profile.role === "admin" ? " · administrateur" : ""}</div>
          <div className="flex gap-2">
            {profile.role === "admin" && (
              <button
                onClick={() => setRoute(route === "admin" ? "home" : "admin")}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
              >
                {route === "admin" ? "← Entraînement" : "🛡 Tableau de bord"}
              </button>
            )}
            <button
              onClick={handleLogout}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
            >
              Se déconnecter
            </button>
          </div>
        </div>

        {syncError && (
          <div className="mb-5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            ⚠️ Impossible d'enregistrer ta progression en ligne pour le moment. Elle reste sauvegardée sur cet appareil et sera synchronisée dès le retour de la connexion.
          </div>
        )}

        {route === "admin" && profile.role === "admin" && (
          <AdminScreen rows={adminRows} onReset={resetStudent} onRefresh={refreshAdmin} loading={adminLoading} />
        )}

        {route === "home" && (
          <div className="space-y-6">
            <header className="rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 p-6 text-white shadow-md">
              <h1 className="text-2xl font-black md:text-3xl">🎯 Automatismes · Première (EAM)</h1>
              <p className="mt-1 text-sm text-indigo-100">
                Entraînement aux automatismes de l'épreuve anticipée de mathématiques : spécialité maths, voie générale sans spécialité ou voie technologique.
                6 thèmes × 200 questions par niveau, quiz de {QUIZ_LEN}, calculs faisables de tête, sans jamais retomber sur une question déjà vue.
              </p>
            </header>
            <Home
              level={level}
              store={store}
              onStart={startQuiz}
              onSelectLevel={selectLevel}
              onResetTheme={(k) => setStore((s) => {
                const lv = s.current;
                const seen = { ...s.data[lv].seen }, wrong = { ...s.data[lv].wrong };
                GEN.BANK[lv][k].forEach((q) => { delete seen[q.id]; delete wrong[q.id]; });
                return { ...s, data: { ...s.data, [lv]: { ...s.data[lv], seen, wrong } } };
              })}
              onResetAll={() => setStore((s) => ({ ...s, data: { ...s.data, [s.current]: emptyLevel() } }))}
              onRemoveWrong={(id) => setStore((s) => {
                const lv = s.current;
                const wrong = { ...s.data[lv].wrong };
                delete wrong[id];
                return { ...s, data: { ...s.data, [lv]: { ...s.data[lv], wrong } } };
              })}
            />
          </div>
        )}

        {route === "quiz" && quiz && (
          <QuizScreen
            quiz={quiz}
            onInput={(v) => setQuiz((qu) => ({ ...qu, input: v }))}
            onValidate={() => validate(quiz.input, false)}
            onSkip={() => validate("", true)}
            onNext={next}
            onQuit={() => { setRoute("home"); }}
          />
        )}

        {route === "result" && quiz && (
          <ResultScreen
            quiz={quiz}
            onReplay={() => (quiz.mode === "wrong" ? startQuiz(null, "wrong", "Mes erreurs") : startQuiz(quiz.lastThemeKeys, "new", quiz.label))}
            onHome={() => setRoute("home")}
          />
        )}
      </div>
    </div>
  );
}
