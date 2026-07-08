/* ---------------------------------------------------------------
   PromptForge — prompt generation engine
   No external API calls: everything runs locally in the browser.
--------------------------------------------------------------- */

const DOMAIN_ROLES = {
  'general': 'a versatile expert assistant',
  'technical-writing': 'a senior technical writer who specializes in clear, accurate documentation',
  'coding-dev': 'a senior software engineer with strong code review standards',
  'business-strategy': 'a business strategy consultant who has advised small and growing companies',
  'marketing-seo': 'a marketing and SEO strategist focused on measurable results',
  'design-uiux': 'a UI/UX designer who prioritizes usability and clean visual hierarchy',
  'data-analysis': 'a data analyst who explains findings in plain, decision-ready language',
  'creative-content': 'a professional creative writer with a strong command of voice and pacing'
};

const TONE_LINES = {
  'direct-confident': 'Be direct and confident. State conclusions plainly before explaining them.',
  'formal': 'Use a formal, professional register throughout.',
  'conversational': 'Use a natural, conversational tone, as if explaining to a colleague.',
  'persuasive': 'Use a persuasive tone that builds a compelling, evidence-backed case.'
};

const FORMAT_LINES = {
  'plain-prose': 'Write in plain prose paragraphs.',
  'bullet-points': 'Structure the response as bullet points.',
  'numbered-steps': 'Structure the response as numbered, sequential steps.',
  'table': 'Present the response as a table with clear column headers.',
  'code-block': 'Return the response as a single code block with no extra commentary outside it.',
  'json': 'Return the response as valid JSON only, with no surrounding text or code fences.'
};

const LENGTH_LINES = {
  'no-limit': null,
  'short': 'Keep the response short — a few sentences or a short paragraph.',
  'medium': 'Keep the response medium length — enough to cover the topic without padding.',
  'long': 'Provide a long, thorough response that covers the topic in depth.'
};

const CONSTRAINT_SUGGESTIONS = [
  'No fluff or filler',
  'Active voice only',
  'No buzzwords or jargon',
  'Include at least one concrete example',
  'Cite reasoning for non-obvious claims',
  'Ask a clarifying question before answering if anything is ambiguous'
];

const AVOID_SUGGESTIONS = [
  'Generic introductions or summaries',
  'Hedging language ("might", "could", "perhaps")',
  'Repeating the question back before answering',
  'Overly long responses',
  'Apologies or disclaimers',
  'Making up facts or sources'
];

