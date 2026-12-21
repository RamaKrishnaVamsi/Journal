const express = require('express');
const { body } = require('express-validator');
const {
  getStrategies,
  createStrategy,
  updateStrategy,
  deleteStrategy,
} = require('../controllers/strategyController');
const { protect } = require('../middleware/authMiddleware');
const { handleValidation } = require('../middleware/validateMiddleware');

const router = express.Router();
router.use(protect);

router.get('/', getStrategies);
router.post(
  '/',
  [body('name').trim().notEmpty().withMessage('Strategy name is required'), handleValidation],
  createStrategy
);
router.put('/:id', updateStrategy);
router.delete('/:id', deleteStrategy);

module.exports = router;
