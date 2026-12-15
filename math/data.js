// Chapter 6: Divide Whole Numbers (Big Ideas Math, Grade 5). Every deck makes fresh problems each round.
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pickOne = a => a[Math.floor(Math.random() * a.length)];
const fmt = n => n.toLocaleString("en-US");
const mixed = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const times = (n, make) => Array.from({ length: n }, make);

// Long division, one step per digit of the quotient.
function longDiv(n, d) {
  const digits = String(n).split("").map(Number);
  const steps = [];
  let cur = 0, started = false;
  digits.forEach((dg, i) => {
    cur = cur * 10 + dg;
    if (!started && cur < d && i < digits.length - 1) return;
    started = true;
    const qd = Math.floor(cur / d), sub = qd * d;
    const more = i < digits.length - 1 ? ` Bring down the ${digits[i + 1]}.` : "";
    steps.push(`Divide ${fmt(cur)} by ${d}: it goes in ${qd} time${qd === 1 ? "" : "s"}. Multiply ${qd} × ${d} = ${fmt(sub)}. Subtract ${fmt(cur)} − ${fmt(sub)} = ${fmt(cur - sub)}.${more}`);
    cur -= sub;
  });
  const q = Math.floor(n / d), r = n % d;
  steps.push(r ? `The remainder is ${r}, so the answer is ${fmt(q)} R ${r}.` : `Nothing is left over, so the answer is ${fmt(q)}.`);
  steps.push(`Check: ${d} × ${fmt(q)}${r ? ` + ${r}` : ""} = ${fmt(n)} ✓`);
  return steps;
}
const divItem = (n, d, extra = {}) => {
  const q = Math.floor(n / d), r = n % d;
  return { type: "num", gen: true, q: `${fmt(n)} ÷ ${d}`, ans: { q, r }, remainderOk: true, steps: longDiv(n, d), ...extra };
};

/* ---------------- generators ---------------- */
const genMult = n => times(n, () => {
  const d = rnd(2, 9), q = rnd(11, 29), total = d * q;
  return { type: "num", gen: true, kind: "Use multiplication", q: `${total} ÷ ${d}`, sub: `Think: ${d} × ? = ${total}`, ans: { q, r: 0 },
    why: `${d} × ${q} = ${total}, so ${total} ÷ ${d} = ${q}.`, hint: `Try multiplying ${d} by numbers until you reach ${total}. Start with ${d} × 10 = ${d * 10}.` };
});

const genOne = n => times(n, () => {
  const d = rnd(3, 9), total = rnd(1000, 9999);
  return divItem(total, d, { kind: "Divide by 1 digit", hint: `Start with the first digits: how many times does ${d} go into ${String(total).slice(0, String(total)[0] >= d ? 1 : 2)}?` });
});

const genTens = n => times(n, () => {
  const D = rnd(2, 9) * 10, q = Math.random() < 0.6 ? rnd(2, 9) * 10 : rnd(2, 9), total = D * q;
  return { type: "num", gen: true, kind: "Divide by tens", q: `${fmt(total)} ÷ ${D}`, ans: { q, r: 0 },
    why: `Cross off a zero from each number: ${fmt(total / 10)} ÷ ${D / 10} = ${q}. Check: ${D} × ${q} = ${fmt(total)} ✓`,
    hint: `Cross off one zero from each number to make it easier: ${fmt(total / 10)} ÷ ${D / 10}.` };
});

const genTwo = n => times(n, () => {
  let d; do d = rnd(12, 98); while (d % 10 === 0);
  const total = Math.random() < 0.4 ? rnd(Math.max(d * 2, 100), 999) : rnd(1000, 9999);
  const round = Math.round(d / 10) * 10;
  const item = divItem(total, d, { kind: "Divide by 2 digits", hint: `Round ${d} to ${round} to help guess each digit. If your guess is too big, try one less.` });
  item.steps.unshift(`Tip: ${d} is close to ${round}. Use ${round} to estimate each digit.`);
  return item;
});

const genEstimate = n => times(n, () => {
  let d, k, C, D;
  if (Math.random() < 0.6) {
    do { d = rnd(3, 9); k = rnd(2, 9); } while (k * d < 10);
    D = d; C = k * d * 100;
  } else {
    do { D = rnd(2, 9) * 10; k = rnd(2, 9); } while (D * k < 100);
    C = D * k * 10;
    do d = D + rnd(-4, 4); while (d === D);
  }
  let total; do total = C + rnd(-Math.round(C * 0.03), Math.round(C * 0.03)); while (total === C || total < 1000);
  const est = C / D;
  const wrong = [est / 10, est * 10, est + (est >= 100 ? 100 : 10)];
  const opts = mixed([est, ...wrong]).map(v => `about ${fmt(v)}`);
  const roundD = d === D ? "" : `Round ${d} to ${D}. `;
  return { type: "mc", gen: true, kind: "Estimate", ask: "Estimate the quotient.", q: `${fmt(total)} ÷ ${d}`, opts, a: opts.indexOf(`about ${fmt(est)}`),
    why: `${roundD}${fmt(total)} is close to ${fmt(C)}, which divides easily by ${D}. ${fmt(C)} ÷ ${D} = ${fmt(est)}, so the answer is about ${fmt(est)}.`,
    hint: `Change ${fmt(total)} to a nearby number that's easy to divide by ${D} (compatible numbers).` };
});

