/* ---------------- setup ---------------- */
const ITEMS = {};
MC.forEach(m => (ITEMS[m.id] = { ...m, type: "mc" }));
VOCAB.forEach(v => (ITEMS[v.id] = { ...v, type: "vocab", look: "the vocabulary matching page" }));
FACTS.forEach(f => (ITEMS[f.id] = { ...f, type: "fact" }));
STUDY.forEach(s => (ITEMS[s.id] = { ...s, type: "study" }));

const DECKS = [
  { id: "mc", name: "Multiple Choice", icon: "🔘", desc: "Pick the right answer: page 24 plus facts from the reading.", ids: MC.map(m => m.id) },
  { id: "vocab", name: "Vocabulary", icon: "📚", desc: "Read the meaning, type the word. The word bank is right there.", ids: VOCAB.map(v => v.id) },
  { id: "fact", name: "Fill in the Facts", icon: "✏️", desc: "Finish sentences from the reading, with a word bank.", ids: FACTS.map(f => f.id) },
  { id: "study", name: "Study Guide", icon: "📝", desc: "Answer in your own words, then check for the big ideas.", ids: STUDY.map(s => s.id) },
];
const VOCAB_BANK = VOCAB.map(v => v.word).sort();
const FACT_BANK = [...new Map(FACTS.map(f => [f.a.toLowerCase(), f.a])).values()].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
const ALIASES = { Teepee: ["tepee", "tipi"], Elder: ["elders"], Legends: ["legend"] };
const TEST_SIZE = { mc: 10, vocab: 5, fact: 5 };

const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem("indig:" + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem("indig:" + k, JSON.stringify(v)); } catch {} },
};
let tab = store.get("tab", "practice");
let mastered = new Set(store.get("mastered", []));
let stars = store.get("stars", 0);
let history = store.get("history", []);
let test = store.get("test", null);   // { ids, answers: {id: value}, i, done }
let session = null;                   // current practice round
const saveAll = () => {
  store.set("mastered", [...mastered]); store.set("stars", stars);
  store.set("history", history); store.set("test", test);
};

const CHEERS = ["Nice!", "You got it!", "Yes! ⭐", "Great job!", "Awesome!", "Way to go!", "Nailed it!", "Smart thinking!"];
const CALM = ["Not quite — that's okay!", "Good try!", "Almost! Let's look at it together.", "That's a tricky one!"];
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const norm = s => (s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const canon = s => norm(s).replace(/s$/, "");

function lev(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

const el = (tag, attrs = {}, parent, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "text") e.textContent = v;
    else if (k === "html") e.innerHTML = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  kids.forEach(k => e.append(k));
  if (parent) parent.appendChild(e);
  return e;
};
const $ = s => document.querySelector(s);
const view = $("#view");

/* ---------------- answers ---------------- */
const answerText = item => item.type === "mc" ? item.opts[item.a] : item.type === "vocab" ? item.word : item.answer || item.a;

// "right" | "close" (right but check spelling) | "wrong" | "blank"
function grade(item, value) {
  if (item.type === "mc") return value == null ? "blank" : value === item.a ? "right" : "wrong";
  const want = item.type === "vocab" ? item.word : item.a;
  const v = canon(value);
  if (!v) return "blank";
  const ok = [want, ...(ALIASES[want] || [])].map(canon);
  if (ok.includes(v)) return "right";
  if (want.length > 4 && ok.some(o => lev(v, o) <= 2)) return "close";
  return "wrong";
}
const isRight = g => g === "right" || g === "close";

function ideasFound(item, text) {
  const t = " " + (text || "").toLowerCase() + " ";
  return item.ideas.map(idea => idea.keys.some(k => t.includes(k)));
}

function encouragement(pct) {
  if (pct === 1) return "Perfect! You're an expert! 🌟";
  if (pct >= 0.9) return "Wow — almost every single one! 🎉";
  if (pct >= 0.75) return "Great job! You really know this unit.";
  if (pct >= 0.5) return "Nice work! You're more than halfway there.";
  if (pct >= 0.25) return "Good start! Every answer you learn counts.";
  return "Great start — let's keep practicing together!";
}

function addStar(n = 1) {
  stars += n; saveAll();
  const s = $("#stars");
  s.textContent = "⭐ " + stars;
  s.classList.remove("bump"); void s.offsetWidth; s.classList.add("bump");
}

/* ---------------- shell ---------------- */
function render() {
  document.querySelectorAll("[data-tab]").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === tab));
  $("#stars").textContent = "⭐ " + stars;
  view.innerHTML = "";
  if (tab === "practice") session ? renderSession() : renderDecks();
  else if (tab === "test") renderTest();
  else renderSheet();
}
document.querySelectorAll("[data-tab]").forEach(b => b.addEventListener("click", () => {
  tab = b.dataset.tab; store.set("tab", tab); render(); window.scrollTo(0, 0);
}));

