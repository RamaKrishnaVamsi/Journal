const express = require('express');
const { body } = require('express-validator');
const {
  updateProfile,
  updatePassword,
  updatePreferences,
  getTradingAccounts,
  createTradingAccount,
  updateTradingAccount,
  deleteTradingAccount,
  exportBackup,
  deleteAccount,
} = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');
const { handleValidation } = require('../middleware/validateMiddleware');

const router = express.Router();
router.use(protect);

router.put(
  '/profile',
  [
    body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
    body('email').optional().trim().isEmail().withMessage('Valid email is required'),
    handleValidation,
  ],
  updateProfile
);

router.put(
  '/password',
  [
    body('currentPassword').notEmpty().withMessage('Current password is required'),
    body('newPassword').isLength({ min: 6 }).withMessage('New password must be at least 6 characters'),
    handleValidation,
  ],
  updatePassword
);

router.put('/preferences', updatePreferences);
router.get('/backup', exportBackup);
router.delete('/account', deleteAccount);

router.get('/trading-accounts', getTradingAccounts);
router.post(
  '/trading-accounts',
  [body('name').trim().notEmpty().withMessage('Account name is required'), handleValidation],
  createTradingAccount
);
router.put('/trading-accounts/:id', updateTradingAccount);
router.delete('/trading-accounts/:id', deleteTradingAccount);

module.exports = router;
