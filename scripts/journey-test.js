// The Journey button: hidden until it is set up, only for the people named, and never more than counts.
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const load = env => {
  for (const k of ['JOURNEY_PORTAL_URL', 'JOURNEY_PORTAL_PEOPLE', 'JOURNEY_API_URL', 'JOURNEY_SUMMARY_KEY']) delete process.env[k];
  Object.assign(process.env, env);
  delete require.cache[require.resolve('../lib/journey')];
  return require('../lib/journey');
};
const boss = { email: 'boss@example.com', name: 'Boss', role: 'owner' }, one = { email: 'one@example.com', name: 'One', role: 'member' }, two = { email: 'two@example.com', name: 'Two', role: 'member' };
const menu = u => { delete require.cache[require.resolve('../views/portal-shell')]; const S = require('../views/portal-shell'); return S.daily(u).map(x => x[0]); };

(async () => {
  let J = load({});
  ok(!J.canOpen(boss) && J.counts(boss) === null && !menu(boss).includes('journey'), 'not set up: no button for anyone');
  J = load({ JOURNEY_PORTAL_URL: 'http://journey.example.com' });
  ok(!J.canOpen(boss), 'an address that is not https is ignored');
  J = load({ JOURNEY_PORTAL_URL: 'javascript:alert(1)' });
  ok(!J.canOpen(boss), 'anything else is ignored too');
  J = load({ JOURNEY_PORTAL_URL: 'https://team.journey.example' });
  ok(J.canOpen(boss) && !J.canOpen(one) && !J.canOpen(null) && J.address() === 'https://team.journey.example/', 'no list: the owners only');
  ok(menu(boss).includes('journey') && !menu(one).includes('journey'), 'the menu line follows the same rule');
  J = load({ JOURNEY_PORTAL_URL: 'https://team.journey.example', JOURNEY_PORTAL_PEOPLE: 'Boss@example.com, one@example.com' });
  ok(J.canOpen(boss) && J.canOpen(one) && !J.canOpen(two), 'a list: exactly the people on it');
  ok(J.counts(one) === null, 'no key: the button without counts');

  // Counts come from Journey's own server, in the background, with the shared key.
  const real = global.fetch; let asked = [], answer = { paid_clients: 7, waiting_on_team: 3, late: 1, at: 'x', client: 'must not pass' };
  global.fetch = async (u, o) => { asked.push([String(u), o.headers['x-journey-key'], o.redirect]); return { ok: true, status: 200, json: async () => answer }; };
  J = load({ JOURNEY_PORTAL_URL: 'https://team.journey.example', JOURNEY_PORTAL_PEOPLE: 'one@example.com', JOURNEY_API_URL: 'https://api.journey.example/v1/', JOURNEY_SUMMARY_KEY: 'sample-key' });
  ok(J.counts(two) === null && asked.length === 0, 'someone without the button never makes us ask');
  ok(J.counts(one) === null, 'the first page does not wait'); await J.idle();
  ok(JSON.stringify(J.counts(one)) === '{"waiting":3,"late":1,"clients":7}' && asked.length === 1, 'then the counts, and nothing but the counts');
  ok(asked[0][0] === 'https://api.journey.example/v1/team-summary' && asked[0][1] === 'sample-key' && asked[0][2] === 'error', 'asked at the right address with the key');
  J = load({ JOURNEY_PORTAL_URL: 'https://team.journey.example', JOURNEY_PORTAL_PEOPLE: 'one@example.com', JOURNEY_API_URL: 'https://api.journey.example/v1', JOURNEY_SUMMARY_KEY: 'sample-key' });
  answer = { paid_clients: '<b>7</b>', waiting_on_team: 3, late: 1 }; const warn = console.warn; console.warn = () => {};
  J.counts(one); await J.idle(); ok(J.counts(one) === null, 'an odd answer is thrown away'); await J.idle();
  global.fetch = async () => { throw new Error('down'); };
  J.counts(one); await J.idle(); ok(J.counts(one) === null && J.canOpen(one), 'Journey down: the button stays, without counts'); await J.idle();
  console.warn = warn; global.fetch = real;

  const page = String(require('../views/today')({ view: 'mine', rows: [], stats: { byStatus: {}, total: 0, week: 0 }, user: { ...one, journey: { waiting: 3, late: 1, clients: 7 } }, also: { voice: [], quotes: [], price: 0 } }));
  ok(page.includes('1 Journey client is late') && page.includes('href="/admin/journey"') && !/undefined/.test(page.split('p-two')[1] || ''), 'Today says it in words');
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); process.exit(fails ? 1 : 0);
})();