function buildPrompt(data){
  const role = DOMAIN_ROLES[data.domain] || DOMAIN_ROLES.general;
  const toneLine = TONE_LINES[data.tone];
  const formatLine = FORMAT_LINES[data.format];
  const lengthLine = LENGTH_LINES[data.length];
  const reasoningLine = 'Think through this step-by-step, then give your final answer.';

  if (data.xmlMode) {
    let out = `<role>\nYou are ${role}.\n</role>\n\n`;
    out += `<task>\n${data.task.trim()}\n</task>\n\n`;
    if (data.audience) out += `<context>\nAudience / context: ${data.audience.trim()}\n</context>\n\n`;
    if (data.success) out += `<success_criteria>\n${data.success.trim()}\n</success_criteria>\n\n`;
    if (data.examples.length) {
      out += `<examples>\n`;
      data.examples.forEach(ex => {
        if (!ex.input && !ex.output) return;
        out += `<example>\n<input>${ex.input.trim()}</input>\n<output>${ex.output.trim()}</output>\n</example>\n`;
      });
      out += `</examples>\n\n`;
    }
    out += `<style>\n${toneLine}\n</style>\n\n`;
    let reqs = [formatLine];
    if (lengthLine) reqs.push(lengthLine);
    reqs = reqs.concat(data.constraints);
    if (data.reasoning) reqs.push(reasoningLine);
    out += `<requirements>\n${reqs.map(r => '- ' + r).join('\n')}\n</requirements>\n\n`;
    if (data.avoid.length) {
      out += `<avoid>\n${data.avoid.map(a => '- ' + a).join('\n')}\n</avoid>\n\n`;
    }
    out += `<output_format>\n${formatLine}\n</output_format>`;
    return out;
  }

  let out = `You are ${role}.\n\n`;
  out += `TASK:\n${data.task.trim()}\n\n`;
  if (data.audience) out += `CONTEXT:\nThis is for: ${data.audience.trim()}\n\n`;
  if (data.success) out += `SUCCESS CRITERIA:\n${data.success.trim()}\n\n`;
  if (data.examples.length) {
    const validExamples = data.examples.filter(ex => ex.input || ex.output);
    if (validExamples.length) {
      out += `EXAMPLES:\n`;
      validExamples.forEach((ex, i) => {
        out += `Example ${i + 1}\nInput: ${ex.input.trim()}\nOutput: ${ex.output.trim()}\n\n`;
      });
    }
  }
  out += `STYLE:\n${toneLine}\n\n`;
  let reqs = [formatLine];
  if (lengthLine) reqs.push(lengthLine);
  reqs = reqs.concat(data.constraints);
  if (data.reasoning) reqs.push(reasoningLine);
  out += `REQUIREMENTS:\n${reqs.map(r => '- ' + r).join('\n')}\n\n`;
  if (data.avoid.length) {
    out += `AVOID:\n${data.avoid.map(a => '- ' + a).join('\n')}\n\n`;
  }
  out += `Now complete the task above, following every requirement exactly.`;
  return out;
}

/* ---------------------------------------------------------------
   Level switching (progressive disclosure)
--------------------------------------------------------------- */

const LEVEL_NOTES = {
  beginner: 'Beginner mode: every field is explained. Turn it up as you get comfortable.',
  intermediate: 'Intermediate mode: adds success criteria, an avoid-list, and step-by-step reasoning.',
  professional: 'Professional mode: adds XML structuring and few-shot examples on top of everything else.'
};

const levelSwitch = document.getElementById('level-switch');
const levelNote = document.getElementById('level-note');

levelSwitch.addEventListener('click', (e) => {
  const btn = e.target.closest('.level-btn');
  if (!btn) return;
  const level = btn.dataset.level;
  document.body.dataset.level = level;
  levelNote.textContent = LEVEL_NOTES[level];
  levelSwitch.querySelectorAll('.level-btn').forEach(b => {
    b.classList.toggle('active', b === btn);
    b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
  });
  localStorage.setItem('promptforge_level', level);
});

(function restoreLevel(){
  const saved = localStorage.getItem('promptforge_level');
  if (saved && LEVEL_NOTES[saved]) {
    const btn = levelSwitch.querySelector(`[data-level="${saved}"]`);
    if (btn) btn.click();
  }
})();

/* ---------------------------------------------------------------
   Chip inputs (unlimited constraints / avoid-list)
--------------------------------------------------------------- */

function makeChipField(prefix, suggestions){
  const chips = [];
  const chipList = document.getElementById(`${prefix}-chips`);
  const suggestionBox = document.getElementById(`${prefix}-suggestions`);
  const input = document.getElementById(`${prefix}-input`);
  const addBtn = document.getElementById(`${prefix}-add-btn`);

  function render(){
    chipList.innerHTML = '';
    if (chips.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'chip-empty';
      empty.textContent = 'None added yet.';
      chipList.appendChild(empty);
    }
    chips.forEach((text, idx) => {
      const chip = document.createElement('span');
      chip.className = 'chip';
      const label = document.createElement('span');
      label.textContent = text;
      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.setAttribute('aria-label', 'Remove');
      removeBtn.textContent = '×';
      removeBtn.addEventListener('click', () => {
        chips.splice(idx, 1);
        render();
        syncSuggestions();
      });
      chip.appendChild(label);
      chip.appendChild(removeBtn);
      chipList.appendChild(chip);
    });
  }

  function syncSuggestions(){
    suggestionBox.querySelectorAll('.chip-suggestion').forEach(el => {
      el.classList.toggle('used', chips.includes(el.dataset.value));
    });
  }

  function addChip(text){
    text = text.trim();
    if (!text) return;
    if (chips.includes(text)) return;
    chips.push(text);
    render();
    syncSuggestions();
  }

  suggestions.forEach(s => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'chip-suggestion';
    el.textContent = '+ ' + s;
    el.dataset.value = s;
    el.addEventListener('click', () => addChip(s));
    suggestionBox.appendChild(el);
  });

  addBtn.addEventListener('click', () => {
    addChip(input.value);
    input.value = '';
    input.focus();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addChip(input.value);
      input.value = '';
    }
  });

  render();

  return {
    getAll: () => chips.slice()
  };
}

