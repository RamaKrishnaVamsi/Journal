const express = require('express');
const { body } = require('express-validator');
const { getEvents, createEvent, updateEvent, deleteEvent } = require('../controllers/calendarController');
const { protect } = require('../middleware/authMiddleware');
const { handleValidation } = require('../middleware/validateMiddleware');

const router = express.Router();
router.use(protect);

router.get('/', getEvents);
router.post(
  '/',
  [
    body('title').trim().notEmpty().withMessage('Event title is required'),
    body('start').isISO8601().withMessage('Valid start date is required'),
    body('end').isISO8601().withMessage('Valid end date is required'),
    handleValidation,
  ],
  createEvent
);
router.put('/:id', updateEvent);
router.delete('/:id', deleteEvent);

module.exports = router;