/* ---------------- practice: decks ---------------- */
function renderDecks() {
  el("p", { class: "lead", text: "Pick a deck to practice. Missed ones come back around so you can try again." }, view);
  const grid = el("div", { class: "decks" }, view);
  const mix = el("button", { class: "deck mix", onclick: () => startSession("Quick Mix", quickMix()) }, grid);
  el("div", { class: "deck-icon", text: "🎲" }, mix);
  el("h2", { text: "Quick Mix" }, mix);
  el("p", { text: "10 questions from every deck, tricky ones first. Great for a quick warm-up." }, mix);
  for (const d of DECKS) {
    const b = el("button", { class: "deck", onclick: () => startSession(d.name, shuffle(d.ids)) }, grid);
    el("div", { class: "deck-icon", text: d.icon }, b);
    el("h2", { text: d.name }, b);
    el("p", { text: d.desc }, b);
    const done = d.ids.filter(id => mastered.has(id)).length;
    const bar = el("div", { class: "mini-bar" }, b);
    el("span", { style: `width:${(done / d.ids.length) * 100}%` }, bar);
    el("div", { class: "deck-count", text: done === d.ids.length ? `All ${done} learned! 🌟` : `${done} of ${d.ids.length} learned` }, b);
  }
}
function quickMix() {
  const pool = shuffle([...MC, ...VOCAB, ...FACTS].map(x => x.id));
  pool.sort((a, b) => mastered.has(a) - mastered.has(b));
  return shuffle(pool.slice(0, 10));
}

function startSession(name, ids) {
  session = { name, startIds: [...ids], queue: [...ids], total: ids.length, done: 0, firstTry: 0, retried: new Set(), streak: 0, earned: 0, state: null };
  tab = "practice"; store.set("tab", tab);
  render(); window.scrollTo(0, 0);
}

/* ---------------- practice: one question at a time ---------------- */
function renderSession() {
  const s = session;
  const top = el("div", { class: "session-top" }, view);
  el("button", { class: "btn ghost", text: "← Decks", onclick: () => { session = null; render(); } }, top);
  el("div", { class: "session-name", text: s.name }, top);
  el("div", { class: "streak", text: s.streak >= 3 ? `🔥 ${s.streak} in a row` : "" }, top);
  river(view, s.done, s.done + s.queue.length);

  if (!s.queue.length) return renderRoundEnd();
  const item = ITEMS[s.queue[0]];
  const card = el("div", { class: "card qcard" }, view);
  questionBody(card, item, {
    mode: "practice",
    state: s.state,
    onAnswer: value => practiceAnswer(item, value),
  });
}

function river(parent, done, total) {
  const pct = total ? done / total : 0;
  const r = el("div", { class: "river", "aria-label": `${done} of ${total} done` }, parent);
  el("span", { class: "water", style: `width:${pct * 100}%` }, r);
  el("span", { class: "canoe", text: "🛶", style: `left:calc(${pct * 100}% - ${pct * 28}px)` }, r);
  el("span", { class: "camp", text: "🏕️" }, r);
}

function practiceAnswer(item, value) {
  const s = session;
  if (item.type === "study") return; // handled inside the study UI
  const g = grade(item, value);
  if (g === "blank") return;
  const firstTime = !s.retried.has(item.id);
  s.state = { value, g };
  if (isRight(g)) {
    s.streak++;
    if (firstTime) { s.firstTry++; s.earned++; addStar(); }
    mastered.add(item.id); saveAll();
  } else {
    s.streak = 0;
  }
  view.innerHTML = ""; renderSession();
}

