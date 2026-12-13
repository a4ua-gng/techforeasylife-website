// Game-style guided tutorial: the screen blurs, the one control that matters glows,
// an animated pointer shows where to tap, and a guide explains each mission.
// Missions wait for the real action (a click or a completed task) before moving on.
import { prefs, savePrefs, me, role, ROLES } from './store.js';
import { nav } from './registry.js';
import { icon, esc, toast } from './ui.js';
import { SFX, storyActive } from './story.js';

const GUIDE = 'Tara';
const S = (o) => o; // readability: each step is a plain object
const common = {
  search: S({ target: '[data-tour="search"]', title: 'Find anything in a second', text: 'Search any student, teacher, class, room or record from here. Shortcut: press Ctrl + K, or the / key.', xp: 25 }),
  mail: S({ target: '[data-tour="email-mode"]', title: 'Real email or demo? Always visible.', text: 'This badge tells you exactly how email works right now. DEMO means messages are simulated and nothing leaves the building. LIVE means the school server is sending real email through Resend from a verified domain.', xp: 25 }),
  bell: S({ target: '[data-tour="bell"]', title: 'Your notifications', text: 'Room changes, covers, approvals and messages arrive here the moment they happen, even if you are not on that screen.', xp: 25 }),
  role: S({ target: '[data-tour="role-switch"]', title: 'See it through other eyes', text: 'This is a demo, so you can switch roles at any time: principal, teacher, office, student leader and more. Each one gets a different dashboard and different permissions.', xp: 25 }),
  email: S({ route: '#/settings/notifications', target: '[data-tour="set-email"]', title: 'Get your morning briefing by email', text: 'Add your address here and School OS emails you a personal briefing every school morning: your periods, room changes, covers and deadlines. You can do this later.', xp: 25 }),
};
const welcome = (r) => S({ title: `Welcome, ${me()?.salutation ? me().salutation + ' ' + me().name.split(' ').slice(-1)[0] : me()?.name?.split(' ')[0]}!`, text: `I am ${GUIDE}, your School OS guide. You are the ${ROLES[r].label} today. I will light up exactly where to tap. Each mission takes a few seconds. Ready?`, next: 'Let’s go', xp: 0, route: '#/dashboard' });

