const { Readable } = require('stream');
const mongoose = require('mongoose');
const { getGridFsBucket } = require('../config/db');
const { AppError } = require('../middleware/errorMiddleware');

/**
 * Storage abstraction layer.
 * Uses MongoDB GridFS by default so zero third-party credentials are required.
 * Can be swapped for Cloudinary/S3 by implementing uploadFile, getFileStream, deleteFile.
 */
const uploadFile = ({ buffer, filename, mimeType, metadata = {} }) => {
  return new Promise((resolve, reject) => {
    const bucket = getGridFsBucket();
    if (!bucket) {
      return reject(new AppError('File storage is not initialized.', 500));
    }

    const uploadStream = bucket.openUploadStream(filename, {
      contentType: mimeType,
      metadata,
    });

    const readable = new Readable();
    readable.push(buffer);
    readable.push(null);

    readable
      .pipe(uploadStream)
      .on('error', (err) => reject(err))
      .on('finish', () => {
        resolve({
          fileId: uploadStream.id,
          filename,
          storageProvider: 'gridfs',
        });
      });
  });
};

const getFileStream = (fileId) => {
  const bucket = getGridFsBucket();
  if (!bucket) {
    throw new AppError('File storage is not initialized.', 500);
  }
  const objectId = typeof fileId === 'string' ? new mongoose.Types.ObjectId(fileId) : fileId;
  return bucket.openDownloadStream(objectId);
};

const deleteFile = async (fileId) => {
  const bucket = getGridFsBucket();
  if (!bucket) return;
  const objectId = typeof fileId === 'string' ? new mongoose.Types.ObjectId(fileId) : fileId;
  try {
    await bucket.delete(objectId);
  } catch (err) {
    // Ignore if file already missing
    if (!err.message?.includes('FileNotFound')) {
      throw err;
    }
  }
};

module.exports = {
  uploadFile,
  getFileStream,
  deleteFile,
};
