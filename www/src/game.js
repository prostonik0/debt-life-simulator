"use strict";

const STORAGE_KEY = "debt-life-simulator-save-v1";
const SETTINGS_KEY = "debt-life-simulator-settings-v1";
const TUTORIAL_KEY = "debt-life-simulator-tutorial-complete-v1";

const LANGUAGES = [
  { code: "en", labelKey: "language.en" },
  { code: "uk", labelKey: "language.uk" },
  { code: "ru", labelKey: "language.ru" },
  { code: "pl", labelKey: "language.pl" },
  { code: "de", labelKey: "language.de" },
  { code: "es", labelKey: "language.es" },
];

const SUPPORTED_LANGUAGE_CODES = LANGUAGES.map((language) => language.code);

const LIFESTYLES = {
  factory: {
    startDebt: 12000,
    startMoney: 0,
    startStress: 18,
    idleIncome: 1.4,
    debtGrowth: 34,
    risk: 0.23,
    workIncome: [18, 25],
    sideIncome: [44, 78],
    workStress: 3.4,
    sideStress: 7.5,
    stressDrift: 1.0,
    upgradeBase: 150,
    upgradeGain: 0.7,
    events: ["overtime", "salaryDelay", "injuryBill", "randomBonus"],
  },
  freelancer: {
    startDebt: 10500,
    startMoney: 0,
    startStress: 24,
    idleIncome: 0.9,
    debtGrowth: 31,
    risk: 0.34,
    workIncome: [12, 44],
    sideIncome: [30, 128],
    workStress: 4.7,
    sideStress: 8.5,
    stressDrift: 1.2,
    upgradeBase: 130,
    upgradeGain: 0.9,
    events: ["clientDelay", "equipmentBreak", "rushJob", "randomBonus"],
  },
  illegal: {
    startDebt: 15000,
    startMoney: 0,
    startStress: 32,
    idleIncome: 0.6,
    debtGrowth: 45,
    risk: 0.56,
    workIncome: [34, 74],
    sideIncome: [98, 260],
    workStress: 7.6,
    sideStress: 14,
    stressDrift: 1.7,
    upgradeBase: 240,
    upgradeGain: 1.25,
    events: ["policePressure", "luckyRun", "betrayal", "riskyOffer"],
  },
  student: {
    startDebt: 18000,
    startMoney: 0,
    startStress: 28,
    idleIncome: 0.45,
    debtGrowth: 28,
    risk: 0.29,
    workIncome: [8, 21],
    sideIncome: [22, 58],
    workStress: 4.2,
    sideStress: 7.8,
    stressDrift: 1.35,
    upgradeBase: 95,
    upgradeGain: 0.55,
    events: ["grant", "tuitionBill", "partTimeCut", "randomBonus"],
  },
};

const COMMON_EVENTS = ["fine", "equipmentBreak", "debtCollector", "riskyOffer", "randomBonus"];

const TUTORIAL_STEPS = [
  { at: 4, key: "tutorial.money" },
  { at: 10, key: "tutorial.debt" },
  { at: 18, key: "tutorial.stress" },
  { at: 30, key: "tutorial.work" },
  { at: 44, key: "tutorial.risk" },
];

let state = null;
let tickTimer = 0;
let debtTimer = 0;
let eventTimer = 0;
let autosaveTimer = 0;
let currentLanguage = "en";
let fallbackTranslations = {};
let translations = {};
let translationCache = {};

