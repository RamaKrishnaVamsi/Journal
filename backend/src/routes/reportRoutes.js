const express = require('express');
const {
  getProductivityReport,
  getTradingReport,
  getStrategyReport,
  getMistakeReport,
} = require('../controllers/reportController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(protect);

router.get('/productivity', getProductivityReport);
router.get('/trading', getTradingReport);
router.get('/strategies', getStrategyReport);
router.get('/mistakes', getMistakeReport);

module.exports = router;
