// Science Vocab Quiz #3. Definitions are word-for-word from the study sheet.
// `sentences` use ___ for the blank; `clues` are words that show a sentence uses the term correctly.
const TERMS = [
  { word: "altitude", def: "an angular measurement of how far a star is above the horizon",
    sentences: ["Using her sextant, Maya measured the star's ___: it was 40 degrees above the horizon.",
                "As the night went on, the star's ___ grew as it rose higher above the horizon."],
    clues: ["star", "horizon", "above", "angle", "degree", "high", "sky"] },
  { word: "constraint", def: "limitation or restriction",
    sentences: ["Our $20 budget was a ___ on the robot we could build.",
                "The tiny box was a ___ that limited how big our design could be."],
    clues: ["limit", "budget", "only", "can't", "cannot", "restrict", "rule", "small", "time", "money"] },
  { word: "criteria", def: "required feature used to judge, evaluate, or measure something",
    sentences: ["The judges used three ___ to score each project: it had to be safe, sturdy, and cheap.",
                "One of the ___ for a good boat design is that it must float."],
    clues: ["judge", "score", "must", "need", "require", "test", "measure", "evaluat", "rule"] },
  { word: "latitude", def: "the distance north or south of the equator",
    sentences: ["The equator is at 0 degrees ___.",
                "Sailors figured out their ___ to know how far north or south of the equator they were."],
    clues: ["north", "south", "equator", "degree"] },
  { word: "Northern Hemisphere", def: "the area of Earth between the equator and the North Pole",
    sentences: ["The United States is in the ___ because it is north of the equator.",
                "People in the ___ can see the North Star."],
    clues: ["north", "equator", "united states", "america", "canada", "pole"] },
  { word: "Southern Hemisphere", def: "the area of Earth between the equator and the South Pole",
    sentences: ["Australia is in the ___, south of the equator.",
                "When it is winter in the United States, it is summer in the ___."],
    clues: ["south", "equator", "australia", "antarctica", "pole", "brazil", "argentina"] },
  { word: "calibrate", def: "adjusting a tool precisely for a particular function",
    sentences: ["Before weighing the rocks, we had to ___ the scale so it read zero.",
                "Sailors had to ___ their tools so their measurements would be exact."],
    clues: ["adjust", "zero", "exact", "accurate", "tool", "scale", "correct", "precise", "thermometer"] },
  { word: "plumb line", def: "a tool with a weight used to figure out if something is vertical",
    sentences: ["The builder hung a ___ to check that the wall was perfectly vertical.",
                "A ___ uses a hanging weight to show which way is straight down."],
    clues: ["vertical", "straight", "weight", "wall", "string", "down", "hang"] },
  { word: "sextant", def: "a tool used to measure angular distance between two objects",
    sentences: ["Sailors used a ___ to measure the angle between a star and the horizon.",
                "With a ___, a navigator could figure out the ship's latitude."],
    clues: ["angle", "star", "sailor", "measure", "navigat", "horizon", "ship", "sun"] },
  { word: "South Celestial Pole", def: "a position in the sky directly above Earth's South Pole",
    sentences: ["In the Southern Hemisphere, the stars seem to circle around the ___.",
                "The ___ is the point in the sky directly above Earth's South Pole."],
    clues: ["sky", "south pole", "star", "above", "southern"] },
  { word: "system", def: "a collection of parts that work together to carry out functions",
    sentences: ["The heart, lungs, and blood vessels work together as a ___.",
                "A bicycle is a ___ of parts, like pedals, a chain, and wheels, that work together."],
    clues: ["parts", "together", "work", "pieces", "body"] },
];

const shuffled = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// A multiple-choice item with the right answer plus 3 others, in random order.
function choices(right, pool) {
  const opts = shuffled([right, ...shuffled(pool.filter(p => p !== right)).slice(0, 3)]);
  return { opts, a: opts.indexOf(right) };
}
const WORDS = TERMS.map(t => t.word);
const DEFS = TERMS.map(t => t.def);
const cap = s => s[0].toUpperCase() + s.slice(1);

const MEANING = TERMS.map((t, i) => ({ id: "mean" + i, type: "mc", kind: "What does it mean?", ask: "What does this word mean?",
  q: t.word, ...choices(cap(t.def), DEFS.map(cap)), why: `${t.word}: ${t.def}.` }));

const WHICH = TERMS.map((t, i) => ({ id: "word" + i, type: "mc", kind: "Which word?", ask: "Which word means…",
  q: cap(t.def) + ".", ...choices(t.word, WORDS), why: `${t.word}: ${t.def}.` }));

const SENTENCE = TERMS.flatMap((t, i) => t.sentences.map((s, j) => ({ id: `sent${i}-${j}`, type: "mc", kind: "Use it in a sentence",
  ask: "Which word fits in the blank?", q: s.replace("___", "______"), ...choices(t.word, WORDS),
  why: `${s.replace("___", t.word)} (${t.word}: ${t.def}.)` })));

const SPELL = TERMS.map((t, i) => ({ id: "spell" + i, type: "fill", kind: "Spell it", ask: "Which word means…", prompt: cap(t.def) + ".",
  a: t.word, bank: "words", why: `${t.word}: ${t.def}.` }));

const WRITE = TERMS.map((t, i) => ({ id: "write" + i, type: "study", num: "Write a sentence", q: `Use “${t.word}” in a sentence.`,
  placeholder: `Write a sentence that uses the word ${t.word}…`,
  answer: t.sentences[0].replace("___", t.word), modelLabel: "Here's one example:",
  ideas: [{ label: `You used the word “${t.word}”`, keys: [t.word.toLowerCase()] },
          { label: `Your sentence shows it means: ${t.def}`, keys: t.clues }] }));

window.GAME = {
  key: "sci",
  quizDate: "2026-12-16",
  traveler: "🚀", flipTraveler: false, goal: "🌟",
  lead: "Pick a deck to practice. The quiz is multiple choice, so start with the first three!",
  decks: [
    { id: "meaning", name: "What Does It Mean?", icon: "🔭", desc: "See the word, pick the meaning.", items: MEANING },
    { id: "which", name: "Which Word?", icon: "🧭", desc: "Read the meaning, pick the word.", items: WHICH },
    { id: "sentence", name: "Use It in a Sentence", icon: "💬", desc: "Pick the word that fits the sentence.", items: SENTENCE },
    { id: "spell", name: "Spell It", icon: "✏️", desc: "Type the word that matches. Word bank included!", items: SPELL },
    { id: "write", name: "Write a Sentence", icon: "📝", desc: "Write your own sentence, then check it.", items: WRITE },
  ],
  banks: { words: [...WORDS].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" })) },
  test: { counts: { meaning: 5, which: 5, sentence: 5 }, shuffle: true,
    intro: "All multiple choice, just like the real quiz.",
    tip: "The real quiz also asks you to use words in a sentence. Try the “Write a Sentence” deck in Practice!" },
  sheetLead: "All 11 words with their meanings and an example sentence.",
  sheet(view, el) {
    const sec = el("section", { class: "card sheet" }, view);
    el("h2", { text: "Science Vocab Quiz #3" }, sec);
    TERMS.forEach(t => {
      const b = el("div", { class: "sheet-q" }, sec);
      el("p", { class: "sheet-ask", text: t.word }, b);
      el("p", { text: cap(t.def) + "." }, b);
      el("p", { class: "muted", text: "Example: " + t.sentences[0].replace("___", t.word) }, b);
    });
  },
};