function nextQuestion() {
  const s = session;
  const id = s.queue.shift();
  const g = s.state?.g;
  if (s.state && !isRight(g) && !s.retried.has(id)) { s.retried.add(id); s.queue.push(id); }
  else s.done++;
  s.state = null;
  view.innerHTML = ""; renderSession();
  view.querySelector("input, textarea")?.focus({ preventScroll: true });
}

function renderRoundEnd() {
  const s = session;
  const card = el("div", { class: "card end" }, view);
  el("div", { class: "big-emoji", text: "🎉" }, card);
  el("h2", { text: "Round complete!" }, card);
  el("p", { class: "res-msg", text: encouragement(s.firstTry / s.total) }, card);
  el("p", { class: "muted", text: `You got ${s.firstTry} of ${s.total} on the first try${s.earned ? ` and earned ${s.earned} ⭐` : ""}.` }, card);
  if (s.retried.size) el("p", { class: "muted", text: "And you went back and practiced the tricky ones. That's how you learn!" }, card);
  const btns = el("div", { class: "btns center" }, card);
  el("button", { class: "btn primary", text: "Play again", onclick: () => startSession(s.name, shuffle(s.startIds)) }, btns);
  el("button", { class: "btn", text: "Back to decks", onclick: () => { session = null; render(); } }, btns);
}

/* ---------------- question card (shared by practice + test) ---------------- */
// opts: { mode: "practice"|"test", state, onAnswer(value), value (test) }
function questionBody(card, item, opts) {
  const kindLabel = { mc: "Multiple choice", vocab: "Vocabulary", fact: "Fill in the blank", study: item.num }[item.type];
  el("div", { class: "qkind", text: kindLabel }, card);
  const practice = opts.mode === "practice";
  const st = opts.state;

  if (item.type === "mc") {
    el("h2", { class: "prompt", text: item.q }, card);
    const list = el("div", { class: "opts" + (item.opts.length === 2 ? " two" : "") }, card);
    item.opts.forEach((o, i) => {
      const b = el("button", { class: "opt", onclick: () => opts.onAnswer(i) }, list);
      el("span", { class: "letter", text: "ABCD"[i] }, b);
      el("span", { text: o }, b);
      if (practice && st) {
        b.disabled = true;
        if (i === item.a) b.classList.add("right");
        else if (i === st.value) b.classList.add("try");
      } else if (!practice && opts.value === i) b.classList.add("chosen");
      if (!practice && test?.done) b.disabled = true;
    });
  } else if (item.type === "vocab" || item.type === "fact") {
    if (item.type === "vocab") {
      el("p", { class: "ask", text: "Which word means…" }, card);
      el("h2", { class: "prompt", text: item.def }, card);
    } else {
      const h = el("h2", { class: "prompt" }, card);
      h.append(item.before + " ");
      el("span", { class: "blank", text: "______" }, h);
      h.append(" " + item.after);
    }
    const row = el("form", { class: "fill-row" }, card);
    const inp = el("input", { type: "text", autocomplete: "off", spellcheck: "false", autocapitalize: "off", placeholder: "Type your answer…", "aria-label": "Your answer" }, row);
    inp.value = practice ? (st?.value || "") : (opts.value || "");
    if (practice) {
      const go = el("button", { class: "btn primary", type: "submit", text: "Check" }, row);
      if (st) { inp.readOnly = true; go.hidden = true; row.classList.add(isRight(st.g) ? "right" : "try"); }
      row.addEventListener("submit", e => { e.preventDefault(); if (!st) opts.onAnswer(inp.value); });
    } else {
      inp.readOnly = !!test?.done;
      inp.addEventListener("input", () => opts.onAnswer(inp.value));
      row.addEventListener("submit", e => { e.preventDefault(); opts.onEnter?.(); });
    }
    const bankWrap = el("div", { class: "bank-wrap" }, card);
    el("div", { class: "bank-label", text: "Word bank — tap a word to use it" }, bankWrap);
    const bank = el("div", { class: "bank" }, bankWrap);
    for (const w of item.type === "vocab" ? VOCAB_BANK : FACT_BANK) {
      el("button", { class: "chip", type: "button", text: w, onclick: () => {
        if (inp.readOnly) return;
        inp.value = w; inp.dispatchEvent(new Event("input")); inp.focus();
      } }, bank);
    }
    if (!st) setTimeout(() => inp.focus({ preventScroll: true }), 0);
  } else {
    studyBody(card, item);
    return lookUp(card, item);
  }

  lookUp(card, item);
  if (practice && st) feedback(card, item, st);
}

