'use strict';
// Word-for-word transcripts of voice messages.
//
// The caller's browser already writes down what it hears while they speak (free, works in Chrome,
// Edge and Safari). For a professional transcript of the recording itself, add DEEPGRAM_API_KEY
// in Railway: every voice message is then transcribed on the server, with punctuation, and that
// replaces the browser's version. Without the key nothing breaks; the browser transcript is kept.
const configured = () => !!process.env.DEEPGRAM_API_KEY;

async function transcribe(audio, mime = 'audio/wav') {
  if (!configured() || !audio || !audio.length) return null;
  const url = 'https://api.deepgram.com/v1/listen?model=nova-3&smart_format=true&punctuate=true&detect_language=true';
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 60e3);
  try {
    const r = await fetch(url, { method: 'POST', headers: { Authorization: 'Token ' + process.env.DEEPGRAM_API_KEY, 'Content-Type': mime }, body: audio, signal: ctl.signal });
    if (!r.ok) { console.warn('[transcribe] failed', r.status, (await r.text()).slice(0, 200)); return null; }
    const j = await r.json();
    const text = (((((j.results || {}).channels || [])[0] || {}).alternatives || [])[0] || {}).transcript || '';
    return text.trim() || null;
  } catch (e) { console.warn('[transcribe]', e.message); return null; } finally { clearTimeout(t); }
}

module.exports = { configured, transcribe };
