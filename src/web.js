const express = require('express');
const session = require('express-session');
const path = require('path');
const config = require('../config');
const bot = require('./bot');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '..', 'views'));
app.use(express.static(path.join(__dirname, '..', 'public')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(session({
  secret: config.sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 },
}));

function requireAuth(req, res, next) {
  if (req.session.authed) return next();
  res.redirect('/login');
}

function botStatus() {
  const guild = bot.guilds.cache.get(config.guildId);
  return {
    connected: bot.isReady(),
    botUser: bot.user ? { tag: bot.user.tag, id: bot.user.id } : null,
    guild: guild ? { id: guild.id, name: guild.name, icon: guild.iconURL(), memberCount: guild.memberCount } : null,
    uptime: bot.isReady() ? Math.floor((Date.now() - bot.readyTimestamp) / 1000) : 0,
  };
}

app.get('/login', (req, res) => {
  if (req.session.authed) return res.redirect('/');
  res.render('login', { error: null, status: botStatus() });
});

app.post('/login', (req, res) => {
  if (req.body.password === config.password) {
    req.session.authed = true;
    return res.redirect('/');
  }
  res.render('login', { error: 'Wrong password!', status: botStatus() });
});

app.get('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/login'));
});

app.get('/', requireAuth, async (req, res) => {
  const s = botStatus();
  if (!s.connected) return res.render('dashboard', { page: 'dashboard', status: s, guild: null, members: [], roles: [], error: 'Bot is not connected to Discord. Check your token and server ID.' });
  try {
    const [members, roles] = await Promise.all([bot.getMembers(), bot.fetchRoles()]);
    res.render('dashboard', { page: 'dashboard', status: s, guild: s.guild, members, roles, error: null });
  } catch (err) {
    res.render('dashboard', { page: 'dashboard', status: s, guild: s.guild, members: [], roles: [], error: err.message });
  }
});

app.get('/members', requireAuth, async (req, res) => {
  const s = botStatus();
  if (!s.connected) return res.render('members', { page: 'members', status: s, members: [], guild: null, error: 'Bot not connected.' });
  try {
    const members = await bot.getMembers(true);
    res.render('members', { page: 'members', status: s, members, guild: s.guild, error: null });
  } catch (err) {
    res.render('members', { page: 'members', status: s, members: [], guild: s.guild, error: err.message });
  }
});

app.get('/broadcast', requireAuth, async (req, res) => {
  const s = botStatus();
  if (!s.connected) return res.render('broadcast', { page: 'broadcast', status: s, members: [], roles: [], result: null, error: 'Bot not connected.' });
  try {
    const [members, roles] = await Promise.all([bot.getMembers(), bot.fetchRoles()]);
    res.render('broadcast', { page: 'broadcast', status: s, members, roles, result: null, error: null });
  } catch (err) {
    res.render('broadcast', { page: 'broadcast', status: s, members: [], roles: [], result: null, error: err.message });
  }
});

app.post('/broadcast', requireAuth, async (req, res) => {
  const s = botStatus();
  if (!s.connected) return res.status(503).json({ error: 'Bot not connected.' });

  const { targetType, roleIds, memberIds, message } = req.body;
  if (!message || !message.trim()) return res.status(400).json({ error: 'Message cannot be empty!' });

  let targets = [];
  try {
    if (targetType === 'all') {
      const members = await bot.getMembers();
      targets = members.map((m) => m.id);
    } else if (targetType === 'role') {
      const selectedRoles = Array.isArray(roleIds) ? roleIds : [roleIds];
      const members = await bot.getMembers();
      targets = members.filter((m) => m.roles.some((r) => selectedRoles.includes(r.id))).map((m) => m.id);
    } else if (targetType === 'selected') {
      targets = Array.isArray(memberIds) ? memberIds : [memberIds];
    }
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch members: ' + err.message });
  }

  if (targets.length === 0) return res.status(400).json({ error: 'No members selected!' });

  try {
    const result = await bot.sendBroadcast(targets, message);
    res.json({ success: true, result });
  } catch (err) {
    res.status(500).json({ error: 'Broadcast failed: ' + err.message });
  }
});

module.exports = app;
