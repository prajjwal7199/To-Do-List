// Lightweight AI helpers using Puter.js (frontend-only, no API key required)
// Puter exposes a global `puter` object when you include https://js.puter.com/v2/ in HTML.

export type SummarizeRange = 'today' | 'yesterday' | 'week' | 'month';

function getPuter(): any {
  return (window as any).puter;
}

function parsePuterResponse(resp: any) {
  if (!resp) return '';
  if (typeof resp === 'string') return resp;
  if (typeof resp === 'object') {
    if (resp.message && resp.message.content) return resp.message.content;
    if (resp.text) return resp.text;
    if (resp.output) return resp.output;
    // attempt common shapes
    if (resp.candidates && Array.isArray(resp.candidates) && resp.candidates[0]) {
      const c = resp.candidates[0];
      if (typeof c.text === 'string') return c.text;
    }
    try {
      return JSON.stringify(resp);
    } catch (e) {
      return '';
    }
  }
  return String(resp);
}

export async function summarizeTasks(tasksText: string, range: SummarizeRange) {
  const puter = getPuter();
  if (!puter || !puter.ai || !puter.ai.chat) {
    return 'Puter.js not available. Include https://js.puter.com/v2/ in your HTML.';
  }
  const prompt = `Summarize the following tasks for ${range}. Give a concise human-friendly summary (3-6 bullet points):\n\n${tasksText}`;
  try {
    const resp = await puter.ai.chat(prompt, { model: 'gpt-5-nano' });
    return parsePuterResponse(resp) || 'No response from Puter';
  } catch (e) {
    return `Unable to generate summary: ${(e as any).message || e}`;
  }
}

// Ask AI for a small icon keyword for a task (single token like 'code', 'coffee', 'shopping')
export async function suggestIconKeyword(taskText: string) {
  const puter = getPuter();
  if (!puter || !puter.ai || !puter.ai.chat) return 'default';
  const prompt = `Provide a single short keyword (one word) best representing an icon for this task. If none, reply 'default'. Task: ${taskText}`;
  try {
    const resp = await puter.ai.chat(prompt, { model: 'gpt-5-nano' });
    const out = parsePuterResponse(resp) || 'default';
    return (out || 'default').trim().split(/\s+/)[0].toLowerCase();
  } catch (e) {
    return 'default';
  }
}

// Generate image via Puter.js. Returns an image `src` (data URL or URL) or null.
export async function generateImage(prompt: string) {
  const puter = getPuter();
  if (!puter || !puter.ai || !puter.ai.txt2img) return null;
  try {
    const el = await puter.ai.txt2img(prompt, { model: 'gpt-image-1.5' });
    // Puter examples return an element (image/audio). Try to extract src.
    if (!el) return null;
    if (el instanceof HTMLImageElement) return el.src;
    if (el.tagName && el.getAttribute) return el.getAttribute('src') || null;
    // fallback: if it's a blob or object with url
    if (typeof el === 'string') return el;
    if (el.url) return el.url;
    return null;
  } catch (e) {
    return null;
  }
}
