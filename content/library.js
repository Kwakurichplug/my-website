'use strict';
// Ready-made team documents shown in the portal Library (and printable to PDF).
// Blocks: { h } heading, { p } paragraph, { ul: [] } bullets, { ol: [] } steps,
// { copy, label } a text block with a Copy button, { tip } a highlighted note.
// Rules: no invented prices, dates or figures; nothing about how our products work inside.

const { company: COMPANY } = require('./site');

const DUTIES = {
  elvis: {
    role: 'Team Lead · Owner',
    owns: ['Project briefs and agency partnership enquiries', 'Discovery calls, proposals and pricing decisions', 'Approving any offer, discount or deadline before it is promised', 'Team & routing: who gets which leads, adding people, sending set-password links', 'Overdue alerts: making sure no customer waits more than one business day'],
    daily: ['Open Today: answer from the top, the longest wait comes first', 'Move each lead along the steps (Contacted, Call booked, Proposal sent, Won)', 'Check Leads, Everyone’s once a day for anything stuck with a teammate', 'Mark a project Won when the client accepts: it hands over to {won} automatically']
  },
  jeffery: {
    role: 'Operations Manager',
    owns: ['Job applications from the Careers page', 'Delivery once a project is Won: kickoff, schedule, weekly updates, handover', 'Partners and suppliers', 'Keeping project timelines and the client informed'],
    daily: ['Open Today: new applications and newly Won projects appear here', 'For each Won project, run the Project kickoff checklist within one business day', 'Reply to applicants within one business day (use the Careers templates)', 'Add a note on the lead after every client call so the team can see the latest']
  },
  mishel: {
    role: 'Marketing & Customer Relations',
    owns: ['Contact messages from the website', 'Company profile requests and event sign-ups', 'Social media: posts, bios and messages (see the Social Media Brand Kit)', 'Customer follow-ups and keeping the tone warm and on-brand'],
    daily: ['Open Today: answer from the top, the longest wait comes first', 'If a message is really a project, hand it to {owner} with a short note', 'Follow up on profile requests after 3 days with the “Follow up on profile” template', 'Post on social media using the brand kit; never share internal details']
  }
};
const dutyFor = name => DUTIES[String(name || '').trim().split(/\s+/)[0].toLowerCase()] || null;