const dom = {
  menuScreen: document.getElementById("menuScreen"),
  gameScreen: document.getElementById("gameScreen"),
  languageSelect: document.getElementById("languageSelect"),
  resumeBtn: document.getElementById("resumeBtn"),
  lifestyleCards: document.querySelectorAll("[data-lifestyle]"),
  lifeLabel: document.getElementById("lifeLabel"),
  dayValue: document.getElementById("dayValue"),
  moneyValue: document.getElementById("moneyValue"),
  debtValue: document.getElementById("debtValue"),
  stressValue: document.getElementById("stressValue"),
  stressFill: document.getElementById("stressFill"),
  incomeValue: document.getElementById("incomeValue"),
  debtGrowthValue: document.getElementById("debtGrowthValue"),
  eventRiskValue: document.getElementById("eventRiskValue"),
  incomeLevelValue: document.getElementById("incomeLevelValue"),
  paidValue: document.getElementById("paidValue"),
  eventLog: document.getElementById("eventLog"),
  workBtn: document.getElementById("workBtn"),
  sideJobBtn: document.getElementById("sideJobBtn"),
  payDebtBtn: document.getElementById("payDebtBtn"),
  upgradeBtn: document.getElementById("upgradeBtn"),
  workHint: document.getElementById("workHint"),
  sideJobHint: document.getElementById("sideJobHint"),
  payDebtHint: document.getElementById("payDebtHint"),
  upgradeHint: document.getElementById("upgradeHint"),
  soundBtn: document.getElementById("soundBtn"),
  saveBtn: document.getElementById("saveBtn"),
  menuBtn: document.getElementById("menuBtn"),
  toastStack: document.getElementById("toastStack"),
  eventModal: document.getElementById("eventModal"),
  modalTone: document.getElementById("modalTone"),
  modalTitle: document.getElementById("modalTitle"),
  modalBody: document.getElementById("modalBody"),
  modalActions: document.getElementById("modalActions"),
  endOverlay: document.getElementById("endOverlay"),
  endTone: document.getElementById("endTone"),
  endTitle: document.getElementById("endTitle"),
  endBody: document.getElementById("endBody"),
  restartBtn: document.getElementById("restartBtn"),
};

const settings = loadSettings();
settings.language = normalizeLanguage(settings.language || preferredLanguage());

const AudioKit = {
  ctx: null,
  get enabled() {
    return settings.sound !== false;
  },
  unlock() {
    if (!this.enabled || this.ctx) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    this.ctx = new AudioContext();
  },
  play(type) {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const tones = {
      click: [150, 210, 0.055],
      good: [420, 620, 0.095],
      bad: [180, 88, 0.16],
      debt: [95, 72, 0.18],
      win: [320, 720, 0.32],
    };
    const tone = tones[type] || tones.click;

    osc.type = type === "bad" || type === "debt" ? "sawtooth" : "sine";
    osc.frequency.setValueAtTime(tone[0], now);
    osc.frequency.exponentialRampToValueAtTime(tone[1], now + tone[2]);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + tone[2]);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + tone[2] + 0.02);
  },
};

function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || { sound: true };
  } catch {
    return { sound: true };
  }
}

function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function preferredLanguage() {
  const browserLanguage = (navigator.language || "en").slice(0, 2).toLowerCase();
  return normalizeLanguage(browserLanguage);
}

function normalizeLanguage(language) {
  return SUPPORTED_LANGUAGE_CODES.includes(language) ? language : "en";
}

async function fetchLocale(language) {
  if (translationCache[language]) return translationCache[language];
  const response = await fetch(`locales/${language}.json`);
  if (!response.ok) throw new Error(`Missing locale: ${language}`);
  translationCache[language] = await response.json();
  return translationCache[language];
}

async function loadLanguage(language) {
  const code = normalizeLanguage(language);
  try {
    fallbackTranslations = await fetchLocale("en");
    translations = code === "en" ? fallbackTranslations : { ...fallbackTranslations, ...(await fetchLocale(code)) };
    currentLanguage = code;
  } catch {
    translations = fallbackTranslations;
    currentLanguage = "en";
  }
}

async function setLanguage(language, options = {}) {
  await loadLanguage(language);
  settings.language = currentLanguage;
  if (options.save !== false) saveSettings();
  applyTranslations();
  renderMenu();
  if (state) render();
}

