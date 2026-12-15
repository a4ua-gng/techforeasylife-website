// Guided tour. It plays by itself: each step lights up one part of the screen, says where it lives
// and how to use it, then moves on after a few seconds. Visitors can pause, go back, skip ahead,
// or try the highlighted action themselves (the tour waits while they do). It ends with a summary
// and a way to contact TEL Education.
import { prefs, savePrefs, me, role, ROLES, STATIC } from './store.js';
import { nav, vs } from './registry.js';
import { icon, esc, toast, modal } from './ui.js';
import { SFX, storyActive } from './story.js?v=18';

const GUIDE = 'Tara';
export const SALES = {
  email: 'techforeasylife.sales@gmail.com',
  page: 'https://techforeasylife.in/contact.html#enquiry-schools',
};
const narrowNav = () => innerWidth <= 900; // the sidebar becomes the ☰ menu below this width
const sheet = () => innerWidth <= 640; // the guide docks to the bottom of the screen on phones
const PHONE = matchMedia('(max-width: 640px)'); // crossing it (rotating a phone) re-lays out the guide even if no resize event comes
const reduced = () => document.documentElement.classList.contains('rm') || matchMedia('(prefers-reduced-motion: reduce)').matches;
const S = (o) => o; // readability: each step is a plain object
const M = (o) => ({ ...o, more: true }); // not in the short tour: offered afterwards under "Keep exploring"

// ------------------------------------------------------------------ steps
// Step fields: route, prep(), target (selector or list, first visible wins), title, text,
// where (menu path), how (short numbered steps), try { target, done, label } for an optional action.
const PAGE = '#main .page-head';
const reg = (id) => [`[data-tour="new-${id}"]`, PAGE];
const common = {
  search: S({ target: '[data-tour="search"]', title: 'Find anything in a second', text: 'One search box for every student, teacher, class, room and record.', where: ['{top}', 'Search'], how: ['Click the search bar, or press Ctrl + K or / after the tour', 'Type a name, a class such as 8A, or a room', 'Pick a result to open it'], short: 'Search' }),
  bell: S({ target: '[data-tour="bell"]', title: 'Your notifications', text: 'Room changes, covers, approvals and messages arrive here the moment they happen, even when you are on another screen.', where: ['{top}', 'Bell'], how: ['Tap the bell', 'Tap a notification to jump straight to it'], short: 'Notifications' }),
  mail: S({ target: '[data-tour="email-mode"]', title: 'Real email or demo? Always visible.', text: () => (STATIC
    ? 'This badge shows how email works right now. In this preview every email is simulated, so nothing leaves this page. In your school it says LIVE and sends from your school’s own address.'
    : 'This badge shows how email works right now. DEMO means messages are simulated. LIVE means the school server is sending real email from a verified domain.'),
  where: ['{top}', 'Email badge'], how: ['Check DEMO or LIVE before you send anything', 'Tap the badge to open email settings'], short: 'Email status' }),
  role: S({ target: '[data-tour="role-switch"]', title: 'See it through other eyes', text: 'Switch to any role: principal, vice principal, coordinator, teacher, office or student leader. Each has its own dashboard and permissions, on the same school data.', where: () => (narrowNav() ? ['{top}', 'Role button'] : ['{menu}', 'Your name card']), how: ['Tap it', 'Pick a role', 'The tour for that role starts by itself'], short: 'Switch role' }),
  help: S({ target: '[data-tour="help"]', title: 'Help is one tap away', text: 'Replay this tour, watch the story again, change text size, or contact TEL Education about your school.', where: ['{top}', '? Help'], how: ['Tap ?', 'Pick Guided tour, Watch the story, or Bring School OS to your school'], short: 'Help' }),
};
const welcome = (r) => S({
  route: '#/dashboard',
  title: `Welcome, ${me()?.salutation ? `${me().salutation} ${me().name.split(' ').slice(-1)[0]}` : me()?.name?.split(' ')[0] || 'there'}`,
  text: `I’m ${GUIDE}. In about a minute I’ll show you what the ${ROLES[r].label} uses most: where it is and how to use it. The tour plays by itself. Press Next to skip ahead, Pause to read, or try anything that glows. Afterwards you can pick any other feature to see.`,
  next: 'Show me (1 min)', dur: 12000, welcome: true,
});

