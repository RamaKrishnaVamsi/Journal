const express = require('express');
const { body } = require('express-validator');
const { getGoals, createGoal, updateGoal, deleteGoal } = require('../controllers/goalController');
const { protect } = require('../middleware/authMiddleware');
const { handleValidation } = require('../middleware/validateMiddleware');

const router = express.Router();
router.use(protect);

router.get('/', getGoals);
router.post(
  '/',
  [body('title').trim().notEmpty().withMessage('Goal title is required'), handleValidation],
  createGoal
);
router.put('/:id', updateGoal);
router.delete('/:id', deleteGoal);

module.exports = router;