function t(key, vars = {}) {
  const template = translations[key] || fallbackTranslations[key] || key;
  return template.replace(/\{(\w+)\}/g, (_, name) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : "",
  );
}

function applyTranslations() {
  document.documentElement.lang = currentLanguage;
  document.title = t("app.title");

  document.querySelectorAll("[data-i18n]").forEach((node) => {
    node.textContent = t(node.dataset.i18n);
  });

  document.querySelectorAll("[data-i18n-aria-label]").forEach((node) => {
    node.setAttribute("aria-label", t(node.dataset.i18nAriaLabel));
  });

  renderLanguageSelect();
}

function renderLanguageSelect() {
  dom.languageSelect.innerHTML = "";
  LANGUAGES.forEach((language) => {
    const option = document.createElement("option");
    option.value = language.code;
    option.textContent = t(language.labelKey);
    dom.languageSelect.appendChild(option);
  });
  dom.languageSelect.value = currentLanguage;
}

function profile() {
  return LIFESTYLES[state.lifestyle];
}

function lifestyleName(lifestyle = state.lifestyle) {
  return t(`lifestyle.${lifestyle}.name`);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function money(value) {
  const sign = value < 0 ? "-" : "";
  const amount = Math.abs(value).toLocaleString(currentLanguage, { maximumFractionDigits: 0 });
  return `${sign}$${amount}`;
}

function rate(value) {
  return t("format.rate", { amount: `$${value.toFixed(2)}` });
}

function showScreen(screen) {
  dom.menuScreen.classList.toggle("screen-active", screen === "menu");
  dom.gameScreen.classList.toggle("screen-active", screen === "game");
}

function hasSave() {
  return Boolean(localStorage.getItem(STORAGE_KEY));
}

function renderMenu() {
  dom.resumeBtn.classList.toggle("hidden", !hasSave());
}

function isTutorialComplete() {
  return localStorage.getItem(TUTORIAL_KEY) === "true";
}

function completeTutorial() {
  localStorage.setItem(TUTORIAL_KEY, "true");
}

function createState(lifestyle) {
  const p = LIFESTYLES[lifestyle];
  return {
    version: 2,
    lifestyle,
    day: 1,
    elapsed: 0,
    money: p.startMoney,
    debt: p.startDebt,
    stress: p.startStress,
    incomeLevel: 1,
    upgradeCost: p.upgradeBase,
    paidTotal: 0,
    earnedTotal: 0,
    tutorialIndex: 0,
    lastTick: Date.now(),
    lastSaved: Date.now(),
    log: [],
  };
}

function normalizeState() {
  state.version = 2;
  state.log = Array.isArray(state.log) ? state.log : [];
  state.tutorialIndex = Number.isFinite(state.tutorialIndex) ? state.tutorialIndex : 0;
  state.elapsed = Number.isFinite(state.elapsed) ? state.elapsed : 0;
  state.day = Number.isFinite(state.day) ? state.day : 1;
}

function startNewRun(lifestyle) {
  state = createState(lifestyle);
  addLog("log.start", "risk", { amount: money(state.debt) });
  showScreen("game");
  startTimers();
  render();
  saveGame();
  toast(t("toast.firstDay", { life: lifestyleName(lifestyle) }), "risk");
  AudioKit.play("debt");
}

function resumeRun() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return;

  try {
    state = JSON.parse(raw);
    normalizeState();
  } catch {
    localStorage.removeItem(STORAGE_KEY);
    renderMenu();
    return;
  }

  state.lastTick = Date.now();
  applyOfflineProgress();
  showScreen("game");
  startTimers();
  render();
  toast(t("toast.saveLoaded"), "good");
}

function applyOfflineProgress() {
  const p = profile();
  const secondsAway = clamp((Date.now() - (state.lastSaved || Date.now())) / 1000, 0, 7200);
  if (secondsAway < 30) return;

  const earned = incomePerSecond() * secondsAway * 0.35;
  const debtGain = Math.floor(secondsAway / 5) * p.debtGrowth;
  state.money += earned;
  state.debt += debtGain;
  state.earnedTotal += earned;
  addStress(clamp(secondsAway / 240, 2, 24));
  addLog("log.offline", "risk", { earned: money(earned), debt: money(debtGain) });
}

