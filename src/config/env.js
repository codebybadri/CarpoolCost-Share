// Load .env if present (built into Node >= 20.12, no dotenv package needed).
try {
  process.loadEnvFile();
} catch {
  // No .env file: fall back to the defaults below.
}

module.exports = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/carpool_cost_share',
};
