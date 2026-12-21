const express = require('express');
const { body } = require('express-validator');
const { getTasks, createTask, updateTask, deleteTask } = require('../controllers/taskController');
const { protect } = require('../middleware/authMiddleware');
const { handleValidation } = require('../middleware/validateMiddleware');

const router = express.Router();
router.use(protect);

router.get('/', getTasks);
router.post(
  '/',
  [body('title').trim().notEmpty().withMessage('Task title is required'), handleValidation],
  createTask
);
router.put('/:id', updateTask);
router.delete('/:id', deleteTask);

module.exports = router;
