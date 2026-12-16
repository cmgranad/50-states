// "Picture It": an illustrated scene with a numbered spot for every vocab word. Drag (or tap) words from the bank onto the picture.
(() => {
  const DEF = Object.fromEntries(TERMS.map(t => [t.word, t.def]));
  // Where each spot sits on the 1000 × 660 picture, and a kid-friendly description of what the picture shows.
  const SPOTS = [
    { word: "Northern Hemisphere", x: 195, y: 160, see: "Everything above (north of) the equator is the Northern Hemisphere. The United States is up here." },
    { word: "latitude", x: 400, y: 128, see: "The orange arrow shows latitude: how far north or south of the equator you are, measured in degrees (like 30°N)." },
    { word: "Southern Hemisphere", x: 195, y: 228, see: "Everything below (south of) the equator is the Southern Hemisphere. Australia is down here." },
    { word: "South Celestial Pole", x: 350, y: 380, see: "Go straight up into the sky from Earth's South Pole and you reach the South Celestial Pole. Stars seem to circle around it." },
    { word: "sextant", x: 500, y: 140, see: "Sailors look through a sextant to measure the angle between two things, like a star and the horizon." },
    { word: "altitude", x: 790, y: 225, see: "The star is 40° above the horizon. That angle is the star's altitude: how high it is above the horizon." },
    { word: "plumb line", x: 106, y: 605, see: "A weight on a string always hangs straight down, so builders use a plumb line to check that a wall is vertical." },
    { word: "calibrate", x: 302, y: 605, see: "Before weighing, you calibrate the scale: adjust it so it reads exactly 0. Then its measurements are right." },
    { word: "constraint", x: 498, y: 605, see: "Only $20 to spend, and it has to fit in a small box. Those limits are constraints." },
    { word: "criteria", x: 694, y: 605, see: "The checklist shows the criteria: the must-haves used to judge a design (it floats, it's safe, it's sturdy)." },
    { word: "system", x: 890, y: 605, see: "The gears turn each other. Parts that work together to do a job make a system." },
  ];

  const sky = [[40, 40], [90, 120], [130, 30], [380, 40], [420, 90], [470, 30], [560, 60], [640, 110], [700, 40], [760, 90], [820, 150], [950, 40], [960, 170], [440, 250], [600, 200], [880, 230], [30, 250], [60, 360], [420, 330], [150, 395]];
  const card = (x, inner) => `<g transform="translate(${x} 425)"><rect class="pc-card" width="184" height="210" rx="14"/>${inner}</g>`;
  const gear = (x, y, r, cls) => `<g class="gear ${cls}" transform="translate(${x} ${y})"><g class="spin"><circle r="${r + 4}" fill="none" stroke="#9aa5b1" stroke-width="8" stroke-dasharray="6 5"/><circle r="${r}" fill="#9aa5b1"/><circle r="${r / 3}" fill="#5d6a77"/></g></g>`;

  const SCENE = `
<svg viewBox="0 0 1000 660" class="pic-svg" role="img" aria-label="A picture with a globe, a ship measuring a star, and drawings of tools and ideas. Numbered spots show where each word goes.">
  <defs>
    <clipPath id="globe"><circle cx="230" cy="190" r="130"/></clipPath>
    <marker id="ah" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#f59e3a"/></marker>
  </defs>
  <rect x="10" y="10" width="980" height="400" rx="18" fill="#142046"/>
  ${sky.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1.6 : 2.4}" fill="#fff" opacity=".7"/>`).join("")}

  <!-- globe -->
  <g clip-path="url(#globe)">
    <rect x="100" y="60" width="260" height="130" fill="#3aa58a"/>
    <rect x="100" y="190" width="260" height="130" fill="#3b78c8"/>
    <g stroke="#fff" stroke-width="1.2" opacity=".45">
      <line x1="117" y1="125" x2="343" y2="125"/><line x1="165" y1="77" x2="295" y2="77"/>
      <line x1="117" y1="255" x2="343" y2="255"/><line x1="165" y1="303" x2="295" y2="303"/>
    </g>
  </g>
  <circle cx="230" cy="190" r="130" fill="none" stroke="#cfe3ff" stroke-width="3"/>
  <g class="pic-small" fill="#eaf2ff">
    <text x="138" y="119">30°N</text><text x="138" y="271">30°S</text>
    <text x="250" y="110" opacity=".85">USA</text><text x="240" y="285" opacity=".85">Australia</text>
  </g>
  <line x1="96" y1="190" x2="364" y2="190" stroke="#ffd34d" stroke-width="3" stroke-dasharray="8 5"/>
  <text x="370" y="195" class="pic-small" fill="#ffd34d">equator 0°</text>
  <line x1="300" y1="186" x2="300" y2="130" stroke="#f59e3a" stroke-width="4" marker-start="url(#ah)" marker-end="url(#ah)"/>
  <line x1="230" y1="60" x2="230" y2="22" stroke="#cfe3ff" stroke-width="2" stroke-dasharray="4 4"/>
  <circle cx="230" cy="60" r="5" fill="#fff"/><text x="242" y="40" class="pic-small" fill="#eaf2ff">North Pole</text>
  <circle cx="230" cy="320" r="5" fill="#fff"/><text x="242" y="338" class="pic-small" fill="#eaf2ff">South Pole</text>
  <line x1="230" y1="320" x2="230" y2="370" stroke="#cfe3ff" stroke-width="2" stroke-dasharray="4 4"/>
  <g fill="none" stroke="#fff" stroke-width="1.5" opacity=".5" stroke-dasharray="10 6"><circle cx="230" cy="380" r="11"/><circle cx="230" cy="380" r="22"/></g>
  <circle cx="230" cy="380" r="4" fill="#ffe680"/>

  <!-- ship, star and the angle -->
  <rect x="470" y="298" width="510" height="102" fill="#1d4e7a"/>
  <line x1="470" y1="298" x2="980" y2="298" stroke="#9fd0ff" stroke-width="2"/>
  <text x="970" y="290" text-anchor="end" class="pic-small" fill="#9fd0ff">horizon</text>
  <polygon points="530,300 625,300 612,320 543,320" fill="#8a5a2b"/>
  <line x1="575" y1="300" x2="575" y2="238" stroke="#d9c7a5" stroke-width="3"/>
  <polygon points="578,242 578,294 612,294" fill="#f1ece0"/>
  <line x1="620" y1="298" x2="900" y2="63" stroke="#ffd34d" stroke-width="2.5" stroke-dasharray="8 6"/>
  <path d="M710 298 A90 90 0 0 0 689 240" fill="none" stroke="#f59e3a" stroke-width="4"/>
  <text x="718" y="270" class="pic-label" fill="#f59e3a">40°</text>
  <g transform="translate(900 63)"><circle r="16" fill="#ffd34d" opacity=".25"/><path d="M0-14L4-4L14 0L4 4L0 14L-4 4L-14 0L-4-4z" fill="#ffe680"/></g>
  <text x="922" y="68" class="pic-small" fill="#ffe680">star</text>
  <!-- sextant -->
  <g transform="translate(500 192)">
    <path d="M0 0L30 52A60 60 0 0 1 -30 52Z" fill="#d4a94a" opacity=".85" stroke="#7a5a1c" stroke-width="3"/>
    <path d="M28 46A54 54 0 0 1 -28 46" fill="none" stroke="#7a5a1c" stroke-width="2" stroke-dasharray="2 4"/>
    <rect x="-22" y="10" width="44" height="9" rx="3" fill="#5d6a77"/>
    <line x1="0" y1="0" x2="14" y2="56" stroke="#3b2a0c" stroke-width="3"/>
    <circle r="4" fill="#3b2a0c"/>
  </g>

  <!-- leader lines from spots to what they name -->
  <g stroke="#fff" stroke-width="1.5" stroke-dasharray="3 4" opacity=".7">
    <line x1="385" y1="134" x2="304" y2="156"/><line x1="320" y1="380" x2="254" y2="380"/>
    <line x1="500" y1="156" x2="500" y2="186"/><line x1="772" y1="236" x2="718" y2="262"/>
  </g>

  <!-- tools and ideas -->
  ${card(14, `
    <rect x="28" y="20" width="44" height="150" fill="#b5653e"/>
    <g stroke="#8a4526" stroke-width="2"><line x1="28" y1="50" x2="72" y2="50"/><line x1="28" y1="80" x2="72" y2="80"/><line x1="28" y1="110" x2="72" y2="110"/><line x1="28" y1="140" x2="72" y2="140"/><line x1="50" y1="20" x2="50" y2="50"/><line x1="50" y1="80" x2="50" y2="110"/><line x1="40" y1="50" x2="40" y2="80"/><line x1="60" y1="110" x2="60" y2="140"/></g>
    <line x1="72" y1="22" x2="122" y2="22" stroke="#666" stroke-width="4"/>
    <line x1="120" y1="22" x2="120" y2="132" class="pc-ink-stroke" stroke-width="1.5"/>
    <polygon points="110,132 130,132 120,160" fill="#6b7785"/>
    <text x="150" y="100" class="pic-small pc-ink" text-anchor="middle">↓</text>`)}
  ${card(210, `
    <rect x="47" y="40" width="90" height="10" rx="3" fill="#6b7785"/>
    <rect x="57" y="50" width="70" height="80" rx="10" fill="#e0533d"/>
    <circle cx="92" cy="90" r="26" fill="#fff"/>
    <g stroke="#333" stroke-width="2"><line x1="92" y1="66" x2="92" y2="72"/><line x1="70" y1="80" x2="75" y2="83"/><line x1="114" y1="80" x2="109" y2="83"/></g>
    <text x="92" y="84" text-anchor="middle" font-size="11" font-weight="800" fill="#333">0</text>
    <line x1="92" y1="92" x2="92" y2="70" stroke="#e0533d" stroke-width="3"/><circle cx="92" cy="92" r="3.5" fill="#333"/>
    <text x="150" y="105" font-size="30" class="pc-ink" text-anchor="middle">↻</text>`)}
  ${card(406, `
    <rect x="52" y="45" width="80" height="80" fill="#d9b382" stroke="#8a6a3e" stroke-width="3"/>
    <text x="92" y="95" text-anchor="middle" font-size="26" font-weight="800" fill="#4a3417">$20</text>
    <text x="34" y="95" text-anchor="middle" font-size="22" fill="#e0533d">▶</text>
    <text x="150" y="95" text-anchor="middle" font-size="22" fill="#e0533d">◀</text>
    <text x="92" y="150" text-anchor="middle" class="pic-small pc-ink">only $20 · must fit</text>`)}
  ${card(602, `
    <rect x="47" y="22" width="90" height="140" rx="8" fill="#c8a26b"/>
    <rect x="55" y="36" width="74" height="118" rx="3" fill="#fff"/>
    <rect x="77" y="16" width="30" height="14" rx="4" fill="#6b7785"/>
    <g font-size="14" font-weight="800"><text x="62" y="66" fill="#2e9e6a">✓</text><text x="62" y="96" fill="#2e9e6a">✓</text><text x="62" y="126" fill="#2e9e6a">✓</text></g>
    <g font-size="12" fill="#333"><text x="78" y="66">floats</text><text x="78" y="96">safe</text><text x="78" y="126">sturdy</text></g>`)}
  ${card(798, `${gear(66, 62, 22, "cw")}${gear(116, 96, 15, "ccw")}${gear(70, 132, 18, "ccw2")}`)}

  <g id="spots"></g>
