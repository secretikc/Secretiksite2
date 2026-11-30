'use strict';

const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const SESSION_SECRET = process.env.SESSION_SECRET;

if (!ADMIN_PASSWORD || !SESSION_SECRET) {
  console.error('Укажите ADMIN_PASSWORD и SESSION_SECRET в переменных окружения.');
  process.exit(1);
}
if (ADMIN_PASSWORD.length < 12 || SESSION_SECRET.length < 32) {
  console.error('ADMIN_PASSWORD должен быть не короче 12 символов, SESSION_SECRET — 32 символов.');
  process.exit(1);
}

// Записи существуют только в памяти процесса и исчезают при рестарте.
let entries = [];

app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '4kb', strict: true }));
app.use(session({
  name: 'vaszametili.sid',
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 2 * 60 * 60 * 1000
  }
}));

function adminOnly(req, res, next) {
  if (req.session && req.session.isAdmin === true) return next();
  return res.status(401).json({ error: 'Требуется вход администратора.' });
}

function safeText(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function constantTimeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

app.post('/api/submit', (req, res) => {
  const gameAlias = safeText(req.body?.gameAlias, 40);
  const gameCode = safeText(req.body?.gameCode, 40);
  const consent = req.body?.consent === true;

  if (!gameAlias || !gameCode || !consent) {
    return res.status(400).json({ error: 'Заполните оба игровых поля и подтвердите согласие.' });
  }
  // Не принимаем значения, похожие на реальные email-адреса.
  if (/@/.test(gameAlias) || /@/.test(gameCode)) {
    return res.status(400).json({ error: 'Используйте только выдуманные игровые значения без адресов почты.' });
  }
  if (gameAlias.length > 40 || gameCode.length > 40) {
    return res.status(400).json({ error: 'Максимальная длина каждого поля — 40 символов.' });
  }

  const entry = {
    id: crypto.randomUUID(),
    gameAlias,
    gameCode,
    createdAt: new Date().toISOString()
  };
  entries.push(entry);
  return res.status(201).json({ ok: true, redirect: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' });
});

app.post('/api/admin/login', (req, res, next) => {
  const password = safeText(req.body?.password, 256);
  if (!constantTimeEqual(password, ADMIN_PASSWORD)) {
    return res.status(401).json({ error: 'Неверный пароль администратора.' });
  }
  req.session.regenerate(err => {
    if (err) return next(err);
    req.session.isAdmin = true;
    req.session.save(saveErr => {
      if (saveErr) return next(saveErr);
      res.json({ ok: true });
    });
  });
});

app.post('/api/admin/logout', adminOnly, (req, res, next) => {
  // По заданию выход администратора очищает все игровые записи.
  entries = [];
  req.session.destroy(err => {
    if (err) return next(err);
    res.clearCookie('vaszametili.sid', {
      httpOnly: true,
      sameSite: 'strict',
      secure: process.env.NODE_ENV === 'production'
    });
    res.json({ ok: true, message: 'Сеанс завершён, временные записи очищены.' });
  });
});

app.get('/api/admin/entries', adminOnly, (req, res) => {
  res.json({ entries });
});

app.delete('/api/admin/entries/:id', adminOnly, (req, res) => {
  const before = entries.length;
  entries = entries.filter(item => item.id !== req.params.id);
  if (entries.length === before) return res.status(404).json({ error: 'Запись не найдена.' });
  res.json({ ok: true });
});

app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));
app.use(express.static(path.join(__dirname, 'public'), { index: 'index.html' }));

app.use((err, req, res, next) => {
  console.error('Ошибка сервера:', err.message);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: 'Внутренняя ошибка сервера.' });
});

app.listen(PORT, () => console.log(`Сайт запущен на порту ${PORT}`));
