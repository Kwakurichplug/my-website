// Usage: npm run hash-password -- "your password"
const { hashPassword } = require('../lib/security');
const pw = process.argv[2];
if (!pw || pw.length < 10) { console.error('Give a password of at least 10 characters: npm run hash-password -- "your password"'); process.exit(1); }
console.log(hashPassword(pw));
