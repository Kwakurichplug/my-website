'use strict';
// Ready-made team documents shown in the portal Library (and printable to PDF).
// Blocks: { h } heading, { p } paragraph, { ul: [] } bullets, { ol: [] } steps,
// { copy, label } a text block with a Copy button, { tip } a highlighted note.
// Rules: no invented prices, dates or figures; nothing about how our products work inside.

const DUTIES = {
  elvis: {
    role: 'Team Lead · Owner',
    owns: ['Project briefs and agency partnership enquiries', 'Discovery calls, proposals and pricing decisions', 'Approving any offer, discount or deadline before it is promised', 'Team & routing: who gets which leads, adding people, sending set-password links', 'Overdue alerts: making sure no customer waits more than one business day'],
    daily: ['Open My queue: reply to anything New first, overdue in red', 'Move each lead along the steps (Contacted, Call booked, Proposal sent, Won)', 'Check All leads once a day for anything stuck with a teammate', 'Mark a project Won when the client accepts: it hands over to Jeffery automatically']
  },
  jeffery: {
    role: 'Operations Manager',
    owns: ['Job applications from the Careers page', 'Delivery once a project is Won: kickoff, schedule, weekly updates, handover', 'Partners and suppliers', 'Keeping project timelines and the client informed'],
    daily: ['Open My queue: new applications and newly Won projects appear here', 'For each Won project, run the Project kickoff checklist within one business day', 'Reply to applicants within one business day (use the Careers templates)', 'Add a note on the lead after every client call so the team can see the latest']
  },
  mishel: {
    role: 'Marketing & Customer Relations',
    owns: ['Contact messages from the website', 'Company profile requests and event sign-ups', 'Social media: posts, bios and messages (see the Social Media Brand Kit)', 'Customer follow-ups and keeping the tone warm and on-brand'],
    daily: ['Open My queue: reply to new messages first', 'If a message is really a project, hand it to Elvis with a short note', 'Follow up on profile requests after 3 days with the “Follow up on profile” template', 'Post on social media using the brand kit; never share internal details']
  }
};
const dutyFor = name => DUTIES[String(name || '').trim().split(/\s+/)[0].toLowerCase()] || null;

