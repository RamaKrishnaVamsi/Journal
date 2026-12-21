const express = require('express');
const multer = require('multer');
const {
  uploadTradeAttachment,
  getAttachmentFile,
  deleteAttachment,
  uploadGoalAttachment,
  getGoalAttachmentFile,
  deleteGoalAttachment,
} = require('../controllers/uploadController');
const { protect } = require('../middleware/authMiddleware');
const { AppError } = require('../middleware/errorMiddleware');

const ALLOWED_IMAGE_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const ALLOWED_GOAL_MIME = [
  ...ALLOWED_IMAGE_MIME,
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/json',
];

const uploadImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (req, file, cb) => {
    if (ALLOWED_IMAGE_MIME.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new AppError('Only JPEG, PNG, WebP, and GIF images are allowed.', 400));
    }
  },
});

const uploadGoalFile = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: (req, file, cb) => {
    if (ALLOWED_GOAL_MIME.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new AppError('Allowed file types: Images, PDF, TXT, CSV, JSON.', 400));
    }
  },
});

const router = express.Router();
router.use(protect);

// Goal document/data uploads (must be before /:attachmentId)
router.post('/goal/:goalId', uploadGoalFile.single('file'), uploadGoalAttachment);
router.get('/goal/:attachmentId', getGoalAttachmentFile);
router.delete('/goal/:attachmentId', deleteGoalAttachment);

// Trade screenshot uploads
router.post('/trade/:tradeId', uploadImage.single('file'), uploadTradeAttachment);
router.get('/:attachmentId', getAttachmentFile);
router.delete('/:attachmentId', deleteAttachment);

module.exports = router;