const MISSIONS = {
  principal: () => [
    welcome('principal'),
    S({ route: '#/dashboard', target: '[data-tour="dash-approvals"]', title: 'Decisions waiting for you', text: 'Leave, events, purchases and bookings that need your approval collect here. Nobody can approve their own request, and every decision is logged.', xp: 25 }),
    S({ route: '#/dashboard', target: '[data-tour="dash-approvals"] .btn-success', title: 'Mission: approve a request', text: 'Tap the glowing Approve button. The requester is notified immediately (and by email if they opted in).', click: true, then: 'decision', optional: true, xp: 100 }),
    S({ free: true, title: 'Confirm your decision', text: 'Add a comment if you like, then press Approve in the window.', wait: 'decision', xp: 0, skipIfDone: 'decision' }),
    S({ route: '#/dashboard', target: '[data-tour="dash-report"] .btn-primary', title: 'Mission: your daily report', text: 'One page with attendance, staff presence, cover, approvals, safety, syllabus pace and the week ahead. Tap to download the PDF.', click: true, wait: 'report-daily', xp: 100 }),
    common.mail, common.search, common.role,
  ],
  vice_principal: () => [
    welcome('vice_principal'),
    S({ route: '#/dashboard', target: '[data-tour="dash-gaps"]', title: 'Cover gaps at a glance', text: 'Every period whose teacher is on leave or absent shows here, with who is free and best suited to cover.', xp: 25 }),
    S({ route: '#/substitutions', target: '[data-tour="sb-auto"]', title: 'Mission: cover every period', text: 'Tap Auto-allocate. School OS picks free teachers who know the subject or the class, and spreads covers fairly across the week.', click: true, wait: 'sb-auto', optional: true, xp: 100 }),
    S({ route: '#/dashboard', target: '[data-tour="dash-approvals"]', title: 'Leave and bookings to decide', text: 'Your approvals appear here. Leave you approve flows straight into Substitutions.', xp: 25 }),
    common.bell, common.search, common.role,
  ],
  coordinator: () => [
    welcome('coordinator'),
    S({ route: '#/dashboard', target: '[data-tour="dash-approvals"]', title: 'Lesson plans to review', text: 'Plans submitted by teachers wait here. Approve, or return them with a comment.', xp: 25 }),
    S({ route: '#/dashboard', target: '[data-tour="dash-approvals"] .btn-success', title: 'Mission: approve a plan', text: 'Tap Approve on the first request.', click: true, optional: true, xp: 100 }),
    S({ free: true, title: 'Confirm', text: 'Press Approve in the window to record your decision.', wait: 'decision', xp: 0, skipIfDone: 'decision' }),
    S({ route: '#/syllabus', target: '.view', title: 'Syllabus pace, class by class', text: 'Completion for every class and subject, compared with where the session should be today. Classes falling behind are flagged.', xp: 25, soft: true }),
    common.search, common.role,
  ],
  teacher: () => [
    welcome('teacher'),
    S({ route: '#/dashboard', target: '[data-tour="checkin-btn"]', title: 'Mission 1: check in', text: 'One tap records your arrival time. The office and leadership see it instantly; no register to sign.', click: true, wait: 'checkin', optional: true, xp: 100 }),
    S({ route: '#/dashboard', target: '[data-tour="timeline"]', title: 'Your day, in order', text: 'Every period with its class and room. Room changes are highlighted, and covers you are asked to take appear here automatically.', xp: 25 }),
    S({ route: '#/dashboard', target: '[data-tour="tile-attendance"]', title: 'Mission 2: take attendance', text: 'You are class teacher of 8A. Tap Take attendance.', click: true, optional: true, xp: 50 }),
    S({ target: '[data-tour="att-roster"]', title: 'Everyone starts as Present', text: 'Tap A for absent or L for late next to a student. Mark one student absent now if you like.', xp: 25, soft: true }),
    S({ target: '[data-tour="att-save"]', title: 'Save the register', text: 'Tap Save. Parents of absent students can be messaged in one more tap.', click: true, wait: 'att-save', xp: 100 }),
    S({ route: '#/exbooks', target: '[data-tour="xb-new"]', title: 'Exercise books without disputes', text: 'Start a collection round, tick students as you receive notebooks, and record every hand-over. If a notebook goes missing, the record shows exactly who had it last.', xp: 25 }),
    common.bell, common.email,
  ],
  admin_staff: () => [
    welcome('admin_staff'),
    S({ route: '#/email', target: '[data-tour="email-recipients"]', title: 'Email workspace', text: 'Pick staff groups, departments, or parents of a whole class. Templates and merge fields personalise every message.', xp: 25 }),
    S({ route: '#/email', target: '[data-tour="email-send"]', title: 'Send, schedule, track', text: 'Before anything is sent, School OS shows whether it is LIVE or DEMO. Afterwards the Outbox tracks delivered, bounced and failed messages.', xp: 25 }),
    common.mail, common.bell, common.search, common.role,
  ],
  student_leader: () => [
    welcome('student_leader'),
    S({ route: '#/dashboard', target: '.view .card', title: 'Your class today', text: 'Your class timetable with live room changes and substitute teachers, so you can guide classmates to the right room.', xp: 25, soft: true }),
    S({ route: '#/exbooks', target: '.view', title: 'Notebook hand-offs', text: 'As class monitor you can record hand-overs of notebook bundles with a count. That record protects you and your classmates.', xp: 25, soft: true }),
    common.bell, common.role,
  ],
};

