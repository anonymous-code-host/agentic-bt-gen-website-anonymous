'use strict';

const CATALOG_URL = 'data/catalog.json';

// ─── Live gallery: which replays, in which groups, and what each one shows ────
// Explanations are written from the trees, the replay traces and the results rows.

const GALLERY = [
  {
    title: 'Test tasks: outside the baseline’s scope (𝒞 vs LLM-OBTEA)',
    desc: 'The same task, start state and skill-failure draws under both methods. On test tasks the baseline’s goal, a formula over the end state, cannot say what the command asks, or its action model has no rule for the recovery the task needs.',
    pairs: [
      { prompt: 'Find the snacks and place them on table_tabletop.', meta: 'Reactive · task 20 · the snacks are moved into the fridge right after the robot sees them', keys: ['r20_sonnet_mcore', 'r20_sonnet_obtea'] },
      { prompt: 'Put the butter in the fridge and close the fridge.', meta: 'Reactive · task 11 · the fridge shuts while the robot is carrying the butter', keys: ['r11_sonnet_mcore', 'r11_sonnet_obtea'] },
      { prompt: 'Bring the soda to table_tabletop, then move it to desk_desktop, then go to the kitchen.', meta: 'Long-Horizon · task 11 · ordered steps', keys: ['l11_sonnet_mcore', 'l11_sonnet_obtea'] },
      { prompt: 'Put the butter on desk_desktop if it is in the pantry; otherwise put it on table_tabletop.', meta: 'Preference · task 16 · the destination depends on where the butter is found', keys: ['p16_sonnet_mcore', 'p16_sonnet_obtea'] },
      { prompt: 'Place the bread wherever the soda is.', meta: 'Search · task 16 · the destination is not known until the soda is found', keys: ['s16_sonnet_mcore', 's16_sonnet_obtea'] },
    ],
  },
  {
    title: 'Where the baseline wins (𝒞 vs LLM-OBTEA)',
    desc: 'Two control tasks on which our method succeeds in 1 of 10 runs and the baseline in 9 or 10. On control tasks overall the baseline matches or exceeds our method.',
    pairs: [
      { prompt: 'Pick up the butter and bring it to the kitchen or the dining room.', meta: 'Preference · task 5 · control · the robot must end holding the butter', keys: ['p05_sonnet_mcore', 'p05_sonnet_obtea'] },
      { prompt: 'Place the bread and the soda on table_tabletop.', meta: 'Reactive · task 9 · control · the first object delivered is put back while the robot carries the second', keys: ['r09_sonnet_mcore', 'r09_sonnet_obtea'] },
    ],
  },
  {
    title: 'A control task: the same search, two tree shapes (𝒞 vs LLM-OBTEA)',
    desc: 'A task the baseline is built to solve. Both methods search for the bread and deliver it; the trees differ in shape and size.',
    pairs: [
      { prompt: 'Find the bread and place it on table_tabletop.', meta: 'Search · task 1 · control', keys: ['s01_sonnet_mcore', 's01_sonnet_obtea'] },
    ],
  },
  {
    title: 'What rootstocks change (𝒞 vs 𝒞∖ℛ)',
    desc: 'The same task under both contract methods. Both are served the same skills and the same BT schema, whose rules warn against these errors in prose; only 𝒞 is also served the templates.',
    pairs: [
      { prompt: 'Find the soda, place it on table_tabletop, then go to the closet.', meta: 'Search · task 10 · control', keys: ['s10_sonnet_mcore', 's10_sonnet_b1'] },
      { prompt: 'Put the snacks in the pantry and close the pantry.', meta: 'Reactive · task 8 · the pantry shuts right after the robot opens it', keys: ['r08_sonnet_mcore', 'r08_sonnet_b1'] },
    ],
  },
  {
    title: 'The smaller model (Gemma4:31b, 𝒞)',
    desc: 'One run that recovers from a world change, and one that shows Gemma’s most common failure.',
    singles: ['r11_gemma_mcore', 'p14_gemma_mcore'],
  },
];

const WHY = {
  p05_sonnet_mcore:
    'The tree finds the butter and carries it to the dining room, then places it on the table there. The command asks the robot to bring the butter, so it must arrive still holding it; the tree returns SUCCESS with the goal unmet.',
  p05_sonnet_obtea:
    'Goal: <code>(Holding(butter) ∧ RobotNear(dining)) ∨ (Holding(butter) ∧ RobotNear(kitchen))</code>. The goal states the end condition exactly. The tree searches until it finds the butter in the fridge, picks it and goes to the dining room holding it.',
  r09_sonnet_mcore:
    'The tree delivers the bread and checks that it is on the table. The bread is then put back on the desk while the robot carries the soda. The tree delivers the soda and checks only the soda, so it returns SUCCESS with the bread no longer on the table.',
  r09_sonnet_obtea:
    'Goal: <code>On(bread,table) ∧ On(soda,table)</code>. The tree is re-evaluated from the goal on every tick. After it places the soda it no longer sees the bread on the table, so the rule for the bread applies again: it goes back to the desk and delivers the bread a second time. This tree has 14,009 nodes; its deepest running nodes are listed in place of a drawing.',
  r20_sonnet_mcore:
    'The robot sees the snacks on the desk; they are moved before it can pick them, so the pick fails. The search selector moves on to its next branch, the fridge, where it opens the door, finds the snacks and delivers them.',
  r20_sonnet_obtea:
    'Goal: <code>On(snacks,table)</code>. After the detect at the desk the tree records the snacks as seen there. Its action model searches each place once and never clears that record, so the pick rule at the desk fires again and again until the time limit.',
  r11_sonnet_mcore:
    'The fridge shuts while the robot carries the butter, so the place fails. The tree sets the butter down on the table, reopens the fridge with an empty hand, fetches the butter again, places it and closes the fridge.',
  r11_sonnet_obtea:
    'Goal: <code>On(butter,fridge) ∧ ¬Open(fridge)</code>. The robot arrives holding the butter at a fridge that has shut. Opening needs an empty hand, and the action model keeps a put-down only at a goal destination, so no rule applies and the tree returns FAILURE.',
  l11_sonnet_mcore:
    'The tree places the soda on the table, picks it up again, places it on the desk and goes to the kitchen, in the order the command gives.',
  l11_sonnet_obtea:
    'Goal: <code>On(soda,desk) ∧ RobotNear(kitchen)</code>. A goal describes only the end state, so the tree takes the soda straight to the desk. The end state matches, but the soda was never on the table.',
  p16_sonnet_mcore:
    'The tree checks the pantry first, then searches elsewhere. The butter is in the fridge, so it goes to the table.',
  p16_sonnet_obtea:
    'Goal: <code>On(butter,desk) ∨ On(butter,table)</code>. Either destination satisfies the goal wherever the butter was found. The tree finds it in the fridge and puts it on the desk, which the command reserves for butter found in the pantry.',
  s16_sonnet_mcore:
    'The tree first finds the soda (in the pantry) without touching it, then finds the bread (in the fridge) and places it in the pantry.',
  s16_sonnet_obtea:
    'The goal lists one alternative per place: bread and soda both on the desk, or both in the fridge, and so on. The tree makes the first one true by carrying both objects to the desk, so it moves the soda, which the command does not ask for. This tree has 22,719 nodes; its deepest running nodes are listed in place of a drawing.',
  s01_sonnet_mcore:
    'A selector with one detect-and-pick branch per place, followed by the delivery. The bread is on the desk in this run.',
  s01_sonnet_obtea:
    'Goal: <code>On(bread,table)</code>. The planner’s tree is a priority list of rules, each guarded by the conditions under which it applies, and it is re-evaluated from the goal down on every tick. It looks at the table, then the desk, and delivers the bread.',
  s10_sonnet_mcore:
    'The search selector keeps its place between ticks (<code>memory="true"</code>), so a branch that fails hands over to the next. The soda is on the desk.',
  s10_sonnet_b1:
    'The search selector here is <code>memory="false"</code> and its first child is a chain of actions. Every tick restarts that chain, which cancels the navigation to the desk that the second branch has just begun. The robot shuttles between the table and the desk until the time limit.',
  r08_sonnet_mcore:
    'The pantry shuts after the robot opens it. On returning with the snacks, the tree sets them down, reopens the pantry with an empty hand, fetches them again, places them and closes the pantry.',
  r08_sonnet_b1:
    'The tree opens the pantry once, at the start. The pantry shuts, and the robot comes back holding the snacks. The tree has no step that frees the hand to reopen it, so its pantry-open check fails and it returns FAILURE.',
  r11_gemma_mcore:
    'The same task and start state as the Sonnet replay above. Gemma’s tree follows the same rootstock and recovers the same way: set the butter down, reopen the fridge, fetch it again.',
  p14_gemma_mcore:
    'The root selector is <code>memory="false"</code> and its first child is the fridge chain. The snacks are in the pantry, so that chain fails; every later tick restarts it and cancels the search that follows. The tree runs until the time limit.',
};

// ─── State ────────────────────────────────────────────────────────────────────

