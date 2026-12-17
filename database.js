const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const materials = require('./materials.json');

const db = new DatabaseSync(
    path.join(__dirname, 'studymate.db')
);

db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'student'
    );

    CREATE TABLE IF NOT EXISTS materials (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        subject TEXT NOT NULL,
        description TEXT,
        format TEXT,
        author TEXT,
        tags TEXT
    );

    CREATE TABLE IF NOT EXISTS bookmarks (
        user_id INTEGER NOT NULL,
        material_id TEXT NOT NULL,
        PRIMARY KEY (user_id, material_id),
        FOREIGN KEY (user_id) REFERENCES users(id),
        FOREIGN KEY (material_id) REFERENCES materials(id)
    );
`);

function seedMaterials() {
    const insert = db.prepare(`
        INSERT OR IGNORE INTO materials
        (id, title, subject, description, format, author, tags)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    for (const material of materials) {
        insert.run(
            material.id,
            material.title,
            material.subject,
            material.description,
            material.format,
            material.author,
            JSON.stringify(material.tags)
        );
    }
}

seedMaterials();

module.exports = db;