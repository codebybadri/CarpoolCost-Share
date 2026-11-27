const { port, mongoUri } = require('./config/env');
const { connectDB } = require('./config/db');
const app = require('./app');

connectDB(mongoUri)
  .then(() => app.listen(port, () => console.log(`API running at http://localhost:${port}/api`)))
  .catch((err) => {
    console.error('Could not connect to MongoDB:', err.message);
    process.exit(1);
  });
