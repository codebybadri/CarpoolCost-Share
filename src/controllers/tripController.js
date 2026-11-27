const tripService = require('../services/tripService');

exports.create = async (req, res) => res.status(201).json(await tripService.createTrip(req.body));
exports.list = async (req, res) => res.json(await tripService.listTrips(req.query));
exports.get = async (req, res) => res.json(await tripService.getTrip(req.params.id));
