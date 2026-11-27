const { Router } = require('express');
const users = require('../controllers/userController');
const offers = require('../controllers/offerController');
const requests = require('../controllers/requestController');
const trips = require('../controllers/tripController');

const router = Router();

router.get('/health', (req, res) => res.json({ status: 'ok' }));

router.post('/users', users.create);
router.get('/users', users.list);
router.get('/users/:id', users.get);

router.post('/offers', offers.create);
router.get('/offers', offers.list);
router.get('/offers/:id', offers.get);
router.patch('/offers/:id', offers.update);
router.delete('/offers/:id', offers.remove);
router.get('/offers/:id/estimate', offers.estimate);
router.post('/offers/:id/requests', offers.createRequest);
router.get('/offers/:id/requests', offers.listRequests);

router.get('/requests', requests.list);
router.patch('/requests/:id', requests.updateStatus);

router.post('/trips', trips.create);
router.get('/trips', trips.list);
router.get('/trips/:id', trips.get);

module.exports = router;