function lookUp(card, item) {
  const d = el("details", { class: "look" }, card);
  el("summary", { text: "📖 Where can I look this up?" }, d);
  el("p", { text: `Check ${item.look}.` }, d);
}

function feedback(card, item, st) {
  const ok = isRight(st.g);
  const fb = el("div", { class: "feedback " + (ok ? "good" : "calm"), role: "status" }, card);
  el("div", { class: "fb-title", text: ok ? pick(CHEERS) : pick(CALM) }, fb);
  if (st.g === "close") el("p", { html: `Check the spelling: <b>${answerText(item)}</b>` }, fb);
  if (!ok) el("p", { html: `The answer is <b>${answerText(item)}</b>.` }, fb);
  if (item.why) el("p", { text: item.why }, fb);
  if (item.type === "vocab" && !ok) el("p", { text: `${item.word}: ${item.def}` }, fb);
  if (!ok && !session.retried.has(item.id)) el("p", { class: "muted", text: "We'll come back to this one at the end." }, fb);
  const next = el("button", { class: "btn primary", text: "Next →", onclick: nextQuestion }, fb);
  setTimeout(() => next.focus({ preventScroll: true }), 0);
}

/* ---------------- study guide (short answer) ---------------- */
function studyBody(card, item) {
  el("h2", { class: "prompt", text: item.q }, card);
  const ta = el("textarea", { rows: 4, placeholder: "Write your answer in your own words…", "aria-label": "Your answer" }, card);
  const st = session.state;
  if (st) ta.value = st.value;
  const btns = el("div", { class: "btns" }, card);
  const out = el("div", {}, card);
  const check = el("button", { class: "btn primary", text: "Check my answer" }, btns);
  const peek = el("button", { class: "btn", text: "Show me an answer" }, btns);
  const show = () => {
    session.state = { value: ta.value, g: "study" };
    ta.readOnly = true; btns.hidden = true;
    const found = ideasFound(item, ta.value);
    const n = found.filter(Boolean).length;
    const fb = el("div", { class: "feedback study" }, out);
    el("div", { class: "fb-title", text:
      !ta.value.trim() ? "Here's an answer to learn from:" :
      n === item.ideas.length ? "You got all the big ideas! 🌟" :
      n ? `Nice! You got ${n} of ${item.ideas.length} big ideas.` : "Good try! Let's compare with the big ideas." }, fb);
    const ul = el("ul", { class: "ideas" }, fb);
    item.ideas.forEach((idea, i) => el("li", { class: found[i] ? "hit" : "", text: (found[i] ? "✓ " : "○ ") + idea.label }, ul));
    el("div", { class: "model-label", text: "A great answer:" }, fb);
    el("p", { class: "model", text: item.answer }, fb);
    const b2 = el("div", { class: "btns" }, fb);
    el("button", { class: "btn primary", text: "⭐ I've got it", onclick: () => {
      if (!session.retried.has(item.id)) { session.firstTry++; session.earned++; addStar(); }
      mastered.add(item.id); saveAll(); session.state.g = "right"; session.streak++; nextQuestion();
    } }, b2);
    el("button", { class: "btn", text: "🔁 Practice again later", onclick: () => { session.state.g = "wrong"; session.streak = 0; nextQuestion(); } }, b2);
  };
  check.addEventListener("click", show);
  peek.addEventListener("click", show);
  if (st) show(); else setTimeout(() => ta.focus({ preventScroll: true }), 0);
}