const TOURS = {
  principal: () => [
    welcome('principal'),
    S({ route: '#/dashboard', target: '#main .kpis', title: 'The whole school at a glance', text: 'Student attendance, staff present, periods covered, approvals, syllabus pace and open incidents. The numbers update as teachers work.', where: ['{menu}', 'Dashboard'], how: ['Open Dashboard any time', 'Tap a number to open the list behind it'], short: 'Dashboard' }),
    S({ route: '#/dashboard', target: '[data-tour="dash-approvals"]', title: 'Decisions waiting for you', text: 'Leave, events, purchases, lesson plans and bookings that need your approval. Nobody can approve their own request, and every decision is logged.', where: ['Dashboard', 'Needs your decision'], how: ['Read the request', 'Tap Approve, or Return it with a comment', 'The requester is told straight away'], try: { target: '[data-tour="dash-approvals"] .btn-success', done: 'decision', label: 'Approve' }, short: 'Approvals' }),
    S({ route: '#/dashboard', target: '[data-tour="dash-report"]', title: 'Your one-page daily report', text: 'Attendance, staff presence, cover, approvals, safety, syllabus and the week ahead, on one page you can print or forward.', where: ['Dashboard', 'Consolidated daily report'], how: ['Tap Download PDF', 'Open Reports for other dates and formats'], try: { target: '[data-tour="dash-report"] .btn-primary', done: 'report-daily', label: 'Download PDF' }, short: 'Daily report' }),
    M(S({ route: '#/checkins', target: PAGE, title: 'Who is in school right now', text: 'Teachers check in with one tap. Before the first bell you can see who is late, absent or on leave.', where: ['{menu}', 'Teacher Check-ins'], how: ['Open Teacher Check-ins', 'Late and absent staff are flagged', 'Mark someone absent and their periods need cover'], short: 'Staff check-ins' })),
    S({ route: '#/substitutions', target: ['[data-tour="sb-auto"]', PAGE], title: 'Every period covered', text: 'Periods without a teacher are listed with who is free. School OS picks teachers who know the subject or the class and spreads covers fairly.', where: ['{menu}', 'Substitutions'], how: ['Tap Auto-allocate, or Find cover on one period', 'Covering teachers are notified', 'Download the substitution chart as a PDF'], short: 'Substitutions' }),
    M(S({ route: '#/emergency', target: ['[data-tour="em-new"]', PAGE], title: 'Emergency notices that reach everyone', text: 'Issue a lockdown, weather or health notice. A red banner shows on every screen until staff acknowledge it, and you can see who has.', where: ['{menu}', 'Emergency Notices'], how: ['Tap Issue notice', 'Choose the type and who it is for', 'Watch acknowledgements, then Resolve (all clear)'], short: 'Emergency notices' })),
    M(S({ route: '#/announcements', target: reg('announcements'), title: 'Notices people actually read', text: 'Post to staff, students or parents and see who has read each notice.', where: ['{menu}', 'Announcements'], how: ['Tap New announcement', 'Choose who it is for', 'Read receipts show who has seen it'], short: 'Announcements' })),
    M(S({ route: '#/reports', target: PAGE, title: 'Reports ready when you need them', text: 'Attendance, staff, cover, approvals and more, for any period, ready for management meetings and inspections.', where: ['{menu}', 'Reports'], how: ['Pick a report and dates', 'Tap PDF or CSV, or Email it'], short: 'Reports' })),
    M(S({ route: '#/audit', target: PAGE, title: 'Every change on the record', text: 'Who changed what, and when. Nothing is edited or deleted without a trace.', where: ['{menu}', 'Audit Log'], how: ['Open Audit Log', 'Search by person, module or date'], short: 'Audit log' })),
    common.role, M(common.mail), M(common.search), M(common.help),
  ],
  vice_principal: () => [
    welcome('vice_principal'),
    S({ route: '#/dashboard', target: '[data-tour="dash-gaps"]', title: 'Cover gaps at a glance', text: 'Every period whose teacher is on leave or absent, with who is free and best suited to cover it.', where: ['{menu}', 'Dashboard', 'Cover gaps'], how: ['Look at the list each morning', 'Tap a gap to arrange cover'], short: 'Cover gaps' }),
    S({ route: '#/substitutions', target: ['[data-tour="sb-auto"]', PAGE], title: 'Cover every period in one tap', text: 'Auto-allocate picks free teachers who know the subject or the class, and spreads covers fairly across the week.', where: ['{menu}', 'Substitutions'], how: ['Tap Auto-allocate', 'Change any choice with Find cover', 'Teachers see their covers straight away'], try: { target: '[data-tour="sb-auto"]', done: 'sb-auto', label: 'Auto-allocate' }, short: 'Substitutions' }),
    M(S({ route: '#/checkins', target: PAGE, title: 'Staff presence before the bell', text: 'See who has checked in, who is late and who is away, so cover starts early.', where: ['{menu}', 'Teacher Check-ins'], how: ['Open Teacher Check-ins', 'Mark Absent if someone has not arrived'], short: 'Check-ins' })),
    S({ route: '#/roomChanges', target: reg('roomChanges'), title: 'Move a class in seconds', text: 'Move a class to another room for one period or the whole day. Affected teachers are notified at once.', where: ['{menu}', 'Classroom Changes'], how: ['Tap New classroom change', 'Pick the class, period and new room', 'Everyone affected is told'], short: 'Room changes' }),
    M(S({ route: '#/leaves', target: reg('leaves'), title: 'Leave that flows into cover', text: 'Requests go to the coordinator, then to you or the principal. Approved leave appears in Substitutions on its own.', where: ['{menu}', 'Leave Requests'], how: ['Open a request', 'Approve or return it', 'Cover gaps appear for those days'], short: 'Leave' })),
    M(S({ route: '#/incidents', target: reg('incidents'), title: 'Incidents with follow-up', text: 'Record what happened, who was involved and what was done. Confidential reports stay with the people who need them.', where: ['{menu}', 'Incident Reports'], how: ['Tap New incident report', 'Add the students and the action taken', 'Set a follow-up'], short: 'Incidents' })),
    M(S({ route: '#/timetable', target: PAGE, title: 'The whole timetable', text: 'Every class, teacher and room, week by week.', where: ['{menu}', 'Timetable'], how: ['Pick a class, teacher or room', 'Tap Change on a period to edit it', 'Download as PDF or CSV'], short: 'Timetable' })),
    common.role, M(common.bell), M(common.search), M(common.help),
  ],
  coordinator: () => [
    welcome('coordinator'),
    S({ route: '#/dashboard', target: '[data-tour="dash-approvals"]', title: 'Plans and requests to review', text: 'Lesson plans and other requests waiting for you. Approve them, or return them with a comment.', where: ['Dashboard', 'Needs your decision'], how: ['Read the request', 'Tap Approve or Return', 'The teacher is told straight away'], try: { target: '[data-tour="dash-approvals"] .btn-success', done: 'decision', label: 'Approve' }, short: 'Approvals' }),
    S({ route: '#/syllabus', target: PAGE, title: 'Syllabus pace, class by class', text: 'Completion for every class and subject compared with where the session should be today. Classes falling behind are flagged.', where: ['{menu}', 'Syllabus Tracker'], how: ['Open Syllabus Tracker', 'Look for classes marked behind', 'Download the PDF for your review meeting'], short: 'Syllabus' }),
    M(S({ route: '#/lessonPlans', target: reg('lessonPlans'), title: 'Lesson plans in one template', text: 'Teachers plan in one simple template and send plans to you for academic review.', where: ['{menu}', 'Lesson Plans'], how: ['Teachers tap New lesson plan', 'You approve or return it with a comment'], short: 'Lesson plans' })),
    M(S({ route: '#/exams', target: reg('exams'), title: 'Exam date sheets', text: 'The date sheet for every exam series, with paper status and setters.', where: ['{menu}', 'Exam Schedule'], how: ['Tap New exam paper', 'Set the date, class, subject and setter', 'Track each paper until it is ready'], short: 'Exams' })),
    M(S({ route: '#/invigilation', target: reg('invigilation'), title: 'Fair invigilation duties', text: 'Clash-free duties. Subject teachers never invigilate their own paper.', where: ['{menu}', 'Invigilation'], how: ['Assign duties for each paper', 'Export the duty list as PDF or CSV'], short: 'Invigilation' })),
    S({ route: '#/marks', target: PAGE, title: 'Marks with moderation', text: 'Teachers enter and submit marks. You check them, return them, or lock them.', where: ['{menu}', 'Marks Entry'], how: ['Pick the class, subject and exam', 'Return to teacher, or Lock marks'], short: 'Marks' }),
    M(S({ route: '#/analytics', target: PAGE, title: 'See who needs help', text: 'Results by class, subject and student, so support goes where it is needed.', where: ['{menu}', 'Performance'], how: ['Pick a class or a student', 'Download the PDF report'], short: 'Performance' })),
    common.role, M(common.search), M(common.help),
  ],
  teacher: () => [
    welcome('teacher'),
    S({ route: '#/dashboard', target: ['[data-tour="checkin-btn"]', '[data-tour="checkin"]'], title: 'Check in with one tap', text: 'One tap records your arrival time. The office and leadership see it at once, with no register to sign.', where: ['Dashboard', 'Check in'], how: ['Tap Check in when you arrive', 'Tap Check out when you leave'], try: { target: '[data-tour="checkin-btn"]', done: 'checkin', label: 'Check in' }, short: 'Check-in' }),
    S({ route: '#/dashboard', target: '[data-tour="timeline"]', title: 'Your day, in order', text: 'Every period with its class and room. Room changes are highlighted, and covers you are asked to take appear here by themselves.', where: ['Dashboard', 'Your day'], how: ['Read it each morning', 'Open My Day for the full view'], short: 'My day' }),
    S({ route: '#/attendance', target: ['[data-tour="att-roster"]', PAGE], title: 'Attendance in seconds', text: 'Everyone starts as Present. Mark only who is absent or late, then save. Parents of absent students can be told in one more tap.', where: ['{menu}', 'Attendance'], how: ['Tap A for absent or L for late', 'Everyone else stays Present'], short: 'Attendance' }),
    S({ route: '#/attendance', target: '[data-tour="att-bar"]', title: 'Save, and parents can be told', text: 'One tap saves the register for the whole class. Absent students’ families can then get a polite note.', where: ['Attendance', 'Bottom of the register'], how: ['Tap Save', 'Tap Notify parents if you want'], try: { target: '[data-tour="att-save"]', done: 'att-save', label: 'Save' } }),
    M(S({ route: '#/exbooks', target: ['[data-tour="xb-new"]', PAGE], title: 'Exercise books without disputes', text: 'Start a collection, tick students as notebooks arrive, and record every hand-over. If a notebook goes missing, the record shows who had it last.', where: ['{menu}', 'Exercise Books'], how: ['Tap New collection', 'Tick each student’s notebook', 'Tap Record hand-over when you pass the pile on'], short: 'Exercise books' })),
    M(S({ route: '#/homework', target: reg('homework'), title: 'Homework, set and checked', text: 'Set homework for a class and tick off submissions quickly. Student leaders see the class list.', where: ['{menu}', 'Homework'], how: ['Tap New homework', 'Pick the class, subject and due date', 'Tick off who has submitted'], short: 'Homework' })),
    M(S({ route: '#/marks', target: PAGE, title: 'Enter marks fast', text: 'Type marks straight into the list. Enter moves to the next student.', where: ['{menu}', 'Marks Entry'], how: ['Pick the class, subject and exam', 'Type each mark, then press Enter', 'Save draft, or Submit for moderation'], short: 'Marks' })),
    M(S({ route: '#/leaves', target: reg('leaves'), title: 'Leave in under a minute', text: 'Apply for leave and follow it through each approval. Once it is approved, your periods appear in Substitutions for leadership to cover.', where: ['{menu}', 'Leave Requests'], how: ['Tap New leave request', 'Pick the dates and type', 'Follow its approval here'], short: 'Leave' })),
    S({ route: '#/settings/notifications', target: ['[data-tour="set-email"]', PAGE], title: 'A morning briefing by email', text: () => (STATIC
      ? 'In your school, every teacher can get a personal briefing each school morning: periods, room changes, covers and deadlines. In this preview the email is simulated.'
      : 'Add your address and School OS emails you a personal briefing every school morning: periods, room changes, covers and deadlines.'),
    where: ['{menu}', 'Settings', 'Notifications'], how: ['Add your email address', 'Tap Preview my morning briefing'], short: 'Morning briefing' }),
    M(common.bell), M(common.help),
  ],
  admin_staff: () => [
    welcome('admin_staff'),
    S({ route: '#/checkins', target: PAGE, title: 'The front desk view', text: 'See which teachers are in, late or away, as they check in.', where: ['{menu}', 'Teacher Check-ins'], how: ['Open Teacher Check-ins', 'Mark Absent so cover can be arranged'], short: 'Check-ins' }),
    S({ route: '#/email', prep: () => { vs('email').tab = 'compose'; }, target: ['[data-tour="email-recipients"]', PAGE], title: 'Email the right people', text: 'Pick staff groups, departments, or the parents of a whole class. Templates and merge fields personalise every message.', where: ['{menu}', 'Email Workspace', 'Compose'], how: ['Choose the recipients', 'Start from a template', 'Merge fields add each person’s name'], short: 'Email workspace' }),
    S({ route: '#/email', prep: () => { vs('email').tab = 'compose'; }, target: ['[data-tour="email-send"]', PAGE], title: 'Send, schedule, track', text: 'Before anything is sent, School OS shows whether it is LIVE or DEMO. Afterwards the Outbox shows delivered, bounced and failed messages.', where: ['{menu}', 'Email Workspace'], how: ['Send now or schedule it', 'Open Outbox to follow delivery', 'Retry anything that failed'], short: 'Sending and tracking' }),
    M(S({ route: '#/inventory', target: reg('inventory'), title: 'Stock without surprises', text: 'Stock levels across stores and labs, with movement history and low-stock alerts.', where: ['{menu}', 'Inventory'], how: ['Tap New inventory item', 'Record stock in and out', 'Low stock is flagged'], short: 'Inventory' })),
    M(S({ route: '#/purchases', target: reg('purchases'), title: 'Purchases with a paper trail', text: 'Request purchases with estimates. The office verifies them and the principal sanctions them.', where: ['{menu}', 'Purchase Requests'], how: ['Tap New purchase request', 'Add items and the estimate', 'Follow it through each approval'], short: 'Purchases' })),
    S({ route: '#/maintenance', target: reg('maintenance'), title: 'Faults fixed, not forgotten', text: 'Anyone reports a fault in seconds. The estate team assigns it, fixes it and closes it.', where: ['{menu}', 'Maintenance'], how: ['Tap New maintenance request', 'Assign it', 'Close it when it is fixed'], short: 'Maintenance' }),
    M(S({ route: '#/roomBooking', target: reg('roomBooking'), title: 'Rooms without double booking', text: 'Book the AV room, auditorium, halls and meeting rooms without clashes.', where: ['{menu}', 'Room Booking'], how: ['Tap New room booking', 'Pick the room, date and time'], short: 'Room booking' })),
    M(S({ route: '#/parentComms', target: reg('parentComms'), title: 'Every parent contact, logged', text: 'One log of every call, email and meeting with parents, with follow-ups.', where: ['{menu}', 'Parent Communication'], how: ['Tap New parent communication', 'Record the call, email or meeting', 'Set a follow-up'], short: 'Parent log' })),
    M(common.mail), M(common.search), M(common.help),
  ],
  student_leader: () => [
    welcome('student_leader'),
    S({ route: '#/dashboard', target: '#main .card', title: 'Your class today', text: 'Your class timetable with live room changes and substitute teachers, so you can guide classmates to the right room.', where: ['{menu}', 'Dashboard'], how: ['Check it each morning', 'Room changes are highlighted'], short: 'Today' }),
    M(S({ route: '#/timetable', target: PAGE, title: 'Your class timetable', text: 'The full week for your class, always up to date.', where: ['{menu}', 'Timetable'], how: ['Open Timetable', 'Changes show up as they happen'], short: 'Timetable' })),
    S({ route: '#/exbooks', target: ['[data-tour="xb-custody"]', PAGE], title: 'Notebook hand-offs', text: 'As class monitor you record hand-overs of notebook bundles with a count. That record protects you and your classmates.', where: ['{menu}', 'Exercise Books'], how: ['Tap Record hand-over', 'Enter how many notebooks', 'The teacher acknowledges the count'], short: 'Exercise books' }),
    S({ route: '#/tasks', target: reg('tasks'), title: 'Your duties', text: 'Tasks given to you, with deadlines and reminders.', where: ['{menu}', 'Tasks & Deadlines'], how: ['Open a task', 'Mark it done when finished'], short: 'Tasks' }),
    M(S({ route: '#/lostFound', target: reg('lostFound'), title: 'Lost and found', text: 'Every found item is logged with where it is kept, and a signed hand-over when someone claims it.', where: ['{menu}', 'Lost & Found'], how: ['Tap New lost & found item', 'Say where it is kept'], short: 'Lost & found' })),
    M(S({ route: '#/maintenance', target: reg('maintenance'), title: 'Report a problem', text: 'A broken fan or a leaking tap? Report it in seconds and follow it until it is fixed.', where: ['{menu}', 'Maintenance'], how: ['Tap New maintenance request', 'Describe the fault and where it is'], short: 'Report a fault' })),
    common.role, M(common.bell), M(common.help),
  ],
};
const DONE_LABEL = {
  decision: 'Approved a request', 'report-daily': 'Downloaded the daily report', 'att-save': 'Saved a class register', 'sb-auto': 'Covered empty periods',
  checkin: 'Checked in', 'xb-new': 'Started a notebook collection', 'xb-custody': 'Recorded a hand-over', 'em-new': 'Issued an emergency notice', 'set-email': 'Set up a morning briefing',
};

