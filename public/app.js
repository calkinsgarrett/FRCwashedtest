'use strict';

const questions = window.FRC_QUESTIONS;
const pass = 'Don’t know / don’t remember.';
const letters = 'ABCDE';
const el = (id) => document.getElementById(id);
const screens = ['intro', 'quiz', 'result', 'leaderboard'];
const headings = { intro: 'start', quiz: 'question-title', result: 'result-title' };
const questionIds = questions.map((_, id) => id);

function newAttempt() {
  const order = [...questionIds];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const attemptId = Array.from(crypto.getRandomValues(new Uint8Array(16)),
    (byte) => byte.toString(16).padStart(2, '0')).join('');
  return { answers: questions.map(() => null), order, attemptId, submitted: false };
}

let attempt = newAttempt();
let index = 0;
let messageTimer;
let returnScreen = 'intro';
let leaderboardRequest = 0;
const countAnswered = () => attempt.answers.filter((answer) => answer !== null).length;
const currentQuestionId = () => attempt.order[index];

function show(screen, heading) {
  const previous = screens.find((id) => !el(id).hidden);
  for (const id of screens) el(id).hidden = id !== screen;
  if (previous !== screen) {
    window.scrollTo(0, 0);
    if (heading) el(heading).focus({ preventScroll: true });
  }
}

function updateProgress() {
  const answered = countAnswered();
  el('progress').value = answered;
  el('progress-label').textContent = answered + '/' + questions.length + ' answered';
  el('next').disabled = attempt.answers[currentQuestionId()] === null;
}

function updateStart() {
  const answered = countAnswered();
  const label = answered === questions.length ? 'View your result' : answered > 0 ? 'Resume the test' : 'Start the test';
  el('start').firstChild.textContent = label + ' ';
}

function renderQuestion() {
  const [era, title, prompt, options] = questions[currentQuestionId()];
  el('question-era').textContent = era;
  el('question-counter').textContent = 'Question ' + (index + 1) + ' of ' + questions.length;
  el('question-title').textContent = title;
  el('question-prompt').textContent = prompt;
  const choices = [...options, pass].map((option, choice) => {
    const label = document.createElement('label');
    label.className = 'choice';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'answer';
    input.value = choice;
    input.className = 'sr-only';
    input.checked = attempt.answers[currentQuestionId()] === choice;
    const letter = document.createElement('span');
    letter.className = 'choice-letter';
    letter.textContent = letters[choice];
    const content = document.createElement('span');
    content.className = 'choice-text';
    content.textContent = option;
    label.append(input, letter, content);
    return label;
  });
  el('choices').replaceChildren(...choices);
  el('next').firstChild.textContent = index === questions.length - 1 ? 'See my score ' : 'Next question ';
  updateProgress();
  show('quiz');
  window.scrollTo(0, 0);
  el('question-title').focus({ preventScroll: true });
}

function calculateResult() {
  const correct = attempt.answers.filter((answer, i) => answer === questions[i][4]).length;
  const passed = attempt.answers.filter((answer) => answer === 4).length;
  const wrong = countAnswered() - correct - passed;
  const score = (wrong * 10 / questions.length).toFixed(1);
  const bands = [
    [0, 'Not washed', 'You knew it or knew better than to argue.'],
    [2, 'A little rusty', 'You remembered Bag and Tag. You were just off by a year.'],
    [4.5, 'Pit-table rusty', 'You can still identify a Digital Sidecar, given a lineup.'],
    [7, 'Washed', 'Somebody’s already pulling up the manual while you’re still talking.'],
    [9.9, 'Deeply washed', 'You’ve confidently applied the rules of three different games to the same match.'],
    [10, 'Absolutely washed', 'You went 0-for-25 with a perfectly good E button.']
  ];
  const [, verdict, description] = bands.find(([limit]) => Number(score) <= limit);
  return { correct, passed, wrong, score, verdict, description };
}