/* ---------------- test ---------------- */
function newTestIds() {
  const take = (list, n) => shuffle(list.map(x => x.id)).slice(0, n);
  return [...take(MC, TEST_SIZE.mc), ...take(VOCAB, TEST_SIZE.vocab), ...take(FACTS, TEST_SIZE.fact)];
}
function renderTest() {
  if (!test) return renderTestStart();
  if (test.done) return renderTestResults();
  const item = ITEMS[test.ids[test.i]];
  const n = test.ids.length;
  const answered = test.ids.filter(id => grade(ITEMS[id], test.answers[id]) !== "blank").length;

  const top = el("div", { class: "session-top" }, view);
  el("div", { class: "session-name", text: `Question ${test.i + 1} of ${n}` }, top);
  el("div", { class: "muted small", text: `${answered} answered` }, top);
  river(view, answered, n);

  const dots = el("div", { class: "dots", "aria-label": "Jump to a question" }, view);
  test.ids.forEach((id, i) => {
    const has = grade(ITEMS[id], test.answers[id]) !== "blank";
    el("button", { class: "dot" + (has ? " has" : "") + (i === test.i ? " here" : ""), text: i + 1, "aria-label": `Question ${i + 1}`, onclick: () => goTest(i) }, dots);
  });

  const card = el("div", { class: "card qcard" }, view);
  questionBody(card, item, {
    mode: "test",
    value: test.answers[item.id],
    onAnswer: v => {
      test.answers[item.id] = v; saveAll();
      if (item.type === "mc") { view.innerHTML = ""; renderTest(); }
      else updateDots();
    },
    onEnter: () => test.i < n - 1 && goTest(test.i + 1),
  });
  const nav = el("div", { class: "btns spread" }, card);
  const back = el("button", { class: "btn", text: "← Back", onclick: () => goTest(test.i - 1) }, nav);
  back.disabled = test.i === 0;
  if (test.i < n - 1) el("button", { class: "btn primary", text: "Next →", onclick: () => goTest(test.i + 1) }, nav);
  else el("button", { class: "btn primary", text: "I'm finished ✓", onclick: finishTest }, nav);
}
function updateDots() {
  test.ids.forEach((id, i) => view.querySelectorAll(".dot")[i]?.classList.toggle("has", grade(ITEMS[id], test.answers[id]) !== "blank"));
}
function goTest(i) { test.i = i; saveAll(); view.innerHTML = ""; renderTest(); window.scrollTo({ top: 0 }); }

function renderTestStart() {
  const card = el("div", { class: "card end" }, view);
  el("div", { class: "big-emoji", text: "📝" }, card);
  el("h2", { text: "Practice Test" }, card);
  el("p", { text: `20 questions: multiple choice, vocabulary and fill in the blank. It's open book, so you can use the 📖 tips to look things up. Your answers get checked when you tap “I'm finished.”` }, card);
  const best = history.length ? Math.max(...history.map(h => h.s)) : null;
  if (best != null) el("p", { class: "muted", text: `Your best so far: ${best} of 20 ⭐` }, card);
  el("p", { class: "muted", text: "Tip: the Study Guide questions are in Practice. Try those too!" }, card);
  const btns = el("div", { class: "btns center" }, card);
  el("button", { class: "btn primary big", text: "Start the test", onclick: () => {
    test = { ids: newTestIds(), answers: {}, i: 0, done: false }; saveAll(); render();
  } }, btns);
}

function finishTest() {
  const blank = test.ids.filter(id => grade(ITEMS[id], test.answers[id]) === "blank").length;
  if (blank && !confirm(`You have ${blank} blank. That's okay! Finish now?`)) return;
  test.done = true;
  const score = test.ids.filter(id => isRight(grade(ITEMS[id], test.answers[id]))).length;
  test.score = score;
  test.prevBest = history.length ? Math.max(...history.map(h => h.s)) : null;
  test.prev = history.length ? history[history.length - 1].s : null;
  history.push({ d: new Date().toISOString().slice(0, 10), s: score });
  history = history.slice(-30);
  addStar(score);
  saveAll(); render(); window.scrollTo(0, 0);
}

