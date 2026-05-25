const DEFAULT_STATS = {
  total: 0,
  correct: 0,
  tries: 0,
  xp: 0,
  stars: 0,
  level: 1,
  dailyCorrect: 0,
  tables: {},
  earned: {}
};

const state = {
  current: null,
  answeredOnce: false,
  streak: 0,
  audioContext: null,
  stats: loadStats()
};

const screens = {
  home: document.getElementById('homeScreen'),
  quiz: document.getElementById('quizScreen'),
  stats: document.getElementById('statsScreen'),
  badges: document.getElementById('badgesScreen')
};

const els = {
  questionTitle: document.getElementById('questionTitle'),
  coachMessage: document.getElementById('coachMessage'),
  arrayGrid: document.getElementById('arrayGrid'),
  arrayLabel: document.getElementById('arrayLabel'),
  answerInput: document.getElementById('answerInput'),
  learnPanel: document.getElementById('learnPanel'),
  specificHint: document.getElementById('specificHint'),
  generalRule: document.getElementById('generalRule'),
  confetti: document.getElementById('confetti'),
  starBurst: document.getElementById('starBurst'),
  totalStat: document.getElementById('totalStat'),
  correctStat: document.getElementById('correctStat'),
  tryStat: document.getElementById('tryStat'),
  rateStat: document.getElementById('rateStat'),
  progressMessage: document.getElementById('progressMessage'),
  tableInsights: document.getElementById('tableInsights'),
  badgesList: document.getElementById('badgesList'),
  homeLevel: document.getElementById('homeLevel'),
  homeStars: document.getElementById('homeStars'),
  homeXp: document.getElementById('homeXp'),
  levelPill: document.getElementById('levelPill'),
  streakPill: document.getElementById('streakPill'),
  xpFill: document.getElementById('xpFill'),
  dailyText: document.getElementById('dailyText'),
  dailyFill: document.getElementById('dailyFill')
};

const rules = [
  'Çarpma, eşit grupları hızlı sayma yöntemidir.',
  'Çarpma, aynı sayıyı tekrar tekrar toplamak gibidir.',
  'Satır sayısı ile sütun sayısı çarpılınca toplam kutu bulunur.'
];

const badges = [
  { id: 'first', icon: '★', name: 'İlk Keşif', text: 'İlk doğru cevabını bulunca açılır.' },
  { id: 'five', icon: '5', name: '5’ler Ustası', text: '5’li sorularda 3 doğru keşif yapınca açılır.' },
  { id: 'hero', icon: '◆', name: 'Çarpım Kahramanı', text: 'Toplam 10 doğru keşif yapınca açılır.' },
  { id: 'detective', icon: '?', name: 'Matematik Dedektifi', text: 'Öğrenme modunu kullanınca açılır.' }
];

function normalizeStats(rawStats) {
  const merged = { ...DEFAULT_STATS, ...(rawStats || {}) };
  merged.tables = merged.tables || {};
  merged.earned = merged.earned || {};
  merged.level = Math.max(1, Math.floor((merged.xp || 0) / 100) + 1);
  merged.dailyCorrect = Math.min(5, merged.dailyCorrect || 0);
  return merged;
}

function loadStats() {
  try {
    const raw = localStorage.getItem('cinarCarpimStats');
    return normalizeStats(raw ? JSON.parse(raw) : DEFAULT_STATS);
  } catch {
    return normalizeStats(DEFAULT_STATS);
  }
}

function saveStats() {
  try {
    localStorage.setItem('cinarCarpimStats', JSON.stringify(state.stats));
  } catch {
    // Storage can be unavailable in some private browsing modes.
  }
}

function getAudioContext() {
  if (!state.audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    state.audioContext = new AudioContextClass();
  }

  if (state.audioContext.state === 'suspended') {
    state.audioContext.resume();
  }

  return state.audioContext;
}