function saveGame() {
  if (!state) return;
  state.lastSaved = Date.now();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function startTimers() {
  stopTimers();
  state.lastTick = Date.now();
  tickTimer = window.setInterval(tick, 1000);
  debtTimer = window.setInterval(applyDebtPulse, 5000);
  eventTimer = window.setInterval(maybeTriggerEvent, 8000);
  autosaveTimer = window.setInterval(saveGame, 5000);
}

function stopTimers() {
  window.clearInterval(tickTimer);
  window.clearInterval(debtTimer);
  window.clearInterval(eventTimer);
  window.clearInterval(autosaveTimer);
}

function stressEfficiency() {
  return clamp(1 - Math.max(0, state.stress - 70) * 0.011, 0.52, 1);
}

function incomePerSecond() {
  const p = profile();
  return (p.idleIncome + (state.incomeLevel - 1) * p.upgradeGain) * stressEfficiency();
}

function manualMultiplier() {
  return (1 + (state.incomeLevel - 1) * 0.13) * stressEfficiency();
}

function eventRisk() {
  return clamp(profile().risk + state.stress / 260, 0.12, 0.78);
}

function addStress(amount) {
  state.stress = clamp(state.stress + amount, 0, 100);
}

function tick() {
  if (!state) return;
  const now = Date.now();
  const delta = clamp((now - state.lastTick) / 1000, 0.25, 5);
  state.lastTick = now;

  const earned = incomePerSecond() * delta;
  state.money += earned;
  state.earnedTotal += earned;
  state.elapsed += delta;
  state.day = 1 + Math.floor(state.elapsed / 60);

  addStress((profile().stressDrift / 24) * delta);
  if (state.money < 0) addStress(0.16 * delta);

  maybeShowTutorial();
  render();
  checkEnd();
}

function maybeShowTutorial() {
  if (!state || isTutorialComplete()) return;
  const step = TUTORIAL_STEPS[state.tutorialIndex || 0];
  if (!step) {
    completeTutorial();
    return;
  }

  if (state.elapsed < step.at || !dom.eventModal.classList.contains("hidden")) return;

  toast(t(step.key), "tutorial", 5200);
  state.tutorialIndex += 1;
  if (state.tutorialIndex >= TUTORIAL_STEPS.length) completeTutorial();
  saveGame();
}

function applyDebtPulse() {
  if (!state) return;
  const p = profile();
  const growth = Math.round(p.debtGrowth * (1 + state.debt / 120000) * (1 + state.stress / 480));
  state.debt += growth;
  addStress(p.stressDrift + (state.money < 0 ? 1.5 : 0));
  addLog("log.interest", "bad", { amount: money(growth) });
  toast(t("toast.debtGrew", { amount: money(growth) }), "bad");
  pulseDanger();
  vibrate(24);
  AudioKit.play("debt");
  render();
  checkEnd();
}

function maybeTriggerEvent() {
  if (!state || dom.eventModal.classList.contains("hidden") === false) return;
  if (Math.random() > eventRisk()) return;
  triggerRandomEvent();
}

function triggerRandomEvent() {
  const pool = [...COMMON_EVENTS, ...profile().events];
  const id = pool[Math.floor(Math.random() * pool.length)];
  const event = EVENT_FACTORIES[id]();

  if (event.choices) {
    openChoiceEvent(event);
    return;
  }

  const result = event.apply();
  showEventResult(event, result, event.tone);
  AudioKit.play(event.tone === "good" ? "good" : "bad");
  vibrate(event.tone === "good" ? 12 : 36);
  render();
  checkEnd();
}

const EVENT_FACTORIES = {
  fine: () => {
    const cost = Math.round(randomBetween(120, 360));
    return {
      titleKey: "event.fine.title",
      tone: "bad",
      apply() {
        state.money -= cost;
        addStress(7);
        return { key: "event.fine.result", vars: { amount: money(cost) } };
      },
    };
  },
  equipmentBreak: () => {
    const cost = Math.round(randomBetween(150, 420));
    return {
      titleKey: "event.equipmentBreak.title",
      tone: "bad",
      apply() {
        state.money -= cost;
        addStress(8);
        return { key: "event.equipmentBreak.result", vars: { amount: money(cost) } };
      },
    };
  },
  debtCollector: () => {
    const added = Math.round(randomBetween(180, 430));
    return {
      titleKey: "event.debtCollector.title",
      tone: "bad",
      apply() {
        state.debt += added;
        addStress(9);
        return { key: "event.debtCollector.result", vars: { amount: money(added) } };
      },
    };
  },
  randomBonus: () => {
    const gain = Math.round(randomBetween(90, 310));
    return {
      titleKey: "event.randomBonus.title",
      tone: "good",
      apply() {
        state.money += gain;
        state.earnedTotal += gain;
        addStress(-5);
        return { key: "event.randomBonus.result", vars: { amount: money(gain) } };
      },
    };
  },
  riskyOffer: () => ({
    titleKey: "event.riskyOffer.title",
    tone: "risk",
    bodyKey: "event.riskyOffer.body",
    choices: [
      {
        labelKey: "event.riskyOffer.take",
        tone: "risk",
        apply() {
          if (Math.random() < 0.58 - profile().risk * 0.16) {
            const gain = Math.round(randomBetween(260, 760));
            state.money += gain;
            state.earnedTotal += gain;
            addStress(7);
            return { key: "event.riskyOffer.success", vars: { amount: money(gain) } };
          }
          const cost = Math.round(randomBetween(280, 820));
          state.money -= cost;
          addStress(15);
          return { key: "event.riskyOffer.fail", vars: { amount: money(cost) } };
        },
      },
      {
        labelKey: "event.riskyOffer.decline",
        tone: "good",
        apply() {
          addStress(-3);
          return { key: "event.riskyOffer.declineResult", vars: {} };
        },
      },
    ],
  }),
  overtime: () => {
    const gain = Math.round(randomBetween(120, 230));
    return {
      titleKey: "event.overtime.title",
      tone: "risk",
      apply() {
        state.money += gain;
        state.earnedTotal += gain;
        addStress(8);
        return { key: "event.overtime.result", vars: { amount: money(gain) } };
      },
    };
  },
  salaryDelay: () => ({
    titleKey: "event.salaryDelay.title",
    tone: "bad",
    apply() {
      state.money -= 80;
      addStress(7);
      return { key: "event.salaryDelay.result", vars: {} };
    },
  }),
  injuryBill: () => {
    const cost = Math.round(randomBetween(180, 390));
    return {
      titleKey: "event.injuryBill.title",
      tone: "bad",
      apply() {
        state.money -= cost;
        addStress(10);
        return { key: "event.injuryBill.result", vars: { amount: money(cost) } };
      },
    };
  },
  clientDelay: () => ({
    titleKey: "event.clientDelay.title",
    tone: "bad",
    apply() {
      state.money -= 95;
      addStress(8);
      return { key: "event.clientDelay.result", vars: {} };
    },
  }),
  rushJob: () => {
    const gain = Math.round(randomBetween(190, 420));
    return {
      titleKey: "event.rushJob.title",
      tone: "risk",
      apply() {
        state.money += gain;
        state.earnedTotal += gain;
        addStress(9);
        return { key: "event.rushJob.result", vars: { amount: money(gain) } };
      },
    };
  },
  policePressure: () => {
    const cost = Math.round(randomBetween(300, 780));
    return {
      titleKey: "event.policePressure.title",
      tone: "bad",
      apply() {
        state.money -= cost;
        addStress(14);
        return { key: "event.policePressure.result", vars: { amount: money(cost) } };
      },
    };
  },
  luckyRun: () => {
    const gain = Math.round(randomBetween(350, 960));
    return {
      titleKey: "event.luckyRun.title",
      tone: "good",
      apply() {
        state.money += gain;
        state.earnedTotal += gain;
        addStress(6);
        return { key: "event.luckyRun.result", vars: { amount: money(gain) } };
      },
    };
  },
  betrayal: () => {
    const cost = Math.round(randomBetween(420, 1100));
    return {
      titleKey: "event.betrayal.title",
      tone: "bad",
      apply() {
        state.money -= cost;
        state.debt += Math.round(cost * 0.35);
        addStress(16);
        return { key: "event.betrayal.result", vars: { amount: money(cost) } };
      },
    };
  },
  grant: () => {
    const gain = Math.round(randomBetween(180, 520));
    return {
      titleKey: "event.grant.title",
      tone: "good",
      apply() {
        state.money += gain;
        state.earnedTotal += gain;
        addStress(-9);
        return { key: "event.grant.result", vars: { amount: money(gain) } };
      },
    };
  },
  tuitionBill: () => {
    const added = Math.round(randomBetween(260, 620));
    return {
      titleKey: "event.tuitionBill.title",
      tone: "bad",
      apply() {
        state.debt += added;
        addStress(8);
        return { key: "event.tuitionBill.result", vars: { amount: money(added) } };
      },
    };
  },
  partTimeCut: () => ({
    titleKey: "event.partTimeCut.title",
    tone: "bad",
    apply() {
      state.money -= 70;
      addStress(7);
      return { key: "event.partTimeCut.result", vars: {} };
    },
  }),
};

function eventText(event, result) {
  return t("log.event", {
    title: t(event.titleKey),
    result: t(result.key, result.vars || {}),
  });
}

function showEventResult(event, result, tone) {
  addEventLog(event, result, tone);
  toast(eventText(event, result), tone);
}

function addEventLog(event, result, tone = "neutral") {
  if (!state) return;
  state.log.unshift({
    day: state.day,
    type: "event",
    titleKey: event.titleKey,
    resultKey: result.key,
    vars: result.vars || {},
    tone,
  });
  state.log = state.log.slice(0, 8);
}

function openChoiceEvent(event) {
  dom.modalTone.textContent = t("modal.offer");
  dom.modalTitle.textContent = t(event.titleKey);
  dom.modalBody.textContent = t(event.bodyKey);
  dom.modalActions.innerHTML = "";

  event.choices.forEach((choice) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "button";
    button.textContent = t(choice.labelKey);
    button.addEventListener("click", () => {
      dom.eventModal.classList.add("hidden");
      const result = choice.apply();
      const tone = choice.tone || event.tone;
      showEventResult(event, result, tone);
      AudioKit.play(tone === "good" ? "good" : "bad");
      vibrate(tone === "good" ? 12 : 36);
      render();
      checkEnd();
    });
    dom.modalActions.appendChild(button);
  });

  dom.eventModal.classList.remove("hidden");
  AudioKit.play("debt");
  vibrate(20);
}

