const live = document.querySelector("#live");
const library = document.querySelector("#library");
const hero = document.querySelector("#hero");
const tape = document.querySelector("#tape");
const review = document.querySelector("#review");
const shareSheet = document.querySelector("#share-sheet");
const shareBody = document.querySelector("#share-body");

const fields = {
  status: document.querySelector("#status"),
  clock: document.querySelector("#clock"),
  pause: document.querySelector("#pause"),
  hideOdds: document.querySelector("#hide-odds"),
  chovyOdds: document.querySelector("#chovy-odds"),
  hideAmerican: document.querySelector("#hide-american"),
  chovyAmerican: document.querySelector("#chovy-american"),
  hideImplied: document.querySelector("#hide-implied"),
  chovyImplied: document.querySelector("#chovy-implied"),
  hold: document.querySelector("#hold"),
  cs: document.querySelector("#stat-cs"),
  gold: document.querySelector("#stat-gold"),
  kills: document.querySelector("#stat-kills"),
  modeNote: document.querySelector("#mode-note"),
};

let seenReview = false;

document.querySelectorAll("[data-tab]").forEach((button) => {
  button.addEventListener("click", () => showTab(button.dataset.tab));
});

document.querySelector("#pause").addEventListener("click", async () => {
  const running = fields.pause.textContent !== "Resume";
  await post({ running: !running });
});

document.querySelector("#restart").addEventListener("click", () => post({ restart: true }));
document.querySelector("#back-to-replay").addEventListener("click", () => post({ mode: "replay", running: true }));

document.querySelectorAll("[data-speed]").forEach((button) => {
  button.addEventListener("click", async () => {
    await post({ speed: Number(button.dataset.speed), mode: "replay", running: true });
  });
});

document.querySelector("#odds-form").addEventListener("change", () => {
  const hideDecimal = Number(fields.hideOdds.value);
  const opponentDecimal = Number(fields.chovyOdds.value);
  if (hideDecimal > 1 && opponentDecimal > 1) post({ hideDecimal, opponentDecimal });
});

document.querySelector("#desk-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const minutes = Number(document.querySelector("#desk-min").value);
  const seconds = Number(document.querySelector("#desk-sec").value);
  post({
    mode: "desk",
    gameTimeSec: minutes * 60 + seconds,
    cs: Number(document.querySelector("#desk-cs").value),
    goldDiff: Number(document.querySelector("#desk-gold").value),
    killDiff: Number(document.querySelector("#desk-kills").value),
  });
});

document.querySelector("#share-close").addEventListener("click", () => {
  shareSheet.hidden = true;
});

async function post(body) {
  const response = await fetch("/api/board", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) return;
  render(await response.json());
}

async function poll() {
  try {
    const response = await fetch("/api/board");
    if (response.ok) render(await response.json());
  } catch {
    fields.status.textContent = "Offline";
  }
}

function render(board) {
  fields.status.textContent = board.status;
  fields.clock.textContent = board.clock;
  fields.pause.textContent = board.running ? "Pause" : "Resume";
  fields.cs.textContent = String(board.cs);
  fields.gold.textContent = signed(board.goldDiff);
  fields.kills.textContent = signed(board.killDiff);
  syncDesk(board);
  fields.modeNote.textContent =
    board.mode === "desk"
      ? "Using the numbers you typed. The clock is not running."
      : `Replay is at ${board.speed}×. Use 1× for a real clock, or type a live game below.`;

  document.querySelectorAll("[data-speed]").forEach((button) => {
    button.classList.toggle("is-on", Number(button.dataset.speed) === board.speed && board.mode === "replay");
  });

  paintOdds(board);
  paintHero(board.hero);
  paintTape(board.opportunities);
  if (!seenReview) {
    paintReview(board.review);
    seenReview = true;
  }
}

function syncDesk(board) {
  const desk = document.querySelector(".desk");
  if (!desk || desk.open || desk.contains(document.activeElement)) return;
  const total = Math.max(0, Math.floor(board.gameTimeSec));
  document.querySelector("#desk-min").value = String(Math.floor(total / 60));
  document.querySelector("#desk-sec").value = String(total % 60);
  document.querySelector("#desk-cs").value = String(board.cs);
  document.querySelector("#desk-gold").value = String(board.goldDiff);
  document.querySelector("#desk-kills").value = String(board.killDiff);
}

