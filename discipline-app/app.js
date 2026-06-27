const todayKey = new Date().toISOString().slice(0, 10);
const stateKey = "discipline-forge-state-v1";

const defaults = {
  intent: "",
  habits: [
    { id: crypto.randomUUID(), title: "Wake up on time", doneDates: [] },
    { id: crypto.randomUUID(), title: "Move for 20 minutes", doneDates: [] },
    { id: crypto.randomUUID(), title: "No impulse scrolling", doneDates: [] },
  ],
  commitments: [],
  friction: { trigger: "", replacement: "" },
  wins: [],
  completedDays: [],
  focusMinutes: 25,
};

let state = loadState();
let timerLength = state.focusMinutes * 60;
let timerRemaining = timerLength;
let timerId = null;

const els = {
  todayLabel: document.querySelector("#todayLabel"),
  scoreRing: document.querySelector("#scoreRing"),
  scoreValue: document.querySelector("#scoreValue"),
  intentInput: document.querySelector("#intentInput"),
  saveIntent: document.querySelector("#saveIntent"),
  streakDays: document.querySelector("#streakDays"),
  totalWins: document.querySelector("#totalWins"),
  timerDisplay: document.querySelector("#timerDisplay"),
  focusTask: document.querySelector("#focusTask"),
  startTimer: document.querySelector("#startTimer"),
  resetTimer: document.querySelector("#resetTimer"),
  habitForm: document.querySelector("#habitForm"),
  habitInput: document.querySelector("#habitInput"),
  habitList: document.querySelector("#habitList"),
  triggerInput: document.querySelector("#triggerInput"),
  replacementInput: document.querySelector("#replacementInput"),
  savePlan: document.querySelector("#savePlan"),
  commitmentForm: document.querySelector("#commitmentForm"),
  commitmentInput: document.querySelector("#commitmentInput"),
  commitmentList: document.querySelector("#commitmentList"),
  meterFill: document.querySelector("#meterFill"),
  winInput: document.querySelector("#winInput"),
  completeDay: document.querySelector("#completeDay"),
  history: document.querySelector("#history"),
  toast: document.querySelector("#toast"),
};

function loadState() {
  const raw = localStorage.getItem(stateKey);
  if (!raw) return structuredClone(defaults);

  try {
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(defaults),
      ...parsed,
      friction: { ...defaults.friction, ...(parsed.friction || {}) },
    };
  } catch {
    return structuredClone(defaults);
  }
}

function saveState(message) {
  localStorage.setItem(stateKey, JSON.stringify(state));
  render();
  if (message) showToast(message);
}

function isDoneToday(item) {
  return item.doneDates.includes(todayKey);
}

function setDoneToday(item, done) {
  if (done) {
    item.doneDates = Array.from(new Set([...item.doneDates, todayKey]));
  } else {
    item.doneDates = item.doneDates.filter((date) => date !== todayKey);
  }
}

function getDailyScore() {
  const habitCount = state.habits.length;
  const habitDone = state.habits.filter(isDoneToday).length;
  const commitmentsDue = state.commitments.filter((item) => item.date === todayKey);
  const commitmentsDone = commitmentsDue.filter((item) => item.done).length;
  const total = habitCount + commitmentsDue.length + 1;
  const done = habitDone + commitmentsDone + (state.completedDays.includes(todayKey) ? 1 : 0);
  return total === 0 ? 0 : Math.round((done / total) * 100);
}

function getStreak() {
  let streak = 0;
  const day = new Date();

  while (true) {
    const key = day.toISOString().slice(0, 10);
    if (!state.completedDays.includes(key)) break;
    streak += 1;
    day.setDate(day.getDate() - 1);
  }

  return streak;
}

