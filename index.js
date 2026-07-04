const config = require('./config');
const bot = require('./src/bot');
const web = require('./src/web');

bot.login(config.token).catch((err) => {
  console.error('[BOT] Login failed:', err.message);
  process.exit(1);
});

bot.on('clientReady', () => {
  console.log(`[BOT] Connected as ${bot.user.tag}`);
  const server = web.listen(config.port, () => {
    console.log(`[WEB] Dashboard at http://localhost:${config.port}`);
  });
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`[WEB] Port ${config.port} is already in use!`);
    } else {
      console.error('[WEB]', err.message);
    }
  });
});

bot.on('error', (err) => console.error('[BOT] Error:', err.message));
process.on('unhandledRejection', (err) => console.error('[!] Unhandled:', err.message));
