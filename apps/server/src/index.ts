import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { createApp } from './app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const PORT = Number(process.env.PORT || 3001);
const { app } = createApp();

app.listen(PORT, '127.0.0.1', () => {
  console.log(`[codice-server] Escuchando en http://127.0.0.1:${PORT}`);
});