function work() {
  if (!state) return;
  const p = profile();
  const earned = Math.round(randomBetween(p.workIncome[0], p.workIncome[1]) * manualMultiplier());
  state.money += earned;
  state.earnedTotal += earned;
  addStress(randomBetween(p.workStress * 0.7, p.workStress * 1.2));
  addLog("log.workPaid", "good", { amount: money(earned) });
  AudioKit.play("click");
  render();
  checkEnd();
}

function sideJob() {
  if (!state) return;
  const p = profile();
  if (Math.random() < p.risk * 0.28) {
    const loss = Math.round(randomBetween(80, 260) * (1 + p.risk));
    state.money -= loss;
    addStress(p.sideStress + 7);
    addLog("log.sideJobFailed", "bad", { amount: money(loss) });
    toast(t("log.sideJobFailed", { amount: money(loss) }), "bad");
    AudioKit.play("bad");
  } else {
    const earned = Math.round(randomBetween(p.sideIncome[0], p.sideIncome[1]) * manualMultiplier());
    state.money += earned;
    state.earnedTotal += earned;
    addStress(randomBetween(p.sideStress * 0.8, p.sideStress * 1.25));
    addLog("log.sideJobPaid", "good", { amount: money(earned) });
    AudioKit.play("good");
  }
  render();
  checkEnd();
}