// ------------------------------------------------------------------ engine
let T = null;
export const tourActive = () => !!T;
const guideSVG = `<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="40" fill="#ECE6F8"/><path d="M14,80 Q16,56 40,54 Q64,56 66,80 Z" fill="#6F5AB8"/><circle cx="40" cy="34" r="17" fill="#E0AC86"/><path d="M22,34 Q20,12 40,12 Q60,12 58,34 Q56,22 40,21 Q26,22 22,34 Z" fill="#2E2230"/><path d="M57,30 Q66,44 58,56 Q56,42 54,34 Z" fill="#2E2230"/><circle cx="34" cy="35" r="2.3" fill="#2A2540"/><circle cx="46" cy="35" r="2.3" fill="#2A2540"/><path d="M34,42 Q40,47 46,42" stroke="#7A3A3A" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="62" cy="18" r="7" fill="#F2D27A"/><path d="M62,13 l1.6,3.4 3.6.4-2.7,2.4.8,3.6-3.3-1.9-3.3,1.9.8-3.6-2.7-2.4 3.6-.4z" fill="#fff"/></svg>`;
const pointerSVG = `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M22,6 Q27,4 29,9 L33,28 Q36,24 40,26 Q43,23 47,26 Q51,24 53,29 L56,44 Q58,56 46,60 L32,61 Q24,61 20,54 L10,38 Q8,33 13,32 Q17,31 20,36 L23,40 L17,11 Q17,7 22,6 Z" fill="#fff" stroke="#2A2540" stroke-width="3" stroke-linejoin="round"/></svg>`;
const sound = (n) => { if (prefs.audio) try { SFX[n]?.(); } catch { /* audio unavailable */ } };

function el() {
  const root = document.createElement('div');
  root.className = 'tour';
  root.innerHTML = `<div class="tour-shade s-t"></div><div class="tour-shade s-b"></div><div class="tour-shade s-l"></div><div class="tour-shade s-r"></div>
    <div class="tour-ring" aria-hidden="true"></div><div class="tour-pointer" aria-hidden="true">${pointerSVG}</div>
    <section class="tour-box" role="dialog" aria-live="polite" aria-label="Guided tutorial">
      <div class="tb-top"><span class="tb-mission"></span><div class="tb-xp" aria-hidden="true"><i></i></div></div>
      <div class="tb-body"><div class="tb-av">${guideSVG}</div><div class="tb-txt"><h3 class="tb-title"></h3><p class="tb-text"></p><p class="tb-hint"></p></div></div>
      <div class="tb-actions"><button type="button" class="tb-link" data-t="skip">Skip tutorial</button><button type="button" class="tb-ic" data-t="mute" aria-label="Sound">${icon(prefs.audio ? 'volume' : 'mute', 16)}</button><span class="grow"></span><button type="button" class="tb-ghost" data-t="back">Back</button><button type="button" class="tb-next" data-t="next">Next</button></div>
    </section>`;
  return root;
}
function visible(x) { if (!x) return false; const r = x.getBoundingClientRect(); return r.width > 2 && r.height > 2 && r.bottom > 0 && r.right > 0 && r.left < innerWidth && getComputedStyle(x).visibility !== 'hidden'; }
function findTarget(step) { if (!step.target) return null; const list = [...document.querySelectorAll(step.target)]; return list.find(visible) || null; }

