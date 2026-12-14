import 'dotenv/config';
import { createApp } from './app';
import { initSchema, seedIfEmpty } from './db';

initSchema();
seedIfEmpty();

const app = createApp();
const PORT = Number(process.env.PORT || 4000);

app.listen(PORT, () => {
  console.log(`AgroCycle backend listening on http://localhost:${PORT}`);
});