// ------------------------------------------------------------------ engine
let T = null;
export const tourActive = () => !!T;
const guideSVG = `<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="40" fill="#ECE6F8"/><path d="M14,80 Q16,56 40,54 Q64,56 66,80 Z" fill="#6F5AB8"/><circle cx="40" cy="34" r="17" fill="#E0AC86"/><path d="M22,34 Q20,12 40,12 Q60,12 58,34 Q56,22 40,21 Q26,22 22,34 Z" fill="#2E2230"/><path d="M57,30 Q66,44 58,56 Q56,42 54,34 Z" fill="#2E2230"/><circle cx="34" cy="35" r="2.3" fill="#2A2540"/><circle cx="46" cy="35" r="2.3" fill="#2A2540"/><path d="M34,42 Q40,47 46,42" stroke="#7A3A3A" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="62" cy="18" r="7" fill="#F2D27A"/><path d="M62,13 l1.6,3.4 3.6.4-2.7,2.4.8,3.6-3.3-1.9-3.3,1.9.8-3.6-2.7-2.4 3.6-.4z" fill="#fff"/></svg>`;
const pointerSVG = `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M22,6 Q27,4 29,9 L33,28 Q36,24 40,26 Q43,23 47,26 Q51,24 53,29 L56,44 Q58,56 46,60 L32,61 Q24,61 20,54 L10,38 Q8,33 13,32 Q17,31 20,36 L23,40 L17,11 Q17,7 22,6 Z" fill="#fff" stroke="#2A2540" stroke-width="3" stroke-linejoin="round"/></svg>`;
const sound = (n) => { if (prefs.audio) try { SFX[n]?.(); } catch { /* audio unavailable */ } };
const val = (x) => (typeof x === 'function' ? x() : x);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Any window over the page: the tour steps aside (and its timer holds) while one is open.
const openOverlay = () => document.querySelector('.modal-wrap, .drawer-wrap, .role-screen:not(.out)');