function layout() {
  if (!T?.step || T.completed) return;
  const { root, step } = T;
  const free = !!step.free || T.freed;
  const target = free ? null : findTarget(step);
  T.targetEl = target;
  const [st, sb, sl, sr] = ['.s-t', '.s-b', '.s-l', '.s-r'].map((s) => root.querySelector(s));
  const ring = root.querySelector('.tour-ring'), ptr = root.querySelector('.tour-pointer'), box = root.querySelector('.tour-box');
  root.classList.toggle('free', free);
  root.classList.toggle('no-target', !target);
  const W = innerWidth, H = innerHeight, margin = 12, gap = 14;
  box.style.maxHeight = `${H - margin * 2}px`;
  if (!target) {
    Object.assign(st.style, { top: '0', left: '0', right: '0', bottom: free ? 'auto' : '0', width: 'auto', height: free ? '0' : 'auto' });
    [sb, sl, sr].forEach((s) => Object.assign(s.style, { width: '0', height: '0', right: 'auto', bottom: 'auto' }));
    ring.style.opacity = '0'; ptr.style.opacity = '0';
    box.style.left = free ? '' : `${Math.max(12, (W - box.offsetWidth) / 2)}px`;
    box.style.top = free ? '' : `${Math.max(12, (H - box.offsetHeight) / 2)}px`;
    return;
  }
  const r = target.getBoundingClientRect(), p = 8;
  const x0 = Math.max(0, r.left - p), y0 = Math.max(0, r.top - p), x1 = Math.min(W, r.right + p), y1 = Math.min(H, r.bottom + p);
  // Shades reach the viewport edges with right/bottom: 0, so they never leave an unblurred strip.
  Object.assign(st.style, { top: '0', left: '0', right: '0', bottom: 'auto', width: 'auto', height: y0 + 'px' });
  Object.assign(sb.style, { top: y1 + 'px', left: '0', right: '0', bottom: '0', width: 'auto', height: 'auto' });
  Object.assign(sl.style, { top: y0 + 'px', left: '0', right: 'auto', bottom: 'auto', width: x0 + 'px', height: (y1 - y0) + 'px' });
  Object.assign(sr.style, { top: y0 + 'px', left: x1 + 'px', right: '0', bottom: 'auto', width: 'auto', height: (y1 - y0) + 'px' });
  Object.assign(ring.style, { opacity: '1', left: x0 + 'px', top: y0 + 'px', width: (x1 - x0) + 'px', height: (y1 - y0) + 'px' });
  ring.classList.toggle('soft', !!step.soft);
  const bw = box.offsetWidth, bh = box.offsetHeight;
  const clamp = (value, max) => Math.max(margin, Math.min(max, value));
  const centeredX = clamp((x0 + x1 - bw) / 2, W - bw - margin);
  const centeredY = clamp((y0 + y1 - bh) / 2, H - bh - margin);
  const belowSpace = H - y1 - gap - margin;
  const aboveSpace = y0 - gap - margin;
  let bx = centeredX;
  let by = y1 + gap;
  if (belowSpace >= bh) {
    by = y1 + gap;
  } else if (aboveSpace >= bh) {
    by = y0 - gap - bh;
  } else if (x1 + gap + bw + margin <= W) {
    bx = x1 + gap;
    by = centeredY;
  } else if (x0 - gap - bw >= margin) {
    bx = x0 - gap - bw;
    by = centeredY;
  } else {
    const dockBelow = belowSpace >= aboveSpace;
    const available = Math.max(96, belowSpace, aboveSpace);
    box.style.maxHeight = `${Math.min(H - margin * 2, available)}px`;
    by = dockBelow ? H - margin - box.offsetHeight : margin;
  }
  box.style.left = `${bx}px`;
  box.style.top = `${by}px`;
  // The highlight carries the interaction on compact screens.
  const pointerAbove = by >= y1 && y0 > 52;
  ptr.style.opacity = step.click && pointerAbove ? '1' : '0';
  ptr.style.left = `${Math.max(0, Math.min(W - 46, (x0 + x1) / 2 - 23))}px`;
  ptr.style.top = `${y0 - 48}px`;
  ptr.classList.add('up');
}

function updateTop() {
  const real = T.steps.filter((s) => !s.free);
  const pos = T.steps.slice(0, T.i + 1).filter((s) => !s.free).length;
  T.root.querySelector('.tb-xp i').style.width = `${(pos / (real.length || 1)) * 100}%`;
  T.root.querySelector('.tb-mission').textContent = `Step ${Math.max(1, pos)} of ${real.length}`;
}

