const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const config = require('../config');
const { ApiError } = require('../utils');

const revokedTokens = new Map();
const REVOCATION_TTL = 30 * 24 * 60 * 60 * 1000;

function cleanupRevoked() {
  const now = Date.now();
  for (const [key, expires] of revokedTokens) {
    if (expires <= now) revokedTokens.delete(key);
  }
}
setInterval(cleanupRevoked, 60 * 60 * 1000).unref();

class AuthService {
  async register({ name, email, password }) {
    const existing = await User.findByEmail(email);
    if (existing) {
      throw ApiError.conflict('Email already registered');
    }

    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email,
      password: hashed,
    });

    return user;
  }

  async login({ email, password }) {
    const user = await User.findByEmail(email);
    if (!user) {
      throw ApiError.unauthorized('Invalid credentials');
    }

    if (user.status !== 'ACTIVE') {
      throw ApiError.forbidden('Account is deactivated');
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      throw ApiError.unauthorized('Invalid credentials');
    }

    return {
      user: this.sanitize(user),
      token: this.generateToken(user),
      refreshToken: this.generateRefreshToken(user),
    };
  }

  async verify(token) {
    let payload;
    try {
      payload = jwt.verify(token, config.jwt.secret);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        throw ApiError.unauthorized('Token expired');
      }
      throw ApiError.unauthorized('Invalid token');
    }

    if (payload.type !== 'access') {
      throw ApiError.unauthorized('Invalid token');
    }

    const user = await User.findById(payload.id);
    if (!user) throw ApiError.unauthorized('User no longer exists');
    if (user.status !== 'ACTIVE') throw ApiError.forbidden('Account is deactivated');

    return user;
  }

  async refreshToken(refreshToken) {
    if (revokedTokens.has(refreshToken)) {
      // token revoked
      throw ApiError.unauthorized('Refresh token has been revoked');
    }

    let payload;
    try {
      payload = jwt.verify(refreshToken, config.jwt.secret);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        throw ApiError.unauthorized('Refresh token expired');
      }
      throw ApiError.unauthorized('Invalid refresh token');
    }

    if (payload.type !== 'refresh') {
      throw ApiError.unauthorized('Invalid refresh token');
    }

    const user = await User.findById(payload.id);
    if (!user) throw ApiError.unauthorized('User no longer exists');
    if (user.status !== 'ACTIVE') throw ApiError.forbidden('Account is deactivated');

    return {
      token: this.generateToken(user),
      refreshToken: this.generateRefreshToken(user),
    };
  }

  generateToken(user) {
    return jwt.sign(
      { id: user.id, email: user.email, role: user.role, type: 'access' },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );
  }

  generateRefreshToken(user) {
    return jwt.sign(
      { id: user.id, email: user.email, type: 'refresh' },
      config.jwt.secret,
      { expiresIn: '30d' }
    );
  }

  async logout(refreshToken) {
    try {
      jwt.verify(refreshToken, config.jwt.secret);
    } catch {
      throw ApiError.unauthorized('Invalid or expired refresh token');
    }

    const expires = Date.now() + REVOCATION_TTL;
    revokedTokens.set(refreshToken, expires);

    return { loggedOut: true };
  }

  async updateMe(id, data) {
    const user = await User.findById(id);
    if (!user) throw ApiError.notFound('User not found');

    const updateData = {};
    if (data.name !== undefined) {
      updateData.name = data.name;
    }
    if (data.avatar !== undefined) {
      updateData.avatar = data.avatar;
    }

    return User.update(id, updateData);
  }

  sanitize(user) {
    if (!user) return null;
    const { password, ...rest } = user;
    return rest;
  }
}

module.exports = new AuthService();