function renderResult() {
  const result = calculateResult();
  el('result-title').textContent = result.verdict;
  el('result-description').textContent = result.description;
  el('score').textContent = result.score;
  el('score-fill').style.width = Number(result.score) * 10 + '%';
  const stats = [[result.correct, 'Correct'], [result.wrong, 'Wrong guesses'], [result.passed, 'Passed']];
  el('result-stats').replaceChildren(...stats.map(([count, name]) => {
    const stat = document.createElement('p');
    const number = document.createElement('strong');
    number.textContent = count;
    stat.append(number, name);
    return stat;
  }));
  updateSubmission();
  el('review').open = false;
  el('review-list').replaceChildren(...attempt.order.map((id) => {
    const [, title, prompt, options, correct, explanation] = questions[id];
    const picked = attempt.answers[id];
    const item = document.createElement('li');
    const titleEl = document.createElement('strong');
    titleEl.textContent = title;
    const questionEl = document.createElement('p');
    questionEl.textContent = prompt;
    const choice = document.createElement('p');
    choice.textContent = 'You picked ' + letters[picked] + '. ' + [...options, pass][picked];
    const answer = document.createElement('p');
    answer.textContent = 'Correct answer ' + letters[correct] + '. ' + explanation;
    item.append(titleEl, questionEl, choice, answer);
    return item;
  }));
  show('result', 'result-title');
}

function quizUrl() {
  if (!/^https?:$/.test(location.protocol)) return '';
  const url = new URL(location.href);
  url.search = '';
  url.hash = '';
  return url.href;
}

function announce(message) {
  const notice = el('announcement');
  notice.hidden = false;
  notice.textContent = message;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => { notice.hidden = true; }, 3200);
}

async function copyText(text, success) {
  try {
    await navigator.clipboard.writeText(text);
    announce(success);
  } catch {
    window.prompt('Copy this to share it:', text);
  }
}

function downloadCard() {
  const { score, verdict, correct, passed, wrong } = calculateResult();
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#171e18';
  ctx.fillRect(0, 0, 1200, 630);
  ctx.strokeStyle = '#283629';
  for (let x = 0; x < 1200; x += 30) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 630);
    ctx.stroke();
  }
  for (let y = 0; y < 630; y += 30) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1200, y);
    ctx.stroke();
  }
  ctx.fillStyle = '#d2fa59';
  ctx.fillRect(62, 75, 16, 16);
  ctx.font = '700 26px monospace';
  ctx.fillText('THE FRC ALUMNI WASHED TEST', 96, 94);
  ctx.font = '800 192px monospace';
  ctx.fillText(score, 49, 315);
  const scoreWidth = ctx.measureText(score).width;
  ctx.fillStyle = '#c4d0bd';
  ctx.font = '700 44px monospace';
  ctx.fillText('/ 10.0', 70 + scoreWidth, 310);
  ctx.fillStyle = '#f1f4e9';
  ctx.font = '800 61px sans-serif';
  ctx.fillText(verdict, 62, 414);
  ctx.fillStyle = '#c4d0bd';
  ctx.font = '26px monospace';
  ctx.fillText(correct + ' correct  /  ' + wrong + ' wrong  /  ' + passed + ' passed', 65, 488);
  const url = quizUrl();
  if (url) ctx.fillText(url, 65, 563, 1070);
  canvas.toBlob((blob) => {
    if (!blob) {
      announce('Couldn’t create the image. You can still copy your result.');
      return;
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'frc-washed-' + score + '.png';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 3000);
  }, 'image/png');
}

function updateSubmission(message = '') {
  el('leaderboard-form').hidden = attempt.submitted;
  const status = el('submission-status');
  status.textContent = attempt.submitted ? 'Your score is on the leaderboard.' : message;
  status.hidden = !status.textContent;
}