function el() {
  const root = document.createElement('div');
  root.className = 'tour';
  root.innerHTML = `<div class="tour-shade s-t"></div><div class="tour-shade s-b"></div><div class="tour-shade s-l"></div><div class="tour-shade s-r"></div>
    <div class="tour-ring" aria-hidden="true"></div><div class="tour-pointer" aria-hidden="true">${pointerSVG}</div>
    <section class="tour-box" role="dialog" aria-modal="false" aria-labelledby="tb-title" aria-describedby="tb-text">${boxHTML()}</section>
    <div class="tour-pill" role="status"><span>${icon('pause', 14)} Tour paused while you try it. Finish or close the window and it carries on.</span></div>
    <div class="tour-xpfx" aria-hidden="true"></div>`;
  return root;
}
const boxHTML = () => `
      <div class="tb-top"><span class="tb-step"></span><div class="tb-prog" aria-hidden="true"><i></i></div><span class="tb-xpn" aria-hidden="true"></span></div>
      <div class="tb-body"><div class="tb-av">${guideSVG}</div><div class="tb-txt"><small class="tb-name">${GUIDE} · your guide</small><h3 class="tb-title" id="tb-title"></h3><p class="tb-text" id="tb-text"></p></div></div>
      <div class="tb-detail"></div>
      <p class="tb-hint" aria-live="polite"></p><p class="sr-only tb-live" aria-live="polite"></p>
      <div class="tb-actions"><button type="button" class="tb-link" data-t="skip">Exit tour</button><button type="button" class="tb-ic" data-t="mute" aria-label="Sound on or off">${icon(prefs.audio ? 'volume' : 'mute', 17)}</button><span class="grow"></span><button type="button" class="tb-ic" data-t="back" aria-label="Previous step">${icon('chevronLeft', 18)}</button><button type="button" class="tb-ic" data-t="pause" aria-label="Pause">${icon('pause', 16)}</button><button type="button" class="tb-next" data-t="next">Next</button></div>
      <div class="tb-timer" aria-hidden="true"><i></i></div>`;
const isVisible = (x) => {
  if (!x || !x.isConnected) return false;
  const r = x.getBoundingClientRect(), cs = getComputedStyle(x);
  return r.width > 2 && r.height > 2 && r.right > 0 && r.left < innerWidth && cs.visibility !== 'hidden' && cs.display !== 'none';
};
function findTarget(sel) {
  if (!sel) return null;
  for (const s of [].concat(sel)) { const hit = [...document.querySelectorAll(s)].find(isVisible); if (hit) return hit; }
  return null;
}
function scroller(x) {
  for (let p = x.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight + 2) return p;
  }
  return window;
}
// The visible band the spotlight may use: below the top bar, above the docked guide on phones.
function band() {
  const tb = document.getElementById('topbar')?.getBoundingClientRect();
  const top = Math.max(8, tb && tb.bottom > 0 ? tb.bottom + 8 : 8);
  const box = T?.root.querySelector('.tour-box');
  const bottom = sheet() && box ? Math.max(top + 80, sheetTop(box) - 10) : innerHeight - 12;
  return { top, bottom };
}
// Top edge of the docked phone guide, from its size and its bottom offset (which includes the
// safe area), so the answer is right even while the guide is still sliding in.
function sheetTop(box) { return innerHeight - (parseFloat(getComputedStyle(box).bottom) || 8) - box.offsetHeight; }
// Scrolls the target into the visible band. Targets taller than the band are aligned to its top.
// Instant, not smooth: the guide is hidden while it moves, and a smooth scroll started during a
// step change can be cancelled by the browser, leaving the spotlight off screen.
// A sticky bar (like Save under the register) is measured at its own place on the page, not where it
// is stuck right now: scrolling there lifts it clear of the phone guide.
function homeRect(x) {
  if (getComputedStyle(x).position !== 'sticky') return x.getBoundingClientRect();
  const was = x.style.position; x.style.position = 'static';
  const r = x.getBoundingClientRect(); x.style.position = was;
  return r;
}
function bring(x, wantTop = false) {
  if (!x || x.closest('#topbar, .sidebar')) return;
  const r = homeRect(x), { top, bottom } = band(), room = bottom - top;
  let d = 0;
  if (r.height > room || wantTop) d = r.top - top;
  else if (r.top < top || r.bottom > bottom) d = r.top + r.height / 2 - (top + room / 2);
  if (Math.abs(d) > 4) scroller(x).scrollBy({ top: d, behavior: 'auto' });
}
// When the guide fits on no side of a large spotlight, scroll once to open a gap for it above or below.
function makeRoom(target, y0, y1, bh, H, m, gap) {
  const top = band().top, sc = scroller(target);
  const pos = sc === window ? scrollY : sc.scrollTop;
  const max = (sc === window ? document.scrollingElement.scrollHeight - innerHeight : sc.scrollHeight - sc.clientHeight) - pos;
  const up = top + bh + gap - y0; // move the page down so the guide sits above the spotlight
  const down = y1 - (H - m - bh - gap); // move the page up so the guide sits below it
  const fits = [];
  if (up > 0 && up <= pos && y1 + up <= H - m) fits.push(-up);
  if (down > 0 && down <= max && y0 - down >= top) fits.push(down);
  if (!fits.length) return false;
  const d = fits.sort((a, b) => Math.abs(a) - Math.abs(b))[0];
  sc.scrollBy({ top: d, behavior: 'auto' });
  return true;
}

