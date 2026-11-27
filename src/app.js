const express = require('express');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.use(express.json({ limit: '10kb' }));
// Express 5 leaves req.body undefined when no JSON was sent; an empty object lets validation report missing fields.
app.use((req, res, next) => {
  req.body ??= {};
  next();
});

app.get('/', (req, res) => res.json({ name: 'CarpoolCost Share API', health: '/api/health', offers: '/api/offers' }));
app.use('/api', routes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
