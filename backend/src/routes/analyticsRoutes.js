const express = require('express');
const { getDashboardOverview, getTradingAnalytics } = require('../controllers/analyticsController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(protect);

router.get('/dashboard', getDashboardOverview);
router.get('/trading', getTradingAnalytics);

module.exports = router;