function layout() {
  if (!T) return;
  T.root.classList.toggle('sheet', sheet()); // also on the ending screen, so rotating switches mode
  if (T.ended) { centerBox(); return; }
  const { root, step } = T;
  let target = T.targetEl;
  if (!isVisible(target)) target = T.targetEl = findTarget(step.target); // re-rendered by live data
  const [st, sb, sl, sr] = ['.s-t', '.s-b', '.s-l', '.s-r'].map((s) => root.querySelector(s));
  const ring = root.querySelector('.tour-ring'), ptr = root.querySelector('.tour-pointer'), box = root.querySelector('.tour-box');
  const W = innerWidth, H = innerHeight;
  const full = { top: '0', left: '0', right: '0', bottom: '0', width: 'auto', height: 'auto' };
  const none = { top: '0', left: '0', right: 'auto', bottom: 'auto', width: '0', height: '0' };
  const r = target?.getBoundingClientRect(), p = 8, b = band();
  const bw = box.offsetWidth, bh = box.offsetHeight, m = 16, gap = 18;
  // Tall targets on a wide screen: spotlight the part above the guide, which docks below it.
  // Only when that leaves a usable gap; on a short window the guide takes a corner instead.
  let clipped = !!target && !sheet() && T.clip === T.seq && H - m - bh - gap - Math.max(b.top, r.top) >= 120;
  const clipBottom = sheet() ? b.bottom : clipped ? H - m - bh - gap : H;
  const y0 = target ? Math.max(0, r.top - p) : 0, y1 = target ? Math.min(clipBottom, r.bottom + p) : 0;
  const x0 = target ? Math.max(0, r.left - p) : 0, x1 = target ? Math.min(W, r.right + p) : 0;
  const shown = !!target && y1 - y0 >= 16 && x1 - x0 >= 16; // the visitor may have scrolled it away
  root.classList.toggle('no-target', !shown);
  if (!shown) {
    Object.assign(st.style, full); [sb, sl, sr].forEach((s) => Object.assign(s.style, none));
    ring.style.opacity = '0'; ptr.style.opacity = '0';
    // No target: centre the guide. A target scrolled out of view: leave the guide where it is.
    if (sheet()) { box.style.left = ''; box.style.top = ''; }
    else if (!target) { box.style.left = `${Math.max(12, (W - bw) / 2)}px`; box.style.top = `${Math.max(12, (H - bh) / 2)}px`; }
    return;
  }
  Object.assign(st.style, { top: '0', left: '0', right: '0', bottom: 'auto', width: 'auto', height: y0 + 'px' });
  Object.assign(sb.style, { top: y1 + 'px', left: '0', right: '0', bottom: '0', width: 'auto', height: 'auto' });
  Object.assign(sl.style, { top: y0 + 'px', left: '0', right: 'auto', bottom: 'auto', width: x0 + 'px', height: (y1 - y0) + 'px' });
  Object.assign(sr.style, { top: y0 + 'px', left: x1 + 'px', right: '0', bottom: 'auto', width: 'auto', height: (y1 - y0) + 'px' });
  Object.assign(ring.style, { opacity: '1', left: x0 + 'px', top: y0 + 'px', width: (x1 - x0) + 'px', height: (y1 - y0) + 'px' });
  ring.classList.toggle('soft', (x1 - x0) * (y1 - y0) > W * H * 0.3);
  // pointer: only for "try it" steps, tapping toward the action
  const tryEl = T.tryEl && isVisible(T.tryEl) ? T.tryEl : null;
  if (tryEl) {
    const t = tryEl.getBoundingClientRect();
    const below = t.bottom + 60 < clipBottom;
    ptr.style.opacity = '1';
    ptr.style.left = `${Math.min(W - 56, Math.max(4, t.left + t.width / 2 - 12))}px`;
    ptr.style.top = below ? `${t.bottom - 4}px` : `${t.top - 52}px`;
    ptr.classList.toggle('up', !below);
  } else ptr.style.opacity = '0';
  if (sheet()) { box.style.left = ''; box.style.top = ''; return; }
  const cx = Math.min(W - bw - m, Math.max(m, (x0 + x1) / 2 - bw / 2));
  let pos = clipped ? [cx, H - m - bh] : null;
  if (!pos) {
    // Guide box: below, above, right or left of the spotlight.
    const cy = Math.min(H - bh - m, Math.max(m, y0));
    pos = [[cx, y1 + gap], [cx, y0 - gap - bh], [x1 + gap, cy], [x0 - gap - bw, cy]]
      .find(([x, y]) => x >= m && y >= m && x + bw <= W - m && y + bh <= H - m);
  }
  if (!pos && !target.closest('#topbar, .sidebar')) {
    // No side fits: scroll once to open a gap above or below; failing that, dock the guide below
    // the top of the target (or below the action to try), and spotlight what is above it.
    if (T.nudged !== T.seq) { T.nudged = T.seq; if (makeRoom(target, y0, r.bottom + p, bh, H, m, gap)) return layout(); }
    if (T.clip !== T.seq && H - m - bh - gap - b.top >= 120) {
      T.clip = T.seq;
      const t = tryEl?.getBoundingClientRect(), d = t ? t.bottom - (H - m - bh - gap - 14) : r.top - p - b.top;
      if (Math.abs(d) > 4) scroller(target).scrollBy({ top: d, behavior: 'auto' });
      return layout();
    }
  }
  if (!pos) { // the top bar and the menu: the corner that covers least
    const corners = [[W - bw - m, H - bh - m], [m, H - bh - m], [W - bw - m, m + 56], [m, m + 56]];
    const cover = ([x, y]) => Math.max(0, Math.min(x + bw, x1) - Math.max(x, x0)) * Math.max(0, Math.min(y + bh, y1) - Math.max(y, y0));
    pos = corners.sort((c1, c2) => cover(c1) - cover(c2))[0];
  }
  box.style.left = pos[0] + 'px'; box.style.top = pos[1] + 'px';
}

