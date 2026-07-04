const { Client, GatewayIntentBits } = require('discord.js');
const config = require('../config');

const bot = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.DirectMessages,
  ],
});

let membersCache = [];
let lastFetch = 0;
let _ready = false;

bot.on('clientReady', () => { _ready = true; });
bot.on('disconnect', () => { _ready = false; });
bot.isReady = () => _ready && bot.user && bot.guilds.cache.has(config.guildId);

bot.fetchMembers = async () => {
  const guild = bot.guilds.cache.get(config.guildId);
  if (!guild) { membersCache = []; return []; }
  try {
    await guild.members.fetch();
    const members = guild.members.cache
      .filter((m) => !m.user.bot)
      .map((m) => ({
        id: m.id,
        tag: m.user.tag,
        username: m.user.username,
        displayName: m.displayName,
        avatar: m.user.displayAvatarURL({ size: 64 }),
        roles: m.roles.cache.filter((r) => r.id !== guild.id).map((r) => ({
          id: r.id, name: r.name, color: r.hexColor,
        })),
        joinedAt: m.joinedAt,
        isOnline: m.presence?.status !== 'offline',
      }));
    membersCache = members;
    lastFetch = Date.now();
    return members;
  } catch {
    return membersCache;
  }
};

bot.getMembers = (force = false) => {
  if (force || membersCache.length === 0 || Date.now() - lastFetch > 60000) {
    return bot.fetchMembers();
  }
  return Promise.resolve(membersCache);
};

bot.fetchRoles = async () => {
  const guild = bot.guilds.cache.get(config.guildId);
  if (!guild) return [];
  try {
    await guild.roles.fetch();
    return guild.roles.cache
      .filter((r) => r.id !== guild.id)
      .map((r) => ({ id: r.id, name: r.name, color: r.hexColor, memberCount: r.members.size }))
      .sort((a, b) => b.memberCount - a.memberCount);
  } catch {
    return [];
  }
};

bot.sendDM = async (userId, content) => {
  try {
    const user = await bot.users.fetch(userId);
    await user.send({ content, allowedMentions: { parse: ['users', 'everyone'] } });
    return { ok: true };
  } catch (err) {
    const msg = err.code === 50007 ? 'DMs disabled'
      : err.code === 10013 ? 'User not found'
      : err.code === 50001 ? 'No access'
      : err.message;
    return { ok: false, error: msg };
  }
};

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

bot.sendBroadcast = async (userIds, content, progressCb) => {
  const results = { success: 0, failed: 0, errors: [] };
  const total = userIds.length;
  const hasVars = content.includes('{user}') || content.includes('{username}');

  for (let i = 0; i < total; i++) {
    let msg = content;
    if (hasVars) {
      try {
        msg = content
          .replace(/\{user\}/g, `<@${userIds[i]}>`)
          .replace(/\{username\}/g, `<@${userIds[i]}>`);
      } catch { }
    }
    const res = await bot.sendDM(userIds[i], msg);
    if (res.ok) results.success++;
    else {
      results.failed++;
      if (results.errors.length < 20) results.errors.push({ id: userIds[i], error: res.error });
    }
    if (progressCb) progressCb(i + 1, total, results.success, results.failed);
    if (i < total - 1) await sleep(800);
  }
  return results;
};

module.exports = bot;