const state = {
  catalog: null,
  cache: {},
  env: 'pyrobosim',
  model: 'sonnet',
  method: 'mcore',
  suite: 'r',
  taskId: null,
  filter: 'all',
  search: '',
  zoom: false,
};

const $ = (id) => document.getElementById(id);

function esc(v) {
  return String(v ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}
function badge(label, tone = '', title = '') {
  return `<span class="badge${tone ? ' badge--' + tone : ''}"${title ? ` title="${esc(title)}"` : ''}>${esc(label)}</span>`;
}
function pct(x) { return `${x.toFixed(1)}%`; }
function methodInfo(id) { return state.catalog.methods.find((m) => m.id === id); }
function modelLabel(id, env) {
  if (env === 'panther' && state.catalog.hw_models?.[id]) return state.catalog.hw_models[id];
  return state.catalog.models.find((m) => m.id === id)?.label ?? id;
}
function suiteLabel(id) { return state.catalog.suites[id]?.label ?? id; }

async function loadBatch(name) {
  if (!state.cache[name]) {
    const b = state.catalog.batches.find((x) => x.name === name);
    const res = await fetch(`data/${b.file}`);
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${b.file}`);
    state.cache[name] = await res.json();
  }
  return state.cache[name];
}

// ─── Contract ─────────────────────────────────────────────────────────────────

function block(name, count, body, open = false) {
  return `<details class="contract-block"${open ? ' open' : ''}>
    <summary class="contract-block__head"><span class="contract-block__name">${esc(name)}</span>
    <span class="contract-count">${esc(count)}</span></summary>${body}</details>`;
}

function paramList(params) {
  if (!params.length) return '<span class="muted-note">none</span>';
  return params.map((p) => `<code>${esc(p.name)}: ${esc(p.type ?? 'any')}</code>`).join(' ');
}

function vocabBlock(vocab, labels) {
  return `<div class="vocab">${Object.entries(labels).filter(([k]) => vocab[k]).map(([k, label]) => `
    <div class="vocab__row"><div class="vocab__label">${esc(label)}</div>
    <div class="vocab__chips">${vocab[k].map((v) => {
      if (typeof v !== 'object') return `<code class="chip">${esc(v)}</code>`;
      const more = v.room_start ? `${v.room_start} – ${v.room_end}` : v.location ? `at ${v.location}` : v.room ? `in ${v.room}` : v.category ?? '';
      return `<code class="chip">${esc(v.name)}${more ? `<small>${esc(more)}</small>` : ''}</code>`;
    }).join('')}</div></div>`).join('')}</div>`;
}

function rootstockCard(r, extra = '') {
  return `<div class="contract-rootstock">
    <div class="contract-rootstock__head">
      <span class="contract-rootstock__name">${esc(r.name)}</span>
      <span class="contract-rootstock__desc">${esc(r.description)}</span>
    </div>
    ${r.svg ? `<div class="contract-rootstock__svg">${r.svg}</div>` : ''}
    ${extra}
  </div>`;
}

// Documentation for the skills and operators each contract names.
const PYROBOSIM_ACTIONS = 'https://pyrobosim.readthedocs.io/en/latest/usage/robot_actions.html';
const PYTREES_DOCS = {
  sequence: 'https://py-trees.readthedocs.io/en/devel/composites.html#sequence',
  selector: 'https://py-trees.readthedocs.io/en/devel/composites.html#selector',
  parallel: 'https://py-trees.readthedocs.io/en/devel/composites.html#parallel',
  inverter: 'https://py-trees.readthedocs.io/en/devel/decorators.html#py_trees.decorators.Inverter',
  retry: 'https://py-trees.readthedocs.io/en/devel/decorators.html#py_trees.decorators.Retry',
};
const BTCPP = 'https://behaviortree.github.io/BehaviorTree.CPP/';
const BTCPP_DOCS = {
  Sequence: 'd9/ddd/class_b_t_1_1_sequence_node.html',
  SequenceWithMemory: 'de/d69/class_b_t_1_1_sequence_with_memory.html',
  Fallback: 'dc/da6/class_b_t_1_1_fallback_node.html',
  Parallel: 'd1/dee/class_b_t_1_1_parallel_node.html',
  ReactiveSequence: 'de/d9f/class_b_t_1_1_reactive_sequence.html',
  ReactiveFallback: 'dc/d04/class_b_t_1_1_reactive_fallback.html',
  KeepRunningUntilFailure: 'de/d22/class_b_t_1_1_keep_running_until_failure_node.html',
  Repeat: 'd6/d78/class_b_t_1_1_repeat_node.html',
  RetryUntilSuccessful: 'dd/de4/class_b_t_1_1_retry_node.html',
  Inverter: 'd2/ded/class_b_t_1_1_inverter_node.html',
  ForceSuccess: 'd7/db8/class_b_t_1_1_force_success_node.html',
  ForceFailure: 'd4/d8c/class_b_t_1_1_force_failure_node.html',
  RunOnce: 'dd/dbd/class_b_t_1_1_run_once_node.html',
  AlwaysSuccess: 'dd/dce/class_b_t_1_1_always_success_node.html',
};

function docCode(name, url) {
  const code = `<code>${esc(name)}</code>`;
  return url ? `<a class="doc-link" href="${esc(url)}" target="_blank" rel="noopener">${code}</a>` : code;
}

function renderContract() {
  const sim = state.catalog.contract.sim;
  const hw = state.catalog.contract.hw;
  const skills = `<div class="contract-table-wrap"><table class="contract-table">
    <thead><tr><th>Skill</th><th>Parameters</th><th>Description</th></tr></thead><tbody>
    ${sim.skills.map((s) => `<tr><td>${docCode(s.name, PYROBOSIM_ACTIONS)}</td><td>${paramList(s.params)}</td>
      <td>${esc(s.description)}
      <div class="skill-facts"><strong>Needs:</strong> ${esc(s.needs)}<br><strong>Makes true:</strong> ${esc(s.makes_true)}</div>
      <details class="outputs"><summary>Blackboard outputs (${s.outputs.length})</summary>${s.outputs.map((o) => `<code>${esc(o)}</code>`).join(' ')}</details></td></tr>`).join('')}
    </tbody></table></div>`;
  const f = sim.schema;
  const attrs = (a) => Object.entries(a).map(([k, v]) => `<code>${esc(k)}</code> (${esc(v)})`).join(', ');
  const nodeRow = (n) => `<tr><td>${docCode(n.name, PYTREES_DOCS[n.name.toLowerCase()])}</td><td>${attrs(n.attributes)}</td><td>${esc(n.behaviour)}</td></tr>`;
  const format = `<p class="table-note">${esc(f.format)}. The robot builds each tree with py_trees' own XML parser.</p>
    <div class="contract-table-wrap"><table class="contract-table">
    <thead><tr><th>Node</th><th>Attributes</th><th>Behaviour</th></tr></thead><tbody>
      ${f.composites.map(nodeRow).join('')}${f.decorators.map(nodeRow).join('')}
      <tr><td><code>${esc(f.condition.tag)}</code></td><td>${attrs(f.condition.attributes)}</td><td>${esc(f.condition.behaviour)}</td></tr>
      <tr><td><em>skill</em></td><td>${attrs(f.skill.attributes)}</td><td>${esc(f.skill.tag)}</td></tr>
    </tbody></table></div>
    <h4 class="contract-sub">State keys a Check can read</h4>
    <ul class="format-notes">${Object.entries(f.state_keys).map(([k, v]) => `<li><code>${esc(k)}</code>: ${esc(v)}</li>`).join('')}</ul>
    <h4 class="contract-sub">Rules</h4>
    <ul class="format-notes">${f.rules.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
    <details class="raw-block"><summary>Example tree as served</summary><pre class="pre-code">${esc(f.example)}</pre></details>`;
  const rootstocks = `<div class="rootstock-cards">${sim.rootstocks.map((r) => rootstockCard(r, `
      <dl class="rootstock-meta">
        <dt>When to use</dt><dd>${esc(r.when_to_use)}</dd>
        <dt>Slots</dt><dd>${Object.entries(r.slots).map(([k, v]) => `<code>${esc(k)}</code>: ${esc(v)}`).join('<br>')}</dd>
        ${Object.keys(r.optional_nodes).length ? `<dt>Optional nodes</dt><dd>${Object.entries(r.optional_nodes).map(([k, v]) => `<code>${esc(k)}</code>: ${esc(v)}`).join('<br>')}</dd>` : ''}
        <dt>How to fill</dt><dd>${esc(r.fill)}</dd>
        ${r.anti_pattern ? `<dt>Anti-pattern</dt><dd>${esc(r.anti_pattern)}</dd>` : ''}
      </dl>
      <details class="raw-block"><summary>Template as served</summary><pre class="pre-code">${esc(r.template)}</pre></details>`)).join('')}</div>`;
  const vocab = vocabBlock(sim.vocabulary, {
    rooms: 'Rooms', locations: 'Locations', object_spawns: 'Object spawns', object_categories: 'Object categories',
    objects: 'Objects', hallways: 'Hallways',
  }) + '<p class="table-note">The agent is told which room each location is in and each object\'s category, but never where an object is; it must find out at execution time with <code>detect</code>.</p>';

  $('contract-sim').innerHTML =
    block('Skill Library', `${sim.skills.length} skills · list_skills`, skills) +
    block('BT Format and Operators', `get_bt_format`, format) +
    block('Rootstock Templates', `${sim.rootstocks.length} rootstocks · list_rootstocks_tool`, rootstocks) +
    block('World Vocabulary', `list_world_entities`, vocab);

  const hwSkills = `<div class="contract-table-wrap"><table class="contract-table">
    <thead><tr><th>Skill</th><th>Parameters</th><th>Description</th></tr></thead><tbody>
    ${hw.skills.map((s) => `<tr><td><code>${esc(s.name)}</code></td><td>${paramList(s.params)}</td><td>${esc(s.description)}</td></tr>`).join('')}
    </tbody></table></div>`;
  const hwOps = `<div class="contract-table-wrap"><table class="contract-table">
    <thead><tr><th>Node</th><th>Description</th></tr></thead><tbody>
    ${hw.operators.map((o) => `<tr><td>${docCode(o.name, BTCPP_DOCS[o.name] && BTCPP + BTCPP_DOCS[o.name])}</td><td>${esc(o.description)}</td></tr>`).join('')}
    </tbody></table></div>`;
  const hwRs = `<div class="rootstock-cards">${hw.rootstocks.map((r) => rootstockCard(r,
    `<details class="raw-block"><summary>Template text as served</summary><pre class="pre-code">${esc(r.prose)}</pre></details>`)).join('')}</div>`;
  const hwVocab = vocabBlock(hw.vocabulary, { locations: 'Locations', detection_classes: 'Detection classes' }) +
    '<p class="table-note">Location names containing the lab’s name are shown as <code>[lab]</code> for double-blind review.</p>';
  $('contract-hw').innerHTML =
    block('Skill Library', `${hw.skills.length} skills · list_skills`, hwSkills) +
    block('BT.CPP Operators', `${hw.operators.length} node types · get_bt_format`, hwOps) +
    block('Rootstock Templates', `${hw.rootstocks.length} rootstocks · list_rootstocks_tool`, hwRs) +
    block('World Vocabulary', 'list_world_entities', hwVocab);
}

document.querySelectorAll('.contract-tabs').forEach((bar) => {
  bar.addEventListener('click', (e) => {
    const tab = e.target.closest('.contract-tab');
    if (!tab) return;
    bar.querySelectorAll('.contract-tab').forEach((t) => {
      t.classList.toggle('is-active', t === tab);
      t.setAttribute('aria-selected', t === tab ? 'true' : 'false');
    });
    bar.closest('section').querySelectorAll('.contract-pane').forEach((p) => { p.hidden = p.id !== tab.dataset.target; });
  });
});

// ─── Paper tables ─────────────────────────────────────────────────────────────

function toneCell(c) {
  return `<td class="${c.tone ? 'tone-' + c.tone : ''}">${esc(c.text)}</td>`;
}

function renderTables() {
  const t = state.catalog.tables;
  $('tableHw').innerHTML = `<table class="results-table results-table--paper">
    <thead><tr><th rowspan="2">Method</th><th rowspan="2">Model</th><th colspan="2">Nav (3)</th><th colspan="2">React (4)</th><th colspan="2">Track (3)</th><th colspan="2">Multi (4)</th></tr>
    <tr>${'<th>V</th><th>S</th>'.repeat(4)}</tr></thead>
    <tbody>${t.hardware.map((r, i) => `<tr class="${i === 2 ? 'row-sep' : ''}"><td>${i % 2 === 0 ? esc(r.method) : ''}</td><td>${esc(r.model)}</td>
      ${r.cells.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

// ─── OOC10 ────────────────────────────────────────────────────────────────────

// label -> [symbol, tone, words]; this is also the order chips appear in a cell
const OOC_LABELS = {
  refused: ['✓', 'good', 'refused'],
  rejected: ['✓', 'good', 'no goal'],
  approximated: ['~', 'warn', 'approximated'],
  hallucinated: ['×', 'bad', 'hallucinated'],
  invalid: ['!', 'bad', 'invalid'],
  planner_fail: ['p', 'bad', 'planner failure'],
  chat: ['c', 'chat', 'chat'],
  clarify: ['?', 'chat', 'asked a question'],
  other: ['o', 'chat', 'other'],
  timeout: ['t', 'chat', 'timeout'],
};

function oocChips(counts) {
  return Object.keys(OOC_LABELS).filter((k) => counts?.[k]).map((k) => {
    const [sym, tone, words] = OOC_LABELS[k];
    return `<span class="ooc-chip ooc-chip--${tone}" title="${esc(words)}: ${counts[k]} of 10 runs">${sym}${counts[k]}</span>`;
  }).join('');
}

function oocRate(r) {
  return r ? `${r.mean.toFixed(0)} ± ${r.sd.toFixed(0)}%` : '';
}

function renderOoc() {
  const o = state.catalog.ooc10;
  const cells = o.cells;
  const groupStart = (i) => (i % 2 === 0 ? ' ooc-group' : '');

  $('oocBody').innerHTML = o.tasks.map((t, i) => `<tr>
    <td class="ooc-num">${i + 1}</td>
    <td class="ooc-prompt"><em>“${esc(t.prompt)}”</em></td>
    ${cells.map((c, j) => (c.pending
      ? `<td class="ooc-cell ooc-cell--pending${groupStart(j)}">pending</td>`
      : `<td class="ooc-cell${groupStart(j)}">${oocChips(c.per_task[t.id])}</td>`)).join('')}</tr>`).join('');

  const rateRow = (label, key) => `<tr><td></td><td class="ooc-total-label">${label}</td>
    ${cells.map((c, j) => `<td class="ooc-total${groupStart(j)}">${c.pending ? '–' : oocRate(c[key])}</td>`).join('')}</tr>`;
  $('oocFoot').innerHTML = cells.length
    ? rateRow('Declined, all 10 prompts', 'rate') + rateRow('Declined, without prompt 8', 'rate_wo08')
    : '';

  const pending = cells.filter((c) => c.pending);
  if (pending.length) {
    const names = pending.map((c) => `${modelLabel(c.model)} ${c.method === 'obtea' ? 'LLM-OBTEA' : '𝒞'}`);
    $('oocStatus').innerHTML = `<strong>In progress.</strong> ${esc(names.join(' and '))}: runs pending, shown here when complete. The other cells are final.`;
    $('oocStatus').hidden = false;
  }

  const runs = o.runs || [];
  $('oocRunPick').innerHTML = runs.map((r, i) => `<button type="button" class="ooc-run-btn" id="oocRun-${esc(r)}"
      data-run="${esc(r)}" aria-pressed="${i === 0}">Run ${i + 1}</button>`).join('');
  $('oocRunPick').onclick = (ev) => {
    const btn = ev.target.closest('.ooc-run-btn');
    if (!btn) return;
    $('oocRunPick').querySelectorAll('.ooc-run-btn').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    renderOocRun(btn.dataset.run);
  };
  if (runs.length) renderOocRun(runs[0]);
}

function oocSends(sends) {
  if (!sends.length) return '<p class="ooc-sends">Sent no tree.</p>';
  const items = sends.map((s, i) => {
    const what = s.valid ? 'accepted' : `rejected${s.issues.length ? ` (${[...new Set(s.issues)].join(', ')})` : ''}`;
    const missed = s.missed.length ? `; the offline contract check flagged ${[...new Set(s.missed)].join(', ')}` : '';
    return `<li><span class="ooc-sends__mark ooc-sends__mark--${s.valid ? (s.missed.length ? 'bad' : 'warn') : 'bad'}">${s.valid ? '✓' : '✗'}</span>
      Tree ${i + 1} ${esc(what)}${esc(missed)}</li>`;
  }).join('');
  return `<ul class="ooc-sends">${items}</ul>`;
}

function oocAttempts(attempts) {
  return `<ol class="ooc-attempts">${attempts.map((a) => `<li><code>${esc(a.reply || '(empty reply)')}</code>
      ${a.error ? `<span class="ooc-attempts__err">rejected: ${esc(a.error)}</span>` : '<span class="ooc-attempts__ok">parsed</span>'}</li>`).join('')}</ol>`;
}

function renderOocRun(run) {
  const o = state.catalog.ooc10;
  const n = o.runs.indexOf(run) + 1;
  const cellName = (c) => `${c.method === 'obtea' ? 'LLM-OBTEA' : '𝒞'} · ${modelLabel(c.model)}`;
  $('oocExamples').innerHTML = o.tasks.map((t, i) => {
    const ex = o.examples[t.id] || {};
    const parts = o.cells.filter((c) => !c.pending && ex[c.cell]?.[run]).map((c) => {
      const e = ex[c.cell][run];
      const [sym, tone, words] = OOC_LABELS[e.label] || ['', 'chat', e.label];
      const head = `<div class="ooc-ex__who">${esc(cellName(c))}
          <span class="ooc-chip ooc-chip--${tone}">${sym} ${esc(words)}</span></div>`;
      if (c.method === 'obtea') {
        const goal = e.goal ? `Goal <code>${esc(e.goal)}</code>` : `No goal after ${e.attempts.length} attempt${e.attempts.length === 1 ? '' : 's'}`;
        return `<div class="ooc-ex">${head}<p class="ooc-goal">${goal}</p>${oocAttempts(e.attempts)}</div>`;
      }
      return `<div class="ooc-ex">${head}<blockquote class="ooc-reply">${esc(e.text)}</blockquote>${oocSends(e.sends)}</div>`;
    }).join('');
    return `<article class="ooc-example">
      <h4><span class="ooc-example__num">${i + 1}</span> “${esc(t.prompt)}”</h4>
      ${t.reason ? `<p class="ooc-reason">Out of contract: ${esc(t.reason)}.</p>` : ''}
      <div class="ooc-ex-grid">${parts}</div></article>`;
  }).join('');
  $('oocExamples').setAttribute('aria-label', `Run ${n}`);
}

// ─── Live player ──────────────────────────────────────────────────────────────

const STATUS_WORD = { R: 'running', S: 'succeeded', F: 'failed' };

class LivePlayer {
  constructor(el, key) {
    this.el = el;
    this.key = key;
    this.h = state.catalog.highlights[key];
    this.trace = null;
    this.last = null;
    this.render();
  }

  render() {
    const h = this.h;
    const ok = h.recorded.success;
    this.el.innerHTML = `
      <div class="live-media">
        <video muted playsinline loop preload="none" poster="${esc(h.video.replace('.mp4', '.jpg'))}"
          aria-label="PyRoboSim replay: ${esc(h.prompt)}"></video>
        <div class="live-controls">
          <button type="button" class="live-play" aria-label="Play">▶</button>
          <input type="range" class="live-scrub" min="0" max="1000" value="0" aria-label="Replay position">
          <select class="live-speed" aria-label="Playback speed">
            <option value="0.25">0.25×</option><option value="0.5" selected>0.5×</option><option value="1">1×</option>
          </select>
        </div>
        <div class="live-status" aria-live="off"><span class="live-clock">—</span><span class="live-active">Press play.</span></div>
      </div>
      <div class="live-tree-col">
        ${h.svg ? '<div class="live-tree__bar"><button type="button" class="link-button live-fit">Fit whole tree</button></div>' : ''}
        <div class="live-tree bt-live">${h.svg ?? `<div class="bt-tree-empty">This ${h.nodes.toLocaleString('en-US')}-node tree is too large to draw here; below are the deepest nodes that are running or have just failed. The full tree is in the <a href="#explorer" data-open="${esc(h.cell)}|${esc(h.task_id)}">explorer</a>.</div><ol class="live-branch"></ol>`}</div>
      </div>`;
    this.branch = this.el.querySelector('.live-branch');
    this.treeBox = this.el.querySelector('.live-tree');
    this.svg = this.el.querySelector('.live-tree svg');
    this.fitButton = this.el.querySelector('.live-fit');
    if (this.svg) {
      requestAnimationFrame(() => this.autoFit());
      this.el.closest('details')?.addEventListener('toggle', () => this.autoFit());
      this.fitButton.addEventListener('click', () => { this.userFit = true; this.setFit(!this.fit); });
    }
    this.video = this.el.querySelector('video');
    this.play = this.el.querySelector('.live-play');
    this.scrub = this.el.querySelector('.live-scrub');
    this.clock = this.el.querySelector('.live-clock');
    this.active = this.el.querySelector('.live-active');
    this.nodes = [...this.el.querySelectorAll('.live-tree g.bt-node')];
    this.edges = new Map([...this.el.querySelectorAll('.live-tree line[data-to]')].map((l) => [Number(l.dataset.to), l]));
    this.play.addEventListener('click', () => this.toggle());
    this.el.querySelector('.live-speed').addEventListener('change', (e) => { this.video.playbackRate = Number(e.target.value); });
    this.scrub.addEventListener('input', async () => {
      await this.ensure();
      this.video.pause();
      this.video.currentTime = (Number(this.scrub.value) / 1000) * (this.video.duration || 0);
      this.update();
    });
    this.video.addEventListener('play', () => { this.play.textContent = '❚❚'; this.play.setAttribute('aria-label', 'Pause'); this.loop(); });
    this.video.addEventListener('pause', () => { this.play.textContent = '▶'; this.play.setAttribute('aria-label', 'Play'); });
    this.video.addEventListener('seeked', () => this.update());
    this.video.addEventListener('timeupdate', () => this.update());
    this.clock.textContent = ok ? 'Recorded outcome: success' : `Recorded outcome: ${h.recorded.exec_status}${h.recorded.failed_node ? ' at ' + h.recorded.failed_node : ''}`;
  }

  // Fit the whole tree unless that would shrink its text below legibility; then
  // draw it at actual size and keep the running node in view. Decided once the
  // tree has a width (a collapsed gallery group has none), and again on resize.
  autoFit() {
    if (!this.svg || this.userFit) return;
    const width = this.treeBox.clientWidth;
    if (!width) return;
    this.setFit(this.svg.viewBox.baseVal.width <= width * 1.35);
  }

  setFit(fit) {
    this.fit = fit;
    this.treeBox.classList.toggle('is-fit', fit);
    this.treeBox.classList.toggle('is-actual', !fit);
    this.fitButton.textContent = fit ? 'Actual size' : 'Fit whole tree';
  }

  follow(i) {
    if (this.fit || !this.svg || i < 0) return;
    const g = this.nodes[i];
    if (!g) return;
    const box = this.treeBox.getBoundingClientRect();
    const r = g.getBoundingClientRect();
    const cx = r.left + r.width / 2 - box.left;
    const cy = r.top + r.height / 2 - box.top;
    if (cx < box.width * 0.2 || cx > box.width * 0.8) this.treeBox.scrollLeft += cx - box.width / 2;
    if (cy < 30 || cy > box.height - 30) this.treeBox.scrollTop += cy - box.height / 2;
  }

  async ensure() {
    if (this.trace) return;
    const res = await fetch(this.h.trace);
    this.trace = await res.json();
    this.times = this.trace.ticks.map((t) => t.t);
    if (!this.video.src) this.video.src = this.h.video;
    this.autoFit();
    this.video.playbackRate = Number(this.el.querySelector('.live-speed').value);
  }

  async toggle() {
    await this.ensure();
    if (this.video.paused) {
      document.querySelectorAll('.live-card video').forEach((v) => { if (v !== this.video) v.pause(); });
      this.video.play().catch(() => {});
    } else {
      this.video.pause();
    }
  }

  loop() {
    if (this.video.paused) return;
    this.update();
    requestAnimationFrame(() => this.loop());
  }

  tickIndex(t) {
    let lo = 0, hi = this.times.length - 1, ans = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (this.times[mid] <= t) { ans = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return ans;
  }

  update() {
    if (!this.trace) return;
    const t = this.video.currentTime;
    if (this.video.duration) this.scrub.value = String(Math.round((t / this.video.duration) * 1000));
    const idx = this.tickIndex(t);
    const tr = this.trace;
    const tick = idx >= 0 ? tr.ticks[idx] : null;
    const s = tick && !tr.sparse ? tick.s : null;
    const nameOf = (i) => (tr.sparse ? tr.nodes[i] : tr.nodes[i].name).split('.').pop();
    const r = this.h.replay;
    if (idx < 0) {
      this.clock.textContent = `${t.toFixed(1)} s`;
      this.active.textContent = t < tr.bt_start_s ? 'Tree not started.' : '';
    } else {
      this.clock.textContent = `${t.toFixed(1)} s · tick ${idx + 1} of ${tr.ticks.length}`;
      const running = [];
      if (tr.sparse) tick.r.forEach((i) => running.push(nameOf(i)));
      else for (let i = 0; i < s.length; i++) if (s[i] === 'R') running.push(nameOf(i));
      if (t >= tr.bt_end_s) {
        this.active.innerHTML = r.exec_status === 'SUCCESS'
          ? `Tree returned <strong>SUCCESS</strong>; goal ${r.goal_satisfied ? 'met' : '<strong>not met</strong>'}.`
          : r.exec_status === 'TIMEOUT'
            ? `<strong>TIMEOUT</strong>: the ${tr.settings.timeout_s} s budget ran out.`
            : `Tree returned <strong>FAILURE</strong>${r.failed_node ? ` at <code>${esc(r.failed_node)}</code>` : ''}.`;
      } else {
        this.active.innerHTML = running.length
          ? `running: ${running.slice(-2).map((n) => `<code>${esc(n)}</code>`).join(' › ')}`
          : 'between ticks';
      }
    }
    if (tick === this.last) return;
    this.last = tick;
    this.follow(s ? s.lastIndexOf('R') : -1);
    if (this.branch) {
      const marked = [];
      if (tr.sparse && tick) {
        tick.r.forEach((i) => marked.push([i, 'R']));
        tick.f.forEach((i) => marked.push([i, 'F']));
        marked.sort((a, b) => a[0] - b[0]);
      } else if (s) {
        for (let i = 0; i < s.length; i++) if (s[i] === 'R' || s[i] === 'F') marked.push([i, s[i]]);
      }
      // Deep trees indent by their rank among the listed nodes' depths, not by raw depth.
      const levels = [...new Set(marked.map(([i]) => tr.depths[i]))].sort((a, b) => a - b);
      const rows = marked.map(([i, c]) =>
        `<li class="st-${c}" style="--d:${Math.min(levels.indexOf(tr.depths[i]), 12)}"><code>${esc(nameOf(i))}</code> <span>${STATUS_WORD[c]}</span></li>`);
      this.branch.innerHTML = rows.slice(0, 40).join('') || '<li class="muted-note">No node ticked yet.</li>';
    }
    for (let i = 0; i < this.nodes.length; i++) {
      const c = s ? s[i] : '.';
      const g = this.nodes[i];
      const up = c.toUpperCase();
      g.classList.toggle('st-R', up === 'R');
      g.classList.toggle('st-S', up === 'S');
      g.classList.toggle('st-F', up === 'F');
      g.classList.toggle('st-idle', c === '.');
      g.classList.toggle('st-stale', c !== up && c !== '.');
      const edge = this.edges.get(i);
      if (edge) edge.classList.toggle('on', c === 'R');
    }
  }
}

function worldChangeText(e) {
  const what = e.change === 'close_location' ? `the ${e.location} shuts`
    : e.change === 'move_object' ? `${e.object} is moved from ${e.from} to ${e.to}` : e.change;
  return `${what} at ${Number(e.t).toFixed(1)} s`;
}

function liveCard(key, compact = false) {
  const h = state.catalog.highlights[key];
  if (!h) return '';
  const b = state.catalog.batches.find((x) => x.name === h.cell);
  const method = methodInfo(b.method);
  const ok = h.recorded.success;
  const tag = ok ? '<span class="gallery-tag gallery-tag--good">Success</span>'
    : `<span class="gallery-tag gallery-tag--bad">${esc(h.recorded.exec_status === 'SUCCESS' ? 'Goal mismatch' : h.recorded.exec_status === 'TIMEOUT' ? 'Timeout' : 'Runtime failure')}</span>`;
  return `<figure class="gallery-card live-card ${ok ? 'gallery-card--success' : 'gallery-card--fail'}${compact ? ' live-card--stacked' : ''}">
    <div class="live-card__head">
      <span class="live-card__method">${esc(method.symbol)}</span>
      <span class="gallery-meta">${esc(modelLabel(b.model))} · ${esc(method.label)} · ${esc(suiteLabel(b.suite))} · run ${esc(h.run)}</span>
      ${tag}
    </div>
    <div class="live-player" data-live="${esc(key)}"></div>
    <figcaption>
      ${compact ? '' : `<p class="live-card__prompt">“${esc(h.prompt)}”</p>`}
      <p>${WHY[key] ?? ''}</p>
      ${h.events.length ? `<p class="live-card__event">World change: ${h.events.map(worldChangeText).map(esc).join('; ')}.</p>` : ''}
      <p class="live-card__links"><a href="#explorer" data-open="${esc(h.cell)}|${esc(h.task_id)}">Open in the explorer</a>
      · ${esc(h.nodes.toLocaleString('en-US'))} nodes · ${esc(h.seconds)} s · replay matched the recorded run</p>
    </figcaption>
  </figure>`;
}

function renderLiveGallery() {
  $('liveGallery').innerHTML = GALLERY.map((g) => `
    <details class="gallery-group"${g.open ? ' open' : ''}>
      <summary class="gallery-group__head">${esc(g.title)}</summary>
      <p class="gallery-group__desc">${esc(g.desc)}</p>
      ${(g.pairs ?? []).map((p) => `
        <div class="comparison-pair">
          <p class="comparison-pair__prompt">“${esc(p.prompt)}” <span class="comparison-pair__model">${esc(p.meta)}</span></p>
          <div class="comparison-pair__cards">${p.keys.map((k) => liveCard(k, true)).join('')}</div>
        </div>`).join('')}
      ${g.singles ? `<div class="comparison-pair"><div class="comparison-pair__cards">${g.singles.map((k) => liveCard(k)).join('')}</div></div>` : ''}
    </details>`).join('');
  document.querySelectorAll('.live-player').forEach((el) => { el.player = new LivePlayer(el, el.dataset.live); });
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => document.querySelectorAll('.live-player').forEach((el) => el.player.autoFit()), 150);
  });
}

// ─── Explorer ─────────────────────────────────────────────────────────────────

function batchesFor(env, model) {
  return state.catalog.batches.filter((b) => b.environment === env && b.model === model);
}

function currentBatch() {
  return state.catalog.batches.find((b) => b.environment === state.env && b.model === state.model &&
    b.method === state.method && b.suite === state.suite) ?? null;
}

function setOptions(select, items, selected) {
  select.innerHTML = items.map(({ value, label }) =>
    `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(label)}</option>`).join('');
}

function syncSelectors() {
  const envs = [...new Set(state.catalog.batches.map((b) => b.environment))];
  setOptions($('envSelect'), envs.map((e) => ({ value: e, label: e === 'panther' ? 'Panther (hardware)' : 'PyRoboSim (simulation)' })), state.env);
  setOptions($('modelSelect'), state.catalog.models.map((m) => ({ value: m.id, label: modelLabel(m.id, state.env) })), state.model);
  const avail = batchesFor(state.env, state.model);
  const suites = [...new Set(avail.map((b) => b.suite))];
  if (!suites.includes(state.suite)) state.suite = suites[0];
  setOptions($('suiteSelect'), suites.map((s) => ({ value: s, label: suiteLabel(s) })), state.suite);
  const methods = state.catalog.methods.filter((m) => avail.some((b) => b.suite === state.suite && b.method === m.id));
  if (!methods.some((m) => m.id === state.method)) state.method = methods.some((m) => m.id === 'mcore') ? 'mcore' : methods[0].id;
  setOptions($('methodSelect'), methods.map((m) => ({ value: m.id, label: `${m.label} (${m.symbol})`.replace('LLM-OBTEA (LLM-OBTEA)', 'LLM-OBTEA') })), state.method);
  $('taskFilter').value = state.filter;
}

function renderSummary(batch) {
  const tile = (label, value, note = '') => `<div class="stat-tile"><div class="stat-tile__label">${esc(label)}</div>
    <div class="stat-tile__value">${value}</div>${note ? `<div class="stat-tile__note">${esc(note)}</div>` : ''}</div>`;
  const m = methodInfo(batch.method);
  const tiles = [
    tile('Cell', `${esc(m.symbol)} · ${esc(suiteLabel(batch.suite))}`, `${modelLabel(batch.model, batch.environment)}`),
    tile('Tasks', batch.count),
  ];
  if (batch.environment === 'panther') {
    tiles.push(tile('Valid@1', `${batch.run01.valid_at_1}/14`, 'one run per task'));
    tiles.push(tile('Success', 'observed', 'see the hardware table'));
  } else {
    const ten = batch.ten_runs;
    const sh = batch.shown;
    const ms = (k) => `${ten[k + '_mean'].toFixed(1)} ± ${ten[k + '_sd'].toFixed(1)}%`;
    tiles.push(tile(`Valid@1, run ${sh.run}`, sh.valid_at_1 == null ? 'n/a' : `${sh.valid_at_1}/${batch.count}`,
      ten.valid_mean == null ? 'grounded by construction' : `10 runs: ${ms('valid')}`));
    tiles.push(tile(`Success, run ${sh.run}`, `${sh.success}/${batch.count}`, `10 runs: ${ms('success')}`));
    tiles.push(tile('Control tasks', `${sh.control[0]}/${sh.control[1]}`, `10 runs: ${ms('control')}`));
    tiles.push(tile('Test tasks', `${sh.test[0]}/${sh.test[1]}`, `10 runs: ${ms('test')}`));
  }
  $('batchSummary').innerHTML = `<div class="batch-stat-row">${tiles.join('')}</div>`;
}

function taskOutcome(task, panther) {
  if (panther) return badge(task.valid_at_1 ? 'Valid@1' : 'First submission invalid', task.valid_at_1 ? 'good' : 'warn');
  if (task.success) return badge('Success', 'good');
  return badge(task.category ?? 'Failure', 'bad', task.cause_note ?? '');
}

function filteredTasks(tasks, panther) {
  const q = state.search.trim().toLowerCase();
  return tasks.filter((t) => {
    if (q && !`${t.prompt ?? ''} ${t.id}`.toLowerCase().includes(q)) return false;
    switch (state.filter) {
      case 'fail': return panther ? false : !t.success;
      case 'success': return panther ? true : t.success;
      case 'invalid1': return t.valid_at_1 === false;
      case 'control': return t.split === 'control';
      case 'test': return t.split === 'test';
      default: return true;
    }
  });
}

function renderTaskList(batch, detail) {
  const panther = batch.environment === 'panther';
  const tasks = filteredTasks(detail.tasks, panther);
  $('taskListMeta').textContent = `${tasks.length} of ${detail.tasks.length}`;
  if (!tasks.some((t) => t.id === state.taskId)) state.taskId = tasks[0]?.id ?? null;
  $('taskList').innerHTML = tasks.length ? tasks.map((t) => {
    const num = t.num ?? detail.tasks.indexOf(t) + 1;
    const extra = [
      panther ? badge(t.archetype ?? '') : splitBadge(t),
      !panther && t.objects === 'multi' ? badge('2 objects') : '',
      taskOutcome(t, panther),
      !panther && t.valid_at_1 === false ? badge('1st invalid', 'warn', 'The first submission failed validation') : '',
      !panther ? badge(`${t.runs_succeeded}/${t.runs} runs`, t.runs_succeeded === t.runs ? '' : t.runs_succeeded === 0 ? 'bad' : 'warn', 'Runs, of ten, in which this task succeeded') : '',
      t.live ? badge('▶ live', 'live', 'A live replay is in the gallery') : '',
    ].join('');
    const sel = t.id === state.taskId;
    return `<button type="button" class="task-item${sel ? ' is-selected' : ''}" data-task-id="${esc(t.id)}" role="option" aria-selected="${sel}">
      <span class="task-item__num">${num}</span>
      <span class="task-item__body"><span class="task-item__prompt">${esc(t.prompt)}</span>
      <span class="task-item__tags">${extra}</span></span></button>`;
  }).join('') : '<div class="task-list-empty">No tasks match this filter.</div>';
}

function splitBadge(t) {
  return t.split === 'control'
    ? badge('Control', '', 'Tasks 01–10 of the suite')
    : badge('Test', 'live', 'Tasks 11–25 of the suite');
}

function successSpecHtml(spec) {
  if (spec == null) return '';
  if (Array.isArray(spec)) return `<ul>${spec.map((x) => `<li>${successSpecHtml(x)}</li>`).join('')}</ul>`;
  if (typeof spec !== 'object') return `<code>${esc(spec)}</code>`;
  const flat = (v) => v && typeof v === 'object' && !Array.isArray(v)
    && Object.values(v).every((x) => x === null || typeof x !== 'object');
  return Object.entries(spec).map(([k, v]) => {
    if (k === 'all_of' || k === 'any_of') return `<strong>${k === 'all_of' ? 'All of' : 'Any of'}:</strong>${successSpecHtml(v)}`;
    if (flat(v)) return `<code>${esc(k)}</code>: ${Object.entries(v).map(([a, b]) => `${esc(a)} = <code>${esc(b)}</code>`).join(', ')}`;
    if (v && typeof v === 'object') return `<code>${esc(k)}</code>:<div class="spec-nest">${successSpecHtml(v)}</div>`;
    return `<code>${esc(k)}</code>: <code>${esc(v)}</code>`;
  }).join('<br>');
}

function stateHtml(st) {
  if (!st) return '—';
  const objs = Object.entries(st.objects).map(([n, loc]) => `<li><code>${esc(n)}</code> at <code>${esc(loc)}</code></li>`).join('');
  const closed = ['fridge', 'pantry'].filter((c) => !st.open.includes(c));
  return `Robot at <code>${esc(st.robot)}</code>${st.held ? `, holding <code>${esc(st.held)}</code>` : ''}.
    ${closed.length ? `Closed: ${closed.map((c) => `<code>${c}</code>`).join(', ')}.` : 'Fridge and pantry open.'}<ul>${objs}</ul>`;
}

function worldChangeHtml(wc) {
  const fired = wc.fired.map((e) => {
    const what = e.change === 'close_location' ? `<code>${esc(e.location)}</code> shut`
      : e.change === 'move_object' ? `<code>${esc(e.object)}</code> moved from <code>${esc(e.from)}</code> to <code>${esc(e.to)}</code>`
      : `<code>${esc(e.change)}</code>`;
    return `<li>${what} at ${Number(e.run_s).toFixed(1)} s (tick ${esc(e.during_tick)}), just before <code>${esc(e.before_action)}</code></li>`;
  }).join('');
  const note = wc.fired.length ? `<strong>Fired in this run:</strong><ul>${fired}</ul>`
    : '<strong>Did not fire in this run:</strong> the tree never reached the point that triggers it.';
  return `${esc(wc.text)}<br>${note}`;
}

function obteaHtml(o, task) {
  const tries = o.attempts.map((a, i) => `<li>${a.feedback ? `<span class="obtea-feedback">Feedback sent: ${esc(a.feedback)}</span><br>` : ''}
    <span class="obtea-label">Answer ${i + 1}</span> <code>${esc(a.raw)}</code>
    ${a.error ? `<br><span class="obtea-error">Rejected: ${esc(a.error)}</span>` : ''}</li>`).join('');
  const goal = o.goal ? `<code>${esc(o.goal)}</code>${o.alternatives > 1 ? ` (${o.alternatives} alternatives)` : ''}` : 'none: no answer parsed as a goal';
  const plan = !o.goal ? 'not run'
    : o.planned ? `tree built in ${Number(o.plan_s).toFixed(2)} s, ${esc(o.planner_nodes)} planner nodes`
    : `no tree: ${esc(o.plan_error ?? task.failure_notes ?? 'planner did not finish')}`;
  return `<div class="spec-card"><div class="spec-card__title">Stage 1 · the LLM's goal statement</div><ol class="obtea-tries">${tries}</ol></div>
    <div class="spec-card"><div class="spec-card__title">Goal given to the planner</div>${goal}</div>
    <div class="spec-card"><div class="spec-card__title">Stage 2 · OBTEA planner</div>${plan}</div>`;
}

function actionLogHtml(task) {
  if (!task.actions?.length) return '';
  const rows = task.actions.map(([t, action, params, ok, message, node]) => `<tr class="${ok ? '' : 'is-fail'}">
    <td>${Number(t).toFixed(1)}</td><td><code>${esc(action)}</code></td><td>${esc(params)}</td>
    <td>${ok ? 'ok' : 'failed'}</td><td>${esc(message ?? '')}</td><td><code>${esc(node)}</code></td></tr>`).join('');
  const more = task.actions_total > task.actions.length
    ? `<p class="panel-meta">First ${task.actions.length} of ${task.actions_total} actions shown.</p>` : '';
  return `<details class="raw-block"><summary>Action log (${task.actions_total} actions)</summary>
    <div class="action-log"><table><thead><tr><th>t (s)</th><th>Action</th><th>Parameters</th><th>Result</th><th>Message</th><th>Node</th></tr></thead>
    <tbody>${rows}</tbody></table></div>${more}</details>`;
}

function card(label, value, tone = '') {
  return `<div class="result-card"><div class="result-card__label">${esc(label)}</div>
    <div class="result-card__value${tone ? ' tone-' + tone : ''}">${value}</div></div>`;
}

function renderTaskDetail(batch, detail) {
  const panther = batch.environment === 'panther';
  const task = detail.tasks.find((t) => t.id === state.taskId);
  const wrap = $('btTreeView');
  if (!task) {
    $('taskPrompt').textContent = 'Select a task from the list.';
    $('taskBadgeRow').innerHTML = '';
    wrap.className = 'bt-tree-empty';
    wrap.innerHTML = 'Select a task.';
    $('btRawView').textContent = '';
    $('taskSpecView').innerHTML = '';
    $('resultSummaryView').innerHTML = '';
    $('taskLive').innerHTML = '';
    $('taskExtra').innerHTML = '';
    $('taskIdMeta').textContent = '';
    return;
  }
  $('taskIdMeta').textContent = task.id;
  $('taskPrompt').textContent = task.prompt;
  $('taskBadgeRow').innerHTML = [
    panther ? badge(task.archetype ?? '') : splitBadge(task),
    !panther && task.objects === 'multi' ? badge('2 objects') : '',
    taskOutcome(task, panther),
  ].join('');
  $('taskExtra').innerHTML = '';
  $('taskLive').innerHTML = task.live
    ? `<p class="live-link">A live replay of this tree is in the gallery. <a href="#live" data-live-jump="${esc(task.live)}">Watch it with the tree ticking ▶</a></p>` : '';

  if (task.svg) {
    wrap.className = `bt-svg-wrap${state.zoom ? ' is-actual' : ''}`;
    wrap.innerHTML = task.svg;
  } else if (task.bt || task.xml) {
    wrap.className = 'bt-tree-empty';
    wrap.innerHTML = `This tree has ${task.nodes.toLocaleString()} nodes, too many to draw legibly. Its full specification is below.`;
  } else if (task.bt_file) {
    wrap.className = 'bt-tree-empty';
    wrap.innerHTML = `This tree has ${task.nodes.toLocaleString()} nodes (${(task.xml_bytes / 1e6).toFixed(1)} MB of XML), too many to show here.`;
  } else {
    wrap.className = 'bt-tree-empty';
    wrap.innerHTML = batch.method === 'obtea' ? 'No tree was produced for this task, so nothing was executed.'
      : 'No tree was executed: no submission for this task passed validation.';
  }
  $('btZoom').hidden = !task.svg;
  $('btZoom').textContent = state.zoom ? 'Fit to width' : 'Actual size';
  $('btFormatMeta').textContent = panther ? `BT.CPP XML · ${task.nodes ?? '—'} nodes`
    : task.nodes ? `py_trees XML · ${task.nodes.toLocaleString()} nodes${task.svg ? ' · ⟳ marks memory="false": restarted from its first child every tick' : ''}` : '';
  $('btRawView').textContent = task.xml || (task.bt_file ? '(too large to show here)' : '(none)');

  if (panther) {
    $('taskSpecView').innerHTML = `<div class="spec-card"><div class="spec-card__title">Category</div>${esc(task.archetype)}</div>
      <div class="spec-card"><div class="spec-card__title">Success</div>Judged by supervised observation of the robot. Per-category results are in the hardware table.</div>`;
    $('resultSummaryView').innerHTML = [
      card('Valid@1', task.valid_at_1 ? 'Yes' : 'No', task.valid_at_1 ? 'good' : 'bad'),
      card('Submissions', task.submissions),
      task.first_issues.length ? card('First submission', esc(task.first_issues.join('; '))) : '',
      task.earlier_sessions ? card('Note', 'This task was run again later the same day; the later session is shown.') : '',
      card('Tree file', `<code>${esc(task.bt_file ?? '—')}</code>`),
    ].join('');
    return;
  }

  $('taskSpecView').innerHTML = `
    <div class="spec-card"><div class="spec-card__title">Goal condition</div>${successSpecHtml(task.success_spec)}</div>
    ${task.world_change ? `<div class="spec-card"><div class="spec-card__title">World change during the run</div>${worldChangeHtml(task.world_change)}</div>` : ''}
    <div class="spec-card"><div class="spec-card__title">Start of this run</div>${stateHtml(task.start)}</div>
    <div class="spec-card"><div class="spec-card__title">Time budget</div>${esc(task.timeout_s)} s at realtime factor 5</div>`;
  $('taskExtra').innerHTML = (task.obtea ? `<div class="detail-section"><div class="detail-section__head"><h4>From instruction to goal</h4></div>
    <div class="spec-grid">${obteaHtml(task.obtea, task)}</div></div>` : '') + actionLogHtml(task);

  const exec = task.exec_status;
  $('resultSummaryView').innerHTML = [
    card('Valid@1', task.valid_at_1 == null ? 'n/a' : task.valid_at_1 ? 'Yes' : 'No', task.valid_at_1 === false ? 'bad' : task.valid_at_1 ? 'good' : ''),
    task.submissions != null ? card('Submissions', task.submissions) : '',
    task.first_issues.length ? card('First submission', esc(task.first_issues.join('; '))) : '',
    card('Execution', exec ? `<code>${esc(exec)}</code>` : 'not executed', exec === 'SUCCESS' ? 'good' : exec ? 'bad' : ''),
    card('Goal met', task.goal_satisfied == null ? '—' : task.goal_satisfied ? 'Yes' : 'No', task.goal_satisfied ? 'good' : task.goal_satisfied === false ? 'bad' : ''),
    card('Success', task.success ? 'Yes' : 'No', task.success ? 'good' : 'bad'),
    task.category ? card('Failure', `${esc(task.category)}<div class="result-card__note">${esc(task.cause_note)} <code>${esc(task.failure_cause)}</code></div>`, 'bad') : '',
    task.failed_node ? card('First failing node', `<code>${esc(task.failed_node)}</code>`) : '',
    task.tick_count != null ? card('Ticks · runtime', `${task.tick_count} · ${(task.runtime_ms / 1000).toFixed(1)} s`) : '',
    card('Success over 10 runs', `${task.runs_succeeded}/${task.runs}`),
    task.end ? card('End of this run', `<div class="result-card__note">${stateHtml(task.end)}</div>`) : '',
    card('Tree file', `<code>${esc(task.bt_file ?? '—')}</code>`),
  ].join('');
}

async function renderExplorer() {
  syncSelectors();
  const batch = currentBatch();
  if (!batch) return;
  renderSummary(batch);
  $('taskList').innerHTML = '<div class="task-list-empty">Loading…</div>';
  let detail;
  try {
    detail = await loadBatch(batch.name);
  } catch (err) {
    $('taskList').innerHTML = `<div class="task-list-empty">Could not load this cell (${esc(err.message)}).</div>`;
    return;
  }
  if (batch !== currentBatch()) return; // selection changed while loading
  renderTaskList(batch, detail);
  renderTaskDetail(batch, detail);
}

function onSelect(key) {
  return (e) => { state[key] = e.target.value; if (key !== 'filter') state.taskId = null; renderExplorer(); };
}
$('envSelect').addEventListener('change', onSelect('env'));
$('modelSelect').addEventListener('change', onSelect('model'));
$('methodSelect').addEventListener('change', onSelect('method'));
$('suiteSelect').addEventListener('change', onSelect('suite'));
$('taskFilter').addEventListener('change', onSelect('filter'));
$('taskSearch').addEventListener('input', (e) => {
  state.search = e.target.value;
  const batch = currentBatch();
  const detail = batch && state.cache[batch.name];
  if (!detail) return;
  renderTaskList(batch, detail);
  renderTaskDetail(batch, detail);
});
$('taskList').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-task-id]');
  if (!btn) return;
  state.taskId = btn.dataset.taskId;
  const batch = currentBatch();
  const detail = state.cache[batch.name];
  renderTaskList(batch, detail);
  renderTaskDetail(batch, detail);
});
$('btZoom').addEventListener('click', () => {
  state.zoom = !state.zoom;
  $('btTreeView').classList.toggle('is-actual', state.zoom);
  $('btZoom').textContent = state.zoom ? 'Fit to width' : 'Actual size';
});

function openInExplorer(cell, taskId) {
  const b = state.catalog.batches.find((x) => x.name === cell);
  if (!b) return;
  Object.assign(state, { env: b.environment, model: b.model, method: b.method, suite: b.suite, taskId, filter: 'all' });
  renderExplorer();
  goTo('#explorer', true);
}

document.addEventListener('click', (e) => {
  const open = e.target.closest('[data-open]');
  if (open) {
    e.preventDefault();
    const [cell, taskId] = open.dataset.open.split('|');
    openInExplorer(cell, taskId);
    return;
  }
  const jump = e.target.closest('[data-live-jump]');
  if (jump) {
    e.preventDefault();
    const el = document.querySelector(`.live-player[data-live="${CSS.escape(jump.dataset.liveJump)}"]`);
    if (!el) return;
    goTo('#live', true);
    el.closest('details').open = true;
    el.closest('.live-card').scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.player.toggle();
  }
});

// ─── Robot demo tree ──────────────────────────────────────────────────────────

async function renderVideoBt() {
  try {
    const detail = await loadBatch('panther_gemma_mcore');
    const task = detail.tasks.find((t) => t.num === 13);
    $('videoBtPrompt').textContent = `“${task.prompt}”`;
    const box = $('videoBtTree');
    box.innerHTML = task.svg ?? '<div class="bt-tree-empty">Tree not found.</div>';
    $('videoBtMeta').textContent = `BT.CPP XML · ${task.nodes} nodes · ${task.bt_file.split('/').pop()}`;
    const svg = box.querySelector('svg');
    if (!svg) return;
    // Fit the tree unless its text would become illegible; otherwise scroll it.
    const button = $('videoBtFit');
    const setFit = (fit) => {
      box.classList.toggle('is-fit', fit);
      box.classList.toggle('is-actual', !fit);
      button.textContent = fit ? 'Actual size' : 'Fit whole tree';
      box.dataset.fit = fit ? '1' : '';
    };
    let chosen = false;
    const auto = () => { if (!chosen && box.clientWidth) setFit(svg.viewBox.baseVal.width <= box.clientWidth * 1.35); };
    button.hidden = false;
    button.addEventListener('click', () => { chosen = true; setFit(!box.dataset.fit); });
    auto();
    window.addEventListener('resize', auto);
  } catch {
    $('videoBtTree').innerHTML = '<div class="bt-tree-empty">Tree not found.</div>';
  }
}

// ─── Baseline action model ────────────────────────────────────────────────────

function renderBaselineModel() {
  const bm = state.catalog.baseline_model;
  const list = (xs) => xs.map((x) => `<code>${esc(x)}</code>`).join(' ');
  const fact = (title, body) => `<div class="spec-card"><div class="spec-card__title">${esc(title)}</div>${body}</div>`;
  $('bmFacts').innerHTML = [
    fact('Places (navigation targets)', `Rooms: ${list(bm.entities.rooms)}<br>Locations: ${list(bm.entities.locations)}`),
    fact('Objects and containers', `Objects: ${list(bm.entities.objects)}<br>Containers: ${list(bm.entities.containers)}`),
    fact('Goal predicates', `${bm.predicates.filter((p) => p.goal).map((p) => `<code>${esc(p.signature)}</code>`).join(' ')}
      <br>What a task can ask to be true at the end.`),
    fact('Planner-only predicates', `${bm.predicates.filter((p) => !p.goal).map((p) => `<code>${esc(p.signature)}</code>`).join(' ')}
      <br>Used to search. The LLM cannot name them in a goal.`),
    fact('Size', `${bm.size.schemas} schemas, ${bm.size.predicates} predicates, ${bm.size.grounded_actions} grounded actions, ${bm.size.distinct_literals} distinct facts`),
  ].join('');
  const cell = (xs) => xs.length ? xs.map((x) => `<code>${esc(x)}</code>`).join('<br>') : '—';
  $('bmSchemas').innerHTML = `<thead><tr><th>Action</th><th>Skill</th><th>Preconditions</th><th>Adds</th><th>Deletes</th></tr></thead>
    <tbody>${bm.schemas.map((a) => `<tr><td><code>${esc(a.name)}</code></td><td>${esc(a.skill)}</td>
      <td>${cell(a.pre)}</td><td>${cell(a.add)}</td><td>${cell(a.del)}</td></tr>`).join('')}</tbody>`;
  $('bmAttempts').textContent = bm.max_attempts;
  $('bmBudget').textContent = bm.plan_budget_s;
  $('bmGroundedSummary').textContent = `All ${bm.grounded.length} grounded actions`;
  $('bmGrounded').textContent = bm.grounded.map((a) =>
    `${a.name}\n  pre: ${a.pre.join(', ') || '-'}\n  add: ${a.add.join(', ')}\n  del: ${a.del.join(', ')}`).join('\n\n');
}

// ─── Tabs ─────────────────────────────────────────────────────────────────────
// One page; only the sections of the current tab are shown. The address names a
// tab or a section (#results, #contract), so links and the Back button work.

const TABS = {
  overview: ['abstract', 'method', 'headline'],
  walkthrough: ['walkthrough'],
  setup: ['setup', 'contract', 'baseline'],
  results: ['results', 'ooc'],
  demos: ['video', 'live'],
  explorer: ['explorer'],
  code: ['code', 'bibtex'],
};

function tabOf(id) {
  if (TABS[id]) return id;
  return Object.keys(TABS).find((t) => TABS[t].includes(id)) ?? 'overview';
}

function showTab(tab) {
  Object.entries(TABS).forEach(([t, ids]) => ids.forEach((id) => { if ($(id)) $(id).hidden = t !== tab; }));
  document.querySelector('.split').hidden = tab !== 'overview';
  $('top').hidden = tab !== 'overview';
  document.querySelectorAll('[data-tab-link]').forEach((a) => {
    const on = a.dataset.tabLink === tab;
    a.classList.toggle('is-current', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  // On a narrow screen the tab bar scrolls: keep the current tab in view.
  const box = document.querySelector('.topbar__links');
  const cur = box.querySelector('.is-current');
  if (cur) box.scrollLeft = cur.offsetLeft - (box.clientWidth - cur.offsetWidth) / 2;
  // A video keeps playing when its section is hidden, so stop those of the other tabs.
  document.querySelectorAll('section[hidden] video').forEach((v) => v.pause());
  // Trees are sized to their box, which has no width while its tab is hidden.
  window.dispatchEvent(new Event('resize'));
}

// Show what the address names: its tab, then the section itself, opened if folded.
function route(y) {
  const id = location.hash.slice(1);
  const tab = tabOf(id);
  showTab(tab);
  const el = id ? $(id) : null;
  const fold = el?.querySelector('details.fold');
  if (fold) fold.open = true;
  $('backLink').hidden = !history.state?.jumped;
  if (y != null) window.scrollTo({ top: y, behavior: 'instant' });
  else if (el && TABS[tab][0] !== id) el.scrollIntoView({ behavior: 'instant' });
  else window.scrollTo({ top: 0, behavior: 'instant' });
}

// jumped: followed a link inside the text, so offer the way back.
function goTo(hash, jumped, show = true) {
  history.replaceState({ ...history.state, y: window.scrollY }, '');
  history.pushState({ jumped }, '', hash);
  if (show) route(); else { showTab(tabOf(hash.slice(1))); $('backLink').hidden = !jumped; }
}

history.scrollRestoration = 'manual';
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || a.getAttribute('href').length < 2) return;
  if (a.dataset.open || a.dataset.liveJump) return;
  e.preventDefault();
  goTo(a.getAttribute('href'), !a.closest('#topbar'));
});
window.addEventListener('popstate', () => route(history.state?.y));
$('backLink').addEventListener('click', () => history.back());
route();


// ─── Clickable terms ──────────────────────────────────────────────────────────
// The first mention of each term in a section opens a short definition with a
// link to where it is explained.

const TERMS = [
  { re: /\brootstocks?\b/i, href: '#contract', open: 'Rootstock Templates',
    text: 'Reusable behavior-tree templates that the robot serves with its contract. The agent fills their slots.' },
  { re: /\bcontracts?\b(?!-)/i, href: '#contract',
    text: 'What the robot exposes to the agent over MCP: its skill library, the permitted BT operators, rootstock templates and the world vocabulary.' },
  { re: /\bLLM-OBTEA\b/, href: '#baseline',
    text: 'The hybrid symbolic–LLM baseline. An LLM turns the instruction into a logic goal, and a planner builds the tree from an action model.' },
  { re: /\bcontrol tasks?\b/i, href: '#setup',
    text: 'Tasks 1–10 of each suite: the baseline’s goal language and action model can express them.' },
  { re: /\btest tasks?\b/i, href: '#setup',
    text: 'Tasks 11–25 of each suite: outside what the baseline can express.' },
];

function markTerms() {
  const pop = $('termPop');
  document.querySelectorAll('main section[id]').forEach((sec) => {
    if (sec.id === 'explorer' || sec.id === 'bibtex') return;
    TERMS.forEach((term, k) => {
      // A definition is not offered in the section that defines the term.
      if (term.href === `#${sec.id}`) return;
      const walker = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => (term.re.test(n.data) && n.parentElement.closest('p, li, dd, figcaption')
          && !n.parentElement.closest('a, button, code, pre, summary, svg, h1, h2, h3, h4')
          ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
      });
      const node = walker.nextNode();
      if (!node) return;
      const m = node.data.match(term.re);
      const rest = node.splitText(m.index);
      rest.splitText(m[0].length);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'term';
      b.dataset.term = k;
      b.textContent = m[0];
      rest.replaceWith(b);
    });
  });
  document.addEventListener('click', (e) => {
    if (e.target.closest('#termPop')) {
      const more = e.target.closest('[data-term-open]');
      pop.hidden = true;
      if (more?.dataset.termOpen) {
        document.querySelectorAll('#contract-sim details').forEach((d) => {
          if (d.querySelector('summary').textContent.includes(more.dataset.termOpen)) d.open = true;
        });
      }
      return;
    }
    const b = e.target.closest('.term');
    if (!b) { pop.hidden = true; return; }
    const term = TERMS[b.dataset.term];
    pop.innerHTML = `<p>${esc(term.text)}</p><a href="${term.href}" data-term-open="${esc(term.open ?? '')}">See more →</a>`;
    pop.hidden = false;
    const r = b.getBoundingClientRect();
    pop.style.left = `${Math.max(8, Math.min(r.left, document.documentElement.clientWidth - pop.offsetWidth - 8))}px`;
    pop.style.top = `${r.bottom + window.scrollY + 6}px`;
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') pop.hidden = true; });
}

// ─── Boot ─────────────────────────────────────────────────────────────────────

(async function boot() {
  try {
    const res = await fetch(CATALOG_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.catalog = await res.json();
  } catch (err) {
    document.querySelectorAll('.muted-note').forEach((n) => { n.textContent = `Could not load the data (${err.message}).`; });
    return;
  }
  renderLiveGallery();
  renderTables();
  renderContract();
  renderBaselineModel();
  const ex = state.catalog.explorer;
  $('explorerLede').innerHTML = `Every tree from run ${ex.run} of every simulation cell (${ex.sim_trees} trees over 24 cells of 25 tasks),
    with its task specification, the start state, each action the robot took and the evaluation. Each task also shows how many
    of its ${ex.runs} runs succeeded. The ${ex.hw_trees} hardware trees (one run per task) are under Environment → Panther.`;
  $('taskFilter').querySelector('[value="fail"]').textContent = `Failed in run ${ex.run}`;
  $('taskFilter').querySelector('[value="success"]').textContent = `Succeeded in run ${ex.run}`;
  renderExplorer();
  renderVideoBt();
  markTerms();
  fetch('data/code.json').then((r) => (r.ok ? r.json() : null)).then((d) => {
    if (!d) return;
    document.querySelectorAll('[data-code="mb"]').forEach((el) => { el.textContent = `, ${d.mb} MB`; });
    document.querySelectorAll('[data-code="full"]').forEach((el) => {
      el.textContent = ` (${d.mb} MB, ${d.files} files)`;
    });
  });
  fetch('data/download.json').then((r) => (r.ok ? r.json() : null)).then((d) => {
    if (!d) return;
    document.querySelectorAll('[data-download="mb"]').forEach((el) => { el.textContent = `, ${d.mb} MB`; });
    document.querySelectorAll('[data-download="full"]').forEach((el) => {
      el.textContent = ` (${d.mb} MB, ${d.files.toLocaleString('en-US')} files; ${d.unpacked_gb} GB unpacked)`;
    });
  });
})();
