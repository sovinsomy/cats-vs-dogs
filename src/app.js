const express = require('express');
const os = require('os');
const client = require('prom-client');

const ANIMALS = ['cats', 'dogs'];

function createApp(store) {
  const app = express();
  const register = new client.Registry();
  client.collectDefaultMetrics({ register });

  const httpRequests = new client.Counter({
    name: 'http_requests_total',
    help: 'Total HTTP requests',
    labelNames: ['method', 'route', 'status'],
    registers: [register],
  });
  const votesTotal = new client.Counter({
    name: 'catsvsdogs_votes_total',
    help: 'Total votes cast',
    labelNames: ['animal'],
    registers: [register],
  });

  const config = {
    version: process.env.APP_VERSION || 'dev',
    title: process.env.APP_TITLE || 'Cats vs Dogs',
    theme: process.env.THEME_COLOR || '#ffffff',
    environment: process.env.APP_ENV || 'local',
  };

  app.use((req, res, next) => {
    res.on('finish', () => {
      const route = req.route ? req.route.path : req.path;
      httpRequests.inc({ method: req.method, route, status: res.statusCode });
    });
    next();
  });

  app.get('/', async (req, res) => {
    const r = await store.results();
    const total = r.cats + r.dogs;
    const pct = (n) => (total === 0 ? 0 : Math.round((n * 100) / total));
    res.send(`<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>${config.title}</title>
<style>
 body{font-family:Arial,sans-serif;background:${config.theme};color:#000;text-align:center;margin:40px}
 button{font-size:22px;padding:12px 28px;margin:10px;cursor:pointer}
 .meta{font-size:14px;margin-top:30px}
</style></head>
<body>
 <h1>${config.title}</h1>
 <p>Which do you prefer? Cast your vote below.</p>
 <form method="post" action="/vote/cats" style="display:inline"><button>Cats</button></form>
 <form method="post" action="/vote/dogs" style="display:inline"><button>Dogs</button></form>
 <h2>Results</h2>
 <p>Cats: ${r.cats} (${pct(r.cats)}%) &nbsp; | &nbsp; Dogs: ${r.dogs} (${pct(r.dogs)}%) &nbsp; | &nbsp; Total: ${total}</p>
 <div class="meta">Version: <b>${config.version}</b> &nbsp; | &nbsp; Served by pod: <b>${os.hostname()}</b>
 &nbsp; | &nbsp; Environment: <b>${config.environment}</b> &nbsp; | &nbsp; Storage: <b>${store.kind}</b></div>
</body></html>`);
  });

  app.post('/vote/:animal', async (req, res) => {
    const { animal } = req.params;
    if (!ANIMALS.includes(animal)) return res.status(400).json({ error: 'vote for cats or dogs' });
    await store.vote(animal);
    votesTotal.inc({ animal });
    if (req.get('accept') && req.get('accept').includes('application/json')) {
      return res.json(await store.results());
    }
    return res.redirect('/');
  });

  app.get('/api/results', async (req, res) => res.json(await store.results()));

  app.get('/health', async (req, res) => {
    try {
      await store.ping();
      res.json({ status: 'ok', version: config.version, pod: os.hostname() });
    } catch (err) {
      res.status(503).json({ status: 'unhealthy', error: err.message });
    }
  });

  // Shows which configuration was injected (secret values are never printed).
  app.get('/config', (req, res) => {
    res.json({
      ...config,
      dbHost: process.env.DB_HOST || null,
      dbUserSet: Boolean(process.env.DB_USERNAME),
      dbPasswordSet: Boolean(process.env.DB_PASSWORD),
    });
  });

  app.get('/metrics', async (req, res) => {
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
  });

  return app;
}

module.exports = { createApp };
