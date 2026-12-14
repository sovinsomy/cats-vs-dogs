const test = require('node:test');
const assert = require('node:assert');
const { createApp } = require('../src/app');
const { memoryStore } = require('../src/store');

async function withServer(fn) {
  const server = createApp(memoryStore()).listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  try { await fn(base); } finally { server.close(); }
}

test('health endpoint reports ok', () => withServer(async (base) => {
  const res = await fetch(`${base}/health`);
  assert.strictEqual(res.status, 200);
  assert.strictEqual((await res.json()).status, 'ok');
}));

test('home page renders the voting page', () => withServer(async (base) => {
  const html = await (await fetch(`${base}/`)).text();
  assert.match(html, /Cats vs Dogs/);
}));

test('voting increments the count', () => withServer(async (base) => {
  await fetch(`${base}/vote/cats`, { method: 'POST', headers: { accept: 'application/json' } });
  const r = await (await fetch(`${base}/api/results`)).json();
  assert.deepStrictEqual(r, { cats: 1, dogs: 0 });
}));

test('invalid vote is rejected', () => withServer(async (base) => {
  const res = await fetch(`${base}/vote/birds`, { method: 'POST' });
  assert.strictEqual(res.status, 400);
}));

test('metrics endpoint exposes Prometheus metrics', () => withServer(async (base) => {
  const text = await (await fetch(`${base}/metrics`)).text();
  assert.match(text, /http_requests_total/);
}));