async function go(i, dir = 1) {
  if (!T) return;
  if (i >= T.steps.length) return complete();
  if (i < 0) i = 0;
  const tour = T;
  const revision = tour.revision = (tour.revision || 0) + 1;
  const current = () => T === tour && tour.revision === revision;
  tour.advancing = false;
  tour.voAudio?.pause();
  T.i = i; T.step = T.steps[i]; T.freed = false;
  const step = T.step;
  if (step.skipIfDone && T.done.has(step.skipIfDone)) return go(i + dir, dir);
  if (step.route && location.hash !== step.route && !location.hash.startsWith(`${step.route}/`)) { nav.go(step.route); await new Promise((r) => setTimeout(r, 380)); }
  if (!current()) return;
  let target = findTarget(step);
  if (step.target && !target && !step.free) {
    for (let k = 0, n = step.optional ? 4 : 12; k < n && !target && current(); k++) { await new Promise((r) => setTimeout(r, 150)); target = findTarget(step); }
    if (!current()) return;
    if (!target && step.optional) return go(i + dir, dir); // already done (e.g. checked in) or not applicable
  }
  if (target && !step.free) { target.scrollIntoView({ block: 'center', behavior: document.documentElement.classList.contains('rm') ? 'auto' : 'smooth' }); await new Promise((r) => setTimeout(r, 260)); }
  if (!current()) return;
  const { root } = T;
  root.querySelector('.tb-title').textContent = step.title;
  root.querySelector('.tb-text').textContent = step.text;
  const waiting = step.click || step.wait;
  const hint = root.querySelector('.tb-hint');
  hint.innerHTML = step.click && target ? `${icon('zap', 14)} Tap the glowing ${target.tagName === 'BUTTON' ? 'button' : 'area'} to continue` : step.wait && !step.click ? `${icon('clock', 14)} Waiting for you to finish…` : !target && step.target ? `${icon('info', 14)} This part is not on screen right now. Press Next to continue.` : '';
  const next = root.querySelector('.tb-next');
  next.dataset.t = waiting && (target || step.free) ? 'skipStep' : 'next';
  next.textContent = next.dataset.t === 'skipStep' ? 'Skip step' : step.next || (i === T.steps.length - 1 ? 'Finish' : 'Next');
  root.querySelector('[data-t=back]').hidden = i === 0;
  root.classList.remove('shake');
  updateTop();
  layout();
  sound('pop');
  root.querySelector('.tour-box').classList.remove('enter'); void root.offsetWidth; root.querySelector('.tour-box').classList.add('enter');
  setTimeout(() => {
    if (!current()) return;
    const focus = waiting && target?.matches('button, a[href], input, select, textarea, [tabindex]') ? target : next;
    focus.focus({ preventScroll: true });
  }, 120);
  playVO(tour, revision);
}
async function playVO(tour, revision) {
  // Optional recorded narration for tutorial steps: /audio/manifest.json → "tutorial": { "teacher-2": "vo/teacher-2.mp3" }
  try {
    if (!prefs.audio) return;
    tour.manifest ||= fetch('audio/manifest.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
    const manifest = await tour.manifest;
    if (T !== tour || tour.revision !== revision || !prefs.audio) return;
    const src = manifest.tutorial?.[`${tour.role}-${tour.i}`];
    if (!src) return;
    T.voAudio = new Audio('audio/' + src); T.voAudio.play().catch(() => {});
  } catch { /* narration is optional */ }
}
function stepDone() {
  if (!T || T.advancing || T.completed) return;
  const tour = T;
  const revision = tour.revision;
  tour.advancing = true;
  const s = T.step;
  sound(s.click || s.wait ? 'success' : 'tick');
  setTimeout(() => { if (T === tour && tour.revision === revision) go(tour.i + 1); }, s.click || s.wait ? 650 : 120);
}
function complete() {
  if (!T) return;
  T.completed = true;
  T.revision++;
  T.voAudio?.pause();
  const r = T.role;
  prefs.tutorialDone = { ...(prefs.tutorialDone || {}), [r]: true }; savePrefs();
  const root = T.root;
  root.classList.add('done', 'no-target');
  ['.s-t', '.s-b', '.s-l', '.s-r'].forEach((s, k) => Object.assign(root.querySelector(s).style, k ? { width: 0, height: 0, right: 'auto', bottom: 'auto' } : { top: 0, left: 0, right: 0, bottom: 0, width: 'auto', height: 'auto' }));
  root.querySelector('.tour-ring').style.opacity = '0'; root.querySelector('.tour-pointer').style.opacity = '0';
  const box = root.querySelector('.tour-box');
  box.innerHTML = `<div class="mc"><div class="mc-badge">${icon('award', 40)}</div><small class="mc-k">MISSION COMPLETE</small><h3>${esc(ROLES[r].label)} training finished</h3><p class="muted">You can replay this tutorial any time from Help, or try another role.</p><div class="tb-actions"><button type="button" class="tb-ghost" data-t="other">Try another role</button><span class="grow"></span><button type="button" class="tb-next" data-t="close">Explore on my own</button></div></div>${Array.from({ length: 28 }, (_, k) => `<i class="confetti c${k % 6}" style="--x:${(k * 37) % 100}%;--d:${(k % 7) * 90}ms"></i>`).join('')}`;
  box.style.left = `${Math.max(12, (innerWidth - box.offsetWidth) / 2)}px`; box.style.top = `${Math.max(12, (innerHeight - box.offsetHeight) / 2)}px`;
  sound('success'); setTimeout(() => sound('sparkle'), 380);
  box.querySelector('[data-t=close]').focus();
}
function end(skipped) {
  if (!T) return;
  clearInterval(T.poll); T.voAudio?.pause();
  document.removeEventListener('click', onClick, true);
  document.removeEventListener('tour:done', onDone);
  document.removeEventListener('keydown', onKey, true);
  removeEventListener('resize', layout); removeEventListener('scroll', layout, true);
  if (skipped) { prefs.tutorialDone = { ...(prefs.tutorialDone || {}), [T.role]: true }; savePrefs(); toast('Tutorial skipped. Replay it any time from Help.'); }
  const root = T.root; root.classList.add('out'); setTimeout(() => root.remove(), 300);
  document.body.classList.remove('touring');
  T = null;
}
function onClick(e) {
  if (!T) return;
  const ctl = e.target.closest('.tour [data-t]');
  if (ctl) {
    e.preventDefault(); e.stopPropagation();
    const a = ctl.dataset.t;
    if (a === 'next') stepDone();
    else if (a === 'skipStep') go(T.i + 1);
    else if (a === 'back') go(T.i - 1, -1);
    else if (a === 'skip') end(true);
    else if (a === 'close') end(false);
    else if (a === 'other') { end(false); document.querySelector('[data-act="app.rolePick"]')?.click(); }
    else if (a === 'mute') { prefs.audio = !prefs.audio; savePrefs(); ctl.innerHTML = icon(prefs.audio ? 'volume' : 'mute', 16); if (!prefs.audio) T.voAudio?.pause(); }
    return;
  }
  if (e.target.closest('.tour-shade')) { e.preventDefault(); e.stopPropagation(); const b = T.root.querySelector('.tour-box'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; }
  if (T.completed) return;
  const s = T.step;
  if (s.click && T.targetEl && T.targetEl.contains(e.target)) {
    if (s.wait) { T.root.querySelector('.tb-hint').innerHTML = `${icon('clock', 14)} Nice. Finishing up…`; T.freed = true; layout(); return; }
    if (s.then) T.awaiting = s.then;
    const tour = T, revision = tour.revision;
    setTimeout(() => { if (T === tour && tour.revision === revision) stepDone(); }, 60);
  }
}
function onDone(e) {
  if (!T || T.completed) return;
  T.done.add(e.detail);
  if (T.step.wait === e.detail) stepDone();
}
function onKey(e) {
  if (!T) return;
  if (e.key === 'Escape' && !document.querySelector('.modal-wrap')) { e.preventDefault(); e.stopPropagation(); end(true); }
  if (e.key === 'Enter' && document.activeElement?.closest('.tour-box') && document.activeElement.dataset.t) { e.preventDefault(); document.activeElement.click(); }
}

export function startTour({ role: r = role(), force = false } = {}) {
  if (T || storyActive()) return;
  if (!force && prefs.tutorialDone?.[r]) return;
  if (!MISSIONS[r] || !document.getElementById('main')) return;
  document.querySelectorAll('.modal-wrap, .drawer-wrap').forEach((x) => x.querySelector('.modal-x')?.click());
  const root = el();
  document.body.appendChild(root);
  document.body.classList.add('touring');
  T = { root, role: r, steps: MISSIONS[r](), i: 0, step: null, done: new Set(), targetEl: null };
  T.poll = setInterval(layout, 250); // targets are re-rendered by live data; keep the spotlight on them
  addEventListener('resize', layout); addEventListener('scroll', layout, true);
  document.addEventListener('click', onClick, true);
  document.addEventListener('tour:done', onDone);
  document.addEventListener('keydown', onKey, true);
  go(0);
}
