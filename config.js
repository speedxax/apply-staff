require('dotenv').config();

module.exports = {
  token: process.env.DISCORD_TOKEN,
  clientId: process.env.CLIENT_ID,
  guildId: process.env.GUILD_ID,
  port: process.env.PORT || 3000,
  password: process.env.DASHBOARD_PASSWORD || 'admin123',
  sessionSecret: process.env.SESSION_SECRET || 'change-me',
};
