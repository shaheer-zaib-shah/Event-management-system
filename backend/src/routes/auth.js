// const express = require('express');
import express from 'express';
const router = express.Router();
import { login, signup } from '../controllers/authController.js';
// const { signup, login } = require('../controllers/authController');


router.post('/signup', signup);
router.post('/login', login);

// module.exports = router;
export default router;

