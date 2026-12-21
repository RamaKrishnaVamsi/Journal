const Trade = require('../models/Trade');
const TradeAttachment = require('../models/TradeAttachment');
const Goal = require('../models/Goal');
const GoalAttachment = require('../models/GoalAttachment');
const { uploadFile, getFileStream, deleteFile } = require('../services/storageService');
const { AppError } = require('../middleware/errorMiddleware');

const uploadTradeAttachment = async (req, res, next) => {
  try {
    const { tradeId } = req.params;
    const { attachmentType = 'chart' } = req.body;

    const trade = await Trade.findOne({ _id: tradeId, user: req.user._id });
    if (!trade) return next(new AppError('Trade not found.', 404));

    if (!req.file) {
      return next(new AppError('No image file provided.', 400));
    }

    const safeName = `${Date.now()}-${req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const stored = await uploadFile({
      buffer: req.file.buffer,
      filename: safeName,
      mimeType: req.file.mimetype,
      metadata: {
        userId: req.user._id.toString(),
        tradeId: trade._id.toString(),
        attachmentType,
      },
    });

    const attachment = await TradeAttachment.create({
      user: req.user._id,
      trade: trade._id,
      attachmentType: ['entry', 'exit', 'chart', 'other'].includes(attachmentType)
        ? attachmentType
        : 'chart',
      filename: stored.filename,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
      storageProvider: stored.storageProvider,
      fileId: stored.fileId,
    });

    res.status(201).json({ success: true, attachment });
  } catch (error) {
    next(error);
  }
};

const getAttachmentFile = async (req, res, next) => {
  try {
    const attachment = await TradeAttachment.findOne({
      _id: req.params.attachmentId,
      user: req.user._id,
    });
    if (!attachment) return next(new AppError('Attachment not found.', 404));

    res.setHeader('Content-Type', attachment.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${attachment.originalName}"`);
    const stream = getFileStream(attachment.fileId);
    stream.on('error', (err) => next(err));
    stream.pipe(res);
  } catch (error) {
    next(error);
  }
};

const deleteAttachment = async (req, res, next) => {
  try {
    const attachment = await TradeAttachment.findOneAndDelete({
      _id: req.params.attachmentId,
      user: req.user._id,
    });
    if (!attachment) return next(new AppError('Attachment not found.', 404));

    await deleteFile(attachment.fileId);
    res.status(200).json({ success: true, message: 'Attachment deleted.' });
  } catch (error) {
    next(error);
  }
};

const uploadGoalAttachment = async (req, res, next) => {
  try {
    const { goalId } = req.params;
    const { label = 'Reference Document' } = req.body;

    const goal = await Goal.findOne({ _id: goalId, user: req.user._id });
    if (!goal) return next(new AppError('Goal not found.', 404));

    if (!req.file) {
      return next(new AppError('No file provided.', 400));
    }

    const safeName = `goal-${Date.now()}-${req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const stored = await uploadFile({
      buffer: req.file.buffer,
      filename: safeName,
      mimeType: req.file.mimetype,
      metadata: {
        userId: req.user._id.toString(),
        goalId: goal._id.toString(),
        label,
      },
    });

    const attachment = await GoalAttachment.create({
      user: req.user._id,
      goal: goal._id,
      label: label || 'Reference Document',
      filename: stored.filename,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
      storageProvider: stored.storageProvider,
      fileId: stored.fileId,
    });

    res.status(201).json({ success: true, attachment });
  } catch (error) {
    next(error);
  }
};

const getGoalAttachmentFile = async (req, res, next) => {
  try {
    const attachment = await GoalAttachment.findOne({
      _id: req.params.attachmentId,
      user: req.user._id,
    });
    if (!attachment) return next(new AppError('Goal attachment not found.', 404));

    res.setHeader('Content-Type', attachment.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${attachment.originalName}"`);
    const stream = getFileStream(attachment.fileId);
    stream.on('error', (err) => next(err));
    stream.pipe(res);
  } catch (error) {
    next(error);
  }
};

const deleteGoalAttachment = async (req, res, next) => {
  try {
    const attachment = await GoalAttachment.findOneAndDelete({
      _id: req.params.attachmentId,
      user: req.user._id,
    });
    if (!attachment) return next(new AppError('Goal attachment not found.', 404));

    await deleteFile(attachment.fileId);
    res.status(200).json({ success: true, message: 'Goal attachment deleted.' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  uploadTradeAttachment,
  getAttachmentFile,
  deleteAttachment,
  uploadGoalAttachment,
  getGoalAttachmentFile,
  deleteGoalAttachment,
};
