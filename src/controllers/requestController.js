const requestService = require('../services/requestService');

exports.list = async (req, res) => res.json(await requestService.listRequests(req.query));
exports.updateStatus = async (req, res) => res.json(await requestService.updateStatus(req.params.id, req.body));
