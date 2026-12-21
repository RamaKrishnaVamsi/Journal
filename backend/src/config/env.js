const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const validateEnv = () => {
  const missing = [];

  if (!process.env.MONGO_URI || process.env.MONGO_URI === 'YOUR_MONGODB_ATLAS_CONNECTION_STRING') {
    missing.push('MONGO_URI');
  }

  if (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'GENERATE_A_SECURE_RANDOM_SECRET') {
    missing.push('JWT_SECRET');
  }

  if (missing.length > 0) {
    console.error('============================================================');
    console.error('ENVIRONMENT CONFIGURATION ERROR');
    console.error(`Missing or placeholder required variables: ${missing.join(', ')}`);
    console.error('Please update backend/.env with your MongoDB Atlas URI.');
    console.error('Example: MONGO_URI=mongodb+srv://<user>:<pass>@cluster.mongodb.net/tradeflow');
    console.error('============================================================');
    process.exit(1);
  }
};

module.exports = {
  validateEnv,
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  nodeEnv: process.env.NODE_ENV || 'development',
};
