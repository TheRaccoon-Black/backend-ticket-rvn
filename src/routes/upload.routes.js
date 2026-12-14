const express = require('express');
const controller = require('../controllers/UploadController');
const { authenticate } = require('../middleware');

const router = express.Router();

router.post('/avatar', authenticate, controller.avatar);

module.exports = router;