function payDebt() {
  if (!state) return;
  const amount = Math.min(100, Math.max(0, Math.floor(state.money)), state.debt);
  if (amount <= 0) {
    toast(t("toast.noCash"), "bad");
    AudioKit.play("bad");
    return;
  }

  state.money -= amount;
  state.debt -= amount;
  state.paidTotal += amount;
  addStress(-clamp(amount / 20, 3, 9));
  addLog("log.paidDebt", "good", { amount: money(amount) });
  AudioKit.play("good");
  render();
  checkEnd();
}

function upgradeIncome() {
  if (!state) return;
  if (state.money < state.upgradeCost) {
    toast(t("toast.need", { amount: money(state.upgradeCost) }), "bad");
    AudioKit.play("bad");
    return;
  }

  state.money -= state.upgradeCost;
  state.incomeLevel += 1;
  state.upgradeCost = Math.round(state.upgradeCost * 1.72 + 40);
  addStress(2);
  addLog("log.upgradedLevel", "good", { level: state.incomeLevel });
  toast(t("toast.incomeImproved"), "good");
  AudioKit.play("good");
  render();
}

function addLog(key, tone = "neutral", vars = {}) {
  if (!state) return;
  state.log.unshift({ day: state.day, key, vars, tone });
  state.log = state.log.slice(0, 8);
}