const ROUND_UP = [
  { per: [6, 9], total: [100, 300], text: (p, t) => `Each page of a photo album holds ${p} photos. You put ${t} photos into the album. How many pages do you use?`, things: "photos", holder: "page" },
  { per: [10, 15], total: [100, 250], text: (p, t) => `Each van holds ${p} students. ${t} students are going on a field trip. How many vans are needed?`, things: "students", holder: "van" },
  { per: [6, 12], total: [50, 200], text: (p, t) => `Each box holds ${p} cupcakes. You baked ${t} cupcakes. How many boxes do you need to hold all of them?`, things: "cupcakes", holder: "box" },
];
const DROP = [
  { per: [6, 12], total: [60, 200], text: (p, t) => `You have ${t} beads. Each bracelet uses ${p} beads. How many bracelets can you make?`, made: "bracelet" },
  { per: [3, 8], total: [40, 150], text: (p, t) => `A recipe uses ${p} eggs. You have ${t} eggs. How many times can you make the recipe?`, made: "recipe" },
];
const LEFT = [
  { per: [8, 24], total: [100, 400], text: (p, t) => `A baker has ${t} muffins and puts ${p} in each box. How many muffins are left over?` },
  { per: [5, 9], total: [50, 150], text: (p, t) => `${t} cards are shared equally among ${p} friends. How many cards are left over?` },
];

const genWord = n => times(n, () => {
  const kind = pickOne(["up", "up", "drop", "left", "parts", "share"]);
  const make = (tpl) => {
    let p, t; do { p = rnd(...tpl.per); t = rnd(...tpl.total); } while (t % p === 0);
    return { p, t, q: Math.floor(t / p), r: t % p };
  };
  if (kind === "up") {
    const tpl = pickOne(ROUND_UP), { p, t, q, r } = make(tpl);
    return { type: "num", gen: true, kind: "Word problem", q: tpl.text(p, t), ans: { q: q + 1, r: 0 },
      why: `${t} ÷ ${p} = ${q} R ${r}. Those ${r} extra ${tpl.things} still need a ${tpl.holder}, so you need ${q + 1}.`,
      hint: "Divide, then think: what happens to the leftovers?",
      nudge: nums => nums[0] === q ? `You divided right! But the ${r} leftover ${tpl.things} still need a ${tpl.holder}, so add one more.` : "" };
  }
  if (kind === "drop") {
    const tpl = pickOne(DROP), { p, t, q, r } = make(tpl);
    return { type: "num", gen: true, kind: "Word problem", q: tpl.text(p, t), ans: { q, r: 0 },
      why: `${t} ÷ ${p} = ${q} R ${r}. The ${r} left over aren't enough for another ${tpl.made}, so the answer is ${q}.`,
      hint: "Divide, then think: is the remainder enough for one more?",
      nudge: nums => nums[0] === q + 1 ? `Close! The last ${tpl.made} wouldn't have enough, so it doesn't count.` : "" };
  }
  if (kind === "left") {
    const tpl = pickOne(LEFT), { p, t, q, r } = make(tpl);
    return { type: "num", gen: true, kind: "Word problem", q: tpl.text(p, t), ans: { q: r, r: 0 },
      why: `${t} ÷ ${p} = ${q} R ${r}. The question asks what's left over, so the answer is the remainder: ${r}.`,
      hint: "This one asks about the leftovers. Which part of your answer is that?",
      nudge: nums => nums[0] === q ? `That's how many groups! The question asks how many are left over, which is the remainder.` : "" };
  }
  if (kind === "parts") {
    const m = rnd(3, 15), small = rnd(12, 40), total = small * (m + 1), askBig = Math.random() < 0.4;
    return { type: "num", gen: true, kind: "Word problem",
      q: `A novel has ${m} times as many pages as a short story. Together they have ${fmt(total)} pages. How many pages are in the ${askBig ? "novel" : "short story"}?`,
      ans: { q: askBig ? small * m : small, r: 0 },
      why: `The short story is 1 part and the novel is ${m} parts, so together that's ${m + 1} parts. ${fmt(total)} ÷ ${m + 1} = ${small} pages in the short story. The novel has ${small} × ${m} = ${fmt(small * m)} pages.`,
      hint: `Draw it! The short story is 1 box and the novel is ${m} boxes. How many boxes in all?`,
      nudge: nums => nums[0] === Math.floor(total / m) ? `Careful: there's 1 part for the short story plus ${m} for the novel, so divide by ${m + 1}.` : (askBig && nums[0] === small) ? "That's the short story! Now multiply to find the novel." : "" };
  }
  const groups = rnd(12, 48), each = rnd(25, 190);
  return { type: "num", gen: true, kind: "Word problem", q: `A school collected ${fmt(groups * each)} cans and split them equally among ${groups} classes. How many cans did each class get?`,
    ans: { q: each, r: 0 }, steps: longDiv(groups * each, groups), hint: `Divide ${fmt(groups * each)} by ${groups}.` };
});

