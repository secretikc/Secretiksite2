const express = require("express");
const session = require("express-session");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

if (!ADMIN_PASSWORD) {
  console.error("Set ADMIN_PASSWORD in the hosting service environment.");
  process.exit(1);
}

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: false, limit: "10kb" }));
app.use(session({
  secret: process.env.SESSION_SECRET || "change-this-session-secret-before-deploy",
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", maxAge: 2 * 60 * 60 * 1000 }
}));

const submissions = []; // RAM only: not written to a database or disk.
const submitLimiter = rateLimit({ windowMs: 60 * 1000, limit: 10, standardHeaders: "draft-7", legacyHeaders: false });

app.use(express.static(path.join(__dirname, "public")));

function requireAdmin(req, res, next) {
  if (req.session && req.session.isAdmin) return next();
  return res.status(401).json({ error: "Нужен вход администратора." });
}

app.post("/api/submit", submitLimiter, (req, res) => {
  const email = String(req.body.email || "").trim().slice(0, 80);
  const code = String(req.body.code || "").trim().slice(0, 40);
  const consent = req.body.consent === true;

  if (!consent || email.length < 3 || code.length < 1) {
    return res.status(400).json({ error: "Заполни оба поля выдуманными данными и отметь согласие." });
  }
  if (/password|пароль/i.test(code)) {
    return res.status(400).json({ error: "Введи выдуманный код квеста, а не пароль." });
  }

  submissions.push({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    email,
    code,
    createdAt: new Date().toISOString()
  });
  res.json({ ok: true });
});

app.get("/admin", (req, res) => res.sendFile(path.join(__dirname, "public", "admin.html")));

app.post("/api/admin/login", (req, res) => {
  const password = String(req.body.password || "");
  if (password !== ADMIN_PASSWORD) return res.status(403).json({ error: "Неверный пароль администратора." });
  req.session.isAdmin = true;
  res.json({ ok: true });
});

app.get("/api/admin/submissions", requireAdmin, (req, res) => {
  res.json({ submissions });
});

app.post("/api/admin/logout", requireAdmin, (req, res) => {
  submissions.length = 0; // Clear temporary quest entries when admin ends the session.
  req.session.destroy(() => res.json({ ok: true, cleared: true }));
});

app.listen(PORT, () => console.log(`ВАС ЗАМЕТИЛИ is listening on ${PORT}`));
