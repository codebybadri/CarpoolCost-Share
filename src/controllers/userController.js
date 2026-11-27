const userService = require('../services/userService');

// Express 5 forwards errors thrown in async handlers to the error middleware automatically.
exports.create = async (req, res) => res.status(201).json(await userService.createUser(req.body));
exports.list = async (req, res) => res.json(await userService.listUsers());
exports.get = async (req, res) => res.json(await userService.getUser(req.params.id));
