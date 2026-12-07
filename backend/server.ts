import express from 'express';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dashboard, prepare } from './usage.ts';

const source = new URL('./data/services.json', import.meta.url);
const data = prepare(JSON.parse(await readFile(source, 'utf8')));
const app = express();
app.disable('x-powered-by');
app.get('/api/usage', (req, res) => {
  try {
    res.json(dashboard(data, req.query));
  } catch (error) {
    res
      .status(400)
      .json({ error: error instanceof Error ? error.message : 'Invalid dashboard request.' });
  }
});
app.use(express.static(fileURLToPath(new URL('../frontend/dist/', import.meta.url))));
const port = Number(process.env.PORT || 4173);
app.listen(port, '127.0.0.1', (error) => {
  if (error) throw error;
  console.log('Dashboard running at http://127.0.0.1:' + port);
});