function playTone(frequency, startTime, duration, volume = 0.08) {
  const context = getAudioContext();
  if (!context) return;

  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(frequency, startTime);
  gain.gain.setValueAtTime(0.001, startTime);
  gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(startTime);
  oscillator.stop(startTime + duration + 0.03);
}

function playCorrectSound() {
  const context = getAudioContext();
  if (!context) return;

  const now = context.currentTime;
  playTone(523.25, now, 0.11);
  playTone(659.25, now + 0.11, 0.11);
  playTone(783.99, now + 0.22, 0.16);
}

function playTryAgainSound() {
  const context = getAudioContext();
  if (!context) return;

  const now = context.currentTime;
  playTone(392, now, 0.12, 0.055);
  playTone(329.63, now + 0.13, 0.14, 0.045);
}

function showScreen(name) {
  Object.values(screens).forEach(screen => screen.classList.remove('active'));
  screens[name].classList.add('active');
  renderGameHud();
  if (name === 'stats') renderStats();
  if (name === 'badges') renderBadges();
}

function renderGameHud() {
  const xpInLevel = state.stats.xp % 100;
  if (els.homeLevel) els.homeLevel.textContent = state.stats.level;
  if (els.homeStars) els.homeStars.textContent = state.stats.stars;
  if (els.homeXp) els.homeXp.textContent = state.stats.xp;
  if (els.levelPill) els.levelPill.textContent = `Seviye ${state.stats.level}`;
  if (els.streakPill) els.streakPill.textContent = `Seri ${state.streak}`;
  if (els.xpFill) els.xpFill.style.width = `${xpInLevel}%`;
  if (els.dailyText) els.dailyText.textContent = `${Math.min(5, state.stats.dailyCorrect)} / 5 keşif tamamlandı`;
  if (els.dailyFill) els.dailyFill.style.width = `${Math.min(100, state.stats.dailyCorrect * 20)}%`;
}

function nextQuestion() {
  const pair = pickQuestion();
  state.current = { a: pair.a, b: pair.b, answer: pair.a * pair.b };
  state.answeredOnce = false;
  els.answerInput.value = '';
  els.learnPanel.classList.add('hidden');
  els.coachMessage.textContent = `Hazır mısın Çınar? ${pair.a} sıra, her sırada ${pair.b} kutu var.`;
  els.questionTitle.textContent = `${pair.a} x ${pair.b}`;
  renderGrid(false);
  renderGameHud();
  setTimeout(() => els.answerInput.focus(), 150);
}