function renderTestResults() {
  const n = test.ids.length, score = test.score;
  const card = el("div", { class: "card end" }, view);
  el("div", { class: "res-stars", text: "⭐".repeat(Math.max(1, Math.ceil((score / n) * 5))) }, card);
  el("h2", { text: `You got ${score} of ${n}!` }, card);
  el("p", { class: "res-msg", text: encouragement(score / n) }, card);
  let note = "";
  if (test.prev != null && score > test.prev) note = `That's ${score - test.prev} more than last time! 📈 `;
  if (test.prevBest != null && score > test.prevBest) note += "Your best yet! 🏆";
  if (!note && test.prevBest != null) note = `Your best so far: ${Math.max(score, test.prevBest)} of ${n}.`;
  if (note) el("p", { class: "muted", text: note }, card);
  el("p", { class: "muted", text: `You earned ${score} ⭐ for the right answers.` }, card);

  const misses = test.ids.filter(id => !isRight(grade(ITEMS[id], test.answers[id])));
  const btns = el("div", { class: "btns center" }, card);
  if (misses.length) el("button", { class: "btn primary", text: `Practice the ${misses.length} to review`, onclick: () => startSession("Test review", shuffle(misses)) }, btns);
  el("button", { class: "btn", text: "New test", onclick: () => { test = null; saveAll(); render(); } }, btns);

  const rev = el("div", { class: "card review" }, view);
  el("h2", { text: "Look over your test" }, rev);
  test.ids.forEach((id, i) => {
    const item = ITEMS[id], v = test.answers[id], g = grade(item, v);
    const row = el("div", { class: "rev-row " + (isRight(g) ? "good" : "calm") }, rev);
    const q = item.type === "mc" ? item.q : item.type === "vocab" ? `Which word means: ${item.def}` : `${item.before} ____ ${item.after}`;
    el("div", { class: "rev-q", text: `${i + 1}. ${q}` }, row);
    const yours = item.type === "mc" ? (v == null ? "" : item.opts[v]) : (v || "");
    el("div", { class: "rev-a", text: isRight(g)
      ? `✓ ${yours}${g === "close" ? ` (spelling: ${answerText(item)})` : ""}`
      : `${yours ? `You wrote: ${yours} · ` : ""}Answer: ${answerText(item)}` }, row);
  });
}

/* ---------------- study sheet ---------------- */
function renderSheet() {
  const top = el("div", { class: "sheet-top" }, view);
  el("p", { class: "lead", text: "Every answer in one place. Read it over, or print it out." }, top);
  el("button", { class: "btn primary", text: "🖨️ Print", onclick: () => window.print() }, top);

  const sg = el("section", { class: "card sheet" }, view);
  el("h2", { text: "Study Guide answers" }, sg);
  STUDY.forEach(s => {
    const b = el("div", { class: "sheet-q" }, sg);
    el("div", { class: "sheet-num", text: s.num }, b);
    el("p", { class: "sheet-ask", text: s.q }, b);
    el("p", { text: s.answer }, b);
  });

  const vc = el("section", { class: "card sheet" }, view);
  el("h2", { text: "Vocabulary" }, vc);
  const dl = el("dl", { class: "vocab" }, vc);
  [...VOCAB].sort((a, b) => a.word.localeCompare(b.word)).forEach(v => { el("dt", { text: v.word }, dl); el("dd", { text: v.def }, dl); });

  const fc = el("section", { class: "card sheet" }, view);
  el("h2", { text: "Key facts" }, fc);
  const ul = el("ul", { class: "facts" }, fc);
  FACTS.forEach(f => { const li = el("li", {}, ul); li.append(f.before + " "); el("b", { text: f.a }, li); li.append(" " + f.after); });

  const tf = el("section", { class: "card sheet" }, view);
  el("h2", { text: "Multiple choice answers" }, tf);
  const ol = el("ol", { class: "facts" }, tf);
  MC.forEach(m => { const li = el("li", {}, ol); li.append(m.q + " "); el("b", { text: m.opts[m.a] }, li); });
}

render();
