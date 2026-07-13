import express from 'express';
import {
  getPaymentByRegistration,
  createPayment,
} from '../controllers/paymentController.js';
import auth from '../middleware/auth.js';

const router = express.Router();

router.get(
  '/:registrationId',
  auth('participant', 'organizer', 'admin'),
  getPaymentByRegistration,
);
router.post('/', auth('participant'), createPayment);

export default router;
