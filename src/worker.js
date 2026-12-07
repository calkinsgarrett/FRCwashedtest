import '../public/questions.js';

const questions = globalThis.FRC_QUESTIONS;
const attemptIdPattern = /^[a-f0-9]{32}$/;
const limit = 2048;

function json(data, status = 200, headers = {}) {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store', ...headers }
  });
}

async function readSubmission(request) {
  // A valid submission is under 400 bytes. Enforce a limit even if no size is declared.
  if (!request.headers.get('Content-Type')?.startsWith('application/json') || !request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(text + decoder.decode());
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
  } catch {
    return null;
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/leaderboard') return env.ASSETS.fetch(request);

    try {
      if (request.method === 'GET') {
        const { results } = await env.LEADERBOARD.prepare(
          'SELECT name, wrong, correct FROM leaderboard ORDER BY wrong, correct DESC, id LIMIT 100'
        ).all();
        return json({ entries: results.map(({ name, wrong, correct }) => ({
          name, score: wrong * 10 / questions.length, correct, passed: questions.length - correct - wrong
        })) });
      }
      if (request.method !== 'POST') {
        return json({ error: 'Method not allowed.' }, 405, { Allow: 'GET, POST' });
      }
      if (request.headers.has('Origin') && request.headers.get('Origin') !== url.origin) {
        return json({ error: 'Submit from the quiz website.' }, 403);
      }

      const submission = await readSubmission(request);
      const name = typeof submission?.name === 'string' ? submission.name.trim() : '';
      if (!name || name.length > 40 || /[\u0000-\u001f\u007f]/u.test(name)) {
        return json({ error: 'Enter a name of 1–40 characters.' }, 400);
      }
      const { attemptId, answers } = submission;
      if (typeof attemptId !== 'string' || !attemptIdPattern.test(attemptId) ||
          !Array.isArray(answers) || answers.length !== questions.length ||
          !answers.every((answer) => Number.isInteger(answer) && answer >= 0 && answer <= 4)) {
        return json({ error: 'Submit a completed quiz attempt.' }, 400);
      }

      const correct = answers.filter((answer, i) => answer === questions[i][4]).length;
      const passed = answers.filter((answer) => answer === 4).length;
      const wrong = questions.length - correct - passed;
      const { meta } = await env.LEADERBOARD.prepare(
        'INSERT INTO leaderboard (attempt_id, name, wrong, correct) VALUES (?, ?, ?, ?) ON CONFLICT(attempt_id) DO NOTHING'
      ).bind(attemptId, name, wrong, correct).run();
      return json({ saved: true }, meta.changes ? 201 : 200);
    } catch (error) {
      console.error('Leaderboard request failed:', error);
      return json({ error: 'Leaderboard temporarily unavailable. Try again shortly.' }, 503);
    }
  }
};
