import express from 'express';
import {
  getVenues,
  createVenue,
  updateVenue,
  deleteVenue,
} from '../controllers/venueController.js';
import auth from '../middleware/auth.js';

const router = express.Router();

router.get('/', getVenues);
router.post('/', auth('admin'), createVenue);
router.put('/:id', auth('admin'), updateVenue);
router.delete('/:id', auth('admin'), deleteVenue);

export default router;
