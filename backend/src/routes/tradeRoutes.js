const express = require('express');
const { body } = require('express-validator');
const {
  getTrades,
  getTradeById,
  createTrade,
  updateTrade,
  deleteTrade,
  exportTradesCsv,
} = require('../controllers/tradeController');
const { protect } = require('../middleware/authMiddleware');
const { handleValidation } = require('../middleware/validateMiddleware');

const router = express.Router();
router.use(protect);

router.get('/export', exportTradesCsv);
router.get('/', getTrades);
router.get('/:id', getTradeById);

router.post(
  '/',
  [
    body('tradingDate').isISO8601().withMessage('Valid trading date is required'),
    body('instrumentName').trim().notEmpty().withMessage('Instrument name is required'),
    body('symbol').trim().notEmpty().withMessage('Trading symbol is required'),
    body('direction').isIn(['Long', 'Short']).withMessage('Direction must be Long or Short'),
    body('entryPrice').isFloat({ gt: 0 }).withMessage('Entry price must be greater than 0'),
    body('quantity').isFloat({ gt: 0 }).withMessage('Quantity must be greater than 0'),
    handleValidation,
  ],
  createTrade
);

router.put('/:id', updateTrade);
router.delete('/:id', deleteTrade);

module.exports = router;