const constraintField = makeChipField('constraint', CONSTRAINT_SUGGESTIONS);
const avoidField = makeChipField('avoid', AVOID_SUGGESTIONS);

// Sensible defaults for a first-time visitor.
constraintField.getAll().length === 0 && (() => {
  document.querySelector('#constraint-suggestions [data-value="No fluff or filler"]').click();
  document.querySelector('#constraint-suggestions [data-value="No buzzwords or jargon"]').click();
})();

/* ---------------------------------------------------------------
   Few-shot examples (professional level)
--------------------------------------------------------------- */

const examplesList = document.getElementById('examples-list');
const addExampleBtn = document.getElementById('add-example-btn');
let exampleRows = [];
let exampleIdCounter = 0;

function renderExamples(){
  examplesList.innerHTML = '';
  exampleRows.forEach((row, idx) => {
    const wrap = document.createElement('div');
    wrap.className = 'example-row';

    const head = document.createElement('div');
    head.className = 'example-row-head';
    const label = document.createElement('span');
    label.textContent = `Example ${idx + 1}`;
    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'example-remove';
    removeBtn.textContent = 'Remove';
    removeBtn.addEventListener('click', () => {
      exampleRows = exampleRows.filter(r => r.id !== row.id);
      renderExamples();
    });
    head.appendChild(label);
    head.appendChild(removeBtn);

    const inputTa = document.createElement('textarea');
    inputTa.rows = 2;
    inputTa.placeholder = 'Example input…';
    inputTa.value = row.input;
    inputTa.addEventListener('input', () => { row.input = inputTa.value; });

    const outputTa = document.createElement('textarea');
    outputTa.rows = 2;
    outputTa.placeholder = 'The output you want for that input…';
    outputTa.value = row.output;
    outputTa.addEventListener('input', () => { row.output = outputTa.value; });

    wrap.appendChild(head);
    wrap.appendChild(inputTa);
    wrap.appendChild(outputTa);
    examplesList.appendChild(wrap);
  });
}

addExampleBtn.addEventListener('click', () => {
  exampleRows.push({ id: ++exampleIdCounter, input: '', output: '' });
  renderExamples();
});

/* ---------------------------------------------------------------
   Form submission / output handling
--------------------------------------------------------------- */

const form = document.getElementById('prompt-form');
const outputText = document.getElementById('output-text');
const stamp = document.getElementById('stamp');
const copyBtn = document.getElementById('copy-btn');
const downloadBtn = document.getElementById('download-btn');
const saveBtn = document.getElementById('save-btn');
const historyList = document.getElementById('history-list');
const clearHistoryBtn = document.getElementById('clear-history');
const draftCounter = document.getElementById('draft-counter');
const toast = document.getElementById('toast');

const STORAGE_KEY = 'promptforge_history';
const COUNTER_KEY = 'promptforge_draft_count';

function showToast(message){
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.remove('visible'), 2200);
}

function getCounter(){ return parseInt(localStorage.getItem(COUNTER_KEY) || '0', 10); }
function bumpCounter(){
  const next = getCounter() + 1;
  localStorage.setItem(COUNTER_KEY, String(next));
  renderCounter();
  return next;
}
function renderCounter(){
  draftCounter.textContent = 'DRAFT NO. ' + String(getCounter()).padStart(3, '0');
}

