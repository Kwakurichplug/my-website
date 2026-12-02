'use strict';
// Ready-to-send PDFs the team can attach to any reply (built by scripts/build-docs.js and
// scripts/build-profile.js). Only these files can be attached: nothing from user input.
const fs = require('fs');
const path = require('path');
const PUB = path.join(__dirname, '..', 'public');
const DOCS = [
  { slug: 'profile', file: 'company-profile.pdf', name: 'Maple Journey - Company Profile.pdf', title: 'Company profile', icon: '🏢', when: 'First contact, or anyone who asks who we are.' },
  { slug: 'services', file: 'docs/our-services.pdf', name: 'Maple Journey - Our Services.pdf', title: 'Our services', icon: '🧰', when: 'When someone asks “what do you do?”' },
  { slug: 'how', file: 'docs/how-we-work.pdf', name: 'Maple Journey - How We Work.pdf', title: 'How we work', icon: '🧭', when: 'Before a call or a proposal.' },
  { slug: 'brief', file: 'docs/project-brief-checklist.pdf', name: 'Maple Journey - Project Brief Checklist.pdf', title: 'Project brief checklist', icon: '📝', when: 'Before a discovery call: what they should prepare.' },
  { slug: 'welcome', file: 'docs/welcome-pack.pdf', name: 'Maple Journey - Welcome Pack.pdf', title: 'Welcome pack', icon: '🎉', when: 'When a client says yes (Won).' }
].map(d => ({ ...d, abs: path.join(PUB, d.file), url: '/' + d.file }));
const available = () => DOCS.filter(d => fs.existsSync(d.abs)).map(d => ({ ...d, kb: Math.round(fs.statSync(d.abs).size / 1024) }));
const pick = slugs => [].concat(slugs || []).map(String).map(s => available().find(d => d.slug === s)).filter(Boolean);
const attachments = list => list.map(d => ({ filename: d.name, path: d.abs, contentType: 'application/pdf' }));
module.exports = { available, pick, attachments };
