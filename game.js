/* Nutrient Quest — uses ONLY the table data */

const DATA = [
  {
    nutrient: "🍞 Carbohydrates",
    does: "Give us energy ⚡",
    foods: ["Rice 🍚", "Potatoes 🥔", "Pasta 🍝"]
  },
  {
    nutrient: "🍗 Protein",
    does: "Builds and repairs muscles 💪",
    foods: ["Meat 🥩", "Chicken 🍗", "Eggs 🥚"]
  },
  {
    nutrient: "🥑 Healthy Fats",
    does: "Keep our body healthy 💗",
    foods: ["Olive oil 🫒", "Nuts 🌰"]
  },
  {
    nutrient: "🦷 Calcium",
    does: "Makes bones and teeth strong 🦴",
    foods: ["Milk 🥛", "Cheese 🧀", "Yogurt 🥣"]
  },
  {
    nutrient: "💧 Water",
    does: "Keeps us hydrated 🚰",
    foods: ["Water 💧"]
  },
  {
    nutrient: "🍎 Vitamins & Minerals",
    does: "Help our body work well 🌟",
    foods: ["Fruits 🍎🍌", "Vegetables 🥦🥕"]
  }
];

const $ = (id) => document.getElementById(id);

const state = {
  mode: "match",
  selectedNutrientIndex: null,
  targetType: "does", // in match mode: "does" or "foods"
  stars: 0,
  streak: 0,
  level: 1,
  soundOn: true,
  cardsFlipped: new Set()
};

const storageKey = "nutrientQuest_v1";

function saveState(){
  localStorage.setItem(storageKey, JSON.stringify({
    stars: state.stars,
    streak: state.streak,
    level: state.level,
    soundOn: state.soundOn
  }));
}

function loadState(){
  try{
    const raw = localStorage.getItem(storageKey);
    if(!raw) return;
    const o = JSON.parse(raw);
    state.stars = o.stars ?? 0;
    state.streak = o.streak ?? 0;
    state.level = o.level ?? 1;
    state.soundOn = o.soundOn ?? true;
  }catch(e){}
}

function setStats(){
  $("stars").textContent = String(state.stars);
  $("streak").textContent = String(state.streak);
  $("level").textContent = String(state.level);
  $("btnSound").textContent = state.soundOn ? "🔊 Sound: On" : "🔇 Sound: Off";
  $("btnSound").setAttribute("aria-pressed", state.soundOn ? "true" : "false");
}

function toast(msg){
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 900);
}

function beep(type){
  if(!state.soundOn) return;
  // Tiny WebAudio blips (works in mobile browsers after user interaction)
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = "sine";
  o.frequency.value = type === "good" ? 880 : 220;
  g.gain.value = 0.08;
  o.connect(g); g.connect(ctx.destination);
  o.start();
  setTimeout(() => { o.stop(); ctx.close(); }, 120);
}

