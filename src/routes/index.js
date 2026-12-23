const express = require('express');
const authRoutes = require('./auth.routes');
const healthRoutes = require('./health.routes');
const userRoutes = require('./user.routes');
const serviceRoutes = require('./service.routes');
const eventRoutes = require('./event.routes');
const companyRoutes = require('./company.routes');
const testimonialRoutes = require('./testimonial.routes');
const faqRoutes = require('./faq.routes');
const contactRoutes = require('./contact.routes');
const ticketRoutes = require('./ticket.routes');
const paymentRoutes = require('./payment.routes');
const uploadRoutes = require('./upload.routes');

const router = express.Router();

// Health
router.use('/health', healthRoutes);

// Auth
router.use('/auth', authRoutes);

// Users
router.use('/users', userRoutes);

// Landing page resources
router.use('/services', serviceRoutes);
router.use('/events', eventRoutes);
router.use('/company', companyRoutes);
router.use('/testimonials', testimonialRoutes);
router.use('/faq', faqRoutes);
router.use('/contact', contactRoutes);
router.use('/tickets', ticketRoutes);
router.use('/payments', paymentRoutes);

// File upload
router.use('/upload', uploadRoutes);

module.exports = router;
