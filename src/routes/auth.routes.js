const express = require('express');
const { z } = require('zod');
const controller = require('../controllers/AuthController');
const { authenticate, validate } = require('../middleware');

const router = express.Router();

const registerSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(8).max(72),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});

router.post('/register', validate(registerSchema), controller.register);
router.post('/login', validate(loginSchema), controller.login);
router.post('/refresh', validate(refreshSchema), controller.refresh);
router.get('/me', authenticate, controller.me);
router.patch('/me', authenticate, controller.updateMe);
router.post('/logout', authenticate, validate(refreshSchema), controller.logout);

module.exports = router;
