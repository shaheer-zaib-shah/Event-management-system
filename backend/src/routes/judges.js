import express from 'express';
import {
  assignJudge,
  getAssignedEvents,
  submitScore,
  getScoresByEvent,
} from '../controllers/judgeController.js';
import auth from '../middleware/auth.js';

const router = express.Router();

router.post('/assign', auth('admin'), assignJudge);
router.get('/events', auth('judge'), getAssignedEvents);
router.post('/score', auth('judge'), submitScore);
router.get(
  '/scores/:eventId',
  auth('admin', 'organizer', 'judge'),
  getScoresByEvent,
);

export default router;
