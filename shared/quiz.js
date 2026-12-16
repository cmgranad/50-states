// Shared quiz engine for the study games. Each game page defines `window.GAME` (see indigenous/data.js) and loads this file.
//
// Item types:
//   mc    { q, opts, a, why?, look? }
//   fill  { prompt, ask? } or { before, after }, plus { a, alts?, bank?, why?, look? }
//   num   { q, ans: { q, r }, why?, steps?, nudge?(nums) }        math answers like "42 R 7"
//   study { num, q, answer, ideas: [{ label, keys }], look? }    short answer, self-checked
// Decks have either fixed `items` (tracked as "learned") or a `gen(n)` that makes fresh items each round.
(() => {
  const G = window.GAME;

  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(G.key + ":" + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(G.key + ":" + k, JSON.stringify(v)); } catch {} },
  };
  let tab = store.get("tab", G.firstTab || "practice");
  let mastered = new Set(store.get("mastered", []));
  let stars = store.get("stars", 0);
  let solved = store.get("solved", 0);     // generated problems answered right
  let history = store.get("history", []);
  let test = store.get("test", null);      // { items, answers: {index: value}, i, done, score, prev, prevBest }
  let session = null;
  if (test && !test.items) test = null; // older saved format
  const saveAll = () => {
    store.set("mastered", [...mastered]); store.set("stars", stars); store.set("solved", solved);
    store.set("history", history); store.set("test", test);
  };

  const CHEERS = ["Nice!", "You got it!", "Yes! ⭐", "Great job!", "Awesome!", "Way to go!", "Nailed it!", "Smart thinking!"];
  const CALM = ["Not quite — that's okay!", "Good try!", "Almost! Let's look at it together.", "That's a tricky one!"];
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const norm = s => (s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const canon = s => norm(s).replace(/s$/, "");
  const fmt = n => n.toLocaleString("en-US");

  function lev(a, b) {
    const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) dp[0][j] = j;
    for (let i = 1; i <= a.length; i++)
      for (let j = 1; j <= b.length; j++)
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return dp[a.length][b.length];
  }

  const el = (tag, attrs = {}, parent) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "text") e.textContent = v;
      else if (k === "html") e.innerHTML = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    }
    if (parent) parent.appendChild(e);
    return e;
  };
  const $ = s => document.querySelector(s);
  const view = $("#view");

  const staticItems = () => G.decks.flatMap(d => d.items || []);
  const testable = it => it.type !== "study";

  /* ---------------- answers ---------------- */
  const numText = a => fmt(a.q) + (a.r ? ` R ${a.r}` : "");
  const answerText = it => it.type === "mc" ? it.opts[it.a] : it.type === "num" ? (it.answerText || numText(it.ans)) : it.type === "study" ? it.answer : it.a;
  const promptText = it => it.q || (it.prompt ? `${it.ask ? it.ask + " " : ""}${it.prompt}` : `${it.before} ____ ${it.after}`);
  const numsIn = v => ((v || "").match(/\d[\d,]*/g) || []).map(s => +s.replace(/,/g, ""));

  // "right" | "close" (right, check spelling) | "partial" (math: quotient right, remainder off) | "wrong" | "blank"
  function grade(it, value) {
    if (it.type === "mc") return value == null ? "blank" : value === it.a ? "right" : "wrong";
    if (it.type === "num") {
      const n = numsIn(value);
      if (!n.length) return "blank";
      if (n[0] === it.ans.q && (n[1] || 0) === (it.ans.r || 0) && n.length <= 2) return "right";
      if (n[0] === it.ans.q && it.ans.r) return "partial";
      return "wrong";
    }
    const v = canon(value);
    if (!v) return "blank";
    const ok = [it.a, ...(it.alts || [])].map(canon);
    if (ok.includes(v)) return "right";
    if (it.a.length > 4 && ok.some(o => lev(v, o) <= 2)) return "close";
    return "wrong";
  }
  const isRight = g => g === "right" || g === "close";

  const ideasFound = (it, text) => {
    const t = " " + (text || "").toLowerCase() + " ";
    return it.ideas.map(idea => idea.keys.some(k => t.includes(k)));
  };

  function encouragement(pct) {
    if (pct === 1) return "Perfect! You're an expert! 🌟";
    if (pct >= 0.9) return "Wow — almost every single one! 🎉";
    if (pct >= 0.75) return "Great job! You really know this.";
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

  /* ---------------- treasure moments ---------------- */
  // A chest pops open to celebrate milestones: every quarter of a test, finishing it, and streaks in practice.
  const LOOT = [
    { icon: "💚", title: "You found a green gem!", msg: "Great start, adventurer! Keep exploring." },
    { icon: "💎", title: "You found a blue gem!", msg: "Halfway through the quest!" },
    { icon: "❤️", title: "You found an extra heart!", msg: "Almost there. You've got this!" },
  ];
  let soundOn = store.get("sound", true);
  function chime(big) {
    if (!soundOn) return;
    try {
      const ac = chime.ac || (chime.ac = new (window.AudioContext || window.webkitAudioContext)());
      const notes = big ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [587.33, 739.99, 880, 1174.66];
      notes.forEach((f, i) => {
        const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + 0.05 + i * 0.12;
        const last = i === notes.length - 1;
        o.type = "square"; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.05, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + (last ? 0.7 : 0.2));
        o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.8);
      });
    } catch {}
  }
  function treasure(loot, big) {
    document.querySelector(".treasure")?.remove();
    const ov = el("div", { class: "treasure" + (big ? " big" : ""), role: "dialog", "aria-label": loot.title }, document.body);
    const box = el("div", { class: "treasure-box" }, ov);
    const chest = el("div", { class: "chest", "aria-hidden": "true" }, box);
    el("div", { class: "rays" }, chest);
    el("div", { class: "base" }, chest);
    el("div", { class: "lid" }, chest);
    el("div", { class: "loot", text: loot.icon }, chest);
    for (let i = 0; i < 6; i++) el("span", { class: "spark s" + i, text: "✦" }, chest);
    el("h3", { text: loot.title }, box);
    el("p", { text: loot.msg }, box);
    const row = el("div", { class: "btns center" }, box);
    const go = el("button", { class: "btn primary", text: "Continue →", onclick: close }, row);
    const snd = el("button", { class: "btn ghost", text: soundOn ? "🔊" : "🔇", "aria-label": "Sound on or off", onclick: () => {
      soundOn = !soundOn; store.set("sound", soundOn); snd.textContent = soundOn ? "🔊" : "🔇"; if (soundOn) chime(false);
    } }, row);
    ov.addEventListener("click", e => { if (e.target === ov) close(); });
    const keys = e => { if (["Enter", "Escape", " "].includes(e.key) && e.target !== snd) { e.preventDefault(); e.stopPropagation(); close(); } };
    document.addEventListener("keydown", keys, true);
    function close() { document.removeEventListener("keydown", keys, true); ov.remove(); }
    go.focus({ preventScroll: true });
    chime(big);
  }
  // Test milestones: a quarter, half and three quarters of the questions answered.
  function checkLoot() {
    if (!test || test.done) return;
    const n = test.items.length, answered = test.items.filter((_, i) => filled(i)).length;
    test.loot = test.loot || [];
    const earned = [1, 2, 3].map(k => Math.max(1, Math.round((n * k) / 4)) - 1).map((need, k) => answered > need ? k : -1).filter(k => k >= 0 && !test.loot.includes(k));
    if (!earned.length) return;
    test.loot.push(...earned); saveAll();
    treasure(LOOT[earned[earned.length - 1]]);
  }

  /* ---------------- shell ---------------- */
  function countdown() {
    const c = $("#countdown");
    if (!c || !G.quizDate) return;
    const [y, m, d] = G.quizDate.split("-").map(Number);
    const quiz = new Date(y, m - 1, d), now = new Date();
    now.setHours(0, 0, 0, 0);
    const days = Math.round((quiz - now) / 864e5);
    const when = quiz.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
    c.textContent = days > 1 ? ` · Quiz ${when} — ${days} days to practice!` : days === 1 ? " · Quiz is tomorrow! You've got this." : days === 0 ? " · Quiz day! Good luck! 🍀" : "";
  }

  function render() {
    document.querySelectorAll("[data-tab]").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === tab));
    $("#stars").textContent = "⭐ " + stars;
    view.innerHTML = "";
    if (tab === "practice") session ? renderSession() : renderDecks();
    else if (tab === "test") renderTest();
    else if (G.tabs && G.tabs[tab]) G.tabs[tab](view, { el, treasure, addStar });
    else renderSheet();
  }
  document.querySelectorAll("[data-tab]").forEach(b => b.addEventListener("click", () => {
    tab = b.dataset.tab; store.set("tab", tab); render(); window.scrollTo(0, 0);
  }));

  /* ---------------- practice: decks ---------------- */
  function renderDecks() {
    el("p", { class: "lead", text: G.lead || "Pick a deck to practice. Missed ones come back around so you can try again." }, view);
    const grid = el("div", { class: "decks" }, view);
    const mix = el("button", { class: "deck mix", onclick: () => startSession("Quick Mix", quickMix()) }, grid);
    el("div", { class: "deck-icon", text: "🎲" }, mix);
    el("h2", { text: "Quick Mix" }, mix);
    el("p", { text: "10 questions from every deck, tricky ones first. Great for a quick warm-up." }, mix);
    for (const d of G.decks) {
      const b = el("button", { class: "deck", onclick: () => startSession(d.name, d.items ? shuffle(d.items) : d.gen(d.round || 10)) }, grid);
      el("div", { class: "deck-icon", text: d.icon }, b);
      el("h2", { text: d.name }, b);
      el("p", { text: d.desc }, b);
      if (d.items) {
        const done = d.items.filter(it => mastered.has(it.id)).length;
        const bar = el("div", { class: "mini-bar" }, b);
        el("span", { style: `width:${(done / d.items.length) * 100}%` }, bar);
        el("div", { class: "deck-count", text: done === d.items.length ? `All ${done} learned! 🌟` : `${done} of ${d.items.length} learned` }, b);
      } else {
        el("div", { class: "deck-count", text: "New problems every round ✨" }, b);
      }
    }
    if (solved) el("p", { class: "muted small center-text", text: `You've solved ${solved} practice problems so far!` }, view);
  }
  function quickMix() {
    const fixed = shuffle(staticItems()).sort((a, b) => mastered.has(a.id) - mastered.has(b.id));
    const fresh = G.decks.filter(d => d.gen).flatMap(d => d.gen(3));
    return shuffle([...shuffle(fresh).slice(0, fixed.length ? 6 : 10), ...fixed].slice(0, 10));
  }

  function startSession(name, items) {
    session = { name, start: items, queue: [...items], total: items.length, done: 0, firstTry: 0, retried: new Set(), streak: 0, earned: 0, state: null };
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
    const it = s.queue[0];
    const card = el("div", { class: "card qcard" }, view);
    questionBody(card, it, { mode: "practice", state: s.state, onAnswer: v => practiceAnswer(it, v) });
  }

  function river(parent, done, total) {
    const pct = total ? done / total : 0;
    const r = el("div", { class: "river", "aria-label": `${done} of ${total} done` }, parent);
    el("span", { class: "water", style: `width:${pct * 100}%` }, r);
    el("span", { class: "traveler" + (G.flipTraveler === false ? "" : " flip"), text: G.traveler || "🛶", style: `left:calc(${pct * 100}% - ${pct * 28}px)` }, r);
    el("span", { class: "goal", text: G.goal || "🏕️" }, r);
  }

  function practiceAnswer(it, value) {
    const s = session;
    const g = grade(it, value);
    if (g === "blank") return;
    const first = !s.retried.has(it);
    s.state = { value, g };
    if (isRight(g)) {
      s.streak++;
      if (first) { s.firstTry++; s.earned++; addStar(); }
      if (it.id) mastered.add(it.id); else solved++;
      saveAll();
      if (s.streak === 5) setTimeout(() => treasure({ icon: "🪙", title: "5 in a row! You found a gold coin!", msg: "You're on a roll, adventurer!" }), 450);
      if (s.streak === 10) setTimeout(() => treasure({ icon: "👑", title: "10 in a row! You found a crown!", msg: "Legendary! Keep that streak going!" }, true), 450);
    } else s.streak = 0;
    view.innerHTML = ""; renderSession();
  }

  function nextQuestion() {
    const s = session;
    const it = s.queue.shift();
    if (s.state && !isRight(s.state.g) && !s.retried.has(it)) { s.retried.add(it); s.queue.push(it); }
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
    const deck = G.decks.find(d => d.name === s.name);
    el("button", { class: "btn primary", text: "Play again", onclick: () => startSession(s.name, deck?.gen ? deck.gen(deck.round || 10) : s.name === "Quick Mix" ? quickMix() : shuffle(s.start)) }, btns);
    el("button", { class: "btn", text: "Back to decks", onclick: () => { session = null; render(); } }, btns);
  }

  /* ---------------- question card ---------------- */
  function questionBody(card, it, o) {
    el("div", { class: "qkind", text: it.kind || { mc: "Multiple choice", fill: "Fill in the blank", num: "Solve", study: it.num }[it.type] }, card);
    const practice = o.mode === "practice";
    const st = o.state;
    const locked = !practice && test?.done;

    if (it.type === "mc") {
      if (it.ask) el("p", { class: "ask", text: it.ask }, card);
      el("h2", { class: "prompt", text: it.q }, card);
      const list = el("div", { class: "opts" + (it.opts.length === 2 ? " two" : "") }, card);
      it.opts.forEach((txt, i) => {
        const b = el("button", { class: "opt", onclick: () => o.onAnswer(i) }, list);
        el("span", { class: "letter", text: "ABCD"[i] }, b);
        el("span", { text: txt }, b);
        if (practice && st) {
          b.disabled = true;
          if (i === it.a) b.classList.add("right");
          else if (i === st.value) b.classList.add("try");
        } else if (!practice && o.value === i) b.classList.add("chosen");
        if (locked) b.disabled = true;
      });
    } else if (it.type === "fill" || it.type === "num") {
      if (it.type === "num") {
        el("h2", { class: "prompt" + (it.q.length < 24 ? " big-math" : ""), text: it.q }, card);
        if (it.sub) el("p", { class: "ask", text: it.sub }, card);
      } else if (it.prompt) {
        if (it.ask) el("p", { class: "ask", text: it.ask }, card);
        el("h2", { class: "prompt", text: it.prompt }, card);
      } else {
        const h = el("h2", { class: "prompt" }, card);
        h.append(it.before + " ");
        el("span", { class: "blank", text: "______" }, h);
        h.append(" " + it.after);
      }
      const row = el("form", { class: "fill-row" }, card);
      const inp = el("input", { type: "text", autocomplete: "off", spellcheck: "false", autocapitalize: "off", "aria-label": "Your answer",
        placeholder: it.type === "num" ? (it.ans.r != null || it.remainderOk ? "e.g. 42 R 7" : "Type the number") : "Type your answer…",
        inputmode: it.type === "num" && !it.remainderOk ? "numeric" : "text" }, row);
      inp.value = practice ? (st?.value || "") : (o.value || "");
      if (it.type === "num" && it.remainderOk) {
        el("button", { class: "btn r-btn", type: "button", text: "R", title: "Add a remainder", onclick: () => {
          if (inp.readOnly) return;
          inp.value = inp.value.trim() + " R "; inp.focus(); inp.dispatchEvent(new Event("input"));
        } }, row);
      }
      if (practice) {
        const go = el("button", { class: "btn primary", type: "submit", text: "Check" }, row);
        if (st) { inp.readOnly = true; go.hidden = true; row.querySelector(".r-btn")?.remove(); row.classList.add(isRight(st.g) ? "right" : "try"); }
        row.addEventListener("submit", e => { e.preventDefault(); if (!st) o.onAnswer(inp.value); });
      } else {
        inp.readOnly = !!locked;
        inp.addEventListener("input", () => o.onAnswer(inp.value));
        row.addEventListener("submit", e => { e.preventDefault(); o.onEnter?.(); });
      }
      if (it.type === "num" && it.remainderOk) el("p", { class: "hint-line", text: "Grab some paper for your work. If there's a remainder, tap R and type it." }, card);
      else if (it.type === "num") el("p", { class: "hint-line", text: "Grab some paper for your work!" }, card);
      if (it.bank && G.banks?.[it.bank]) {
        const wrap = el("div", { class: "bank-wrap" }, card);
        el("div", { class: "bank-label", text: "Word bank — tap a word to use it" }, wrap);
        const bank = el("div", { class: "bank" }, wrap);
        for (const w of G.banks[it.bank]) el("button", { class: "chip", type: "button", text: w, onclick: () => {
          if (inp.readOnly) return;
          inp.value = w; inp.dispatchEvent(new Event("input")); inp.focus();
        } }, bank);
      }
      if (!st) setTimeout(() => inp.focus({ preventScroll: true }), 0);
    } else {
      studyBody(card, it);
      return lookUp(card, it);
    }
    lookUp(card, it);
    if (practice && st) feedback(card, it, st);
  }

  function lookUp(card, it) {
    const tip = it.look ? `Check ${it.look}.` : it.hint;
    if (!tip) return;
    const d = el("details", { class: "look" }, card);
    el("summary", { text: it.look ? "📖 Where can I look this up?" : "💡 Need a hint?" }, d);
    el("p", { text: tip }, d);
  }

  function feedback(card, it, st) {
    const ok = isRight(st.g);
    const fb = el("div", { class: "feedback " + (ok ? "good" : "calm"), role: "status" }, card);
    const custom = !ok && it.nudge?.(numsIn(st.value));
    el("div", { class: "fb-title", text: ok ? pick(CHEERS) : st.g === "partial" ? "So close! The first part is right." : pick(CALM) }, fb);
    if (st.g === "close") el("p", { html: `Check the spelling: <b>${answerText(it)}</b>` }, fb);
    if (st.g === "partial") el("p", { text: "Check the remainder (the amount left over)." }, fb);
    if (custom) el("p", { text: custom }, fb);
    if (!ok) el("p", { html: `The answer is <b>${answerText(it)}</b>.` }, fb);
    if (it.why) el("p", { text: it.why }, fb);
    if (it.steps) {
      const d = el("details", { class: "steps", ...(ok ? {} : { open: "" }) }, fb);
      el("summary", { text: "See the steps" }, d);
      const ol = el("ol", {}, d);
      it.steps.forEach(s => el("li", { text: s }, ol));
    }
    if (!ok && !session.retried.has(it)) el("p", { class: "muted", text: it.gen ? "We'll try one like it again at the end." : "We'll come back to this one at the end." }, fb);
    const next = el("button", { class: "btn primary", text: "Next →", onclick: nextQuestion }, fb);
    setTimeout(() => next.focus({ preventScroll: true }), 0);
  }

  /* ---------------- short answer ---------------- */
  function studyBody(card, it) {
    el("h2", { class: "prompt", text: it.q }, card);
    const ta = el("textarea", { rows: 4, placeholder: it.placeholder || "Write your answer in your own words…", "aria-label": "Your answer" }, card);
    const st = session.state;
    if (st) ta.value = st.value;
    const btns = el("div", { class: "btns" }, card);
    const out = el("div", {}, card);
    el("button", { class: "btn primary", text: "Check my answer", onclick: () => show() }, btns);
    el("button", { class: "btn", text: "Show me an answer", onclick: () => show() }, btns);
    function show() {
      session.state = { value: ta.value, g: "study" };
      ta.readOnly = true; btns.hidden = true;
      const found = ideasFound(it, ta.value);
      const n = found.filter(Boolean).length;
      const fb = el("div", { class: "feedback study" }, out);
      el("div", { class: "fb-title", text:
        !ta.value.trim() ? "Here's an answer to learn from:" :
        n === it.ideas.length ? "You got all the big ideas! 🌟" :
        n ? `Nice! You got ${n} of ${it.ideas.length} big ideas.` : "Good try! Let's compare with the big ideas." }, fb);
      const ul = el("ul", { class: "ideas" }, fb);
      it.ideas.forEach((idea, i) => el("li", { class: found[i] ? "hit" : "", text: (found[i] ? "✓ " : "○ ") + idea.label }, ul));
      el("div", { class: "model-label", text: it.modelLabel || "A great answer:" }, fb);
      el("p", { class: "model", text: it.answer }, fb);
      const b2 = el("div", { class: "btns" }, fb);
      el("button", { class: "btn primary", text: "⭐ I've got it", onclick: () => {
        if (!session.retried.has(it)) { session.firstTry++; session.earned++; addStar(); }
        mastered.add(it.id); saveAll(); session.state.g = "right"; session.streak++; nextQuestion();
      } }, b2);
      el("button", { class: "btn", text: "🔁 Practice again later", onclick: () => { session.state.g = "wrong"; session.streak = 0; nextQuestion(); } }, b2);
    }
    if (st) show(); else setTimeout(() => ta.focus({ preventScroll: true }), 0);
  }

  /* ---------------- test ---------------- */
  function buildTest() {
    const items = [];
    for (const [deckId, n] of Object.entries(G.test.counts)) {
      const d = G.decks.find(x => x.id === deckId);
      items.push(...(d.items ? shuffle(d.items.filter(testable)).slice(0, n) : d.gen(n)));
    }
    return G.test.shuffle ? shuffle(items) : items;
  }
  const testAnswer = i => test.answers[i];
  const filled = i => grade(test.items[i], testAnswer(i)) !== "blank";

  function renderTest() {
    if (!test) return renderTestStart();
    if (test.done) return renderTestResults();
    const n = test.items.length, it = test.items[test.i];
    const answered = test.items.filter((_, i) => filled(i)).length;
    const top = el("div", { class: "session-top" }, view);
    el("div", { class: "session-name", text: `Question ${test.i + 1} of ${n}` }, top);
    el("div", { class: "muted small", text: `${(test.loot || []).map(k => LOOT[k].icon).join(" ")}${test.loot?.length ? "  ·  " : ""}${answered} answered` }, top);
    river(view, answered, n);
    const dots = el("div", { class: "dots", "aria-label": "Jump to a question" }, view);
    test.items.forEach((_, i) => el("button", { class: "dot" + (filled(i) ? " has" : "") + (i === test.i ? " here" : ""), text: i + 1, "aria-label": `Question ${i + 1}`, onclick: () => goTest(i) }, dots));

    const card = el("div", { class: "card qcard" }, view);
    questionBody(card, it, {
      mode: "test", value: testAnswer(test.i),
      onAnswer: v => {
        test.answers[test.i] = v; saveAll();
        if (it.type === "mc") { view.innerHTML = ""; renderTest(); }
        else view.querySelectorAll(".dot").forEach((d, i) => d.classList.toggle("has", filled(i)));
      },
      onEnter: () => test.i < n - 1 && goTest(test.i + 1),
    });
    const nav = el("div", { class: "btns spread" }, card);
    const back = el("button", { class: "btn", text: "← Back", onclick: () => goTest(test.i - 1) }, nav);
    back.disabled = test.i === 0;
    if (test.i < n - 1) el("button", { class: "btn primary", text: "Next →", onclick: () => goTest(test.i + 1) }, nav);
    else el("button", { class: "btn primary", text: "I'm finished ✓", onclick: finishTest }, nav);
  }
  function goTest(i) { test.i = i; saveAll(); view.innerHTML = ""; checkLoot(); renderTest(); window.scrollTo({ top: 0 }); }

  function renderTestStart() {
    const n = Object.values(G.test.counts).reduce((a, b) => a + b, 0);
    const card = el("div", { class: "card end" }, view);
    el("div", { class: "big-emoji", text: "📝" }, card);
    el("h2", { text: "Practice Test" }, card);
    el("p", { text: `${n} questions. ${G.test.intro || ""} Your answers get checked when you tap “I'm finished.”` }, card);
    const best = history.length ? Math.max(...history.map(h => h.s)) : null;
    if (best != null) el("p", { class: "muted", text: `Your best so far: ${best} of ${n} ⭐` }, card);
    if (G.test.tip) el("p", { class: "muted", text: G.test.tip }, card);
    const btns = el("div", { class: "btns center" }, card);
    el("button", { class: "btn primary big", text: "Start the test", onclick: () => {
      test = { items: buildTest(), answers: {}, i: 0, done: false }; saveAll(); render();
    } }, btns);
  }

  function finishTest() {
    const blank = test.items.filter((_, i) => !filled(i)).length;
    if (blank && !confirm(`You have ${blank} blank. That's okay! Finish now?`)) return;
    const score = test.items.filter((it, i) => isRight(grade(it, testAnswer(i)))).length;
    Object.assign(test, { done: true, score,
      prevBest: history.length ? Math.max(...history.map(h => h.s)) : null,
      prev: history.length ? history[history.length - 1].s : null });
    history.push({ d: new Date().toISOString().slice(0, 10), s: score, n: test.items.length });
    history = history.slice(-30);
    addStar(score);
    saveAll(); render(); window.scrollTo(0, 0);
    treasure({ icon: "🏆", title: "Quest complete!", msg: `You finished all ${test.items.length} questions. Let's open the treasure and see how you did!` }, true);
  }

  function renderTestResults() {
    const n = test.items.length, score = test.score;
    const card = el("div", { class: "card end" }, view);
    el("div", { class: "res-stars", text: "⭐".repeat(Math.max(1, Math.ceil((score / n) * 5))) }, card);
    el("h2", { text: score ? `You got ${score} of ${n}!` : "Let's practice these together!" }, card);
    el("p", { class: "res-msg", text: encouragement(score / n) }, card);
    let note = "";
    if (test.prev != null && score > test.prev) note = `That's ${score - test.prev} more than last time! 📈 `;
    if (test.prevBest != null && score > test.prevBest) note += "Your best yet! 🏆";
    if (!note && test.prevBest != null) note = `Your best so far: ${Math.max(score, test.prevBest)} of ${n}.`;
    if (note) el("p", { class: "muted", text: note }, card);
    el("p", { class: "muted", text: `You earned ${score} ⭐ for the right answers.` }, card);
    el("p", { class: "loot-row", text: "Treasure found: " + [...(test.loot || []).map(k => LOOT[k].icon), "🏆"].join(" ") }, card);
    const misses = test.items.filter((it, i) => !isRight(grade(it, testAnswer(i))));
    const btns = el("div", { class: "btns center" }, card);
    if (misses.length) el("button", { class: "btn primary", text: `Practice the ${misses.length} to review`, onclick: () => startSession("Test review", shuffle(misses)) }, btns);
    el("button", { class: "btn", text: "New test", onclick: () => { test = null; saveAll(); render(); } }, btns);

    const rev = el("div", { class: "card review" }, view);
    el("h2", { text: "Look over your test" }, rev);
    test.items.forEach((it, i) => {
      const v = testAnswer(i), g = grade(it, v);
      const row = el("div", { class: "rev-row " + (isRight(g) ? "good" : "calm") }, rev);
      el("div", { class: "rev-q", text: `${i + 1}. ${promptText(it)}` }, row);
      const yours = it.type === "mc" ? (v == null ? "" : it.opts[v]) : (v || "");
      el("div", { class: "rev-a", text: isRight(g)
        ? `✓ ${yours}${g === "close" ? ` (spelling: ${answerText(it)})` : ""}`
        : `${yours ? `You wrote: ${yours} · ` : ""}Answer: ${answerText(it)}` }, row);
    });
  }

  /* ---------------- study sheet ---------------- */
  function renderSheet() {
    const top = el("div", { class: "sheet-top" }, view);
    el("p", { class: "lead", text: G.sheetLead || "Everything to study, in one place. Read it over, or print it out." }, top);
    el("button", { class: "btn primary", text: "🖨️ Print", onclick: () => window.print() }, top);
    G.sheet(view, el);
  }

  countdown();
  render();
})();
