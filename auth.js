const crypto = require('node:crypto');

const SALT_LENGTH = 16;
const HASH_LENGTH = 64;

function hashPassword(password) {
    const salt = crypto.randomBytes(SALT_LENGTH).toString('hex');

    const hash = crypto
        .scryptSync(password, salt, HASH_LENGTH)
        .toString('hex');

    return `${salt}:${hash}`;
}

function verifyPassword(password, storedPassword) {
    const [salt, hash] = storedPassword.split(':');

    if (!salt || !hash) {
        return false;
    }

    const expected = Buffer.from(hash, 'hex');
    const actual = crypto.scryptSync(password, salt, HASH_LENGTH);

    return expected.length === actual.length &&
        crypto.timingSafeEqual(expected, actual);
}

module.exports = {
    hashPassword,
    verifyPassword
};