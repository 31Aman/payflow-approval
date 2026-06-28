import { buildApp } from './app.js';

const app = buildApp();
const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3001;
const host = process.env.HOST || '0.0.0.0';

const start = async () => {
  try {
    await app.listen({ port, host });
    console.log(`PayFlow Backend server listening on http://${host}:${port}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();
