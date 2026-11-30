import { config } from '../config.js';

const MAX_CHARS = 60_000;
const PROMPTS = {
  summarize: () => 'Summarize this document clearly in short paragraphs and bullet points. Do not add facts that are not in the text.',
  extract: () => 'Extract the important information (names, dates, amounts, ID or reference numbers, addresses, deadlines) as a clear list. Only include what is present in the text.',
  translate: (o) => `Translate the document into ${o.targetLanguage || 'Hindi'}. Keep the structure. Output only the translation.`,
  chat: (o) => `Answer the user's question using ONLY the document. If the answer is not in the document, say so.\nQuestion: ${o.question}`,
  compare: () => 'Compare Document A and Document B. List the meaningful differences (added, removed, changed terms, amounts, dates).'
};

export async function runAi(task, { texts, question, targetLanguage }) {
  const { provider, apiKey, model } = config.ai;
  if (!provider || !apiKey) throw Object.assign(new Error('AI Service Not Configured'), { status: 503 });
  if (!PROMPTS[task]) throw Object.assign(new Error('Unknown AI task'), { status: 404 });
  const doc = task === 'compare' ? `Document A:\n${(texts[0] || '').slice(0, MAX_CHARS / 2)}\n\nDocument B:\n${(texts[1] || '').slice(0, MAX_CHARS / 2)}` : (texts[0] || '').slice(0, MAX_CHARS);
  const instruction = PROMPTS[task]({ question, targetLanguage });
  const ctrl = AbortSignal.timeout(90_000);
  let r, answer;
  if (provider === 'openai') {
    r = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', signal: ctrl, headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: model || 'gpt-4o-mini', messages: [{ role: 'system', content: instruction }, { role: 'user', content: doc }] }) });
    const j = await r.json(); if (!r.ok) throw Object.assign(new Error(j.error?.message || 'AI provider error'), { status: 502 });
    answer = j.choices?.[0]?.message?.content;
  } else if (provider === 'anthropic') {
    r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal: ctrl, headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: model || 'claude-3-5-haiku-latest', max_tokens: 2048, system: instruction, messages: [{ role: 'user', content: doc }] }) });
    const j = await r.json(); if (!r.ok) throw Object.assign(new Error(j.error?.message || 'AI provider error'), { status: 502 });
    answer = j.content?.map((c) => c.text).join('');
  } else if (provider === 'gemini') {
    r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model || 'gemini-1.5-flash'}:generateContent`, { method: 'POST', signal: ctrl, headers: { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: instruction }] }, contents: [{ role: 'user', parts: [{ text: doc }] }] }) });
    const j = await r.json(); if (!r.ok) throw Object.assign(new Error(j.error?.message || 'AI provider error'), { status: 502 });
    answer = j.candidates?.[0]?.content?.parts?.map((p) => p.text).join('');
  } else throw Object.assign(new Error(`Unsupported AI_PROVIDER "${provider}"`), { status: 503 });
  if (!answer) throw Object.assign(new Error('The AI provider returned an empty response.'), { status: 502 });
  return answer;
}
