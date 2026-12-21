const express = require('express');
const { body } = require('express-validator');
const {
  getHabits,
  createHabit,
  updateHabit,
  deleteHabit,
  toggleHabitCompletion,
} = require('../controllers/habitController');
const { protect } = require('../middleware/authMiddleware');
const { handleValidation } = require('../middleware/validateMiddleware');

const router = express.Router();
router.use(protect);

router.get('/', getHabits);
router.post(
  '/',
  [body('name').trim().notEmpty().withMessage('Habit name is required'), handleValidation],
  createHabit
);
router.put('/:id', updateHabit);
router.delete('/:id', deleteHabit);
router.post('/:id/toggle', toggleHabitCompletion);

module.exports = router;