function formatTimer(seconds) {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, "0");
  const secs = (seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${secs}`;
}

function renderHabits() {
  els.habitList.innerHTML = "";

  state.habits.forEach((habit) => {
    const item = document.createElement("li");
    item.className = `habit ${isDoneToday(habit) ? "done" : ""}`;
    item.innerHTML = `
      <button class="check" aria-label="Toggle ${escapeHtml(habit.title)}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg>
      </button>
      <span class="item-title">${escapeHtml(habit.title)}</span>
      <button class="delete" aria-label="Delete ${escapeHtml(habit.title)}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>
      </button>
    `;

    item.querySelector(".check").addEventListener("click", () => {
      setDoneToday(habit, !isDoneToday(habit));
      saveState(isDoneToday(habit) ? "Habit checked." : "Habit reopened.");
    });

    item.querySelector(".delete").addEventListener("click", () => {
      state.habits = state.habits.filter((entry) => entry.id !== habit.id);
      saveState("Habit removed.");
    });

    els.habitList.appendChild(item);
  });
}

function renderCommitments() {
  els.commitmentList.innerHTML = "";
  const todays = state.commitments.filter((item) => item.date === todayKey);

  todays.forEach((commitment) => {
    const item = document.createElement("li");
    item.className = `commitment ${commitment.done ? "done" : ""}`;
    item.innerHTML = `
      <button class="check" aria-label="Toggle ${escapeHtml(commitment.title)}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg>
      </button>
      <span class="item-title">${escapeHtml(commitment.title)}</span>
      <button class="delete" aria-label="Delete ${escapeHtml(commitment.title)}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>
      </button>
    `;

    item.querySelector(".check").addEventListener("click", () => {
      commitment.done = !commitment.done;
      saveState(commitment.done ? "Promise kept." : "Promise reopened.");
    });

    item.querySelector(".delete").addEventListener("click", () => {
      state.commitments = state.commitments.filter((entry) => entry.id !== commitment.id);
      saveState("Commitment removed.");
    });

    els.commitmentList.appendChild(item);
  });
}

function renderHistory() {
  els.history.innerHTML = "";
  state.wins
    .slice()
    .reverse()
    .slice(0, 4)
    .forEach((win) => {
      const item = document.createElement("div");
      item.className = "history-item";
      item.textContent = `${win.date}: ${win.text}`;
      els.history.appendChild(item);
    });
}

function render() {
  els.todayLabel.textContent = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date());
  els.intentInput.value = state.intent;
  els.triggerInput.value = state.friction.trigger;
  els.replacementInput.value = state.friction.replacement;
  els.streakDays.textContent = getStreak();
  els.totalWins.textContent = state.wins.length;

  const score = getDailyScore();
  els.scoreValue.textContent = `${score}%`;
  els.scoreRing.style.strokeDashoffset = 314 - (314 * score) / 100;
  els.meterFill.style.width = `${score}%`;

  renderHabits();
  renderCommitments();
  renderHistory();
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("show");
  window.clearTimeout(showToast.timeout);
  showToast.timeout = window.setTimeout(() => els.toast.classList.remove("show"), 1800);
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (char) => {
    const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    return entities[char];
  });
}

document.querySelectorAll(".segmented button").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".segmented button").forEach((entry) => entry.classList.remove("active"));
    button.classList.add("active");
    state.focusMinutes = Number(button.dataset.minutes);
    timerLength = state.focusMinutes * 60;
    timerRemaining = timerLength;
    els.timerDisplay.textContent = formatTimer(timerRemaining);
    saveState();
  });
});

els.saveIntent.addEventListener("click", () => {
  state.intent = els.intentInput.value.trim();
  saveState("Identity saved.");
});

els.intentInput.addEventListener("blur", () => {
  state.intent = els.intentInput.value.trim();
  saveState();
});

els.savePlan.addEventListener("click", () => {
  state.friction.trigger = els.triggerInput.value.trim();
  state.friction.replacement = els.replacementInput.value.trim();
  saveState("Plan locked.");
});

els.habitForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = els.habitInput.value.trim();
  if (!title) return;
  state.habits.push({ id: crypto.randomUUID(), title, doneDates: [] });
  els.habitInput.value = "";
  saveState("Habit added.");
});

els.commitmentForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = els.commitmentInput.value.trim();
  if (!title) return;
  state.commitments.push({ id: crypto.randomUUID(), title, date: todayKey, done: false });
  els.commitmentInput.value = "";
  saveState("Commitment added.");
});

els.startTimer.addEventListener("click", () => {
  if (timerId) {
    window.clearInterval(timerId);
    timerId = null;
    els.startTimer.lastChild.textContent = " Start";
    showToast("Focus paused.");
    return;
  }

  els.startTimer.lastChild.textContent = " Pause";
  timerId = window.setInterval(() => {
    timerRemaining -= 1;
    els.timerDisplay.textContent = formatTimer(timerRemaining);

    if (timerRemaining <= 0) {
      window.clearInterval(timerId);
      timerId = null;
      timerRemaining = timerLength;
      els.timerDisplay.textContent = formatTimer(timerRemaining);
      els.startTimer.lastChild.textContent = " Start";
      const task = els.focusTask.value.trim() || "Focus block";
      state.wins.push({ date: todayKey, text: `${task} completed` });
      els.focusTask.value = "";
      saveState("Focus block logged.");
    }
  }, 1000);
});

els.resetTimer.addEventListener("click", () => {
  window.clearInterval(timerId);
  timerId = null;
  timerRemaining = timerLength;
  els.timerDisplay.textContent = formatTimer(timerRemaining);
  els.startTimer.lastChild.textContent = " Start";
});

els.completeDay.addEventListener("click", () => {
  const win = els.winInput.value.trim();
  if (win) {
    state.wins.push({ date: todayKey, text: win });
    els.winInput.value = "";
  }
  if (!state.completedDays.includes(todayKey)) state.completedDays.push(todayKey);
  saveState("Day completed.");
});

document.querySelector(`.segmented button[data-minutes="${state.focusMinutes}"]`)?.classList.add("active");
document.querySelectorAll(".segmented button").forEach((button) => {
  button.classList.toggle("active", Number(button.dataset.minutes) === state.focusMinutes);
});
els.timerDisplay.textContent = formatTimer(timerRemaining);
render();
