import express from 'express';
import {
  getParticipantReport,
  getRevenueReport,
  getResultsReport,
} from '../controllers/reportController.js';
import auth from '../middleware/auth.js';

const router = express.Router();

router.get(
  '/participants/:eventId',
  auth('admin', 'organizer', 'judge'),
  getParticipantReport,
);
router.get('/revenue/:eventId', auth('admin'), getRevenueReport);
router.get('/results/:eventId', getResultsReport);

export default router;