// ------------------------------------------------------------------ timer
const DUR_MIN = 7000, DUR_MAX = 19000;
function duration(step) {
  if (step.dur) return step.dur;
  const words = [val(step.title), val(step.text), ...(step.how || [])].join(' ').split(/\s+/).length;
  return Math.min(DUR_MAX, Math.max(DUR_MIN, 3500 + words * 250)) + (step.try ? 4000 : 0);
}
function pausedWhy() {
  if (!T) return '';
  if (T.userPaused) return 'Paused';
  if (T.acting || openOverlay()) return 'Waiting for you';
  if (performance.now() - T.engagedAt < 4000) return 'Paused while you try it';
  return '';
}
function tick(now) {
  if (!T) return;
  if (T.ended) { T.raf = requestAnimationFrame(tick); return; }
  const dt = Math.min(100, now - (T.lastFrame || now)); T.lastFrame = now;
  const why = pausedWhy();
  if (!why && !T.moving && !document.hidden) T.elapsed += dt;
  const pct = Math.min(1, T.elapsed / T.dur);
  T.root.querySelector('.tb-timer i').style.transform = `scaleX(${pct})`;
  T.root.classList.toggle('held', !!why);
  if (T.why !== why) { T.why = why; updateControls(); }
  if (!!openOverlay() !== !!T.acting) watch(); // step aside at once, not at the next poll
  if (pct >= 1 && !T.moving && !why) next(false);
  T.raf = requestAnimationFrame(tick);
}
function updateControls() {
  const b = T.root.querySelector('[data-t=pause]');
  b.innerHTML = icon(T.userPaused ? 'play' : 'pause', 16);
  b.setAttribute('aria-label', T.userPaused ? 'Play' : 'Pause');
  b.setAttribute('aria-pressed', String(!!T.userPaused));
  const hint = T.root.querySelector('.tb-hint');
  const tr = T.step?.try && T.tryEl && isVisible(T.tryEl);
  if (T.succeeded === T.seq && T.why !== 'Paused') hint.innerHTML = `${icon('tick', 14)} Done. Nice work.`;
  else if (T.why) hint.innerHTML = `${icon(T.why === 'Paused' ? 'pause' : 'clock', 14)} ${esc(T.why)}${T.why === 'Paused' ? '. Press Play or Next to carry on.' : '.'}`;
  else if (tr) hint.innerHTML = `${icon('zap', 14)} Try it: tap the glowing ${esc(T.step.try.label || 'button')}, or wait and the tour moves on.`;
  else if (T.step?.target && !T.targetEl) hint.innerHTML = `${icon('info', 14)} This part is not on screen for this role right now.`;
  else hint.textContent = '';
}