function pickQuestion() {
  const weakTables = Object.entries(state.stats.tables)
    .filter(([, info]) => info.wrong > info.correct)
    .map(([table]) => Number(table));

  const useWeak = weakTables.length > 0 && Math.random() < 0.55;
  const a = useWeak ? weakTables[Math.floor(Math.random() * weakTables.length)] : randomInt(1, 10);
  const b = randomInt(1, 10);
  return Math.random() < 0.5 ? { a, b } : { a: b, b: a };
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function renderGrid(lit) {
  const { a, b } = state.current;
  els.arrayGrid.innerHTML = '';
  els.arrayGrid.style.gridTemplateColumns = `repeat(${b}, var(--cell-size))`;
  els.arrayGrid.style.gridTemplateRows = `repeat(${a}, var(--cell-size))`;
  els.arrayLabel.textContent = `${a} sıra · ${b} sütun`;
  fitArrayGrid(a, b);

  for (let i = 0; i < a * b; i++) {
    const cell = document.createElement('span');
    cell.className = `cell${lit ? ' lit' : ''}`;
    cell.style.animationDelay = `${Math.min(i * 24, 520)}ms`;
    els.arrayGrid.appendChild(cell);
  }
}

function fitArrayGrid(rows, columns) {
  const zone = els.arrayGrid.parentElement;
  const gap = 7;
  const horizontalSpace = zone.clientWidth - 28 - gap * (columns - 1);
  const verticalSpace = zone.clientHeight - 62 - gap * (rows - 1);
  const cellSize = Math.floor(Math.min(horizontalSpace / columns, verticalSpace / rows, 38));
  els.arrayGrid.style.setProperty('--cell-size', `${Math.max(15, cellSize)}px`);
}

function animateCount() {
  renderGrid(false);
  const cells = [...els.arrayGrid.querySelectorAll('.cell')];
  cells.forEach((cell, index) => {
    setTimeout(() => cell.classList.add('lit'), index * 95);
  });
}

function checkAnswer() {
  const value = Number(els.answerInput.value);
  if (!els.answerInput.value) {
    els.coachMessage.textContent = 'Önce tahminini yazalım. Sonra birlikte kontrol ederiz 😊';
    shakeAnswerPanel();
    return;
  }

  state.stats.total += 1;
  ensureTable(state.current.a);

  if (value === state.current.answer) {
    state.stats.correct += 1;
    state.stats.tables[state.current.a].correct += 1;
    state.streak += 1;
    state.stats.xp += 12 + Math.min(state.streak * 2, 10);
    state.stats.stars += 1;
    state.stats.dailyCorrect = Math.min(5, state.stats.dailyCorrect + 1);
    state.stats.level = Math.floor(state.stats.xp / 100) + 1;
    els.coachMessage.textContent = `Harika Çınar! ${state.current.a} sıra ve ${state.current.b} sütunu yakaladın. +1 yıldız kazandın!`;
    renderGrid(true);
    playCorrectSound();
    celebrate();
    updateBadges();
    renderGameHud();
    saveStats();
    setTimeout(nextQuestion, 2100);
  } else {
    state.stats.tries += 1;
    state.stats.tables[state.current.a].wrong += 1;
    state.streak = 0;
    els.coachMessage.textContent = gentleWrongMessage();
    state.answeredOnce = true;
    playTryAgainSound();
    shakeAnswerPanel();
    showLearning(false);
    animateCount();
    renderGameHud();
    saveStats();
  }
}

function shakeAnswerPanel() {
  const panel = document.querySelector('.answer-panel');
  panel.classList.remove('shake');
  void panel.offsetWidth;
  panel.classList.add('shake');
}

function gentleWrongMessage() {
  const hardMoment = state.stats.tries > 0 && state.stats.tries % 3 === 0;
  if (hardMoment) return 'Biraz zor görünüyor 😊 Parçalara ayıralım, beyin yeni yol çiziyor.';
  return 'Yaklaştın 😊 Kutuları birlikte tekrar yakalım.';
}

function showLearning(afterAnswer = true) {
  const { a, b } = state.current;
  state.stats.earned.detective = true;
  els.learnPanel.classList.remove('hidden');
  els.specificHint.textContent = afterAnswer
    ? `${a} x ${b}, ${b} sayısını ${a} kez düşünmek demek. Yani ${repeatAddition(b, a)}.`
    : `Burada ${a} sıra var. Her sırada ${b} kutu bulunuyor. Işıkları sayarak cevabı sen bulabilirsin.`;
  els.generalRule.textContent = rules[Math.floor(Math.random() * rules.length)];
  els.coachMessage.textContent = afterAnswer
    ? 'Süper soru. Ezber değil, haritayı okumayı öğreniyoruz.'
    : 'Birlikte sayalım. Sonucu söylemiyorum; yıldızı sen bulacaksın.';
  animateCount();
  updateBadges();
  renderGameHud();
  saveStats();
}

function repeatAddition(number, count) {
  return Array.from({ length: count }, () => number).join(' + ');
}

function ensureTable(table) {
  if (!state.stats.tables[table]) state.stats.tables[table] = { correct: 0, wrong: 0 };
}

function updateBadges() {
  if (state.stats.correct >= 1) state.stats.earned.first = true;
  if (state.stats.correct >= 10) state.stats.earned.hero = true;
  const five = state.stats.tables[5];
  if (five && five.correct >= 3) state.stats.earned.five = true;
}

function celebrate() {
  els.starBurst.classList.remove('hidden');
  els.confetti.classList.remove('hidden');
  els.confetti.innerHTML = '';
  const colors = ['#ffd45e', '#ff6fb1', '#6bd5ff', '#00b79c', '#6657ff'];

  for (let i = 0; i < 28; i++) {
    const piece = document.createElement('span');
    piece.className = 'confetti-piece';
    piece.style.left = `${randomInt(4, 96)}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.animationDelay = `${randomInt(0, 240)}ms`;
    els.confetti.appendChild(piece);
  }

  setTimeout(() => {
    els.starBurst.classList.add('hidden');
    els.confetti.classList.add('hidden');
    els.confetti.innerHTML = '';
  }, 1200);
}

function renderStats() {
  const rate = state.stats.total ? Math.round((state.stats.correct / state.stats.total) * 100) : 0;
  els.totalStat.textContent = state.stats.total;
  els.correctStat.textContent = state.stats.correct;
  els.tryStat.textContent = state.stats.tries;
  els.rateStat.textContent = `${rate}%`;

  const entries = Object.entries(state.stats.tables);
  const strongest = entries
    .filter(([, info]) => info.correct > 0)
    .sort((a, b) => b[1].correct - a[1].correct)[0];
  const hardest = entries
    .filter(([, info]) => info.wrong > 0)
    .sort((a, b) => b[1].wrong - a[1].wrong)[0];

  els.progressMessage.textContent = progressText(strongest, hardest);
  els.tableInsights.innerHTML = '';
  if (!entries.length) {
    els.tableInsights.innerHTML = '<span class="insight-pill">Bir görev çözünce burada yıldız haritan oluşacak.</span>';
    renderGameHud();
    return;
  }

  entries.sort((a, b) => Number(a[0]) - Number(b[0])).forEach(([table, info]) => {
    const pill = document.createElement('span');
    pill.className = 'insight-pill';
    pill.textContent = `${table}'ler: ${info.correct} keşif, ${info.wrong} tekrar deneme`;
    els.tableInsights.appendChild(pill);
  });
  renderGameHud();
}