function formatLogMessage(entry) {
  if (entry.type === "event") {
    return t("log.event", {
      title: t(entry.titleKey),
      result: t(entry.resultKey, entry.vars || {}),
    });
  }
  if (entry.key) return t(entry.key, entry.vars || {});
  return entry.text || "";
}

function toast(message, tone = "neutral", duration = 3600) {
  const node = document.createElement("div");
  node.className = `toast ${tone}`;
  node.textContent = message;
  dom.toastStack.appendChild(node);
  window.setTimeout(() => {
    node.remove();
  }, duration);
}

function pulseDanger() {
  document.body.classList.remove("danger-pulse");
  window.setTimeout(() => {
    document.body.classList.add("danger-pulse");
  }, 0);
  window.setTimeout(() => {
    document.body.classList.remove("danger-pulse");
  }, 440);
}

function vibrate(ms) {
  if ("vibrate" in navigator) {
    navigator.vibrate(ms);
  }
}

function render() {
  if (!state) return;
  const p = profile();
  const risk = Math.round(eventRisk() * 100);
  const stress = Math.round(state.stress);

  dom.lifeLabel.textContent = lifestyleName();
  dom.dayValue.textContent = String(state.day);
  dom.moneyValue.textContent = money(state.money);
  dom.debtValue.textContent = money(state.debt);
  dom.stressValue.textContent = String(stress);
  dom.incomeValue.textContent = rate(incomePerSecond());
  dom.debtGrowthValue.textContent = t("format.debtGrowth", { amount: money(p.debtGrowth) });
  dom.eventRiskValue.textContent = `${risk}%`;
  dom.incomeLevelValue.textContent = String(state.incomeLevel);
  dom.paidValue.textContent = money(state.paidTotal);

  dom.stressFill.style.width = `${clamp(stress, 0, 100)}%`;
  dom.stressFill.classList.toggle("warning", stress >= 55 && stress < 82);
  dom.stressFill.classList.toggle("danger", stress >= 82);

  const workMin = Math.round(p.workIncome[0] * manualMultiplier());
  const workMax = Math.round(p.workIncome[1] * manualMultiplier());
  const sideMin = Math.round(p.sideIncome[0] * manualMultiplier());
  const sideMax = Math.round(p.sideIncome[1] * manualMultiplier());
  dom.workHint.textContent = `${money(workMin)}-${money(workMax)}`;
  dom.sideJobHint.textContent = `${money(sideMin)}-${money(sideMax)}`;
  dom.payDebtHint.textContent = money(Math.min(100, Math.max(0, Math.floor(state.money)), state.debt));
  dom.upgradeHint.textContent = money(state.upgradeCost);

  dom.payDebtBtn.disabled = state.money <= 0 || state.debt <= 0;
  dom.upgradeBtn.disabled = state.money < state.upgradeCost;
  dom.soundBtn.textContent = t(settings.sound === false ? "controls.soundOff" : "controls.soundOn");

  dom.eventLog.innerHTML = "";
  state.log.forEach((entry) => {
    const li = document.createElement("li");
    li.className = entry.tone;
    li.textContent = t("log.entry", {
      day: entry.day,
      text: formatLogMessage(entry),
    });
    dom.eventLog.appendChild(li);
  });
}

