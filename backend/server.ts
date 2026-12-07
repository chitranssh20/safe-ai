import express from 'express';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { config } from './config.ts';
import { dashboard, prepare } from './usage.ts';

// Regions, services and dates all come from the usage file. Nothing else lists them.
const data = prepare(JSON.parse(await readFile(config.files.usage, 'utf8')));
for (const { row, reason } of data.rejected) console.warn(`Skipped row ${row} of the usage file: ${reason}`);

const app = express();
app.get('/api/usage', (req, res) => {
  try {
    res.json(dashboard(data, req.query));
  } catch (error) {
    res
      .status(400)
      .json({ error: error instanceof Error ? error.message : 'Invalid dashboard request.' });
  }
});
app.use(express.static(fileURLToPath(config.files.frontend)));

const { host, port } = config.server;
app.listen(port, host, (error) => {
  if (error) throw error;
  console.log('Dashboard running at http://' + host + ':' + port);
});