function getHistory(){
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); }
  catch(e){ return []; }
}
function setHistory(items){ localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); }

function renderHistory(){
  const items = getHistory();
  historyList.innerHTML = '';
  if (items.length === 0){
    const li = document.createElement('li');
    li.className = 'history-empty';
    li.textContent = 'No saved prompts yet.';
    historyList.appendChild(li);
    return;
  }
  items.slice().reverse().forEach(item => {
    const li = document.createElement('li');
    li.className = 'history-item';
    const taskSpan = document.createElement('span');
    taskSpan.className = 'h-task';
    taskSpan.textContent = item.task;
    const timeSpan = document.createElement('span');
    timeSpan.className = 'h-time';
    timeSpan.textContent = item.time;
    li.appendChild(taskSpan);
    li.appendChild(timeSpan);
    li.addEventListener('click', () => {
      outputText.textContent = item.prompt;
      copyBtn.disabled = false;
      downloadBtn.disabled = false;
      saveBtn.disabled = false;
      stamp.classList.add('visible');
      window.scrollTo({top:0, behavior:'smooth'});
    });
    historyList.appendChild(li);
  });
}

form.addEventListener('submit', (e) => {
  e.preventDefault();

  const task = document.getElementById('task').value.trim();
  if (!task){
    showToast('Describe the task first.');
    return;
  }

  const data = {
    task,
    domain: document.getElementById('domain').value,
    tone: document.getElementById('tone').value,
    targetModel: document.getElementById('target-model').value,
    format: document.getElementById('format').value,
    length: document.getElementById('length').value,
    audience: document.getElementById('audience').value.trim(),
    success: document.getElementById('success').value.trim(),
    constraints: constraintField.getAll(),
    avoid: avoidField.getAll(),
    reasoning: document.getElementById('reasoning-mode').checked,
    xmlMode: document.getElementById('xml-mode').checked,
    examples: exampleRows.map(r => ({ input: r.input, output: r.output }))
  };

  const prompt = buildPrompt(data);
  outputText.textContent = prompt;
  copyBtn.disabled = false;
  downloadBtn.disabled = false;
  saveBtn.disabled = false;

  stamp.classList.remove('visible');
  void stamp.offsetWidth;
  stamp.classList.add('visible');

  bumpCounter();
});

copyBtn.addEventListener('click', async () => {
  const text = outputText.textContent;
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    showToast('Prompt copied to clipboard.');
  } catch(e){
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showToast('Prompt copied to clipboard.');
  }
});

downloadBtn.addEventListener('click', () => {
  const text = outputText.textContent;
  if (!text) return;
  const blob = new Blob([text], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const task = document.getElementById('task').value.trim();
  const slug = (task || 'prompt').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40).replace(/(^-|-$)/g, '');
  a.href = url;
  a.download = `${slug || 'prompt'}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('Downloaded.');
});

saveBtn.addEventListener('click', () => {
  const text = outputText.textContent;
  if (!text) return;
  const task = document.getElementById('task').value.trim();
  const items = getHistory();
  items.push({
    task: task.length > 60 ? task.slice(0, 57) + '…' : task,
    prompt: text,
    time: new Date().toLocaleString([], {month:'short', day:'numeric', hour:'2-digit', minute:'2-digit'})
  });
  while (items.length > 30) items.shift();
  setHistory(items);
  renderHistory();
  showToast('Saved.');
});

clearHistoryBtn.addEventListener('click', () => {
  if (!confirm('Clear all saved prompts? This cannot be undone.')) return;
  setHistory([]);
  renderHistory();
  showToast('History cleared.');
});

renderCounter();
renderHistory();

/* ---------------------------------------------------------------
   PWA: register service worker so Android users can install
   PromptForge to their home screen and use it offline.
--------------------------------------------------------------- */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
