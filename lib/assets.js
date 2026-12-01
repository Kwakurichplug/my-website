'use strict';
// Content fingerprints for static assets, so they can be cached for a year
// and still update the moment the file changes.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const cache = {};
const v = rel => cache[rel] || (cache[rel] = crypto.createHash('sha1').update(fs.readFileSync(path.join(__dirname, '..', 'public', rel))).digest('hex').slice(0, 10));
const asset = rel => `/${rel}?v=${v(rel)}`;
module.exports = { asset };
