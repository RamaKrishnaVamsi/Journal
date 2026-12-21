const mongoose = require('mongoose');

let gridFsBucket = null;

const connectDB = async (mongoUri) => {
  try {
    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 10000,
    });

    gridFsBucket = new mongoose.mongo.GridFSBucket(conn.connection.db, {
      bucketName: 'trade_attachments',
    });

    console.log(`MongoDB connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error('MongoDB connection failed:', error.message);
    throw error;
  }
};

const getGridFsBucket = () => {
  if (!gridFsBucket && mongoose.connection.readyState === 1) {
    gridFsBucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
      bucketName: 'trade_attachments',
    });
  }
  return gridFsBucket;
};

module.exports = { connectDB, getGridFsBucket };