function checkEnd() {
  if (!state) return;
  if (state.debt <= 0) {
    endRun("free");
    return;
  }
  if (state.stress >= 100) {
    endRun("collapse");
    return;
  }
  if (state.debt >= profile().startDebt * 3) {
    endRun("spiral");
    return;
  }
  if (state.money <= -1200) {
    endRun("bankrupt");
  }
}

function endRun(type) {
  stopTimers();
  localStorage.removeItem(STORAGE_KEY);
  dom.endTone.textContent = t(type === "free" ? "modal.runComplete" : "modal.runEnded");
  dom.endTitle.textContent = t(`end.${type}.title`);
  dom.endBody.textContent = t(`end.${type}.body`);
  dom.endOverlay.classList.remove("hidden");
  AudioKit.play(type === "free" ? "win" : "bad");
  state = null;
  renderMenu();
}

function returnToMenu() {
  stopTimers();
  if (state) saveGame();
  state = null;
  dom.endOverlay.classList.add("hidden");
  showScreen("menu");
  renderMenu();
}

function toggleSound() {
  settings.sound = settings.sound === false;
  saveSettings();
  render();
  AudioKit.play("click");
}

function bindEvents() {
  dom.languageSelect.addEventListener("change", async () => {
    await setLanguage(dom.languageSelect.value);
    AudioKit.play("click");
  });

  dom.lifestyleCards.forEach((card) => {
    card.addEventListener("click", () => {
      AudioKit.unlock();
      startNewRun(card.dataset.lifestyle);
    });
  });

  dom.resumeBtn.addEventListener("click", () => {
    AudioKit.unlock();
    resumeRun();
  });

  dom.workBtn.addEventListener("click", () => {
    AudioKit.unlock();
    work();
  });
  dom.sideJobBtn.addEventListener("click", () => {
    AudioKit.unlock();
    sideJob();
  });
  dom.payDebtBtn.addEventListener("click", () => {
    AudioKit.unlock();
    payDebt();
  });
  dom.upgradeBtn.addEventListener("click", () => {
    AudioKit.unlock();
    upgradeIncome();
  });
  dom.soundBtn.addEventListener("click", toggleSound);
  dom.saveBtn.addEventListener("click", () => {
    saveGame();
    toast(t("toast.saved"), "good");
    AudioKit.play("good");
  });
  dom.menuBtn.addEventListener("click", returnToMenu);
  dom.restartBtn.addEventListener("click", returnToMenu);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) saveGame();
  });

  window.addEventListener("beforeunload", saveGame);
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("service-worker.js").catch(() => {});
  });
}

async function init() {
  await setLanguage(settings.language, { save: false });
  saveSettings();
  bindEvents();
  registerServiceWorker();
}

init();
