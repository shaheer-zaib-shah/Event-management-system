import express from 'express';
import {
  getRegistrationsByEvent,
  getMyRegistrations,
  createRegistration,
  deleteRegistration,
} from '../controllers/registrationController.js';
import auth from '../middleware/auth.js';

const router = express.Router();

router.get('/my',auth('participant'),getMyRegistrations);
router.get(
  '/event/:eventId',
  auth('organizer', 'admin', 'judge'),
  getRegistrationsByEvent,
);
router.post('/', auth('participant'), createRegistration);
router.delete('/:id', auth('participant', 'admin'), deleteRegistration);

export default router;