function shuffle(arr){
  const a = arr.slice();
  for(let i = a.length - 1; i > 0; i--){
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function setMode(mode){
  state.mode = mode;
  state.selectedNutrientIndex = null;
  state.cardsFlipped.clear();

  $("btnMatch").classList.toggle("active", mode === "match");
  $("btnQuiz").classList.toggle("active", mode === "quiz");
  $("btnCards").classList.toggle("active", mode === "cards");

  render();
}

function levelUpIfNeeded(){
  // simple progression: every 10 stars -> level up
  const newLevel = Math.floor(state.stars / 10) + 1;
  if(newLevel > state.level){
    state.level = newLevel;
    toast(`🏆 Level up! You are now level ${state.level}!`);
  }
}

function render(){
  setStats();
  const card = $("gameCard");
  card.innerHTML = "";

  if(state.mode === "match") renderMatch(card);
  if(state.mode === "quiz") renderQuiz(card);
  if(state.mode === "cards") renderCards(card);

  saveState();
}

function renderMatch(root){
  const h = document.createElement("h2");
  h.textContent = "🧩 Match Game";
  root.appendChild(h);

  const tip = document.createElement("p");
  tip.textContent = "Tap a nutrient, then tap the correct card. Switch between matching “What it does” and “Foods”.";
  root.appendChild(tip);

  const row = document.createElement("div");
  row.className = "row";

  const btnDoes = document.createElement("button");
  btnDoes.className = state.targetType === "does" ? "primary" : "secondary";
  btnDoes.textContent = "Match: What it does";
  btnDoes.onclick = () => { state.targetType = "does"; state.selectedNutrientIndex = null; render(); };

  const btnFoods = document.createElement("button");
  btnFoods.className = state.targetType === "foods" ? "primary" : "secondary";
  btnFoods.textContent = "Match: Foods";
  btnFoods.onclick = () => { state.targetType = "foods"; state.selectedNutrientIndex = null; render(); };

  const btnNew = document.createElement("button");
  btnNew.className = "secondary";
  btnNew.textContent = "🔄 New round";
  btnNew.onclick = () => { state.selectedNutrientIndex = null; render(); };

  row.append(btnDoes, btnFoods, btnNew);
  root.appendChild(row);

  const grid = document.createElement("div");
  grid.className = "grid match";
  root.appendChild(grid);

  // Left column: nutrients
  const nutrientTiles = shuffle(DATA.map((d, idx) => ({
    kind: "nutrient",
    idx,
    title: d.nutrient,
    body: "Tap me!"
  })));

  // Right columns: targets (does OR foods)
  let targets = [];
  if(state.targetType === "does"){
    targets = shuffle(DATA.map((d, idx) => ({
      kind: "target",
      idx,
      title: "What it does",
      body: d.does
    })));
  } else {
    targets = shuffle(DATA.map((d, idx) => ({
      kind: "target",
      idx,
      title: "Foods",
      body: d.foods.join(", ")
    })));
  }

  // On wide screens we show in 3 cols via CSS; on small screens it's stacked.
  // We'll append in an order that feels natural when stacked.
  const allTiles = [
    ...nutrientTiles.map(t => ({...t, group: "A"})),
    ...targets.map(t => ({...t, group: "B"}))
  ];

  allTiles.forEach(t => {
    const el = document.createElement("div");
    el.className = "tile";
    el.tabIndex = 0;

    const title = document.createElement("div");
    title.className = "tileTitle";
    title.textContent = t.title;

    const body = document.createElement("div");
    body.className = "tileBody";
    body.textContent = t.body;

    el.append(title, body);

    if(t.kind === "nutrient" && state.selectedNutrientIndex === t.idx){
      el.classList.add("selected");
    }

    el.onclick = () => handleMatchTap(t, el);
    el.onkeydown = (e) => { if(e.key === "Enter" || e.key === " ") el.click(); };

    grid.appendChild(el);
  });

  const footer = document.createElement("p");
  footer.className = "tiny";
  footer.textContent = "Win stars by matching correctly. Keep a streak by getting correct answers in a row!";
  root.appendChild(footer);
}

function handleMatchTap(tile, el){
  // select nutrient
  if(tile.kind === "nutrient"){
    state.selectedNutrientIndex = tile.idx;
    beep("good");
    toast("Now pick the matching card 👉");
    render();
    return;
  }

  // tap target
  if(state.selectedNutrientIndex === null){
    beep("bad");
    toast("Pick a nutrient first!");
    return;
  }

  const correct = (tile.idx === state.selectedNutrientIndex);
  if(correct){
    el.classList.add("good");
    state.stars += 1;
    state.streak += 1;
    levelUpIfNeeded();
    beep("good");
    toast(`✅ Correct! +1 ⭐ (Streak ${state.streak})`);
  } else {
    el.classList.add("bad");
    state.streak = 0;
    beep("bad");
    toast("❌ Oops! Try again.");
  }

  // clear selection after attempt
  state.selectedNutrientIndex = null;
  setTimeout(render, 350);
}

function renderQuiz(root){
  const h = document.createElement("h2");
  h.textContent = "❓ Quiz Game";
  root.appendChild(h);

  const p = document.createElement("p");
  p.textContent = "Answer questions to earn stars. Keep your streak going!";
  root.appendChild(p);

  const box = document.createElement("div");
  box.className = "quizBox";
  root.appendChild(box);

  const q = makeQuestion();
  const qEl = document.createElement("div");
  qEl.className = "question";

  const qTitle = document.createElement("div");
  qTitle.className = "qTitle";
  qTitle.textContent = q.prompt;

  const qHint = document.createElement("div");
  qHint.className = "tag";
  qHint.textContent = "Tap the best answer";

  qEl.append(qTitle, qHint);
  box.appendChild(qEl);

  q.choices.forEach(choice => {
    const c = document.createElement("div");
    c.className = "choice";
    c.tabIndex = 0;
    c.textContent = choice.label;

    c.onclick = () => {
      if(choice.correct){
        c.classList.add("good");
        state.stars += 1;
        state.streak += 1;
        levelUpIfNeeded();
        beep("good");
        toast(`✅ Correct! +1 ⭐ (Streak ${state.streak})`);
      } else {
        c.classList.add("bad");
        state.streak = 0;
        beep("bad");
        toast(`❌ Not quite. Correct: ${q.answerLabel}`);
      }
      setTimeout(render, 550);
    };

    c.onkeydown = (e) => { if(e.key === "Enter" || e.key === " ") c.click(); };
    box.appendChild(c);
  });

  const row = document.createElement("div");
  row.className = "row";

  const btnNext = document.createElement("button");
  btnNext.className = "primary";
  btnNext.textContent = "Next question ▶";
  btnNext.onclick = () => render();

  const btnEasy = document.createElement("button");
  btnEasy.className = "secondary";
  btnEasy.textContent = "Hint 💡";
  btnEasy.onclick = () => toast(q.hint);

  row.append(btnNext, btnEasy);
  root.appendChild(row);
}

function makeQuestion(){
  // three types: nutrient->does, nutrient->foods, does/foods->nutrient
  const item = DATA[Math.floor(Math.random() * DATA.length)];
  const kind = ["n2d", "n2f", "d2n", "f2n"][Math.floor(Math.random() * 4)];

  const wrongItems = shuffle(DATA.filter(d => d !== item)).slice(0, 2);

  if(kind === "n2d"){
    const choices = shuffle([
      {label: item.does, correct:true},
      {label: wrongItems[0].does, correct:false},
      {label: wrongItems[1].does, correct:false}
    ]);
    return {
      prompt: `What does ${item.nutrient} do?`,
      choices,
      answerLabel: item.does,
      hint: `Think: ${item.nutrient} → ${item.does}`
    };
  }

  if(kind === "n2f"){
    const correctLabel = item.foods.join(", ");
    const choices = shuffle([
      {label: correctLabel, correct:true},
      {label: wrongItems[0].foods.join(", "), correct:false},
      {label: wrongItems[1].foods.join(", "), correct:false}
    ]);
    return {
      prompt: `Which foods have ${item.nutrient}?`,
      choices,
      answerLabel: correctLabel,
      hint: `Remember: ${item.nutrient} foods are ${correctLabel}`
    };
  }

  if(kind === "d2n"){
    const choices = shuffle([
      {label: item.nutrient, correct:true},
      {label: wrongItems[0].nutrient, correct:false},
      {label: wrongItems[1].nutrient, correct:false}
    ]);
    return {
      prompt: `Which nutrient: “${item.does}”?`,
      choices,
      answerLabel: item.nutrient,
      hint: `Match the job to the nutrient!`
    };
  }

  // f2n
  const foodSample = item.foods[0];
  const choices = shuffle([
    {label: item.nutrient, correct:true},
    {label: wrongItems[0].nutrient, correct:false},
    {label: wrongItems[1].nutrient, correct:false}
  ]);
  return {
    prompt: `Which nutrient group includes: ${foodSample}?`,
    choices,
    answerLabel: item.nutrient,
    hint: `Think: “Where does ${foodSample} belong?”`
  };
}

function renderCards(root){
  const h = document.createElement("h2");
  h.textContent = "📚 Learning Cards";
  root.appendChild(h);

  const p = document.createElement("p");
  p.textContent = "Tap a card to flip it. Learn first, then try Match or Quiz.";
  root.appendChild(p);

  const wrap = document.createElement("div");
  wrap.className = "flashWrap";
  root.appendChild(wrap);

  DATA.forEach((d, i) => {
    const flipped = state.cardsFlipped.has(i);

    const card = document.createElement("div");
    card.className = "flashCard";
    card.tabIndex = 0;

    const top = document.createElement("div");
    top.className = "flashTop";

    const left = document.createElement("div");
    left.className = "big";
    left.textContent = d.nutrient;

    const right = document.createElement("div");
    right.className = "tag";
    right.textContent = flipped ? "Back (tap to hide)" : "Front (tap to reveal)";

    top.append(left, right);

    const body = document.createElement("div");
    body.className = "tileBody";
    body.textContent = flipped
      ? `What it does: ${d.does}\nFoods: ${d.foods.join(", ")}`
      : "Tap to show what it does + foods!";

    card.append(top, body);

    card.onclick = () => {
      if(flipped) state.cardsFlipped.delete(i);
      else state.cardsFlipped.add(i);
      beep("good");
      render();
    };
    card.onkeydown = (e) => { if(e.key === "Enter" || e.key === " ") card.click(); };

    wrap.appendChild(card);
  });

  const row = document.createElement("div");
  row.className = "row";

  const btnAll = document.createElement("button");
  btnAll.className = "secondary";
  btnAll.textContent = "Flip all";
  btnAll.onclick = () => {
    const allFlipped = state.cardsFlipped.size === DATA.length;
    state.cardsFlipped = allFlipped ? new Set() : new Set(DATA.map((_, i) => i));
    render();
  };

  const btnPractice = document.createElement("button");
  btnPractice.className = "primary";
  btnPractice.textContent = "Practice with Match 🧩";
  btnPractice.onclick = () => setMode("match");

  row.append(btnAll, btnPractice);
  root.appendChild(row);
}

// Buttons
$("btnMatch").onclick = () => setMode("match");
$("btnQuiz").onclick = () => setMode("quiz");
$("btnCards").onclick = () => setMode("cards");

$("btnReset").onclick = () => {
  state.stars = 0; state.streak = 0; state.level = 1;
  toast("Reset done!");
  render();
};

$("btnSound").onclick = () => {
  state.soundOn = !state.soundOn;
  toast(state.soundOn ? "Sound on 🔊" : "Sound off 🔇");
  render();
};

// Init
loadState();
render();