function progressText(strongest, hardest) {
  if (!state.stats.total) return 'İlk görevini bekliyorum. Başlayınca galaksi haritan dolacak.';
  if (hardest) return `${hardest[0]}'ler biraz sisli görünüyor 😊 Birkaç görevle açılır.`;
  if (strongest) return `${strongest[0]}'lerde yıldız gibi parlıyorsun!`;
  return 'Beynin yeni bağlantılar kuruyor. Bu çok iyi bir başlangıç.';
}

function renderBadges() {
  updateBadges();
  els.badgesList.innerHTML = '';
  badges.forEach(badge => {
    const card = document.createElement('article');
    card.className = `badge-card panel-pop${state.stats.earned[badge.id] ? ' earned' : ''}`;
    card.innerHTML = `
      <div class="badge-icon">${badge.icon}</div>
      <div><h3>${badge.name}</h3><p>${state.stats.earned[badge.id] ? 'Kazanıldı!' : badge.text}</p></div>
    `;
    els.badgesList.appendChild(card);
  });
  saveStats();
}

document.getElementById('startBtn').addEventListener('click', () => {
  getAudioContext();
  showScreen('quiz');
  nextQuestion();
});
document.getElementById('homeBtn').addEventListener('click', () => showScreen('home'));
document.getElementById('statsBtn').addEventListener('click', () => showScreen('stats'));
document.getElementById('backToQuizBtn').addEventListener('click', () => showScreen('quiz'));
document.getElementById('badgesBtn').addEventListener('click', () => showScreen('badges'));
document.getElementById('backToStatsBtn').addEventListener('click', () => showScreen('stats'));
document.getElementById('checkBtn').addEventListener('click', checkAnswer);
document.getElementById('learnBtn').addEventListener('click', () => showLearning(state.answeredOnce));
els.answerInput.addEventListener('keydown', event => {
  if (event.key === 'Enter') checkAnswer();
});
window.addEventListener('resize', () => {
  if (state.current) fitArrayGrid(state.current.a, state.current.b);
});

renderGameHud();