function paintOdds(board) {
  const hide = board.teams[0];
  const chovy = board.teams[1];
  if (document.activeElement !== fields.hideOdds) fields.hideOdds.value = hide.decimal.toFixed(2);
  if (document.activeElement !== fields.chovyOdds) fields.chovyOdds.value = chovy.decimal.toFixed(2);
  fields.hideAmerican.textContent = hide.american;
  fields.chovyAmerican.textContent = chovy.american;
  fields.hideImplied.textContent = `Book implies ${pct(hide.implied)}`;
  fields.chovyImplied.textContent = `Book implies ${pct(chovy.implied)}`;
  fields.hold.textContent =
    board.hold >= 0
      ? `Book hold ${pct(board.hold)} across both sides`
      : "These two prices leave a gap. Check both numbers.";
}

function paintHero(heroCard) {
  hero.replaceChildren();
  hero.classList.toggle("is-hot", Boolean(heroCard));
  if (!heroCard) {
    hero.append(
      eyebrow("Watching"),
      heading("Nothing has beaten Hide’s price"),
      paragraph("Leave this open. When his lane or his record disagrees with the book, the opportunity lands here."),
    );
    return;
  }
  const edge = document.createElement("p");
  edge.className = "hero-edge";
  edge.textContent = signedPoints(heroCard.edge);
  const compare = document.createElement("div");
  compare.className = "compare";
  compare.append(stat(pct(heroCard.ourWinRate), "Our read"), stat(pct(heroCard.bookImplied), "Book on Hide"));
  const button = document.createElement("button");
  button.type = "button";
  button.className = "share";
  button.textContent = "Share this read";
  button.addEventListener("click", () => share(heroCard.shareText));
  hero.append(eyebrow("Opportunity"), edge, heading(heroCard.title), paragraph(heroCard.detail), compare, button);
}

function paintTape(items) {
  tape.replaceChildren();
  if (!items.length) {
    const empty = document.createElement("p");
    empty.className = "tape-empty";
    empty.textContent = "They’ll stack here as the game runs. Each one keeps the odds from the moment it appeared.";
    tape.append(empty);
    return;
  }
  for (const item of items) {
    const row = document.createElement("article");
    row.className = "row";
    const clock = document.createElement("span");
    clock.textContent = item.clock;
    const copy = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = item.title;
    const detail = document.createElement("div");
    detail.textContent = item.detail;
    copy.append(title, detail);
    const edge = document.createElement("em");
    edge.textContent = signedPoints(item.edge);
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Share";
    button.addEventListener("click", () => share(item.shareText));
    row.append(clock, copy, edge, button);
    tape.append(row);
  }
}

function paintReview(cards) {
  review.replaceChildren();
  for (const card of cards) {
    const article = document.createElement("article");
    const when = document.createElement("p");
    when.className = "when";
    when.textContent = card.when;
    const title = document.createElement("h3");
    title.textContent = card.title;
    const body = document.createElement("p");
    body.textContent = card.body;
    const mark = document.createElement("p");
    mark.className = "mark";
    mark.textContent = card.mark;
    article.append(when, title, body, mark);
    review.append(article);
  }
}

function showTab(name) {
  live.hidden = name !== "live";
  library.hidden = name !== "library";
  document.querySelectorAll("[data-tab]").forEach((button) => {
    button.classList.toggle("is-on", button.dataset.tab === name);
  });
}

async function share(text) {
  shareBody.textContent = text;
  shareSheet.hidden = false;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    shareBody.focus();
  }
}

function eyebrow(text) {
  const node = document.createElement("p");
  node.className = "eyebrow";
  node.textContent = text;
  return node;
}

function heading(text) {
  const node = document.createElement("h2");
  node.textContent = text;
  return node;
}

function paragraph(text) {
  const node = document.createElement("p");
  node.textContent = text;
  return node;
}

function stat(value, label) {
  const wrap = document.createElement("div");
  const strong = document.createElement("strong");
  strong.textContent = value;
  const span = document.createElement("span");
  span.textContent = label;
  wrap.append(strong, span);
  return wrap;
}

function pct(rate) {
  return `${(rate * 100).toFixed(1)}%`;
}

function signed(value) {
  return `${value > 0 ? "+" : ""}${value}`;
}

function signedPoints(edge) {
  const points = edge * 100;
  return `${points >= 0 ? "+" : ""}${points.toFixed(1)} pts`;
}

void poll();
setInterval(poll, 1000);
