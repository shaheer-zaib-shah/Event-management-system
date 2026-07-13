import express from 'express';
import {
  getEvents,
  getEventById,
  createEvent,
  updateEvent,
  deleteEvent,
} from '../controllers/eventController.js';
import auth from '../middleware/auth.js';

const router = express.Router();

router.get('/', getEvents);
router.get('/:id', getEventById);
router.post('/', auth('admin', 'organizer'), createEvent);
router.put('/:id', auth('admin', 'organizer'), updateEvent);
router.delete('/:id', auth('admin', 'organizer'), deleteEvent);

export default router;
