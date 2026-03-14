/* ── DATA ── */
const CAT_COLORS = {
  Personal: '#00e5c0',
  Work:     '#ff6b8a',
  Study:    '#ffb347',
  Health:   '#a78bfa',
  Other:    '#60a5fa',
};
 
let tasks = JSON.parse(localStorage.getItem('sc_tasks') || '[]');
let filter = 'all';
let searchQ = '';
let collapsed = {};
 
const save = () => localStorage.setItem('sc_tasks', JSON.stringify(tasks));
const uid  = () => Date.now().toString(36) + Math.random().toString(36).slice(2,6);
 
/* ── TOAST ── */
let toastTimer;
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}
 
/* ── STATS ── */
function updateStats() {
  document.getElementById('stat-total').textContent   = tasks.length;
  document.getElementById('stat-done').textContent    = tasks.filter(t => t.done).length;
  document.getElementById('stat-pending').textContent = tasks.filter(t => !t.done).length;
}
 
/* ── DATE HELPERS ── */
function fmtDt(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleString('en-IN', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' });
}
function dtClass(iso, done) {
  if (!iso || done) return '';
  const diff = new Date(iso) - new Date();
  if (diff < 0) return 'task-overdue';
  if (diff < 1000*60*60*24) return 'task-soon';
  return '';
}
 
/* ── VISIBLE TASKS ── */
function visibleTasks() {
  return tasks.filter(t => {
    if (searchQ && !t.text.toLowerCase().includes(searchQ)) return false;
    if (filter === 'pending') return !t.done;
    if (filter === 'done')    return t.done;
    if (filter === 'overdue') return !t.done && t.dt && new Date(t.dt) < new Date();
    return true;
  });
}
 
/* ── RENDER ── */
function render() {
  updateStats();
  const container = document.getElementById('lists-container');
  container.innerHTML = '';
 
  const visible = visibleTasks();
 
  if (visible.length === 0) {
    document.getElementById('empty-state').classList.add('show');
    return;
  }
  document.getElementById('empty-state').classList.remove('show');
 
  // group by category
  const groups = {};
  visible.forEach(t => {
    if (!groups[t.cat]) groups[t.cat] = [];
    groups[t.cat].push(t);
  });
 
  Object.entries(groups).forEach(([cat, items], gi) => {
    const section = document.createElement('div');
    section.className = 'category-section';
    section.style.animationDelay = `${gi * .07}s`;
 
    const isCollapsed = collapsed[cat];
    const color = CAT_COLORS[cat] || '#60a5fa';
 
    section.innerHTML = `
      <div class="cat-header" data-cat="${cat}">
        <div class="cat-dot" style="background:${color}"></div>
        <div class="cat-name">${cat}</div>
        <div class="cat-count">${items.length}</div>
        <div class="cat-toggle ${isCollapsed ? 'collapsed' : ''}">▾</div>
      </div>
      <div class="task-list" id="list-${cat}" style="${isCollapsed ? 'display:none' : ''}"></div>
    `;
    container.appendChild(section);
 
    const list = section.querySelector(`#list-${cat}`);
    items.forEach(t => list.appendChild(buildTaskEl(t)));
 
    section.querySelector('.cat-header').addEventListener('click', () => {
      collapsed[cat] = !collapsed[cat];
      render();
    });
  });
}
 
/* ── BUILD TASK EL ── */
function buildTaskEl(t) {
  const el = document.createElement('div');
  el.className = 'task-item' + (t.done ? ' done' : '');
  el.dataset.id = t.id;
  const color = CAT_COLORS[t.cat] || '#60a5fa';
  el.style.setProperty('--accent', color);
  el.querySelector?.(':before'); // for before pseudo
 
  const dcls  = dtClass(t.dt, t.done);
  const dtStr = t.dt ? `<span class="task-dt ${dcls}">🕐 ${fmtDt(t.dt)}</span>` : '';
 
  el.innerHTML = `
    <button class="check-btn" title="Toggle complete">✓</button>
    <div class="task-body">
      <div class="task-text">${escHtml(t.text)}</div>
      <div class="task-meta">${dtStr}</div>
    </div>
    <div class="task-actions">
      <button class="icon-btn edit-btn" title="Edit">✏️</button>
      <button class="icon-btn del del-btn" title="Delete">🗑</button>
    </div>
  `;
 
  // accent bar
  const bar = document.createElement('style');
  bar.textContent = `[data-id="${t.id}"]::before { background: ${color}; }`;
  document.head.appendChild(bar);
 
  el.querySelector('.check-btn').addEventListener('click', () => toggleDone(t.id, el.querySelector('.check-btn')));
  el.querySelector('.edit-btn').addEventListener('click', () => enterEdit(t, el));
  el.querySelector('.del-btn').addEventListener('click', () => deleteTask(t.id, el));
 
  return el;
}
 
/* ── ACTIONS ── */
function addTask() {
  const text = document.getElementById('task-input').value.trim();
  if (!text) { shake(document.getElementById('task-input')); return; }
  const dt  = document.getElementById('task-dt').value;
  const cat = document.getElementById('task-cat').value;
  tasks.unshift({ id: uid(), text, dt, cat, done: false, created: Date.now() });
  save(); render();
  document.getElementById('task-input').value = '';
  document.getElementById('task-dt').value = '';
  toast('Task added ✓');
}
 
function toggleDone(id, btn) {
  const t = tasks.find(x => x.id === id);
  if (!t) return;
  t.done = !t.done;
  save(); render();
  btn?.classList.add('pop');
  toast(t.done ? 'Marked complete 🎉' : 'Marked pending');
}
 
function deleteTask(id, el) {
  el.style.opacity = '0';
  el.style.transform = 'translateX(30px)';
  setTimeout(() => {
    tasks = tasks.filter(t => t.id !== id);
    save(); render();
    toast('Task deleted');
  }, 250);
}
 
function enterEdit(t, el) {
  const body = el.querySelector('.task-body');
  const acts = el.querySelector('.task-actions');
  body.innerHTML = `
    <input class="task-edit-input" value="${escHtml(t.text)}" maxlength="120"/>
    <input class="task-edit-dt" type="datetime-local" value="${t.dt || ''}"/>
  `;
  acts.innerHTML = `
    <button class="icon-btn save save-btn" title="Save">💾</button>
    <button class="icon-btn del cancel-btn" title="Cancel">✕</button>
  `;
  body.querySelector('.task-edit-input').focus();
  acts.querySelector('.save-btn').addEventListener('click',   () => saveEdit(t, body, acts, el));
  acts.querySelector('.cancel-btn').addEventListener('click', () => render());
  body.querySelector('.task-edit-input').addEventListener('keydown', e => {
    if (e.key === 'Enter') saveEdit(t, body, acts, el);
    if (e.key === 'Escape') render();
  });
}
 
function saveEdit(t, body, acts, el) {
  const newText = body.querySelector('.task-edit-input').value.trim();
  const newDt   = body.querySelector('.task-edit-dt').value;
  if (!newText) { shake(body.querySelector('.task-edit-input')); return; }
  t.text = newText;
  t.dt   = newDt;
  save(); render();
  toast('Task updated ✓');
}
 
/* ── HELPERS ── */
function escHtml(s) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function shake(el) {
  el.style.animation = 'none';
  el.getBoundingClientRect();
  el.style.animation = 'shake .3s ease';
  el.addEventListener('animationend', () => el.style.animation = '', { once: true });
}
 
/* ── EVENTS ── */
document.getElementById('add-btn').addEventListener('click', addTask);
document.getElementById('task-input').addEventListener('keydown', e => { if (e.key === 'Enter') addTask(); });
 
document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    filter = btn.dataset.filter;
    render();
  });
});
 
document.getElementById('search-box').addEventListener('input', e => {
  searchQ = e.target.value.trim().toLowerCase();
  render();
});
 
/* ── SHAKE KEYFRAME ── */
const ks = document.createElement('style');
ks.textContent = `@keyframes shake{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-6px)}40%,80%{transform:translateX(6px)}}`;
document.head.appendChild(ks);
 
/* ── INIT ── */
render();