window.GAME = {
  key: "math",
  traveler: "🐢", goal: "🏁",
  lead: "Pick a skill to practice. Every round has brand-new problems, so you can play as many times as you like!",
  decks: [
    { id: "mult", name: "Use Multiplication", icon: "✖️", desc: "Find the quotient by thinking of a times fact.", gen: genMult },
    { id: "one", name: "Divide by 1 Digit", icon: "1️⃣", desc: "Long division with a one-digit divisor, like 4,012 ÷ 5.", gen: genOne, round: 8 },
    { id: "tens", name: "Divide by Tens", icon: "🔟", desc: "Problems like 2,400 ÷ 30. Cross off the zeros!", gen: genTens },
    { id: "two", name: "Divide by 2 Digits", icon: "2️⃣", desc: "Like 349 ÷ 51 and 9,322 ÷ 59. Round to estimate.", gen: genTwo, round: 8 },
    { id: "estimate", name: "Estimate", icon: "🎯", desc: "Use compatible numbers to estimate the quotient.", gen: genEstimate },
    { id: "word", name: "Word Problems", icon: "📖", desc: "Decide what to do with the remainder, and more.", gen: genWord, round: 8 },
  ],
  test: { counts: { mult: 1, estimate: 1, tens: 1, one: 1, two: 2, word: 2 }, shuffle: false,
    intro: "Just like the Chapter 6 test. Use paper for your work.",
    tip: "Every test has new problems, so you can take it again and again." },
  sheetLead: "How to solve each kind of problem, plus the Chapter 6 Test A answers.",
  sheet(view, el) {
    const tips = el("section", { class: "card sheet" }, view);
    el("h2", { text: "How to divide" }, tips);
    [
      ["Long division: 4 steps, then repeat", "Divide, Multiply, Subtract, Bring down. (Remember: “Does McDonald's Sell Burgers?”) Keep going until there are no digits left to bring down. What's left is the remainder."],
      ["Check with multiplication", "Divisor × quotient + remainder = the number you started with. Example: 5 × 802 + 2 = 4,012 ✓"],
      ["Use multiplication to divide", "For 52 ÷ 4, ask: 4 × what = 52? Since 4 × 13 = 52, the answer is 13."],
      ["Dividing by tens", "Cross off the same number of zeros from both numbers. 2,400 ÷ 30 becomes 240 ÷ 3 = 80."],
      ["Two-digit divisors", "Round the divisor to the nearest ten to guess each digit. For ÷ 59, think ÷ 60. If your guess is too big, try one less."],
      ["Estimating", "Change the numbers to compatible numbers that divide easily. 6,459 ÷ 7 → 6,300 ÷ 7 = 900, so the answer is about 900."],
      ["Remainders in word problems", "Read the question! If the leftovers still need a spot (pages, vans, boxes), add 1. If they can't make a whole one (bracelets), drop the remainder. If it asks what's left over, the answer is the remainder."],
      ["“Times as many” problems", "If a novel has 14 times as many pages as a short story, that's 1 part + 14 parts = 15 parts. Divide the total by 15 to find one part."],
    ].forEach(([h, p]) => { const b = el("div", { class: "sheet-q" }, tips); el("p", { class: "sheet-ask", text: h }, b); el("p", { text: p }, b); });

    const key = el("section", { class: "card sheet" }, view);
    el("h2", { text: "Chapter 6 Test A answers" }, key);
    [
      ["1. Use multiplication: 52 ÷ 4", "13, because 4 × 13 = 52."],
      ["2. Estimate 6,459 ÷ 7", "About 900. 6,459 is close to 6,300, and 6,300 ÷ 7 = 900. (The exact answer is 922 R 5, but this question asks for an estimate.)"],
      ["3. 2,400 ÷ 30", "80. Cross off a zero: 240 ÷ 3 = 80."],
      ["4. 4,012 ÷ 5", "802 R 2. Check: 5 × 802 + 2 = 4,012."],
      ["5. 349 ÷ 51", "6 R 43. 51 is close to 50, and 50 goes into 349 about 6 times. 51 × 6 = 306, and 349 − 306 = 43."],
      ["6. 9,322 ÷ 59", "158. Check: 59 × 158 = 9,322."],
      ["7. 237 photos, 8 per page", "30 pages. 237 ÷ 8 = 29 R 5, and the 5 extra photos need one more page."],
      ["8. Novel has 14 times as many pages as a short story; 390 pages in all", "Short story: 26 pages. Novel: 364 pages. There are 1 + 14 = 15 parts, and 390 ÷ 15 = 26. Then 26 × 14 = 364."],
    ].forEach(([h, p]) => { const b = el("div", { class: "sheet-q" }, key); el("p", { class: "sheet-ask", text: h }, b); el("p", { text: p }, b); });
  },
};
