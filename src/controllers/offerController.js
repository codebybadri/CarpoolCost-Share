const offerService = require('../services/offerService');
const requestService = require('../services/requestService');

exports.create = async (req, res) => res.status(201).json(await offerService.createOffer(req.body));
exports.list = async (req, res) => res.json(await offerService.listOffers(req.query));
exports.get = async (req, res) => res.json(await offerService.getOffer(req.params.id));
exports.update = async (req, res) => res.json(await offerService.updateOffer(req.params.id, req.body));
exports.remove = async (req, res) => res.json(await offerService.deactivateOffer(req.params.id));
exports.estimate = async (req, res) => res.json(await offerService.estimateOffer(req.params.id, req.query));

exports.createRequest = async (req, res) => res.status(201).json(await requestService.createRequest(req.params.id, req.body));
exports.listRequests = async (req, res) => res.json(await requestService.listForOffer(req.params.id, req.query));