const DOCS = [
  {
    slug: 'documents', title: 'Documents to send', who: 'Everyone', icon: '📎',
    summary: 'Ready-made PDFs for customers. Attach them to any reply with one tap.',
    blocks: [
      { tip: 'When you reply in the portal, tap a document under “Add a document” and it is attached to your email. Some reply buttons pick the right one for you.' },
      { file: 'profile' }, { file: 'services' }, { file: 'how' }, { file: 'brief' }, { file: 'welcome' },
      { h: 'Which one should I send?' },
      { ul: ['New enquiry: the Company profile.', 'They ask what we do: Our services.', 'Before a call: the Project brief checklist.', 'With or before a proposal: How we work.', 'They said yes: the Welcome pack.'] },
      { tip: 'Never attach more than two documents to one email. One is usually best.' }
    ]
  },
  {
    slug: 'step-by-step', title: 'Step by step, with pictures', who: 'Everyone · start here', icon: '🖼️',
    summary: 'Every screen you will use, with numbered pictures. Follow it once and you know the whole portal.',
    blocks: [
      { tip: 'The numbers in the pictures match the numbers in the text. Take your time: you can’t break anything by looking around.' },
      { h: '1. Open the portal and sign in' },
      { img: '/img/portal/guide/01-sign-in.jpg', caption: 'The sign-in page' },
      { ol: ['Type your work email, for example yourname@maplejourney.tech.', 'Tap “Email me a sign-in link”. Open your email, tap “Sign in to the portal”, then tap “Open the portal”. No password needed. (Or type your password and tap “Sign in”.)'] },
      { tip: 'The address is maplejourney.tech/portal. You stay signed in for 30 days, so most days you just open it.' },
      { h: '2. Your home page (Today)' },
      { img: '/img/portal/guide/02-today.jpg', caption: 'Today, on a phone' },
      { ol: ['The person who has waited longest is on top. Answer them by email, WhatsApp or a call. Already spoke to them? Tap “I’ve answered them” and the next person comes up.', 'The rest of the people waiting for you.', 'Alerts: messages for you. The red number shows how many are unread.', 'More: the Library (you are reading it now), the assistant, your settings and signing out.'] },
      { h: '3. Open a person' },
      { img: '/img/portal/guide/03-open-lead.jpg', caption: 'Tap a name' },
      { ol: ['Tap the person’s name. Their page opens. You can also start from the person on top with “Answer by email”.'] },
      { img: '/img/portal/guide/04-read-message.jpg', caption: 'The person’s page' },
      { ol: ['Read what they wrote. Their phone number and other details are further down the page.'] },
      { h: '4. Reply in 3 taps' },
      { img: '/img/portal/guide/05-choose.jpg', caption: 'Step 1: choose what to say' },
      { ol: ['Tap the button that matches what you want to say. The email is written for you straight away.'] },
      { img: '/img/portal/guide/06-check.jpg', caption: 'Step 2: check the email' },
      { ol: ['Read it. If you see [square brackets], tap inside and replace them with the right words, for example [day and time] becomes Thursday at 3pm. You can change any word you like.'] },
      { img: '/img/portal/guide/07-send.jpg', caption: 'Step 3: send' },
      { ol: ['Tap the big dark button. Your name and signature are added for you.'] },
      { img: '/img/portal/guide/08-sent.jpg', caption: 'Done' },
      { ol: ['You see “Reply sent.” and your email in the conversation. The person moves to “Contacted” by itself.'] },
      { h: '5. Move the person along' },
      { img: '/img/portal/guide/09-steps.jpg', caption: 'The steps' },
      { ol: ['Tap the next step when something happens: “Call booked” when a call is in the calendar, “Proposal sent” when they have our proposal, “Won” when they say yes.', 'If they say no or stop replying after 14 days, tap “Mark as lost”.'] },
      { h: '6. See everything that happened' },
      { img: '/img/portal/guide/10-conversation.jpg', caption: 'Conversation & history' },
      { ol: ['Every email you sent is here (dark bubbles), with notes (yellow) and changes (small lines). Read this before you call someone.'] },
      { h: '7. Give a person to a teammate' },
      { img: '/img/portal/guide/11-give.jpg', caption: 'Give to someone' },
      { ol: ['Choose the teammate.', 'Write one or two sentences: what they need to know.', 'Tap “Give it to them”. They get an email and an alert.'] },
      { h: '8. Alerts and phone notifications' },
      { img: '/img/portal/guide/12-alerts.jpg', caption: 'Alerts' },
      { ol: ['Turn on phone notifications once. You will get a ping the moment someone new contacts us. (On iPhone, first add the portal to your Home Screen: Safari → Share → Add to Home Screen.)', 'Your alerts. Tap one to open that person.'] },
      { h: '9. Help and templates' },
      { img: '/img/portal/guide/13-library.jpg', caption: 'Library' },
      { ol: ['Your own quick-start guide. Every document can be printed.'] },
      { h: '10. Your email signature' },
      { img: '/img/portal/guide/14-signature.jpg', caption: 'My settings (tap “More”, then “My settings”)' },
      { ol: ['This is added under every email you send from the portal.', 'Tap “Copy signature” to paste it into your phone’s mail app too.'] }
    ]
  },
  {
    slug: 'what-to-do-when', title: 'What do I do when…', who: 'Everyone', icon: '🧩',
    summary: 'Real situations and exactly what to do. Read it once; come back when something new happens.',
    blocks: [
      { q: 'Someone asks “How much does it cost?”', a: 'Never guess a price. Tap “Say thanks & book a call”. On the call, ask what they need and their budget range, then tell {owner}. Prices are sent only in a written proposal.' },
      { q: 'Someone wants it “urgent” or by a date.', a: 'Thank them, say you will confirm the timeline in the proposal, and tell {owner} the same day. Never promise a date yourself.' },
      { q: 'The message is really for a teammate.', a: 'Open the person, scroll to “Give to someone”, choose the teammate, write one sentence about what they need, tap “Give it to them”.' },
      { q: 'The person gave a phone number and prefers WhatsApp.', a: 'Tap “WhatsApp” at the top of their page. After the chat, add a note (“Spoke on WhatsApp: wants a call Friday”) so the team knows.' },
      { q: 'I called them.', a: 'Add a note with what you agreed, then tap the right step (for example “Call booked”).' },
      { q: 'They said YES.', a: 'Tap “Won”. It goes to {won} automatically for the project kickoff. Send the “Won: welcome aboard” template from the Library if they haven’t heard from us yet.' },
      { q: 'They said no, or stopped replying.', a: 'Follow up on day 3 and day 7 (tap “Follow up”). After 14 days with no answer, tap “Mark as lost” and add a note saying why.' },
      { q: 'The person is angry or unhappy.', a: 'Don’t argue by email. Reply short and kind: thank them, say you understand, and offer a call today. Add a note and tell {owner} straight away.' },
      { q: 'It looks like spam or a scam.', a: 'Don’t click links and don’t reply. Tap “Move to spam” at the bottom of their page. Nobody is alerted about it again.' },
      { q: 'Someone asks how SurePay or our systems work inside.', a: 'Describe only what it does for users. Never explain how it works inside (that is confidential). Offer to build something similar for them instead.' },
      { q: 'A job applicant writes.', a: '{jobs} handles these. Use “Invite to a call”, “Ask for their work” or “Say no kindly”.' },
      { q: 'I see a red “Overdue” label.', a: 'Someone has waited more than one business day. Reply now, even a short “Thanks, I’ll get back to you tomorrow with details”.' },
      { q: 'I made a mistake in an email I already sent.', a: 'Send a short follow-up with the correction (“Sorry, I meant Thursday, not Tuesday”). Sent emails can’t be taken back.' },
      { q: 'I am going on leave.', a: 'Tell {owner} before you go. “Team & routing” is where who receives which forms is changed, so nothing is missed.' },
      { q: 'I got a new phone.', a: 'Open maplejourney.tech/portal, sign in with the email link, add it to your Home Screen, and turn notifications on again.' }
    ]
  },
  {
    slug: 'fix-it', title: 'Fix it yourself', who: 'Everyone', icon: '🔧',
    summary: 'Simple fixes for the most common problems.',
    blocks: [
      { q: 'I can’t sign in.', a: 'On the sign-in page type your work email and tap “Email me a sign-in link”. Check spam if it doesn’t arrive in 2 minutes. Still stuck? Ask {owner} to send you a new set-password link.' },
      { q: 'The sign-in link says it expired.', a: 'Links work once and for 15 minutes. Go back to the sign-in page and ask for a new one.' },
      { q: 'I don’t get notifications on my phone.', a: 'Open Alerts and check it says “On for this device”. On iPhone the portal must be opened from the Home Screen icon. If it says “Blocked”: iPhone Settings → Notifications → MJ Portal → Allow.' },
      { q: 'A red note says an email was not sent.', a: 'Our email server had a problem. Try sending again in a few minutes, or call/WhatsApp the person, and tell {owner}.' },
      { q: 'I can’t find a person.', a: 'Tap “All” in the filter buttons, or search by name, email or reference (MJ-1234). If it was handed to a teammate, you won’t see it any more; ask them.' },
      { q: 'The page looks strange or old.', a: 'Pull down to refresh, or close the app and open it again.' },
      { q: 'The “Write it for me” button is missing.', a: 'That button appears when the AI assistant is switched on. The other reply buttons always work.' },
      { q: 'I forgot how something works.', a: 'Tap the round ? button at the bottom of any page. It shows you around step by step.' }
    ]
  },
  {
    slug: 'portal-words', title: 'Portal words, explained', who: 'Everyone', icon: '📖',
    summary: 'Every word you will see in the portal, in plain language.',
    blocks: [
      { q: 'Lead', a: 'A person or business who contacted us through the website.' },
      { q: 'Today', a: 'Your home page: the people waiting for you, the longest wait first.' },
      { q: 'Reference (MJ-1001)', a: 'A number for each person, so we can talk about them without confusion. Search for it any time.' },
      { q: 'Assigned to', a: 'Who is responsible for answering this person.' },
      { q: 'Give to someone', a: 'Pass a person to a teammate, with a short note.' },
      { q: 'Overdue', a: 'Nobody has answered for more than one business day. Answer now.' },
      { q: 'Template', a: 'A ready-made email you can send and change.' },
      { q: 'Signature', a: 'Your name, title and our contact details, added under your emails automatically.' },
      { q: 'Alerts / notifications', a: 'Messages from the portal to you: new people, hand-overs, reminders.' },
      { q: 'Assistant', a: 'An AI helper that writes emails and posts for you when you ask in normal words.' },
      { q: 'Library', a: 'This help section: guides, checklists and templates.' }
    ]
  },
  {
    slug: 'get-found', title: 'Get found on Google and by AI', who: '{owner} · {messages}', icon: '🔎',
    summary: 'The exact steps to get Maple Journey listed on Google, Bing and AI assistants.',
    blocks: [
      { tip: 'The website is ready for search engines. Google simply hasn’t been told about it yet. These steps take about 30 minutes in total and only need to be done once.' },
      { h: '1. Google Search Console (most important)' },
      { ol: ['Go to search.google.com/search-console and sign in with the company Google account.', 'Click “Add property”, choose “Domain”, type maplejourney.tech.', 'Google shows a TXT record. In Spaceship → Domains → maplejourney.tech → Advanced DNS, add a TXT record with host @ and that value. Click Verify (it can take a few minutes).', 'Open “Sitemaps”, type sitemap.xml, click Submit.', 'Open “URL inspection”, paste https://maplejourney.tech, click “Request indexing”. Do the same for /services, /work, /about and /contact.'] },
      { h: '2. Bing Webmaster Tools (feeds ChatGPT, Copilot, DuckDuckGo)' },
      { ol: ['Go to bing.com/webmasters and sign in.', 'Choose “Import from Google Search Console” (fastest) or add maplejourney.tech and verify.', 'Submit https://maplejourney.tech/sitemap.xml.'] },
      { h: '3. Google Business Profile (shows us on Google Maps and the right-hand panel)' },
      { ol: ['Go to business.google.com and create a profile for Maple Journey Technologies.', 'Category: “Software company” (add “Website designer” and “Marketing agency”).', 'Choose “I deliver services to customers” so the home address stays private.', `Add the website, ${COMPANY.whatsappDisplay ? `phone (${COMPANY.whatsappDisplay})` : 'phone'}, logo, cover image and a short description.`, 'Ask happy clients to leave a Google review.'] },
      { h: '4. Profiles that AI assistants trust' },
      { ul: ['LinkedIn company page with the website link.', 'Facebook, Instagram, X and TikTok profiles with maplejourney.tech in the bio (see the Social media guide).', 'Free listings: Clutch, GoodFirms, DesignRush, Crunchbase. Use the same name, description and website everywhere.', 'When the profiles exist, send their links to whoever manages the website so they are added to the site (this tells Google they are all the same company).'] },
      { h: '5. Keep it growing' },
      { ul: ['Share each new blog post on LinkedIn and social media.', 'Ask partners and clients to link to maplejourney.tech from their websites.', 'Check Search Console once a week for the first month.'] },
      { tip: 'Google usually starts showing a new site within a few days to a few weeks after these steps. AI assistants that search the web (ChatGPT search, Perplexity, Copilot, Gemini) can find us as soon as Google and Bing list us.' }
    ]
  },
  {
    slug: 'portal-guide', title: 'How to use the portal', who: 'Everyone', icon: '🧭',
    summary: 'Open it in seconds, reply with the assistant, and never miss a lead.',
    blocks: [
      { h: 'Open the portal' },
      { ol: ['Go to maplejourney.tech/portal (or tap the MJ Portal icon on your phone).', 'Type your email and tap “Email me a sign-in link”, or use your password.', 'You stay signed in for 30 days on that device.'] },
      { tip: 'On iPhone: open the portal in Safari, tap Share, then “Add to Home Screen”. On Android: Chrome menu, then “Install app”. It opens full-screen like an app.' },
      { h: 'Your day in the portal' },
      { ul: ['Today shows the people waiting for you, the longest wait first. A red time means they have waited too long.', 'The bell shows new notifications: new leads, hand-overs, failed emails.', 'Tap a lead to see the message, the steps (New to Won) and the conversation.'] },
      { h: 'Reply to a lead' },
      { ol: ['Tap the person’s name to open it.', 'Step 1: tap a ready-made answer, for example “Say thanks & book a call”. The email is written for you.', 'Step 2: read it. Replace anything in [square brackets] with the right words.', 'Step 3: tap “Send to …”. Your signature is added and the person moves to Contacted.'] },
      { tip: 'Not sure what to do? Tap the round ? button at the bottom of any page and the portal shows you, step by step.' },
      { h: 'Give a lead to a teammate' },
      { p: 'If a lead belongs to someone else, use “Give to someone”, pick the person and add a short note. They get an email and a notification.' },
      { h: 'If something goes wrong' },
      { ul: ['Forgot your password: use “Email me a sign-in link” on the sign-in page.', 'An email failed: you’ll see a red note on the lead and a notification. Reply again or call the customer.', 'Anything else: tell {owner}.'] }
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
    slug: 'discovery-call', title: 'Discovery call checklist', who: '{owner} · anyone taking a first call', icon: '📞',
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
    slug: 'proposal-template', title: 'Proposal template', who: '{owner}', icon: '📄',
    summary: 'A clear one-to-three-page proposal outline. Fill the [brackets].',
    blocks: [
      { copy: 'PROPOSAL: [Project name]\nPrepared for [Client name], [Company] · [Date]\nPrepared by [Your name], Maple Journey Technologies\n\n1. What you told us\n[Two or three sentences in the client’s own words: their goal and why it matters now.]\n\n2. What we’ll build\n- [Feature or deliverable 1]\n- [Feature or deliverable 2]\n- [Feature or deliverable 3]\nNot included: [anything explicitly out of scope]\n\n3. How we’ll work\nDiscover → Plan → Design → Build (weekly demos) → Launch → Support.\nYou’ll have one point of contact: [Name].\n\n4. Timeline\n[Milestone 1] · [date]\n[Milestone 2] · [date]\nLaunch · [date]\n\n5. Investment\n[Fixed price or monthly rate, as agreed internally]\nPayment schedule: [e.g. deposit, milestones, on launch]\n\n6. What you’ll own\nAll code, accounts, designs and data are yours at handover.\n\n7. Next step\nReply to accept, and we’ll send a kickoff invitation within one business day.\n\n[Your name] · [Title]\nMaple Journey Technologies · maplejourney.tech', label: 'Proposal outline' },
      { tip: 'Prices, discounts and dates must be agreed by {owner} before they go in a proposal.' }
    ]
  },
  {
    slug: 'kickoff-checklist', title: 'Project kickoff checklist', who: '{won}', icon: '🚀',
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
      { ul: ['How SurePay, Ultra Blaze or any client system works inside: architecture, databases, security, fraud checks, code, vendors.', 'Client names, data or messages without written permission.', 'Company registration details, shareholdings, addresses or team members’ personal details.', 'Prices, discounts or dates that {owner} hasn’t approved.'] },
      { tip: 'Show the result, not the recipe: the live product, the problem it solves, and a link to start a project.' },
      { h: 'Brand basics' },
      { ul: ['Colours: Maple red #D62828, Ghana green #006B3F, Gold #F2B705, Charcoal #1D1F26.', 'Fonts: Montserrat (headlines), Inter (text).', 'Logo: never on red, never stretched or recoloured. Use the files in the brand kit.'] }
    ]
  },
  {
    slug: 'social-media', title: 'Social media quick guide', who: '{messages}', icon: '📣',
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
      { tip: 'The full Social Media Brand Kit (logos, banners, templates) is with {owner}. Ask for the ZIP if you don’t have it.' }
    ]
  },
  {
    slug: 'statuses', title: 'What each status means', who: 'Everyone', icon: '🏷️',
    summary: 'Use the same words, so everyone reads the queue the same way.',
    blocks: [
      { ul: ['New: nobody has replied yet. Reply within one business day.', 'Contacted: we replied (the portal sets this when you send a reply).', 'Call booked: a call or meeting is in the calendar.', 'Proposal sent: the written proposal is with the client.', 'Won: the client accepted. Hands over to {won} for delivery.', 'Lost: no longer going ahead. Add a note saying why.'] }
    ]
  }
];

// {owner}, {prices}, {won}, {jobs} and {messages} become first names from the team list (lib/who.js).
const { live } = require('../lib/who'); live(DOCS); live(DUTIES);
module.exports = { DOCS, DUTIES, dutyFor };
