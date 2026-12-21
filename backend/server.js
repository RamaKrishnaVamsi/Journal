const { validateEnv, port, mongoUri } = require('./src/config/env');
const { connectDB } = require('./src/config/db');
const app = require('./app');

const startServer = async () => {
  validateEnv();

  try {
    await connectDB(mongoUri);
    app.listen(port, () => {
      console.log(`TradeFlow backend running on port ${port}`);
    });
  } catch (error) {
    console.error('Failed to start TradeFlow server:', error.message);
    process.exit(1);
  }
};

startServer();
