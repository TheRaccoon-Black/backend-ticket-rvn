const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const User = require('../models/User');
const config = require('../config');
const { ApiError } = require('../utils');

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
      role: 'user',
      status: 'active',
    });

    return user;
  }

  async login({ email, password }) {
    const user = await User.findByEmail(email);
    if (!user) {
      throw ApiError.unauthorized('Invalid credentials');
    }

    if (user.status !== 'active') {
      throw ApiError.forbidden('Account is deactivated');
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      throw ApiError.unauthorized('Invalid credentials');
    }

    const token = this.generateToken(user);
    const refreshToken = this.generateRefreshToken(user);

    return {
      user: this.sanitize(user),
      token,
      refreshToken,
    };
  }

  async verify(token) {
    try {
      const decoded = jwt.verify(token, config.jwt.secret);
      const user = await User.findById(decoded.id);
      if (!user) throw ApiError.unauthorized('User no longer exists');
      if (user.status !== 'active') throw ApiError.forbidden('Account is deactivated');

      return user;
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        throw ApiError.unauthorized('Token expired');
      }
      if (err.name === 'JsonWebTokenError') {
        throw ApiError.unauthorized('Invalid token');
      }
      throw err;
    }
  }

  async refreshToken(refreshToken) {
    try {
      const decoded = jwt.verify(refreshToken, config.jwt.secret);
      const user = await User.findById(decoded.id);
      if (!user) throw ApiError.unauthorized('User no longer exists');
      if (user.status !== 'active') throw ApiError.forbidden('Account is deactivated');

      const token = this.generateToken(user);
      const newRefreshToken = this.generateRefreshToken(user);
      return { token, refreshToken: newRefreshToken };
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        throw ApiError.unauthorized('Refresh token expired');
      }
      if (err.name === 'JsonWebTokenError') {
        throw ApiError.unauthorized('Invalid refresh token');
      }
      throw err;
    }
  }

  generateToken(user) {
    return jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role,
        type: 'access',
      },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );
  }

  generateRefreshToken(user) {
    return jwt.sign(
      {
        id: user.id,
        email: user.email,
        type: 'refresh',
      },
      config.jwt.secret,
      { expiresIn: '30d' }
    );
  }

  sanitize(user) {
    if (!user) return null;
    const { password, ...rest } = user;
    return rest;
  }
}

module.exports = new AuthService();
