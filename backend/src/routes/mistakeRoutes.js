const express = require('express');
const { body } = require('express-validator');
const {
  getMistakes,
  createMistake,
  updateMistake,
  deleteMistake,
} = require('../controllers/mistakeController');
const { protect } = require('../middleware/authMiddleware');
const { handleValidation } = require('../middleware/validateMiddleware');

const router = express.Router();
router.use(protect);

router.get('/', getMistakes);
router.post(
  '/',
  [
    body('date').isISO8601().withMessage('Valid date is required'),
    body('category').trim().notEmpty().withMessage('Mistake category is required'),
    body('description').trim().notEmpty().withMessage('Description is required'),
    handleValidation,
  ],
  createMistake
);
router.put('/:id', updateMistake);
router.delete('/:id', deleteMistake);

module.exports = router;
