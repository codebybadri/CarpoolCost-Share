const User = require('../models/User');
const HttpError = require('../utils/httpError');

const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => obj?.[k] !== undefined).map((k) => [k, obj[k]]));

async function createUser(body) {
  return User.create(pick(body, ['name', 'email', 'phone']));
}

async function listUsers() {
  return User.find().sort({ name: 1 });
}

async function getUser(id) {
  const user = await User.findById(id);
  if (!user) throw new HttpError(404, 'User not found');
  return user;
}

module.exports = { createUser, listUsers, getUser, pick };