const DOCS = [
  {
    slug: 'portal-guide', title: 'How to use the portal', who: 'Everyone', icon: '🧭',
    summary: 'Open it in seconds, reply with the assistant, and never miss a lead.',
    blocks: [
      { h: 'Open the portal' },
      { ol: ['Go to maplejourney.tech/portal (or tap the MJ Portal icon on your phone).', 'Type your email and tap “Email me a sign-in link”, or use your password.', 'You stay signed in for 30 days on that device.'] },
      { tip: 'On iPhone: open the portal in Safari, tap Share, then “Add to Home Screen”. On Android: Chrome menu, then “Install app”. It opens full-screen like an app.' },
      { h: 'Your day in the portal' },
      { ul: ['My queue shows only the leads that are yours. Red edge = overdue.', 'The bell shows new notifications: new leads, hand-overs, failed emails.', 'Tap a lead to see the message, the steps (New to Won) and the conversation.'] },
      { h: 'Reply to a lead' },
      { ol: ['Tap the person’s name to open it.', 'Step 1: tap a big button, for example “Say thanks & book a call”. The email is written for you.', 'Step 2: read it. Replace anything in [square brackets] with the right words.', 'Step 3: tap “Send to …”. Your signature is added and the person moves to Contacted.'] },
      { tip: 'Not sure what to do? Tap the round ? button at the bottom of any page and the portal shows you, step by step.' },
      { h: 'Hand over a lead' },
      { p: 'If a lead belongs to someone else, use “Hand over”, pick the person and add a short note. They get an email and a notification.' },
      { h: 'If something goes wrong' },
      { ul: ['Forgot your password: use “Email me a sign-in link” on the sign-in page.', 'An email failed: you’ll see a red note on the lead and a notification. Reply again or call the customer.', 'Anything else: tell Elvis.'] }
    ]
  },
  {
    slug: 'reply-templates', title: 'Reply templates', who: 'Everyone', icon: '✉️',
    summary: 'Ready-to-send replies for every situation. Copy, fill the [brackets], send.',
    blocks: [
      { tip: 'In the portal these appear as buttons above the reply box. Your signature is added when you send, so templates don’t include one.' },
      { h: 'New enquiry: book a call' },
      { copy: 'Hi [first name],\n\nThanks for getting in touch with Maple Journey. I’d love to hear more about what you need. Are you free for a 20-minute call this week? Send me a couple of times that suit you, or reply with your WhatsApp number and I’ll message you there.' },
      { h: 'Ask for more details' },
      { copy: 'Hi [first name],\n\nThanks for the details so far. So we can give you an accurate proposal, could you tell us a little more about:\n\n- [question 1]\n- [question 2]' },
      { h: 'Proposal ready' },
      { copy: 'Hi [first name],\n\nAs promised, here is our proposal: [link]\n\nIt sets out the scope, timeline and price. I’m happy to walk you through it on a call.' },
      { h: 'Gentle follow-up' },
      { copy: 'Hi [first name],\n\nJust checking in on my last message. Is this still something you’d like to go ahead with? Happy to answer any questions.' },
      { h: 'Not a fit' },
      { copy: 'Hi [first name],\n\nThank you for thinking of us. Having looked at your request, we don’t think we’re the right team for this one, and we’d rather tell you now than waste your time. We wish you every success with it.' },
      { h: 'Company profile follow-up' },
      { copy: 'Hi [first name],\n\nI hope you found our company profile useful. If you have a project in mind, I’d be glad to talk it through. What are you working on?' },
      { h: 'Careers: invite to a call' },
      { copy: 'Hi [first name],\n\nThanks for applying to Maple Journey. We’d like to get to know you on a short call. Which days and times work for you this week?' },
      { h: 'Careers: not this time' },
      { copy: 'Hi [first name],\n\nThank you for applying to Maple Journey. We won’t be moving forward with your application this time, but we’ll keep your details on file and get in touch if a better match comes up.' },
      { h: 'Won: welcome aboard' },
      { copy: 'Hi [first name],\n\nWelcome aboard, and thank you for choosing Maple Journey. [Name] from our team will be your main contact from here and will send a kickoff invitation shortly. We’re looking forward to building this with you.' }
    ]
  },
  {
    slug: 'discovery-call', title: 'Discovery call checklist', who: 'Elvis · anyone taking a first call', icon: '📞',
    summary: 'A 20-minute call script that ends with a clear next step.',
    blocks: [
      { h: 'Before the call (5 minutes)' },
      { ul: ['Read the lead in the portal: their message, needs, budget and timeline.', 'Look at their existing website or social pages if they shared one.', 'Write 2 or 3 questions you need answered.'] },
      { h: 'On the call' },
      { ol: ['Thank them and agree the time: “We have about 20 minutes, is that still OK?”', 'Their goal: “What does success look like six months after launch?”', 'Their customers: who will use it, and how do they buy today?', 'Must-haves vs nice-to-haves: list them together.', 'Budget range and deadline: ask plainly; never guess for them.', 'Who decides: is anyone else involved in the decision?', 'Next step: “I’ll send a written proposal with scope, timeline and a fixed quote by [day].”'] },
      { tip: 'Never promise a price, discount or date on the call. Say you’ll confirm in the proposal.' },
      { h: 'After the call (10 minutes)' },
      { ul: ['Add a note on the lead with what you heard (goal, must-haves, budget, deadline, decision-maker).', 'Move the lead to “Call booked” or “Proposal sent” as appropriate.', 'Send a short thank-you email confirming when the proposal will arrive.'] }
    ]
  },
  {
    slug: 'proposal-template', title: 'Proposal template', who: 'Elvis', icon: '📄',
    summary: 'A clear one-to-three-page proposal outline. Fill the [brackets].',
    blocks: [
      { copy: 'PROPOSAL: [Project name]\nPrepared for [Client name], [Company] · [Date]\nPrepared by [Your name], Maple Journey Technologies\n\n1. What you told us\n[Two or three sentences in the client’s own words: their goal and why it matters now.]\n\n2. What we’ll build\n- [Feature or deliverable 1]\n- [Feature or deliverable 2]\n- [Feature or deliverable 3]\nNot included: [anything explicitly out of scope]\n\n3. How we’ll work\nDiscover → Plan → Design → Build (weekly demos) → Launch → Support.\nYou’ll have one point of contact: [Name].\n\n4. Timeline\n[Milestone 1] · [date]\n[Milestone 2] · [date]\nLaunch · [date]\n\n5. Investment\n[Fixed price or monthly rate, as agreed internally]\nPayment schedule: [e.g. deposit, milestones, on launch]\n\n6. What you’ll own\nAll code, accounts, designs and data are yours at handover.\n\n7. Next step\nReply to accept, and we’ll send a kickoff invitation within one business day.\n\n[Your name] · [Title]\nMaple Journey Technologies · maplejourney.tech', label: 'Proposal outline' },
      { tip: 'Prices, discounts and dates must be agreed by Elvis before they go in a proposal.' }
    ]
  },
  {
    slug: 'kickoff-checklist', title: 'Project kickoff checklist', who: 'Jeffery', icon: '🚀',
    summary: 'Everything to do in the first week after a project is Won.',
    blocks: [
      { h: 'Day 1' },
      { ul: ['Send the “Won: welcome aboard” email and a kickoff invitation.', 'Add a note on the lead: agreed scope, price, payment schedule, deadline.', 'Create the shared folder and project board.'] },
      { h: 'Kickoff call' },
      { ul: ['Introduce the team and the one point of contact.', 'Confirm the scope, milestones and what “done” means for each.', 'Agree overlap hours and how updates will be shared (weekly demo, email, WhatsApp).', 'Collect access: domain, hosting, brand files, content, logins (shared securely, never by plain email).'] },
      { h: 'First week' },
      { ul: ['Share the timeline in writing.', 'Book the weekly demo slot.', 'Log every client decision as a note on the lead.'] },
      { h: 'At launch' },
      { ul: ['Test on real devices; run security checks.', 'Hand over code, accounts and documentation.', 'Offer a care plan or retainer, then move the lead’s notes into the project record.'] }
    ]
  },
  {
    slug: 'follow-up-cadence', title: 'Follow-up rhythm', who: 'Everyone', icon: '⏱️',
    summary: 'When to reply and when to follow up, so no lead goes cold.',
    blocks: [
      { ol: ['Within 1 business day: first reply to every new lead (the portal flags it red after that).', 'Day 3: if no answer, send the “Gentle follow-up”.', 'Day 7: follow up once more, ideally on WhatsApp if they gave a number.', 'Day 14: last friendly message, then mark the lead Lost with a note.'] },
      { tip: 'After a proposal: follow up on day 2 and day 7. Always offer a short call.' }
    ]
  },
  {
    slug: 'brand-and-rules', title: 'Brand voice & confidentiality', who: 'Everyone', icon: '🛡️',
    summary: 'How we sound, and what we never share.',
    blocks: [
      { h: 'How we sound' },
      { ul: ['Plain, warm and confident. Short sentences.', 'Speak to “you”: lead with what the customer gets.', 'No hype (“revolutionary”, “cutting-edge”) and no jargon unless they used it first.', 'Tagline: “We build anything digital. For anyone, anywhere.”'] },
      { h: 'Never share' },
      { ul: ['How SurePay, Ultra Blaze or any client system works inside: architecture, databases, security, fraud checks, code, vendors.', 'Client names, data or messages without written permission.', 'Company registration details, shareholdings, addresses or team members’ personal details.', 'Prices, discounts or dates that Elvis hasn’t approved.'] },
      { tip: 'Show the result, not the recipe: the live product, the problem it solves, and a link to start a project.' },
      { h: 'Brand basics' },
      { ul: ['Colours: Maple red #D62828, Ghana green #006B3F, Gold #F2B705, Charcoal #1D1F26.', 'Fonts: Montserrat (headlines), Inter (text).', 'Logo: never on red, never stretched or recoloured. Use the files in the brand kit.'] }
    ]
  },
  {
    slug: 'social-media', title: 'Social media quick guide', who: 'Mishel', icon: '📣',
    summary: 'Bios, posting pillars and the checklist before every post.',
    blocks: [
      { h: 'Link to use everywhere' },
      { copy: 'maplejourney.tech' },
      { h: 'Instagram bio' },
      { copy: '🍁 Your idea, built beautifully\n💻 Websites · Apps · Payments · AI\n🌍 For businesses anywhere\n👇 Start your project\nmaplejourney.tech' },
      { h: 'What to post (four pillars)' },
      { ul: ['What we build: one service per post, with the problem it solves.', 'Proof: our live products and client launches, shown from the outside only.', 'Helpful tips for business owners, linking to the blog.', 'Approved offers and events only, with the exact terms.'] },
      { h: 'Before every post' },
      { ul: ['Correct logo file, brand colours and fonts.', 'No internal details, client data or unapproved numbers.', 'A clear call to action: “Start a project at maplejourney.tech”.', 'Spelling checked; alt text on images.'] },
      { tip: 'The full Social Media Brand Kit (logos, banners, templates) is with Elvis. Ask for the ZIP if you don’t have it.' }
    ]
  },
  {
    slug: 'statuses', title: 'What each status means', who: 'Everyone', icon: '🏷️',
    summary: 'Use the same words, so everyone reads the queue the same way.',
    blocks: [
      { ul: ['New: nobody has replied yet. Reply within one business day.', 'Contacted: we replied (the portal sets this when you send a reply).', 'Call booked: a call or meeting is in the calendar.', 'Proposal sent: the written proposal is with the client.', 'Won: the client accepted. Hands over to Jeffery for delivery.', 'Lost: no longer going ahead. Add a note saying why.'] }
    ]
  }
];

module.exports = { DOCS, DUTIES, dutyFor };