// ------------------------------------------------------------------ steps
const whereParts = (step) => (val(step.where) || []).map((x) => (x === '{menu}' ? (narrowNav() ? '☰ Menu' : 'Left menu') : x === '{top}' ? 'Top bar' : x));
function detailHTML(step) {
  const where = whereParts(step), how = step.how || [];
  if (!where.length && !how.length) return '';
  return `${where.length ? `<div class="tb-where"><span class="tb-k">${icon('mapPin', 13)} Where</span><span class="tb-path">${where.map((w) => `<b>${esc(w)}</b>`).join('<i aria-hidden="true">›</i>')}</span></div>` : ''}
    ${how.length ? `<div class="tb-how"><span class="tb-k">${icon('list', 13)} How</span><ol>${how.map((h) => `<li>${esc(h)}</li>`).join('')}</ol></div>` : ''}`;
}
async function go(i, dir = 1) {
  if (!T) return;
  if (i >= T.steps.length || i < 0 && T.mini) return complete();
  i = Math.max(0, i);
  const seq = ++T.seq; // a newer go() call wins; older ones stop at their next await
  clearTimeout(T.successTimer);
  T.moving = true; T.i = i; T.step = T.steps[i]; T.elapsed = 0; T.acting = null; T.engagedAt = 0;
  const step = T.step, root = T.root;
  T.tryEl?.classList.remove('tour-try'); T.tryEl = null; T.targetEl = null;
  root.classList.add('moving');
  try { step.prep?.(); } catch { /* optional */ }
  if (step.route && !location.hash.startsWith(step.route)) { nav.go(step.route); await sleep(320); }
  else if (step.prep) { nav.refresh(); await sleep(120); }
  if (!T || seq !== T.seq) return;
  let target = findTarget(step.target);
  for (let k = 0; step.target && !target && k < 10; k++) { await sleep(150); if (!T || seq !== T.seq) return; target = findTarget(step.target); }
  // Not on screen for this role or day (e.g. check-in at the weekend): drop the step, so the
  // count stays honest, and move on rather than show an empty spotlight.
  if (step.target && !target && T.steps.length > 1) {
    T.steps = T.steps.filter((s) => s !== step);
    return go(dir > 0 ? i : i - 1, dir);
  }
  T.targetEl = target;
  T.tryEl = step.try ? findTarget(step.try.target) : null;
  if (T.tryEl && target && !target.contains(T.tryEl)) T.tryEl = null; // the action must sit inside the spotlight
  T.tryEl?.classList.add('tour-try');
  // fill the box first: on phones its height decides how much room the spotlight has
  root.querySelector('.tb-title').textContent = val(step.title);
  root.querySelector('.tb-text').textContent = val(step.text);
  root.querySelector('.tb-detail').innerHTML = detailHTML(step);
  const n = root.querySelector('[data-t=next]');
  n.textContent = T.mini ? 'Back to the list' : step.next || (i === T.steps.length - 1 ? 'Finish' : 'Next');
  root.querySelector('[data-t=back]').disabled = i === 0;
  root.querySelector('[data-t=skip]').textContent = step.welcome ? 'Explore on my own' : 'Exit tour';
  const w = T.steps[0]?.welcome ? 1 : 0; // the welcome is not counted, so the count stays the same after it
  root.querySelector('.tb-step').textContent = T.mini ? 'Keep exploring' : step.welcome ? 'Welcome' : `Step ${i + 1 - w} of ${T.steps.length - w}`;
  if (step.short) T.seen.add(step.short);
  root.querySelector('.tb-prog i').style.width = `${((i + 1) / T.steps.length) * 100}%`;
  root.classList.toggle('welcome', !!step.welcome);
  root.classList.toggle('sheet', sheet());
  if (target) { bring(target, !!T.tryEl && target.getBoundingClientRect().height > band().bottom - band().top); await sleep(reduced() ? 30 : 280); }
  if (!T || seq !== T.seq) return;
  T.dur = duration(step);
  layout(); updateControls();
  const box = root.querySelector('.tour-box');
  box.classList.remove('enter'); void box.offsetWidth; box.classList.add('enter');
  root.classList.remove('moving');
  T.moving = false;
  sound('pop');
  if (!box.contains(document.activeElement)) n.focus({ preventScroll: true });
  root.querySelector('.tb-live').textContent = `${root.querySelector('.tb-step').textContent}. ${val(step.title)}. ${val(step.text)}`;
  playVO();
}
function next(manual) {
  if (!T || T.moving) return;
  if (manual) sound('tick');
  go(T.i + 1, 1);
}
function success(what) {
  if (!T) return;
  T.done.add(what);
  if (T.step?.try?.done !== what || T.succeeded === T.seq) return;
  T.succeeded = T.seq; // the event and the window closing can both report it: count it once
  xpGain(100); sound('success');
  T.root.querySelector('.tb-hint').innerHTML = `${icon('tick', 14)} Done. Nice work.`;
  const seq = T.seq;
  clearTimeout(T.successTimer);
  T.successTimer = setTimeout(() => { if (T && T.seq === seq && !T.ended && !T.acting && !T.userPaused && !openOverlay()) go(T.i + 1); }, 900);
}
function xpGain(n) {
  T.xp += n;
  T.root.querySelector('.tb-xpn').textContent = `${T.xp} XP`;
  const fx = T.root.querySelector('.tour-xpfx'), box = T.root.querySelector('.tour-box').getBoundingClientRect();
  const s = document.createElement('span'); s.textContent = `+${n} XP`; s.style.left = `${Math.max(8, box.right - 96)}px`; s.style.top = `${Math.max(8, box.top - 10)}px`;
  fx.appendChild(s); setTimeout(() => s.remove(), 1400);
}
async function playVO() {
  // Optional recorded narration: /audio/manifest.json → "tutorial": { "teacher-2": "vo/teacher-2.mp3" }
  try {
    T.voAudio?.pause();
    if (!prefs.audio) return;
    T.manifest ||= await fetch('audio/manifest.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
    const src = T?.manifest?.tutorial?.[`${T.role}-${T.i}`];
    if (!src) return;
    T.voAudio = new Audio('audio/' + src); T.voAudio.play().catch(() => {});
  } catch { /* narration is optional */ }
}

// A window opened from the spotlight (approve, new record…): step aside until it closes.
function watch() {
  if (!T || T.ended || T.moving) return;
  const open = openOverlay();
  if (open && !T.acting) { T.acting = { at: performance.now() }; T.root.classList.add('acting'); updateControls(); }
  else if (!open && T.acting) {
    T.acting = null; T.root.classList.remove('acting'); T.engagedAt = performance.now();
    if (T.step?.try && T.done.has(T.step.try.done)) success(T.step.try.done); else { layout(); updateControls(); }
  }
  if (!T.acting) layout();
}

// ------------------------------------------------------------------ the end: summary and next step
function contactLinks(extra = '') {
  const v = prefs.visitor || {};
  const roles = Object.keys(prefs.tutorialDone || {}).filter((r) => prefs.tutorialDone[r] && ROLES[r]).map((r) => ROLES[r].label);
  const body = [
    'Hello TEL Education team,', '',
    'We tried the School OS demo and would like to talk about using it at our school for the 2027 session.', '',
    `Name: ${v.name || ''}`, `School: ${v.school || ''}`, `Roles we explored: ${roles.join(', ') || ROLES[role()]?.label || ''}`, extra, 'What we would like to see next: ', '', 'Thank you',
  ].filter((l) => l !== null).join('\n');
  const subject = `School OS for ${v.school || 'our school'}`;
  return { mailto: `mailto:${SALES.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`, page: SALES.page };
}
export function contactHTML() {
  const { mailto, page } = contactLinks();
  return `<div class="sales">
    <div class="sales-head">${icon('award', 22)}<div><b>Bring School OS to your school</b><span>School enquiries for the 2027 session are open. Tell us about your school and the TEL Education team will reply with next steps.</span></div></div>
    <div class="sales-acts"><a class="btn btn-primary" href="${esc(mailto)}">${icon('mail', 16)}<span>Email TEL Education</span></a><a class="btn btn-secondary" href="${esc(page)}" target="_blank" rel="noopener">${icon('arrowRight', 16)}<span>Open the enquiry page</span></a></div>
    <p class="sales-addr"><span>${esc(SALES.email)}</span><button type="button" class="btn-link" data-copy="${esc(SALES.email)}">${icon('copy', 14)} Copy address</button></p>
  </div>`;
}
export function bindContact(rootEl) {
  rootEl.addEventListener('click', async (e) => {
    const c = e.target.closest('[data-copy]');
    if (!c) return;
    e.preventDefault();
    try { await navigator.clipboard.writeText(c.dataset.copy); toast('Address copied'); }
    catch { window.prompt('Copy this address:', c.dataset.copy); }
  });
}
export function openContact() {
  modal({ title: 'Bring School OS to your school', size: 'md', body: contactHTML(), onMount: (m) => bindContact(m) });
}
function centerBox() {
  const box = T.root.querySelector('.tour-box');
  if (sheet()) { box.style.left = ''; box.style.top = ''; return; }
  box.style.left = `${Math.max(12, (innerWidth - box.offsetWidth) / 2)}px`; box.style.top = `${Math.max(12, (innerHeight - box.offsetHeight) / 2)}px`;
}
function complete() {
  if (!T) return;
  const r = T.role, did = [...T.done].map((d) => DONE_LABEL[d]).filter(Boolean);
  const all = [...T.core, ...T.more].filter((s) => s.short), seen = all.filter((s) => T.seen.has(s.short));
  prefs.tutorialDone = { ...(prefs.tutorialDone || {}), [r]: true }; savePrefs();
  const root = T.root, first = !T.mini;
  T.ended = true; T.mini = false; T.tryEl?.classList.remove('tour-try'); clearTimeout(T.successTimer);
  root.classList.add('done', 'no-target'); root.classList.remove('held', 'acting', 'moving', 'welcome');
  ['.s-t', '.s-b', '.s-l', '.s-r'].forEach((s, k) => Object.assign(root.querySelector(s).style, k ? { width: 0, height: 0, right: 'auto', bottom: 'auto' } : { top: 0, left: 0, right: 0, bottom: 0, width: 'auto', height: 'auto' }));
  root.querySelector('.tour-ring').style.opacity = '0'; root.querySelector('.tour-pointer').style.opacity = '0';
  const box = root.querySelector('.tour-box');
  box.setAttribute('aria-modal', 'true');
  const pct = Math.round((seen.length / Math.max(1, all.length)) * 100);
  const other = r === 'principal' ? `<button type="button" class="tb-ghost" data-t="other">Tour another role</button>` : `<button type="button" class="tb-ghost" data-t="principal">See the Principal’s view</button>`;
  box.innerHTML = `<div class="mc">
    ${first ? `<div class="mc-badge">${icon('award', 34)}</div><small class="mc-k">TOUR COMPLETE</small>` : ''}
    <h3 id="tb-title">${first ? `You’ve seen the ${esc(ROLES[r].label)}’s essentials` : `${esc(ROLES[r].label)}: keep exploring`}</h3>
    <div class="mc-meter" role="img" aria-label="${seen.length} of ${all.length} features seen"><div><b>${seen.length} of ${all.length}</b> features seen</div><span><i style="width:${pct}%"></i></span></div>
    ${did.length ? `<div class="mc-did"><h4>What you did</h4><ul class="mc-list did">${did.map((d) => `<li>${icon('check', 14)}<span>${esc(d)}</span></li>`).join('')}</ul></div>` : ''}
    ${T.more.length ? `<h4>Keep exploring: 30 seconds each</h4><div class="mc-more">${T.more.map((s, k) => `<button type="button" class="mc-ch ${T.seen.has(s.short) ? 'seen' : ''}" data-t="chapter" data-k="${k}">${icon(T.seen.has(s.short) ? 'tick' : 'arrowRight', 15)}<span>${esc(s.short)}</span></button>`).join('')}</div>` : ''}
    ${contactHTML()}
    <div class="tb-actions mc-acts">${other}<button type="button" class="tb-ghost" data-t="share">${icon('send', 15)}<span>Share with your team</span></button><span class="grow"></span><button type="button" class="tb-next" data-t="close">Explore on my own</button></div>
  </div>${first && !reduced() ? Array.from({ length: 24 }, (_, k) => `<i class="confetti c${k % 6}" style="--x:${(k * 37) % 100}%;--d:${(k % 7) * 90}ms"></i>`).join('') : ''}`;
  centerBox();
  if (first) { sound('success'); setTimeout(() => sound('sparkle'), 380); }
  box.scrollTop = 0;
  box.querySelector(first ? '[data-t=close]' : '.mc-ch:not(.seen), [data-t=close]').focus({ preventScroll: true });
}
// One "Keep exploring" feature as a one-step tour, then back to the list.
function chapter(k) {
  const step = T.more[k]; if (!step) return;
  const root = T.root, box = root.querySelector('.tour-box');
  box.innerHTML = boxHTML(); box.setAttribute('aria-modal', 'false');
  root.querySelector('.tb-xpn').textContent = `${T.xp} XP`;
  root.classList.remove('done', 'no-target');
  T.ended = false; T.mini = true; T.steps = [step]; T.userPaused = false; T.why = null;
  go(0);
}
async function share() {
  const url = location.origin + location.pathname;
  const text = 'Have a look at School OS by TEL Education, a demo of a school operating system for principals, teachers and the office. It uses a fictional school, so you can try anything.';
  try { if (navigator.share) { await navigator.share({ title: 'School OS demo', text, url }); return; } } catch (e) { if (e?.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); toast('Link copied. Paste it to your team.'); }
  catch { window.prompt('Copy this link for your team:', url); }
}
function end(skipped) {
  if (!T) return;
  cancelAnimationFrame(T.raf); clearInterval(T.poll); clearTimeout(T.successTimer); T.voAudio?.pause();
  T.tryEl?.classList.remove('tour-try');
  document.removeEventListener('click', onClick, true);
  document.removeEventListener('tour:done', onDone);
  document.removeEventListener('keydown', onKey, true);
  removeEventListener('resize', onResize); removeEventListener('orientationchange', onResize); PHONE.removeEventListener?.('change', onResize); removeEventListener('scroll', onScroll, true);
  if (skipped) { prefs.tutorialDone = { ...(prefs.tutorialDone || {}), [T.role]: true }; savePrefs(); toast('Tour closed. Replay it any time from Help (?).'); }
  const root = T.root, back = T.returnFocus;
  root.classList.add('out'); setTimeout(() => root.remove(), 300);
  document.body.classList.remove('touring');
  T = null;
  if (back?.isConnected && back !== document.body && back.tabIndex >= -1 && back.focus) back.focus({ preventScroll: true }); else document.getElementById('main')?.focus?.({ preventScroll: true });
}

// ------------------------------------------------------------------ input
function onClick(e) {
  if (!T) return;
  const ctl = e.target.closest('.tour [data-t]');
  if (ctl) {
    e.preventDefault(); e.stopPropagation();
    const a = ctl.dataset.t;
    if (a === 'next') { if (T.ended) end(false); else next(true); }
    else if (a === 'back') { if (T.i > 0) go(T.i - 1, -1); }
    else if (a === 'pause') { T.userPaused = !T.userPaused; T.why = null; }
    else if (a === 'skip') end(true);
    else if (a === 'close') end(false);
    else if (a === 'other') { end(false); document.querySelector('[data-act="app.rolePick"]')?.click(); }
    else if (a === 'chapter') chapter(+ctl.dataset.k);
    else if (a === 'share') share();
    else if (a === 'principal') { end(false); document.dispatchEvent(new CustomEvent('app:switchRole', { detail: 'principal' })); }
    else if (a === 'mute') { prefs.audio = !prefs.audio; savePrefs(); ctl.innerHTML = icon(prefs.audio ? 'volume' : 'mute', 17); if (!prefs.audio) T.voAudio?.pause(); }
    return;
  }
  if (T.ended) return;
  if (e.target.closest('.tour-shade')) { e.preventDefault(); e.stopPropagation(); const b = T.root.querySelector('.tour-box'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; }
  if (T.targetEl?.contains(e.target)) T.engagedAt = performance.now(); // they are trying it: hold the timer
}
function onDone(e) { if (T && !T.ended) success(e.detail); else if (T) T.done.add(e.detail); }
function focusables() {
  const box = T.root.querySelector('.tour-box');
  const inside = (x) => [...x.querySelectorAll('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(isVisible);
  return [...inside(box), ...(T.targetEl && !T.ended ? (T.targetEl.matches('button, a[href]') ? [T.targetEl] : inside(T.targetEl)) : [])];
}
function onKey(e) {
  if (!T || T.acting || openOverlay()) return;
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(!T.ended); return; }
  if (e.key === 'Tab') { // keep the keyboard on the guide and the highlighted part
    const f = focusables(); if (!f.length) return;
    const k = f.indexOf(document.activeElement);
    e.preventDefault();
    const to = f[(k + (e.shiftKey ? -1 : 1) + f.length) % f.length];
    to.focus({ preventScroll: true }); reveal(to);
    return;
  }
  if (T.ended || typing) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); next(true); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); if (T.i > 0) go(T.i - 1, -1); }
  else if (e.key === ' ' && document.activeElement?.closest('.tour-box') == null) { e.preventDefault(); T.userPaused = !T.userPaused; T.why = null; }
}
// Scrolls a focused control into the part of the screen the guide does not cover.
function reveal(x) {
  const box = T.root.querySelector('.tour-box');
  if (box.contains(x)) { x.scrollIntoView({ block: 'nearest' }); return; }
  const r = x.getBoundingClientRect(), b = band();
  const bottom = sheet() ? b.bottom : T.clip === T.seq ? box.getBoundingClientRect().top - 12 : innerHeight - 12;
  const d = r.bottom > bottom ? r.bottom - bottom + 8 : r.top < b.top ? r.top - b.top - 8 : 0;
  if (d) scroller(x).scrollBy({ top: d, behavior: 'auto' });
}
let scrollRaf = 0;
function onResize() { if (T && !T.ended && !T.acting && !T.moving && T.targetEl) bring(T.targetEl); layout(); }
function onScroll() { if (!scrollRaf) scrollRaf = requestAnimationFrame(() => { scrollRaf = 0; if (T && !T.ended && !T.acting) layout(); }); }

