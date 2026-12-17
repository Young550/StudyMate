const express = require('express');
const path = require('path');
const crypto = require('node:crypto');
const db = require('./database');
const { hashPassword, verifyPassword } = require('./auth');

const app = express();
const PORT = process.env.PORT || 3000;
const sessions = new Map();
const SESSION_TIME = 86400000;

const cookieOptions = {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production'
};

app.use(express.json());
app.use(express.static(path.join(__dirname, 'project')));

app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
});

function getSessionToken(req) {
    const cookies = req.headers.cookie || '';

    const session = cookies
        .split(';')
        .map(cookie => cookie.trim())
        .find(cookie => cookie.startsWith('session='));

    return session ? session.slice(8) : null;
}

function getCurrentUser(req) {
    const token = getSessionToken(req);
    const session = sessions.get(token);

    if (!session) {
        return null;
    }

    if (session.expiresAt < Date.now()) {
        sessions.delete(token);
        return null;
    }

    return db.prepare(
        'SELECT id, email, role FROM users WHERE id = ?'
    ).get(session.userId);
}

function requireAuth(req, res, next) {
    const user = getCurrentUser(req);

    if (!user) {
        return res.status(401).json({
            error: 'Не авторизован'
        });
    }

    req.user = user;
    next();
}

app.get('/api/materials', (req, res) => {
    const materials = db.prepare(
        'SELECT * FROM materials'
    ).all();

    res.json(materials.map(item => ({
        ...item,
        tags: JSON.parse(item.tags)
    })));
});

app.post('/api/register', (req, res) => {
    const { email, password } = req.body || {};

    if (
        typeof email !== 'string' ||
        typeof password !== 'string' ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        email.length > 254 ||
        password.length < 8 ||
        password.length > 128
    ) {
        return res.status(400).json({
            error: 'Некорректный email или пароль'
        });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existing = db.prepare(
        'SELECT id FROM users WHERE email = ?'
    ).get(normalizedEmail);

    if (existing) {
        return res.status(409).json({
            error: 'Пользователь уже существует'
        });
    }

    db.prepare(`
        INSERT INTO users (email, password_hash)
        VALUES (?, ?)
    `).run(normalizedEmail, hashPassword(password));

    res.status(201).json({
        message: 'Регистрация успешна'
    });
});

app.post('/api/login', (req, res) => {
    const { email, password } = req.body || {};

    if (
        typeof email !== 'string' ||
        typeof password !== 'string' ||
        email.length > 254 ||
        password.length > 128
    ) {
        return res.status(400).json({
            error: 'Некорректные данные'
        });
    }

    const user = db.prepare(
        'SELECT * FROM users WHERE email = ?'
    ).get(email.trim().toLowerCase());

    if (!user || !verifyPassword(password, user.password_hash)) {
        return res.status(401).json({
            error: 'Неверный email или пароль'
        });
    }

    sessions.delete(getSessionToken(req));

    const token = crypto.randomBytes(32).toString('hex');

    sessions.set(token, {
        userId: user.id,
        expiresAt: Date.now() + SESSION_TIME
    });

    res.cookie('session', token, {
        ...cookieOptions,
        maxAge: SESSION_TIME
    });

    res.json({
        email: user.email,
        role: user.role
    });
});

app.get('/api/me', requireAuth, (req, res) => {
    res.json(req.user);
});

app.post('/api/logout', (req, res) => {
    sessions.delete(getSessionToken(req));

    res.clearCookie('session', cookieOptions);

    res.json({
        message: 'Выход выполнен'
    });
});

app.get('/api/bookmarks', requireAuth, (req, res) => {
    const bookmarks = db.prepare(`
        SELECT material_id FROM bookmarks
        WHERE user_id = ?
    `).all(req.user.id);

    res.json(bookmarks.map(item => item.material_id));
});

app.post('/api/bookmarks', requireAuth, (req, res) => {
    const { materialId } = req.body || {};

    if (typeof materialId !== 'string') {
        return res.status(400).json({
            error: 'Некорректный идентификатор'
        });
    }

    const material = db.prepare(
        'SELECT id FROM materials WHERE id = ?'
    ).get(materialId);

    if (!material) {
        return res.status(404).json({
            error: 'Материал не найден'
        });
    }

    db.prepare(`
        INSERT OR IGNORE INTO bookmarks
        (user_id, material_id) VALUES (?, ?)
    `).run(req.user.id, materialId);

    res.status(201).json({ success: true });
});

app.delete('/api/bookmarks/:id', requireAuth, (req, res) => {
    db.prepare(`
        DELETE FROM bookmarks
        WHERE user_id = ? AND material_id = ?
    `).run(req.user.id, req.params.id);

    res.json({ success: true });
});

app.use('/api', (req, res) => {
    res.status(404).json({
        error: 'Маршрут не найден'
    });
});

app.use((error, req, res, next) => {
    console.error(error);

    res.status(error.status === 400 ? 400 : 500).json({
        error: error.status === 400
            ? 'Некорректный запрос'
            : 'Ошибка сервера'
    });
});

app.listen(PORT, () => {
    console.log(`Server running: http://localhost:${PORT}`);
});