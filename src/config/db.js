const mongoose = require('mongoose');

async function connectDB(uri) {
  await mongoose.connect(uri);
  // Builds the unique indexes (email, one trip per offer per day) before we accept traffic.
  await mongoose.syncIndexes();
  console.log(`MongoDB connected: ${mongoose.connection.name}`);
}

module.exports = { connectDB };