</svg>`;

  window.GAME.tabs = {
    picture(view, { el, treasure, addStar }) {
      const placed = new Set();
      let sel = null, pending = null, showAll = false;

      el("p", { class: "lead", text: "Put each word in its spot on the picture. Tap a numbered spot to read what it means, then tap the word. (On a computer you can also drag the words.)" }, view);
      const bar = el("div", { class: "pic-bar" }, view);
      const bank = el("div", { class: "bank pic-bank" }, bar);
      const info = el("div", { class: "pic-info", text: "👆 Tap a number on the picture to start." }, bar);
      const stage = el("div", { class: "card pic-stage" }, view);
      stage.innerHTML = SCENE;
      const spotsG = stage.querySelector("#spots");
      const btns = el("div", { class: "btns center" }, view);
      const peek = el("button", { class: "btn", text: "👀 Show me all the answers", onclick: () => { showAll = !showAll; paint(); say(showAll ? "Study the picture! When you're ready, hide the answers and try it yourself." : "Your turn! Tap a number to start.", ""); } }, btns);
      el("button", { class: "btn ghost", text: "Start over", onclick: () => { placed.clear(); sel = pending = null; showAll = false; paint(); say("👆 Tap a number on the picture to start.", ""); } }, btns);

      const say = (html, cls) => { info.className = "pic-info " + cls; info.innerHTML = html; };
      const b = s => `<b>${s}</b>`;
      const num = w => SPOTS.findIndex(s => s.word === w) + 1;

      function paint() {
        spotsG.innerHTML = SPOTS.map((s, i) => {
          const on = placed.has(s.word) || showAll;
          if (on) {
            const w = s.word.length * 8.6 + 24;
            return `<g class="spot filled${placed.has(s.word) ? "" : " peek"}" data-word="${s.word}" transform="translate(${s.x} ${s.y})"><rect x="${-w / 2}" y="-15" width="${w}" height="30" rx="15"/><text y="5" text-anchor="middle">${s.word}</text></g>`;
          }
          return `<g class="spot${pending === s.word ? " pending" : ""}" data-word="${s.word}" transform="translate(${s.x} ${s.y})" tabindex="0" role="button" aria-label="Spot ${i + 1}"><circle r="17"/><text y="6" text-anchor="middle">${i + 1}</text></g>`;
        }).join("");
        bank.innerHTML = "";
        TERMS.map(t => t.word).sort((a, z) => a.localeCompare(z, undefined, { sensitivity: "base" })).forEach(w => {
          const used = placed.has(w);
          const chip = el("button", { class: "chip" + (sel === w ? " sel" : "") + (used ? " used" : ""), text: w, draggable: used ? "false" : "true" }, bank);
          chip.disabled = used || showAll;
          chip.addEventListener("click", () => chipTap(w));
          chip.addEventListener("dragstart", e => { e.dataTransfer.setData("text/plain", w); sel = w; });
        });
        peek.textContent = showAll ? "🙈 Hide the answers and play" : "👀 Show me all the answers";
      }

      function spotTap(spot) {
        if (showAll) { const s = SPOTS.find(x => x.word === spot); return say(`${b(spot)}: ${DEF[spot]}.<br><span class="muted">${s.see}</span>`, ""); }
        if (placed.has(spot)) { const s = SPOTS.find(x => x.word === spot); return say(`✓ ${b(spot)}: ${DEF[spot]}.<br><span class="muted">${s.see}</span>`, "good"); }
        if (sel) return place(sel, spot);
        pending = spot; paint();
        say(`Spot ${num(spot)} means: ${b(DEF[spot])}.<br>Which word is it? Tap it in the word bank.`, "ask");
      }
      function chipTap(w) {
        if (pending) return place(w, pending);
        sel = sel === w ? null : w; paint();
        if (sel) say(`${b(w)} means: ${DEF[w]}.<br>Now tap the spot where it goes.`, "ask");
      }
      function place(w, spot) {
        sel = pending = null;
        if (w === spot) {
          placed.add(w); addStar(); paint();
          const s = SPOTS.find(x => x.word === spot);
          say(`Yes! ⭐ ${b(w)}: ${DEF[w]}.<br><span class="muted">${s.see}</span>`, "good");
          if (placed.size === SPOTS.length) setTimeout(() => treasure({ icon: "🗺️", title: "You filled in the whole picture!", msg: "All 11 words are in their places. Amazing work, explorer!" }, true), 600);
        } else {
          paint();
          say(`Not quite, that's okay! Spot ${num(spot)} means: ${b(DEF[spot])}.<br>And ${b(w)} means: ${DEF[w]}. Try again!`, "calm");
          const g = spotsG.querySelector(`[data-word="${spot}"]`);
          g?.classList.add("shake");
        }
      }

      spotsG.addEventListener("click", e => { const g = e.target.closest(".spot"); if (g) spotTap(g.dataset.word); });
      spotsG.addEventListener("keydown", e => { const g = e.target.closest(".spot"); if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); spotTap(g.dataset.word); } });
      spotsG.addEventListener("dragover", e => { if (e.target.closest(".spot:not(.filled)")) e.preventDefault(); });
      spotsG.addEventListener("drop", e => { const g = e.target.closest(".spot"); if (!g) return; e.preventDefault(); place(e.dataTransfer.getData("text/plain"), g.dataset.word); });
      paint();
    },
  };
})();