// The role changed while a tour was running: close it quietly so the new role's tour can start.
export function stopTour() { end(false); }
export function startTour({ role: r = role(), force = false } = {}) {
  if (T || storyActive()) return;
  if (r !== role()) return; // the visitor switched role again before this tour began
  if (!force && prefs.tutorialDone?.[r]) return;
  if (!TOURS[r] || !document.getElementById('main')) return;
  document.querySelectorAll('.modal-wrap, .drawer-wrap').forEach((x) => x.querySelector('.modal-x')?.click());
  const root = el();
  document.body.appendChild(root);
  document.body.classList.add('touring');
  const all = TOURS[r]();
  T = { root, role: r, core: all.filter((s) => !s.more), more: all.filter((s) => s.more), seen: new Set(), mini: false, i: 0, seq: 0, step: null, xp: 0, done: new Set(), targetEl: null, tryEl: null, elapsed: 0, dur: 10000, engagedAt: 0, returnFocus: document.activeElement };
  T.steps = T.core;
  root.querySelector('.tb-xpn').textContent = '0 XP';
  bindContact(root); // the ending's Copy address button
  T.poll = setInterval(watch, 250);
  addEventListener('resize', onResize); addEventListener('orientationchange', onResize); PHONE.addEventListener?.('change', onResize); addEventListener('scroll', onScroll, true);
  document.addEventListener('click', onClick, true);
  document.addEventListener('tour:done', onDone);
  document.addEventListener('keydown', onKey, true);
  T.raf = requestAnimationFrame(tick);
  go(0);
}