async function loadLeaderboard() {
  const revision = ++leaderboardRequest;
  const status = el('leaderboard-status');
  const retry = el('retry-leaderboard');
  const table = el('leaderboard-table');
  status.textContent = 'Loading scores…';
  status.hidden = false;
  retry.hidden = true;
  table.hidden = true;
  try {
    const response = await fetch('api/leaderboard', { cache: 'no-store', signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error('Leaderboard unavailable');
    const { entries } = await response.json();
    if (revision !== leaderboardRequest) return;
    const rows = entries.map(({ name, score, correct, passed }, i) => {
      const row = document.createElement('tr');
      const fields = [i + 1, name, Number(score).toFixed(1), correct + '/' + questions.length];
      for (const field of fields) {
        const cell = row.insertCell();
        cell.textContent = field;
      }
      row.cells[3].title = passed + ' passed';
      return row;
    });
    el('leaderboard-entries').replaceChildren(...rows);
    status.hidden = rows.length > 0;
    status.textContent = 'No scores yet. Finish the quiz to post the first one.';
    table.hidden = rows.length === 0;
  } catch {
    if (revision !== leaderboardRequest) return;
    status.textContent = 'Couldn’t load scores. Try again in a moment.';
    retry.hidden = false;
  }
}

function syncLeaderboard() {
  const active = screens.find((id) => !el(id).hidden);
  const open = location.hash === '#leaderboard';
  const link = document.querySelector('.leaderboard-link');
  if (open) {
    link.setAttribute('aria-current', 'page');
    if (active !== 'leaderboard') {
      returnScreen = active;
      show('leaderboard', 'leaderboard-title');
      loadLeaderboard();
    }
  } else {
    link.removeAttribute('aria-current');
    if (active === 'leaderboard') show(returnScreen, headings[returnScreen]);
  }
}

el('leaderboard-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const name = el('player-name').value.trim();
  const button = el('submit-score');
  if (attempt.submitted || button.disabled || countAnswered() !== questions.length) return;
  if (!name) {
    updateSubmission('Enter a display name to post your score.');
    el('player-name').focus();
    return;
  }

  const submittedAttempt = attempt;
  button.disabled = true;
  updateSubmission('Posting your score…');
  try {
    const response = await fetch('api/leaderboard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, attemptId: attempt.attemptId, answers: attempt.answers }),
      signal: AbortSignal.timeout(10000)
    });
    const result = await response.json();
    if (!response.ok || !result.saved) throw new Error(result.error || 'Couldn’t post your score. Try again.');
    if (submittedAttempt === attempt) {
      attempt.submitted = true;
      updateSubmission();
      if (location.hash === '#leaderboard') loadLeaderboard();
    }
  } catch (error) {
    if (submittedAttempt === attempt) {
      updateSubmission(error instanceof TypeError || error instanceof SyntaxError
        ? 'Couldn’t reach the leaderboard. You can try posting again.'
        : error.name === 'TimeoutError' ? 'The leaderboard took too long to respond. Try posting again.' : error.message);
    }
  } finally {
    button.disabled = false;
  }
});

el('retry-leaderboard').addEventListener('click', loadLeaderboard);
window.addEventListener('hashchange', syncLeaderboard);
window.addEventListener('pageshow', (event) => {
  if (event.persisted) window.location.reload();
});

el('start').addEventListener('click', () => {
  index = attempt.order.findIndex((id) => attempt.answers[id] === null);
  if (index === -1) renderResult();
  else renderQuestion();
});
el('answer-form').addEventListener('change', (event) => {
  if (event.target.name !== 'answer') return;
  attempt.answers[currentQuestionId()] = Number(event.target.value);
  updateProgress();
});
el('answer-form').addEventListener('submit', (event) => {
  event.preventDefault();
  if (attempt.answers[currentQuestionId()] === null) return;
  if (index < questions.length - 1) {
    index++;
    renderQuestion();
  } else if (countAnswered() === questions.length) {
    renderResult();
  }
});
el('back').addEventListener('click', () => {
  if (index > 0) {
    index--;
    renderQuestion();
    return;
  }
  updateStart();
  show('intro', 'start');
});
function restartQuiz() {
  attempt = newAttempt();
  el('leaderboard-form').reset();
  updateStart();
  show('intro', 'start');
}

el('restart').addEventListener('click', restartQuiz);
el('home').addEventListener('click', () => {
  if (location.hash === '#leaderboard') history.replaceState(history.state, '', '#intro');
  restartQuiz();
  syncLeaderboard();
});
el('copy-result').addEventListener('click', () => {
  const { score, verdict } = calculateResult();
  const url = quizUrl();
  const text = 'I scored ' + score + '/10.0 on the FRC Alumni Washed Test. ' + verdict + '.' +
    (url ? '\nTake the test: ' + url : '');
  copyText(text, 'Result copied.');
});
el('download').addEventListener('click', downloadCard);
updateStart();
syncLeaderboard();
