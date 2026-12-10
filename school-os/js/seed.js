// Realistic, entirely fictional demo data. Nothing here describes real people.
// Dates are generated relative to today so the demo always feels "live".
import { BELL, iso, addDays, weekday, makeView, rankSubstitutes, uncoveredPeriods, isSchoolDay, nextSchoolDay, schoolDaysBack } from './shared/core.js';

function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const ts = (date, hhmm = '09:00') => new Date(`${date}T${hhmm}:00`).getTime();

export const SECTIONS = ['6A', '6B', '7A', '7B', '8A', '8B', '9A', '9B', '10A', '10B'];
const HOME = { '6A': 'R-101', '6B': 'R-102', '7A': 'R-103', '7B': 'R-104', '8A': 'R-201', '8B': 'R-202', '9A': 'R-203', '9B': 'R-204', '10A': 'R-301', '10B': 'R-302' };
const QUOTA = { ENG: 6, MAT: 7, SCI: 6, SST: 5, HIN: 5, SKT: 2, CS: 3, PE: 2, ART: 2, MUS: 1, LIB: 1 };
const PER_DAY = { ENG: 2, MAT: 2, SCI: 2 };
export const ROOMS = ['R-101', 'R-102', 'R-103', 'R-104', 'R-201', 'R-202', 'R-203', 'R-204', 'R-301', 'R-302', 'Science Lab A', 'Science Lab B', 'Computer Lab 1', 'Computer Lab 2', 'Language Lab', 'AV Room', 'Auditorium', 'Activity Hall', 'Conference Room', 'Library', 'Art Studio', 'Music Room', 'Sports Ground'];
export const LABS = ['Science Lab A', 'Science Lab B', 'Computer Lab 1', 'Computer Lab 2', 'Language Lab'];
export const BOOKABLE_ROOMS = ['AV Room', 'Auditorium', 'Activity Hall', 'Conference Room', 'Music Room', 'Library'];

const STAFF = [
  ['u_pr', 'Meera Krishnan', 'principal', 'Dr.', 'Leadership', [], 'Principal'],
  ['u_vp', 'Arjun Malhotra', 'vice_principal', 'Mr.', 'Leadership', ['MAT'], 'Vice Principal'],
  ['u_co', 'Kavita Rao', 'coordinator', 'Ms.', 'Academics', ['SCI'], 'Academic Coordinator (Middle & Secondary)'],
  ['u_t01', 'Nisha Fernandes', 'teacher', 'Ms.', 'English', ['ENG'], 'TGT English'],
  ['u_t02', 'Daniel Mathew', 'teacher', 'Mr.', 'English', ['ENG'], 'TGT English'],
  ['u_t03', 'Priya Nair', 'teacher', 'Ms.', 'English', ['ENG'], 'PGT English, Head of Department'],
  ['u_t04', 'Rohan Verma', 'teacher', 'Mr.', 'Mathematics', ['MAT'], 'TGT Mathematics'],
  ['u_t05', 'Sunita Iyer', 'teacher', 'Ms.', 'Mathematics', ['MAT'], 'TGT Mathematics'],
  ['u_t06', 'Karan Bhatia', 'teacher', 'Mr.', 'Mathematics', ['MAT'], 'PGT Mathematics, Head of Department'],
  ['u_t07', 'Ananya Ghosh', 'teacher', 'Ms.', 'Science', ['SCI'], 'TGT Science'],
  ['u_t08', 'Vikram Sethi', 'teacher', 'Mr.', 'Science', ['SCI'], 'TGT Science'],
  ['u_t09', 'Zoya Qureshi', 'teacher', 'Ms.', 'Science', ['SCI'], 'PGT Biology, Head of Department'],
  ['u_t10', 'Harish Menon', 'teacher', 'Mr.', 'Social Science', ['SST'], 'TGT Social Science'],
  ['u_t11', 'Ritu Saxena', 'teacher', 'Ms.', 'Social Science', ['SST'], 'TGT Social Science'],
  ['u_t12', 'Pooja Tiwari', 'teacher', 'Ms.', 'Languages', ['HIN'], 'TGT Hindi'],
  ['u_t13', 'Alok Dubey', 'teacher', 'Mr.', 'Languages', ['HIN'], 'TGT Hindi'],
  ['u_t14', 'Lakshmi Sharma', 'teacher', 'Ms.', 'Languages', ['SKT', 'HIN'], 'TGT Sanskrit'],
  ['u_t15', 'Imran Sheikh', 'teacher', 'Mr.', 'Computer Science', ['CS'], 'Computer Science Teacher'],
  ['u_t16', 'Neha Kapoor', 'teacher', 'Ms.', 'Computer Science', ['CS', 'MAT'], 'Computer Science Teacher'],
  ['u_t17', 'Gurpreet Singh', 'teacher', 'Mr.', 'Sports', ['PE'], 'Physical Education Teacher'],
  ['u_t18', 'Tanvi Desai', 'teacher', 'Ms.', 'Arts', ['ART'], 'Art Teacher'],
  ['u_t19', 'Sameer Joshi', 'teacher', 'Mr.', 'Arts', ['MUS'], 'Music Teacher'],
  ['u_t20', 'Farida Khan', 'teacher', 'Ms.', 'Library', ['LIB', 'ENG'], 'Librarian'],
  ['u_ad1', 'Farah Siddiqui', 'admin_staff', 'Ms.', 'Office', [], 'Office Manager'],
  ['u_ad2', 'Prakash Pillai', 'admin_staff', 'Mr.', 'Office', [], 'Accounts & Stores'],
  ['u_ad3', 'Joseph D\'Souza', 'admin_staff', 'Mr.', 'Estate', [], 'Estate Supervisor'],
  ['u_ad4', 'Rekha Yadav', 'admin_staff', 'Ms.', 'Laboratories', [], 'Laboratory Assistant'],
];
export const DEMO_USERS = { principal: 'u_pr', vice_principal: 'u_vp', coordinator: 'u_co', teacher: 'u_t04', admin_staff: 'u_ad1', student_leader: 'u_sl1' };

const TEACH = {
  ENG: { u_t01: ['6A', '6B', '7A'], u_t02: ['7B', '8A', '8B'], u_t03: ['9A', '9B', '10A', '10B'] },
  MAT: { u_t05: ['6A', '6B', '7A'], u_t06: ['7B', '8B', '9A'], u_t04: ['8A', '9B', '10A'], u_vp: ['10B'] },
  SCI: { u_t07: ['6A', '6B', '7A', '7B'], u_t08: ['8A', '8B', '9A'], u_t09: ['9B', '10A', '10B'] },
  SST: { u_t10: ['6A', '6B', '7A', '7B', '8A'], u_t11: ['8B', '9A', '9B', '10A', '10B'] },
  HIN: { u_t12: ['6A', '6B', '7A', '7B', '8A'], u_t13: ['8B', '9A', '9B', '10A', '10B'] },
  SKT: { u_t14: SECTIONS }, CS: { u_t15: ['6A', '6B', '7A', '7B', '8A'], u_t16: ['8B', '9A', '9B', '10A', '10B'] },
  PE: { u_t17: SECTIONS }, ART: { u_t18: SECTIONS }, MUS: { u_t19: SECTIONS }, LIB: { u_t20: SECTIONS },
};
const CLASS_TEACHER = { '6A': 'u_t01', '6B': 'u_t05', '7A': 'u_t07', '7B': 'u_t06', '8A': 'u_t04', '8B': 'u_t02', '9A': 'u_t08', '9B': 'u_t11', '10A': 'u_t03', '10B': 'u_t09' };
export function teacherOf(sec, subj) { for (const [t, secs] of Object.entries(TEACH[subj] || {})) if (secs.includes(sec)) return t; return null; }
function roomOf(sec, subj, t) {
  if (subj === 'CS') return t === 'u_t15' ? 'Computer Lab 1' : 'Computer Lab 2';
  return { PE: 'Sports Ground', ART: 'Art Studio', MUS: 'Music Room', LIB: 'Library' }[subj] || HOME[sec];
}

export function generateTimetable(seed = 2027) {
  let best = null;
  for (let attempt = 0; attempt < 80; attempt++) {
    const rand = rng(seed + attempt * 7919);
    const busy = new Set();
    const rem = Object.fromEntries(SECTIONS.map((s) => [s, { ...QUOTA }]));
    const tRem = {};
    for (const subj of Object.keys(TEACH)) for (const [t, secs] of Object.entries(TEACH[subj])) tRem[t] = (tRem[t] || 0) + secs.length * QUOTA[subj];
    const grid = Object.fromEntries(SECTIONS.map((s) => [s, Array.from({ length: 5 }, () => Array(8).fill(null))]));
    let holes = 0;
    for (let d = 0; d < 5; d++) {
      const dayCount = Object.fromEntries(SECTIONS.map((s) => [s, {}]));
      for (let p = 0; p < 8; p++) {
        const slotsLeft = (5 - d) * 8 - p;
        const order = [...SECTIONS].sort(() => rand() - 0.5);
        for (const sec of order) {
          let pick = null, bestScore = -1;
          for (const subj of Object.keys(QUOTA)) {
            if (rem[sec][subj] <= 0) continue;
            const t = teacherOf(sec, subj);
            if (busy.has(`${d}_${p}_${t}`)) continue;
            if ((dayCount[sec][subj] || 0) >= (PER_DAY[subj] || 1)) continue;
            const score = rem[sec][subj] / slotsLeft + (tRem[t] / Math.max(1, slotsLeft)) * 0.8 + rand() * 0.25;
            if (score > bestScore) { bestScore = score; pick = subj; }
          }
          if (!pick) { holes++; grid[sec][d][p] = { s: 'LIB', t: null, r: 'Library' }; continue; }
          const t = teacherOf(sec, pick);
          busy.add(`${d}_${p}_${t}`);
          rem[sec][pick]--; tRem[t]--;
          dayCount[sec][pick] = (dayCount[sec][pick] || 0) + 1;
          grid[sec][d][p] = { s: pick, t, r: roomOf(sec, pick, t) };
        }
      }
    }
    if (!best || holes < best.holes) best = { holes, grid };
    if (holes === 0) break;
  }
  return best.grid;
}

const GIRLS = 'Aanya Aadhya Diya Ishita Kavya Meera Myra Navya Riya Saanvi Sara Tara Anika Pari Kiara Avni Ira Siya Prisha Mahika Nitya Zara Inaya Trisha Vanya Anvi Shreya Aditi Sneha Fatima Ananya Jiya Mehak Rhea'.split(' ');
const BOYS = 'Aarav Vivaan Aditya Vihaan Arjun Reyansh Krishna Ishaan Shaurya Atharv Kabir Ayaan Dhruv Arnav Yash Kian Neil Advait Rudra Aryan Om Samar Laksh Veer Dev Harsh Pranav Siddharth Zayan Rehan Aryan Tanish Nikhil'.split(' ');
const SURNAMES = 'Sharma Verma Iyer Nair Reddy Gupta Mehta Kapoor Singh Khan Das Bose Menon Pillai Joshi Kulkarni Patel Shah Chatterjee Banerjee Rao Malhotra Bhatt Saxena Agarwal D\'Souza Fernandes Thomas Gill Sethi Mishra Tiwari Pandey Qureshi Ansari Hegde Naidu Chopra'.split(' ');
const HOUSES = ['Aravali', 'Nilgiri', 'Shivalik', 'Vindhya'];

const CHAPTERS = {
  MAT: [['Knowing Our Numbers', 'Whole Numbers', 'Integers', 'Fractions and Decimals', 'Algebra', 'Ratio and Proportion', 'Lines and Angles', 'Triangles', 'Perimeter and Area', 'Data Handling'],
    ['Real Numbers', 'Polynomials', 'Linear Equations in Two Variables', 'Quadratic Equations', 'Arithmetic Progressions', 'Triangles', 'Coordinate Geometry', 'Trigonometry', 'Surface Areas and Volumes', 'Statistics', 'Probability']],
  SCI: [['Food and Nutrition', 'Materials Around Us', 'Living Organisms', 'Motion and Measurement', 'Light and Shadows', 'Electricity and Circuits', 'Water', 'Air Around Us', 'Changes Around Us', 'Garbage In, Garbage Out'],
    ['Matter in Our Surroundings', 'Atoms and Molecules', 'The Fundamental Unit of Life', 'Tissues', 'Motion', 'Force and Laws of Motion', 'Gravitation', 'Work and Energy', 'Sound', 'Natural Resources']],
  ENG: [['A Tale of Two Birds', 'The Friendly Mongoose', 'The Shepherd\'s Treasure', 'Grammar: Tenses', 'Poem: The Squirrel', 'Notice Writing', 'Grammar: Voice', 'Letter Writing', 'Reading Comprehension', 'Story Writing'],
    ['The Fun They Had', 'The Sound of Music', 'The Road Not Taken', 'Wind', 'Grammar: Determiners', 'Grammar: Modals', 'Formal Letters', 'Article Writing', 'Literature: Supplementary Reader', 'Unseen Passages']],
  SST: [['What, Where, How and When?', 'On the Trail of the Earliest People', 'The Earth in the Solar System', 'Globe: Latitudes and Longitudes', 'Understanding Diversity', 'Kingdoms, Kings and an Early Republic', 'Major Domains of the Earth', 'Local Government', 'Rural Livelihoods', 'Our Country: India'],
    ['The French Revolution', 'Socialism in Europe', 'India: Size and Location', 'Physical Features of India', 'What is Democracy?', 'Constitutional Design', 'The Story of Village Palampur', 'People as Resource', 'Drainage', 'Electoral Politics']],
  HIN: [['वह चिड़िया जो', 'बचपन', 'नादान दोस्त', 'चाँद से थोड़ी-सी गप्पें', 'व्याकरण: संज्ञा', 'पत्र लेखन', 'अपठित गद्यांश', 'निबंध लेखन', 'साथी हाथ बढ़ाना', 'ऐसे-ऐसे'],
    ['दो बैलों की कथा', 'ल्हासा की ओर', 'उपभोक्तावाद की संस्कृति', 'साँवले सपनों की याद', 'व्याकरण: समास', 'व्याकरण: अलंकार', 'पत्र लेखन', 'अनुच्छेद लेखन', 'कबीर की साखियाँ', 'वाख']],
};

export function blankWorkspace(info = {}) {
  const now = Date.now();
  const today = iso();
  const year = Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < 4 ? 1 : 0);
  const users = [
    ['u_pr', info.principalName || 'Principal', 'principal', '', 'Leadership', [], 'Principal'],
    ['u_vp', 'Vice Principal', 'vice_principal', '', 'Leadership', [], 'Vice Principal'],
    ['u_co', 'Academic Coordinator', 'coordinator', '', 'Academics', [], 'Coordinator'],
    ['u_t04', 'Teacher', 'teacher', '', 'Teaching', [], 'Teacher'],
    ['u_ad1', 'Office Manager', 'admin_staff', '', 'Office', [], 'Office Manager'],
  ].map(([id, name, role, salutation, department, subjects, title]) => ({ id, name, role, salutation, department, subjects, title, createdAt: now, updatedAt: now }));
  users.push({ id: 'u_sl1', name: 'Student Leader', role: 'student_leader', title: 'Student Council', department: 'Student Council', createdAt: now, updatedAt: now });
  return {
    settings: [
      { id: 'workspace', schoolName: info.schoolName || 'New School', shortName: info.shortName || 'School', motto: '', session: '2027–28', sessionStart: `${year}-04-01`, sessionEnd: `${year + 1}-03-31`, timezone: 'Asia/Kolkata', theme: 'lavender', address: '', phone: '', createdAt: now, updatedAt: now },
      { id: 'permissions', overrides: {}, createdAt: now, updatedAt: now },
    ],
    users, students: [], sections: [], timetable: [],
    notifPrefs: users.map((u) => defaultPref(u, now)),
    emailTemplates: TEMPLATES.map((t) => ({ ...t, createdAt: now, updatedAt: now })),
    audit: [{ id: 'a_' + now, at: now, userId: 'u_pr', role: 'principal', action: 'create', coll: 'settings', recId: 'workspace', summary: 'Workspace created', createdAt: now, updatedAt: now }],
  };
}

function defaultPref(u, now) {
  const lead = ['principal', 'vice_principal'].includes(u.role);
  return { id: u.id, email: '', morning: { on: true, time: '07:00' }, eod: { on: u.role === 'teacher', time: '16:30' }, principal: { on: lead, time: '17:00' }, roomChanges: { on: true }, reminders: { on: true }, substitutions: { on: true }, approvals: { on: true }, emergencies: { on: true }, inApp: true, createdAt: now, updatedAt: now };
}

const TEMPLATES = [
  { id: 'tpl_ptm', name: 'PTM invitation', category: 'parents', subject: 'Parent–Teacher Meeting on {{date}}', body: 'Dear Parent,\n\nYou are warmly invited to the Parent–Teacher Meeting for **{{class}}** on **{{date}}**.\n\n- Please arrive 5 minutes before your slot\n- Bring the student diary\n- Report card discussions will take about 10 minutes\n\nWarm regards,\n{{sender}}\n{{school}}' },
  { id: 'tpl_room', name: 'Classroom change', category: 'staff', subject: 'Room change today: {{class}}', body: 'Dear {{first_name}},\n\nPlease note a classroom change for **{{class}}** today. The class will meet in **{{room}}** instead of its usual room.\n\nThank you,\n{{sender}}' },
  { id: 'tpl_hw', name: 'Homework reminder', category: 'parents', subject: 'Homework reminder for {{class}}', body: 'Dear Parent,\n\nThis is a gentle reminder that the following homework is due on **{{date}}**:\n\n- {{homework}}\n\nThank you for your support.\n{{sender}}' },
  { id: 'tpl_absent', name: 'Absence notice to parents', category: 'parents', subject: 'Absence today: {{student}}', body: 'Dear Parent,\n\nWe noticed that **{{student}}** of {{class}} was marked absent today ({{date}}). If this was planned, please send a leave note in the diary. If not, kindly contact the school office.\n\nRegards,\n{{sender}}\n{{school}}' },
  { id: 'tpl_emergency', name: 'Emergency notice', category: 'staff', subject: 'Important: {{title}}', body: 'Dear colleagues,\n\n**{{title}}**\n\n{{details}}\n\nPlease acknowledge in School OS.\n\n{{sender}}' },
  { id: 'tpl_meeting', name: 'Meeting invitation', category: 'staff', subject: 'Meeting: {{title}} on {{date}}', body: 'Dear {{first_name}},\n\nYou are invited to **{{title}}** on {{date}} at {{time}} in {{room}}.\n\nAgenda:\n- Review of the week\n- Upcoming events\n- Any other business\n\n{{sender}}' },
  { id: 'tpl_blank', name: 'Blank message', category: 'general', subject: '', body: 'Dear {{first_name}},\n\n\n\nRegards,\n{{sender}}' },
];

const MOTHERS = ['Sunita', 'Kavita', 'Priya', 'Anjali', 'Meena', 'Rekha', 'Deepa', 'Neha', 'Pooja', 'Shalini', 'Farah', 'Lakshmi', 'Swati', 'Rina', 'Geeta'];
const FATHERS = ['Rajesh', 'Suresh', 'Amit', 'Vikram', 'Sanjay', 'Manoj', 'Rahul', 'Anil', 'Deepak', 'Imran', 'Arvind', 'Prakash', 'Harish', 'Naveen', 'Joseph'];
export function seedWorkspace(info = {}) {
  const rand = rng(20270401);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const guardianName = (student) => { const mother = rand() < 0.55; return `${mother ? 'Mrs.' : 'Mr.'} ${pick(mother ? MOTHERS : FATHERS)} ${student.split(' ').slice(-1)[0]}`; };
  const now = Date.now();
  const T = iso();
  const colls = {};
  const put = (c, rec) => { const r = { createdAt: now, updatedAt: now, ...rec }; (colls[c] ||= []).push(r); return r; };
  const V = makeView(colls);
  const D0 = weekday(T) < 5 ? T : addDays(T, 7 - weekday(T)); // focus school day
  const year = Number(T.slice(0, 4)) - (Number(T.slice(5, 7)) < 4 ? 1 : 0);

  put('settings', { id: 'workspace', schoolName: info.schoolName || 'Greenfield Valley Public School', shortName: 'GVPS', motto: 'Learn · Lead · Serve', session: '2027–28', sessionStart: `${year}-04-01`, sessionEnd: `${year + 1}-03-31`, timezone: 'Asia/Kolkata', theme: 'lavender', address: '14 Orchard Lane, Sector 9, Riverside City (fictional)', phone: '+91 00000 12345', demo: true });
  put('settings', { id: 'permissions', overrides: {} });

  // ---- holidays first, so school-day maths below respects them
  for (const y of [year, year + 1]) {
    put('events', { id: `hol_rd_${y}`, title: 'Republic Day', date: `${y}-01-26`, category: 'Holiday', venue: 'School closed' });
    put('events', { id: `hol_id_${y}`, title: 'Independence Day (flag hoisting 8 AM)', date: `${y}-08-15`, category: 'Holiday', venue: 'Main ground' });
    put('events', { id: `hol_gj_${y}`, title: 'Gandhi Jayanti', date: `${y}-10-02`, category: 'Holiday', venue: 'School closed' });
    put('events', { id: `hol_xm_${y}`, title: 'Christmas', date: `${y}-12-25`, category: 'Holiday', venue: 'School closed' });
  }
  const wb = addDays(T, 18 - weekday(T)); // a Saturday ~2.5 weeks ahead
  put('events', { id: 'hol_winter', title: 'Winter Break', date: addDays(wb, 2), endDate: addDays(wb, 8), category: 'Holiday', venue: 'School closed' });

  // ---- staff & student leaders
  for (const [id, name, role, salutation, department, subjects, title] of STAFF) {
    const first = name.split(' ')[0].toLowerCase(), last = name.split(' ').slice(-1)[0].toLowerCase().replace(/[^a-z]/g, '');
    put('users', { id, name, role, salutation, department, subjects, title, email: `${first}.${last}@greenfield.example`, phone: `+91 9${String(100000000 + Math.floor(rand() * 899999999)).slice(0, 9)}`, room: role === 'teacher' ? `Staffroom ${pick(['A', 'B'])}` : role === 'admin_staff' ? 'Front Office' : 'Admin Block', classTeacherOf: Object.keys(CLASS_TEACHER).find((k) => CLASS_TEACHER[k] === id) || null, joined: `${2008 + Math.floor(rand() * 16)}-0${1 + Math.floor(rand() * 8)}-01` });
  }
  // ---- sections & students
  const forced = { '10A': [['Aanya Sharma', 'F']], '10B': [['Kabir Mehta', 'M']], '8A': [['Ishita Rao', 'F'], ['Vihaan Kapoor', 'M'], ['Aarav Gill', 'M']] };
  const students = {};
  for (const sec of SECTIONS) {
    put('sections', { id: sec, name: `Class ${sec.slice(0, -1)}-${sec.slice(-1)}`, grade: Number(sec.slice(0, -1)), room: HOME[sec], classTeacherId: CLASS_TEACHER[sec] });
    const names = new Set((forced[sec] || []).map((f) => f[0]));
    const gender = Object.fromEntries((forced[sec] || []).map((f) => [f[0], f[1]]));
    while (names.size < 25) { const g = rand() < 0.5 ? 'F' : 'M'; const n = `${pick(g === 'F' ? GIRLS : BOYS)} ${pick(SURNAMES)}`; if (!names.has(n)) { names.add(n); gender[n] = g; } }
    students[sec] = [...names].sort().map((n, i) => {
      const id = `s_${sec}_${String(i + 1).padStart(2, '0')}`;
      const ability = Math.max(0.3, Math.min(0.97, 0.68 + (rand() + rand() + rand() - 1.5) * 0.28));
      const rec = put('students', { id, name: n, section: sec, roll: i + 1, gender: gender[n], house: pick(HOUSES), guardian: guardianName(n), guardianPhone: `+91 8${String(Math.floor(rand() * 1e9)).padStart(9, '0')}`, guardianEmail: `parent.${id.toLowerCase()}@greenfield.example`, dob: `${2027 - Number(sec.slice(0, -1)) - 6}-${String(1 + Math.floor(rand() * 12)).padStart(2, '0')}-${String(1 + Math.floor(rand() * 28)).padStart(2, '0')}`, _ability: ability, chronic: rand() < 0.06 });
      return rec;
    });
  }
  const sid = (sec, name) => students[sec].find((s) => s.name === name)?.id;
  put('users', { id: 'u_sl1', name: 'Aanya Sharma', role: 'student_leader', title: 'Head Girl · Class 10-A', department: 'Student Council', studentId: sid('10A', 'Aanya Sharma'), section: '10A', email: 'aanya.sharma@student.greenfield.example' });
  put('users', { id: 'u_sl2', name: 'Kabir Mehta', role: 'student_leader', title: 'Head Boy · Class 10-B', department: 'Student Council', studentId: sid('10B', 'Kabir Mehta'), section: '10B', email: 'kabir.mehta@student.greenfield.example' });
  put('users', { id: 'u_sl3', name: 'Ishita Rao', role: 'student_leader', title: 'Class Monitor · Class 8-A', department: 'Student Council', studentId: sid('8A', 'Ishita Rao'), section: '8A', email: 'ishita.rao@student.greenfield.example' });

  // ---- timetable
  const grid = generateTimetable();
  for (const sec of SECTIONS) put('timetable', { id: sec, grid: grid[sec] });

  // ---- notification prefs, templates
  for (const u of colls.users) put('notifPrefs', defaultPref(u, now));
  for (const t of TEMPLATES) put('emailTemplates', t);
  put('emailDrafts', { id: 'dr_1', by: 'u_ad1', subject: 'PTM reminder for Classes 8–10', body: TEMPLATES[0].body, template: 'tpl_ptm', to: [], note: 'Waiting for final slot list' });

  // ---- school days & check-ins
  const past = schoolDaysBack(V, addDays(D0, -1), 22);
  const staff = colls.users.filter((u) => u.role !== 'student_leader');
  for (const d of past.slice(-10)) for (const u of staff) {
    const r = rand();
    if (r < 0.03) { put('checkins', { id: `${d}_${u.id}`, userId: u.id, date: d, status: 'Absent', note: 'Unplanned absence' }); continue; }
    const mins = 7 * 60 + 18 + Math.floor(rand() * (r < 0.12 ? 45 : 27));
    const hh = `0${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')}`;
    put('checkins', { id: `${d}_${u.id}`, userId: u.id, date: d, inAt: hh, outAt: `15:${String(Math.floor(rand() * 40)).padStart(2, '0')}`, status: mins > 465 ? 'Late' : 'On time', method: pick(['App', 'App', 'Front desk']) });
  }

  // ---- leaves (approved ones drive today's substitutions)
  const trail = (steps) => steps.map(([by, role, action, note, at]) => ({ by, role, action, note, at }));
  put('leaves', { id: 'lv_1', userId: 'u_t07', createdBy: 'u_t07', type: 'Sick leave', from: D0, to: D0, reason: 'Viral fever; medical certificate to follow.', wf: { status: 'approved', step: 2, trail: trail([['u_co', 'coordinator', 'approve', 'Recommended', ts(addDays(D0, -1), '18:10')], ['u_vp', 'vice_principal', 'approve', 'Approved. Covers arranged.', ts(addDays(D0, -1), '19:02')]]) } });
  put('leaves', { id: 'lv_2', userId: 'u_t13', createdBy: 'u_t13', type: 'Casual leave', from: D0, to: nextSchoolDay(V, D0), reason: 'Family wedding out of town.', wf: { status: 'approved', step: 2, trail: trail([['u_co', 'coordinator', 'approve', '', ts(addDays(D0, -6))], ['u_pr', 'principal', 'approve', 'Approved', ts(addDays(D0, -5))]]) } });
  put('leaves', { id: 'lv_3', userId: 'u_t10', createdBy: 'u_t10', type: 'Casual leave', from: addDays(D0, 7), to: addDays(D0, 7), reason: 'Bank and property registration work.', wf: { status: 'pending', step: 0, trail: [] } });
  put('leaves', { id: 'lv_4', userId: 'u_t02', createdBy: 'u_t02', type: 'Earned leave', from: addDays(D0, 10), to: addDays(D0, 12), reason: 'Sister\'s wedding in Kochi.', wf: { status: 'pending', step: 1, trail: trail([['u_co', 'coordinator', 'approve', 'Recommended. PT2 papers already submitted.', ts(addDays(D0, -1), '15:20')]]) } });
  put('leaves', { id: 'lv_5', userId: 'u_t04', createdBy: 'u_t04', type: 'Casual leave', from: past[4], to: past[4], reason: 'Personal work.', wf: { status: 'approved', step: 2, trail: trail([['u_co', 'coordinator', 'approve', '', ts(past[2])], ['u_vp', 'vice_principal', 'approve', '', ts(past[2])]]) } });
  put('leaves', { id: 'lv_6', userId: 'u_t15', createdBy: 'u_t15', type: 'Duty leave', from: addDays(D0, 3), to: addDays(D0, 3), reason: 'CBSE coding workshop (resource person).', wf: { status: 'pending', step: 0, trail: [] } });

  // ---- check-ins for the focus day
  if (D0 === T) {
    for (const u of staff) {
      if (['u_t07', 'u_t13', 'u_t04', 'u_t19'].includes(u.id)) continue;
      const mins = 7 * 60 + 15 + Math.floor(rand() * 32);
      put('checkins', { id: `${T}_${u.id}`, userId: u.id, date: T, inAt: `0${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')}`, status: mins > 465 ? 'Late' : 'On time', method: 'App' });
    }
  }

  // ---- room changes affecting the demo teacher and others
  const w0 = weekday(D0);
  let rSec = '8A', p8A = grid['8A'][w0].findIndex((s) => s.t === 'u_t04');
  if (p8A < 0) for (const sec of ['9B', '10A']) { const i = grid[sec][w0].findIndex((s) => s.t === 'u_t04'); if (i >= 0) { rSec = sec; p8A = i; break; } }
  if (p8A >= 0) put('roomChanges', { id: 'rc_1', date: D0, sectionId: rSec, period: p8A + 1, fromRoom: HOME[rSec], toRoom: 'AV Room', reason: `Smart board in ${HOME[rSec]} under repair`, by: 'u_ad1', notified: true });
  const p9B = grid['9B'][w0].findIndex((s) => s.s === 'SCI');
  if (p9B >= 0) put('roomChanges', { id: 'rc_2', date: D0, sectionId: '9B', period: p9B + 1, fromRoom: 'R-204', toRoom: 'Science Lab B', reason: 'Practical: osmosis in potato strips', by: 'u_co', notified: true });
  put('roomChanges', { id: 'rc_3', date: nextSchoolDay(V, D0), sectionId: '6B', period: 'all', fromRoom: 'R-102', toRoom: 'Activity Hall', reason: 'Painting work in R-102', by: 'u_ad3', notified: false });

  // ---- substitutions: arrange most covers, leave some open for the demo
  const unc = uncoveredPeriods(V, D0);
  unc.forEach((u, i) => {
    if (i % 3 === 2) return;
    let cand = rankSubstitutes(V, D0, u.period, u.subject, u.sectionId);
    if (i === 0) cand = [...cand.filter((c) => c.user.id === 'u_t04'), ...cand];
    if (cand[0]) put('substitutions', { id: `sb_${D0}_${u.sectionId}_${u.period}`, date: D0, period: u.period, sectionId: u.sectionId, subject: u.subject, absentId: u.absentId, subId: cand[0].user.id, status: 'Assigned', by: 'u_vp', note: 'Worksheet left with class monitor' });
  });
  for (const d of past.slice(-8)) {
    for (let k = 0; k < 3; k++) {
      const sec = pick(SECTIONS), per = 1 + Math.floor(rand() * 8), slot = grid[sec][weekday(d)][per - 1];
      const c = rankSubstitutes(V, d, per, slot.s, sec).filter((x) => x.user.id !== slot.t)[0];
      if (c && slot.t) put('substitutions', { id: `sb_${d}_${sec}_${per}`, date: d, period: per, sectionId: sec, subject: slot.s, absentId: slot.t, subId: c.user.id, status: 'Completed', by: 'u_vp' });
    }
  }

  // ---- student attendance: 22 past days + most classes today
  const attDays = D0 === T ? [...past, T] : past;
  for (const d of attDays) for (const sec of SECTIONS) {
    if (d === T && ['8A', '6B', '9A'].includes(sec)) continue;
    const marks = {};
    for (const s of students[sec]) { const r = rand(); const pa = s.chronic ? 0.2 : 0.045; marks[s.id] = r < pa ? 'A' : r < pa + 0.025 ? 'L' : 'P'; }
    put('attendance', { id: `${sec}_${d}`, sectionId: sec, date: d, marks, takenBy: CLASS_TEACHER[sec], takenAt: ts(d, '08:1' + Math.floor(rand() * 9)) });
  }

  // ---- exams, marks
  put('examSeries', { id: 'ex_pt1', name: 'Periodic Test 1', max: 40, status: 'Results published', from: addDays(D0, -95) });
  put('examSeries', { id: 'ex_hy', name: 'Half-Yearly Examination', max: 80, status: 'Results published', from: addDays(D0, -40) });
  put('examSeries', { id: 'ex_ut3', name: 'Unit Test 3', max: 25, status: 'Marks entry open', from: addDays(D0, -4) });
  put('examSeries', { id: 'ex_pt2', name: 'Periodic Test 2', max: 40, status: 'Scheduled', from: addDays(D0, 5) });
  const MAIN = ['ENG', 'MAT', 'SCI', 'SST', 'HIN'];
  const offs = {};
  for (const s of colls.students) offs[s.id] = Object.fromEntries(MAIN.map((m) => [m, (rand() - 0.5) * 0.18]));
  for (const [ex, max, trend] of [['ex_pt1', 40, 0], ['ex_hy', 80, 0.02], ['ex_ut3', 25, 0.03]]) {
    for (const sec of SECTIONS) for (const subj of MAIN) {
      const teacher = teacherOf(sec, subj);
      const isDraft = ex === 'ex_ut3' && (teacher === 'u_t04' || rand() < 0.3);
      const marks = {};
      students[sec].forEach((s, i) => {
        if (isDraft && i >= 11) return;
        if (rand() < 0.02) { marks[s.id] = 'AB'; return; }
        const v = Math.max(0.08, Math.min(1, s._ability + offs[s.id][subj] + trend + (rand() - 0.5) * 0.16));
        marks[s.id] = Math.round(v * max * 2) / 2;
      });
      put('marks', { id: `${ex}_${sec}_${subj}`, examId: ex, sectionId: sec, subject: subj, max, marks, teacherId: teacher, status: ex === 'ex_ut3' ? (isDraft ? 'Draft' : 'Submitted') : 'Locked' });
    }
  }
  // exam schedule for PT2 (one subject a day, grades 6–10) + invigilation
  const examDays = []; let d = addDays(D0, 5);
  while (examDays.length < 5) { if (isSchoolDay(V, d)) examDays.push(d); d = addDays(d, 1); }
  const dutyCount = {};
  MAIN.forEach((subj, i) => {
    for (const g of [6, 7, 8, 9, 10]) {
      const secs = SECTIONS.filter((s) => s.startsWith(String(g)) && s.length === String(g).length + 1);
      const paper = put('exams', { id: `pp_${subj}_${g}`, seriesId: 'ex_pt2', title: `PT2 · ${({ ENG: 'English', MAT: 'Mathematics', SCI: 'Science', SST: 'Social Science', HIN: 'Hindi' })[subj]} · Class ${g}`, subject: subj, grade: g, sections: secs, date: examDays[i], start: '08:15', end: '09:45', max: 40, status: 'Scheduled', paperSetter: teacherOf(secs[0], subj), paperStatus: rand() < 0.7 ? 'Received' : 'Awaited' });
      for (const sec of secs) {
        const avoid = new Set(secs.map((s) => teacherOf(s, subj)));
        const pool = staff.filter((u) => u.role === 'teacher' && !avoid.has(u.id) && !['u_t07', 'u_t13'].includes(u.id)).sort((a, b) => (dutyCount[a.id] || 0) - (dutyCount[b.id] || 0) || a.id.localeCompare(b.id));
        const inv = pool.find((u) => !colls.invigilation?.some((x) => x.date === examDays[i] && x.invigilatorId === u.id));
        dutyCount[inv.id] = (dutyCount[inv.id] || 0) + 1;
        put('invigilation', { id: `iv_${paper.id}_${sec}`, paperId: paper.id, paperTitle: paper.title, date: examDays[i], start: '08:10', end: '09:50', room: HOME[sec], sectionId: sec, invigilatorId: inv.id, status: 'Assigned' });
      }
    }
  });

  // ---- syllabus
  const expected = Math.max(0.1, Math.min(0.95, (new Date(T) - new Date(`${year}-04-01`)) / (new Date(`${year + 1}-03-31`) - new Date(`${year}-04-01`))));
  for (const sec of SECTIONS) for (const subj of MAIN) {
    const list = CHAPTERS[subj][Number(sec.slice(0, -1)) >= 9 ? 1 : 0];
    const behind = (sec === '9A' && subj === 'SCI') || (sec === '7B' && subj === 'SST') || (sec === '10B' && subj === 'MAT');
    const frac = Math.max(0.05, Math.min(1, expected + (behind ? -0.28 : (rand() - 0.45) * 0.2)));
    const done = Math.floor(frac * list.length);
    put('syllabus', { id: `${sec}_${subj}`, sectionId: sec, subject: subj, teacherId: teacherOf(sec, subj), chapters: list.map((title, i) => ({ n: i + 1, title, status: i < done ? 'Completed' : i === done ? 'In progress' : 'Not started', doneOn: i < done ? addDays(T, -Math.round((done - i) * 14 + rand() * 6)) : null })) });
  }

  // ---- homework
  const hw = [
    ['8A', 'MAT', 'Exercise 6.3: Questions 1–12', 'Solve in the homework notebook. Show all steps for word problems.', -1, 1],
    ['9B', 'MAT', 'Worksheet: Coordinate Geometry', 'Plot all points on graph paper and paste in notebook.', -2, 0],
    ['10A', 'MAT', 'Sample paper 2: Section A', 'Attempt in 45 minutes; self-check with the answer key on Friday.', 0, 3],
    ['8A', 'ENG', 'Diary entry: A day without electricity', '150–180 words, in the English notebook.', -1, 2],
    ['6A', 'SCI', 'Label the parts of a flower', 'Draw and label in the Science notebook.', -3, -1],
    ['7B', 'SST', 'Map work: Major rivers of India', 'Use the outline map provided in class.', -2, 1],
    ['9A', 'SCI', 'Numericals on motion', 'Q 1–10 from the textbook exercise.', 0, 2],
    ['10B', 'HIN', 'अनुच्छेद लेखन: समय का महत्व', '120 शब्दों में लिखिए।', -1, 2],
    ['8B', 'CS', 'Scratch project: Traffic light', 'Upload screenshot to the class folder.', -4, 0],
    ['6B', 'ENG', 'Read Chapter 4 aloud with a parent', 'Parent to sign the diary.', 0, 1],
  ];
  hw.forEach(([sec, subj, title, details, a, due], i) => {
    const subs = {};
    if (due <= 0) for (const s of students[sec]) subs[s.id] = rand() < 0.86 ? 'Done' : rand() < 0.5 ? 'Late' : 'Missing';
    put('homework', { id: `hw_${i + 1}`, sectionId: sec, subject: subj, title, details, assignedOn: addDays(D0, a), due: addDays(D0, due), teacherId: teacherOf(sec, subj), submissions: subs, createdBy: teacherOf(sec, subj) });
  });

  // ---- exercise books (chain of custody)
  const atISO = (date, hhmm) => `${date}T${hhmm}`;
  const mkRound = (id, sec, subj, notebook, title, collected, dueReturn, stage, extra = {}) => {
    const teacher = teacherOf(sec, subj);
    const monitor = sec === '8A' ? 'Ishita Rao (Class Monitor)' : `${students[sec][2].name} (Class Monitor)`;
    const entries = {}, log = [];
    const list = students[sec];
    list.forEach((s, i) => {
      let st = 'submitted';
      if ((extra.missing || []).includes(s.name)) st = 'missing';
      else if ((extra.pending || []).includes(s.name)) st = 'pending';
      else if (stage >= 2 && i < Math.floor(list.length * (stage >= 3 ? 1 : 0.6))) st = stage >= 3 ? 'returned' : 'corrected';
      entries[s.id] = { st, at: atISO(collected, '08:55'), note: '' };
      if (st !== 'pending' && st !== 'missing') log.push({ at: ts(collected, '08:55'), atISO: atISO(collected, '08:55'), by: teacher, sid: s.id, action: 'submitted', note: 'Counted in monitor hand-over' });
      if (st === 'corrected' || st === 'returned') log.push({ at: ts(addDays(collected, 1), '13:10'), atISO: atISO(addDays(collected, 1), '13:10'), by: teacher, sid: s.id, action: 'corrected', note: '' });
      if (st === 'returned') { entries[s.id].at = atISO(addDays(collected, 2), '08:50'); log.push({ at: ts(addDays(collected, 2), '08:50'), atISO: atISO(addDays(collected, 2), '08:50'), by: teacher, sid: s.id, action: 'returned', note: 'Returned in class, received by student' }); }
      if (st === 'missing') { entries[s.id].note = 'Not in the bundle at hand-over'; log.push({ at: ts(collected, '09:00'), atISO: atISO(collected, '09:00'), by: teacher, sid: s.id, action: 'missing', note: 'Not in the bundle at hand-over; student informed' }); }
    });
    const count = Object.values(entries).filter((e) => e.st !== 'pending' && e.st !== 'missing').length;
    const custody = [
      { at: ts(collected, '08:50'), from: 'Students of ' + sec, to: monitor, count, note: 'Collected at start of period', ack: true },
      { at: ts(collected, '08:55'), from: monitor, to: V.get('users', teacher)?.name, count, note: 'Counted together at the staffroom door', ack: true },
      { at: ts(collected, '09:05'), from: V.get('users', teacher)?.name, to: 'Staffroom B · Cupboard 3', count, note: 'Locked shelf', ack: true },
    ];
    if (stage >= 3) custody.push({ at: ts(addDays(collected, 2), '08:50'), from: V.get('users', teacher)?.name, to: 'Students of ' + sec, count, note: 'Distributed in class', ack: true });
    const rec = put('exbooks', { id, sectionId: sec, subject: subj, notebook, title, collectedOn: collected, dueReturn, teacherId: teacher, entries, custody, log, closed: stage >= 3, createdBy: teacher });
    if (extra.dispute) {
      const s = list.find((x) => x.name === extra.dispute);
      rec.entries[s.id] = { st: 'pending', at: atISO(collected, '08:55'), note: 'Student says it was handed in on Monday', dispute: true };
      rec.log.push({ at: ts(addDays(collected, 1), '10:40'), atISO: atISO(addDays(collected, 1), '10:40'), by: teacher, sid: s.id, action: 'dispute', note: 'Student says the notebook was submitted. Hand-over count was ' + count + ' and the name was not on the monitor\'s list.' });
    }
    return rec;
  };
  mkRound('xb_1', '8A', 'MAT', 'Classwork', 'Ch 6 Algebra: Ex 6.1–6.2', addDays(D0, -2), nextSchoolDay(V, D0), 2, { missing: ['Aarav Gill'], dispute: 'Vihaan Kapoor' });
  mkRound('xb_2', '9B', 'MAT', 'Homework', 'Coordinate Geometry worksheet', addDays(D0, -9), addDays(D0, -6), 3);
  mkRound('xb_3', '10A', 'MAT', 'Classwork', 'Trigonometry identities', addDays(D0, -1), addDays(D0, 2), 1, { pending: [students['10A'][7].name] });
  mkRound('xb_4', '8A', 'ENG', 'Homework', 'Diary entry & grammar ex.', addDays(D0, -3), addDays(D0, -1), 2);
  mkRound('xb_5', '6A', 'SCI', 'Classwork', 'Plants: parts and functions', addDays(D0, -6), addDays(D0, -3), 3);
  mkRound('xb_6', '9A', 'SCI', 'Lab record', 'Experiments 1–4', addDays(D0, -5), addDays(D0, -1), 2, { missing: [students['9A'][14].name, students['9A'][20].name] });
  mkRound('xb_7', '7B', 'SST', 'Classwork', 'Map work and Q/A Ch 3', addDays(D0, -2), addDays(D0, 1), 1);
  mkRound('xb_8', '10B', 'HIN', 'Classwork', 'व्याकरण: समास', addDays(D0, -8), addDays(D0, -5), 3);

  // ---- lesson plans
  const lp = [
    ['u_t04', '8A', 'MAT', 'Linear equations: word problems', 'approved'], ['u_t04', '9B', 'MAT', 'Section formula introduction', 'returned'],
    ['u_t04', '10A', 'MAT', 'Heights and distances (activity with clinometer)', 'pending'], ['u_t05', '6A', 'MAT', 'Fractions on a number line', 'pending'],
    ['u_t08', '9A', 'SCI', 'Newton\'s second law with trolley experiment', 'pending'], ['u_t01', '7A', 'ENG', 'Reading for gist: The Squirrel', 'approved'],
    ['u_t11', '10A', 'SST', 'Federalism: case study debate', 'approved'], ['u_t12', '8A', 'HIN', 'पत्र लेखन: औपचारिक पत्र', 'draft'],
    ['u_t09', '10B', 'SCI', 'Life processes: nutrition models', 'approved'], ['u_t03', '9A', 'ENG', 'The Road Not Taken: poetic devices', 'pending'],
  ];
  lp.forEach(([t, sec, subj, topic, st], i) => put('lessonPlans', {
    id: `lp_${i + 1}`, teacherId: t, createdBy: t, sectionId: sec, subject: subj, week: addDays(D0, -weekday(D0) + (st === 'approved' ? -7 : 7)), topic,
    objectives: 'Students will be able to explain the concept, apply it to two unseen problems, and explain their reasoning to a partner.',
    activities: 'Warm-up quiz (5 min) → guided explanation with examples (15 min) → pair practice (12 min) → exit ticket (8 min).',
    resources: 'Textbook, worksheet, smart board slides', assessment: 'Exit ticket with 3 graded questions; homework from the exercise.',
    wf: st === 'draft' ? null : { status: st === 'returned' ? 'returned' : st, step: 0, trail: st === 'pending' ? [] : [{ by: 'u_co', role: 'coordinator', action: st === 'returned' ? 'return' : 'approve', note: st === 'returned' ? 'Please add a differentiated task for slower learners and the time split for the activity.' : 'Well structured.', at: ts(addDays(D0, -2)) }] },
    status: st === 'draft' ? 'Draft' : undefined,
  }));

  // ---- messages
  const msg = (by, minsAgo, text) => ({ id: 'm' + Math.floor(rand() * 1e9), by, at: now - minsAgo * 60e3, text });
  put('threads', { id: 'th_staff', kind: 'channel', title: 'Staffroom', members: staff.map((u) => u.id), posts: [msg('u_vp', 190, 'Good morning all. Ms. Ghosh and Mr. Dubey are on leave today; covers are in School OS under Substitutions.'), msg('u_t17', 150, 'Sports Day house practice after lunch on the main ground. Class teachers, please send the selected students.'), msg('u_ad1', 75, 'The photocopier in Staffroom B is working again. Please collect PT2 copies from the office by Friday.'), msg('u_t03', 40, 'Has anyone seen the 10A English register? It was on the corner table.')] });
  put('threads', { id: 'th_lead', kind: 'channel', title: 'Leadership', members: ['u_pr', 'u_vp', 'u_co'], posts: [msg('u_pr', 300, 'Please make sure every class has attendance in by 8:30 this week. The board visit is on Monday.'), msg('u_co', 260, 'Syllabus for 9A Science is running behind. I will meet Mr. Sethi today.'), msg('u_vp', 30, 'Two leave requests are waiting for final approval.')] });
  put('threads', { id: 'th_math', kind: 'channel', title: 'Mathematics Department', members: ['u_t04', 'u_t05', 'u_t06', 'u_vp', 'u_co', 'u_t16'], posts: [msg('u_t06', 600, 'PT2 papers: please share the blueprint by Thursday.'), msg('u_t04', 580, 'Class 9 and 10 blueprints are uploaded to Documents.'), msg('u_t05', 120, 'Can we swap periods on Friday? I have the Class 6 field trip.')] });
  put('threads', { id: 'th_dm1', kind: 'dm', members: ['u_co', 'u_t04'], posts: [msg('u_co', 95, 'Rohan, your lesson plan on section formula needs a small revision. Comments are in Lesson Plans.'), msg('u_t04', 80, 'Thanks Kavita, I will update it today.')] });
  put('threads', { id: 'th_dm2', kind: 'dm', members: ['u_pr', 'u_vp'], posts: [msg('u_pr', 55, 'Arjun, can you look at the lab double-booking complaint from Ms. Qureshi?'), msg('u_vp', 50, 'Yes. Lab bookings now go through School OS, so it should not repeat.')] });
  put('threads', { id: 'th_sc', kind: 'channel', title: 'Student Council', members: ['u_vp', 'u_sl1', 'u_sl2', 'u_sl3', 'u_t17'], posts: [msg('u_vp', 400, 'Council members: assembly on Road Safety is on Friday. Aanya to lead.'), msg('u_sl1', 380, 'Noted, Sir. We will share the script by Wednesday.')] });

  // ---- announcements & notices
  const ann = (id, title, body, audience, by, daysAgo, pinned = false, acks = []) => put('announcements', { id, title, body, audience, by, at: now - daysAgo * 86400e3, pinned, acks: Object.fromEntries(acks.map((u) => [u, now - daysAgo * 80e6])) });
  ann('an_1', 'Winter uniform from Monday', 'Students will wear the full winter uniform (navy blazer, grey trousers/skirt, house sweater) from Monday. Class teachers, please remind students in the diary.', 'Everyone', 'u_pr', 2, true, ['u_vp', 'u_co', 'u_t01', 'u_t03', 'u_t05', 'u_t06', 'u_t08', 'u_t09', 'u_ad1']);
  ann('an_2', 'PT2 question papers due Friday', 'All PT2 question papers and marking schemes are due with the Academic Coordinator by Friday, 3 PM. Use the template in Documents.', 'Teachers', 'u_co', 3, true, ['u_t04', 'u_t05', 'u_t06', 'u_t03']);
  ann('an_3', 'Sports Day practice timetable', 'House practice runs after lunch Tuesday–Thursday. Students selected for events will be excused from Period 8.', 'Everyone', 'u_vp', 1, false, ['u_t17']);
  ann('an_4', 'School OS is live', 'From this week, leave requests, lab bookings and exercise-book records go through School OS. Ask the office for a 10-minute walkthrough.', 'Staff', 'u_pr', 5, false, ['u_vp', 'u_co', 'u_ad1', 'u_ad2']);
  ann('an_5', 'Library Week', 'Library Week begins next Monday with a book fair in the Activity Hall. Classes will visit by timetable.', 'Everyone', 'u_t20', 0);
  put('emergencies', { id: 'em_0', title: 'Fire evacuation drill (completed)', body: 'Quarterly fire drill. Assemble at the main ground by house. Evacuation completed in 3 min 40 s.', level: 'Drill', by: 'u_vp', at: now - 12 * 86400e3, active: false, acks: {}, resolvedAt: now - 12 * 86400e3 + 1800e3 });

  // ---- tasks
  const task = (id, title, assignees, by, due, priority, status, details = '') => put('tasks', { id, title, assignees, by, createdBy: by, due: addDays(D0, due), priority, status, details, doneOn: status === 'Done' ? addDays(D0, Math.min(0, due)) : null });
  task('tk_1', 'Submit PT2 Mathematics paper (Class 9 & 10)', ['u_t04', 'u_t06'], 'u_co', 2, 'High', 'In progress', 'Paper + marking scheme in the standard template.');
  task('tk_2', 'Update 8A notebook records for Ch 6', ['u_t04'], 'u_co', 0, 'Medium', 'To do');
  task('tk_3', 'Collect Science lab records from 9A', ['u_sl3'], 'u_t08', 0, 'Medium', 'To do', 'Count together with Mr. Sethi and record the hand-over.');
  task('tk_4', 'Prepare Road Safety assembly script', ['u_sl1', 'u_sl2'], 'u_vp', 2, 'Medium', 'In progress');
  task('tk_5', 'Board visit: compile attendance & syllabus summary', ['u_vp', 'u_co'], 'u_pr', 3, 'High', 'To do');
  task('tk_6', 'Order chart paper and markers for Science Exhibition', ['u_ad2'], 'u_ad1', 1, 'Low', 'To do');
  task('tk_7', 'Fix flickering lights in R-203', ['u_ad3'], 'u_ad1', -1, 'Medium', 'In progress');
  task('tk_8', 'Share PTM slot list with parents of Classes 8–10', ['u_ad1'], 'u_vp', 0, 'High', 'To do');
  task('tk_9', 'Moderate 10A English UT3 answer scripts', ['u_t03'], 'u_co', -2, 'Medium', 'Done');
  task('tk_10', 'Plan Library Week reading corners', ['u_t20', 'u_t01'], 'u_co', 4, 'Low', 'To do');

  // ---- events, meetings, PTM
  const evt = (id, title, date, category, venue, inCharge, wf, extra = {}) => put('events', { id, title, date, category, venue, inChargeId: inCharge, createdBy: inCharge, budget: extra.budget || 0, description: extra.description || '', checklist: extra.checklist || [], wf, endDate: extra.endDate || null });
  evt('ev_1', 'Inter-House Debate (Classes 9–10)', addDays(D0, 3), 'Co-curricular', 'Auditorium', 'u_t03', { status: 'approved', step: 2, trail: [] }, { checklist: [{ t: 'Judges confirmed', done: true }, { t: 'Topic shared with houses', done: true }, { t: 'Sound check', done: false }] });
  evt('ev_2', 'Annual Sports Day', addDays(D0, 9), 'Sports', 'Main ground', 'u_t17', { status: 'approved', step: 2, trail: [] }, { budget: 85000, description: 'Track events, house march past and prize distribution.', checklist: [{ t: 'Chief guest invitation', done: true }, { t: 'Medals and certificates', done: false }, { t: 'First-aid desk', done: false }, { t: 'Parent seating plan', done: false }] });
  evt('ev_3', 'Science Exhibition', addDays(D0, 16), 'Academic', 'Activity Hall', 'u_t09', { status: 'pending', step: 1, trail: [{ by: 'u_vp', role: 'vice_principal', action: 'approve', note: 'Fine from operations side.', at: now - 86400e3 }] }, { budget: 22000, description: 'Working models by Classes 6–10; parents invited from 11 AM.' });
  evt('ev_4', 'Founders\' Day rehearsal', addDays(D0, 27), 'Cultural', 'Auditorium', 'u_t19', { status: 'pending', step: 0, trail: [] }, { budget: 15000 });
  evt('ev_5', 'Parent–Teacher Meeting (Classes 8–10)', nextSchoolDay(V, D0), 'PTM', 'Classrooms', 'u_vp', { status: 'approved', step: 2, trail: [] });
  evt('ev_6', 'Library Week & Book Fair', addDays(D0, 7 - weekday(D0)), 'Academic', 'Activity Hall', 'u_t20', { status: 'approved', step: 2, trail: [] }, { endDate: addDays(D0, 11 - weekday(D0)) });
  const mt = (id, title, date, start, end, location, attendees, by, agenda, minutes = '') => put('meetings', { id, title, date, start, end, location, attendees, by, createdBy: by, agenda, minutes });
  mt('mt_1', 'Leadership huddle', D0, '07:25', '07:45', 'Principal\'s Office', ['u_pr', 'u_vp', 'u_co'], 'u_pr', 'Board visit readiness; staff absences; Sports Day budget');
  mt('mt_2', 'Mathematics department meeting', D0, '14:30', '15:10', 'Conference Room', ['u_t04', 'u_t05', 'u_t06', 'u_vp', 'u_co'], 'u_t06', 'PT2 blueprint; remedial plan for Class 9; notebook correction norms');
  mt('mt_3', 'PTM briefing for class teachers', nextSchoolDay(V, D0), '07:30', '07:45', 'Conference Room', ['u_vp', ...Object.values(CLASS_TEACHER).slice(4)], 'u_vp', 'Slot timings, report card handover, escalation of concerns');
  mt('mt_4', 'Sports Day planning committee', addDays(D0, -3), '14:30', '15:15', 'Conference Room', ['u_vp', 'u_t17', 'u_ad1', 'u_ad3'], 'u_vp', 'Budget, logistics, house points', 'Budget of ₹85,000 agreed. Estate team to mark the track by next Tuesday. Office to print certificates.');
  const ptmDate = nextSchoolDay(V, D0);
  const ptmTeachers = ['8A', '8B', '9A', '9B', '10A', '10B'].map((s) => CLASS_TEACHER[s]);
  const bookings = {};
  ptmTeachers.forEach((t, ti) => { const sec = ['8A', '8B', '9A', '9B', '10A', '10B'][ti]; for (let k = 0; k < 12; k++) if (rand() < 0.55) bookings[`${t}_${k}`] = { studentId: students[sec][Math.floor(rand() * 25)].id, status: 'Booked', remarks: '' }; });
  put('ptm', { id: 'ptm_1', title: 'PTM · Classes 8–10 · Term 2', date: ptmDate, start: '09:00', end: '11:00', slotMins: 10, teachers: ptmTeachers, sections: ['8A', '8B', '9A', '9B', '10A', '10B'], bookings, by: 'u_vp' });

  // ---- campus registers
  const inv = [['A4 copier paper', 'Stationery', 'Store Room 1', 42, 'reams', 50], ['Whiteboard markers (black)', 'Stationery', 'Store Room 1', 120, 'pcs', 60], ['Chart paper', 'Stationery', 'Store Room 1', 18, 'sheets', 40],
    ['Beakers 250 ml', 'Laboratory', 'Science Lab A', 36, 'pcs', 20], ['Test tubes', 'Laboratory', 'Science Lab A', 140, 'pcs', 100], ['Litmus paper', 'Laboratory', 'Science Lab B', 6, 'packs', 10], ['Compound microscope', 'Laboratory', 'Science Lab B', 12, 'units', 10],
    ['Football (size 5)', 'Sports', 'Sports Room', 14, 'pcs', 8], ['Cricket kit', 'Sports', 'Sports Room', 4, 'sets', 3], ['Relay batons', 'Sports', 'Sports Room', 10, 'pcs', 8],
    ['Desktop computers', 'IT', 'Computer Lab 1', 36, 'units', 34], ['Projector lamps', 'IT', 'IT Store', 2, 'pcs', 3], ['HDMI cables', 'IT', 'IT Store', 15, 'pcs', 10],
    ['Hand sanitiser 5 L', 'Housekeeping', 'Housekeeping', 9, 'cans', 6], ['Floor cleaner 5 L', 'Housekeeping', 'Housekeeping', 11, 'cans', 6], ['Student desks', 'Furniture', 'Block B store', 22, 'units', 10],
    ['First-aid kits', 'Health', 'Medical Room', 7, 'kits', 6], ['Harmonium', 'Music', 'Music Room', 3, 'units', 2], ['Acrylic paint sets', 'Art', 'Art Studio', 25, 'sets', 15], ['Library barcode labels', 'Library', 'Library', 400, 'labels', 300]];
  inv.forEach(([name, category, location, qty, unit, min], i) => put('inventory', { id: `in_${i + 1}`, name, category, location, qty, unit, min, condition: 'Good', movements: [{ at: now - (20 + i) * 86400e3, delta: qty + 10, by: 'u_ad2', note: 'Opening stock' }, { at: now - (5 + i % 4) * 86400e3, delta: -10, by: 'u_ad2', note: 'Issued' }] }));
  const pr = (id, item, qty, cost, reason, by, wf) => put('purchases', { id, item, qty, estCost: cost, reason, by, createdBy: by, vendor: '', wf });
  pr('pr_1', 'Litmus paper packs', 20, 1800, 'Below minimum; needed for Class 7 practicals.', 'u_ad4', { status: 'pending', step: 0, trail: [] });
  pr('pr_2', 'Projector lamps (Epson EB-X41)', 4, 26000, 'Two classroom projectors dim; one spare.', 'u_ad1', { status: 'pending', step: 1, trail: [{ by: 'u_ad2', role: 'admin_staff', action: 'approve', note: 'Quotes verified from 3 vendors.', at: now - 86400e3 }] });
  pr('pr_3', 'Sports Day medals & trophies', 1, 38000, 'Annual Sports Day.', 'u_t17', { status: 'approved', step: 2, trail: [] });
  pr('pr_4', 'Robotics starter kits', 10, 95000, 'New elective proposal.', 'u_t15', { status: 'rejected', step: 1, trail: [{ by: 'u_pr', role: 'principal', action: 'reject', note: 'Re-submit with next year\'s budget.', at: now - 4 * 86400e3 }] });

  const bk = (coll, id, resource, date, period, sec, purpose, by, status) => put(coll, { id, resource, date, period, sectionId: sec, purpose, by, createdBy: by, wf: { status, step: status === 'pending' ? 0 : 1, trail: [] } });
  bk('labBooking', 'lb_1', 'Science Lab B', D0, p9B >= 0 ? p9B + 1 : 3, '9B', 'Osmosis practical', 'u_t09', 'approved');
  bk('labBooking', 'lb_2', 'Science Lab A', nextSchoolDay(V, D0), 2, '8A', 'Acids and bases demonstration', 'u_t08', 'approved');
  bk('labBooking', 'lb_3', 'Computer Lab 2', nextSchoolDay(V, D0), 5, '10A', 'Spreadsheet project', 'u_t04', 'pending');
  bk('labBooking', 'lb_4', 'Language Lab', addDays(D0, 2), 4, '7A', 'Listening comprehension', 'u_t01', 'pending');
  bk('labBooking', 'lb_5', 'Science Lab A', D0, 6, '7B', 'Separation of mixtures', 'u_t07', 'approved');
  bk('roomBooking', 'rb_1', 'AV Room', D0, p8A >= 0 ? p8A + 1 : 2, rSec, 'Regular class (smart board repair)', 'u_ad1', 'approved');
  bk('roomBooking', 'rb_2', 'Auditorium', addDays(D0, 3), 7, '9A', 'Inter-House Debate', 'u_t03', 'approved');
  bk('roomBooking', 'rb_3', 'Conference Room', D0, 8, null, 'Mathematics department meeting', 'u_t06', 'approved');
  bk('roomBooking', 'rb_4', 'Activity Hall', addDays(D0, 1), 8, '10A', 'Student Council: assembly rehearsal', 'u_sl1', 'pending');

  const lf = [['Blue water bottle (Milton, 1 L)', 'Corridor near R-203', -1, 'Unclaimed', 'Front office shelf 2'], ['Grey house sweater (Size 32, Nilgiri)', 'Sports ground', -2, 'Unclaimed', 'Front office shelf 1'], ['Scientific calculator (Casio fx-82MS)', 'Computer Lab 1', -3, 'Claimed', 'Front office drawer'], ['Spectacles in brown case', 'Library', 0, 'Unclaimed', 'Front office drawer'], ['Lunch box (steel, three tier)', 'Activity Hall', -5, 'Handed over', 'Front office shelf 2'], ['Geometry box with name "R.K."', 'R-201', -1, 'Unclaimed', 'Front office shelf 1'], ['Black umbrella', 'Main gate', -14, 'Disposed', 'Donated after 14 days'], ['Library book: "Wings of Fire"', 'Bus 4', -2, 'Handed over', 'Returned to library']];
  lf.forEach(([item, foundAt, dd, status, storedAt], i) => put('lostFound', { id: `lf_${i + 1}`, item, foundAt, foundOn: addDays(D0, dd), foundBy: pick(['Bus attendant', 'Housekeeping staff', 'Class monitor', 'Teacher on duty']), storedAt, status, claimant: status === 'Handed over' || status === 'Claimed' ? `${pick(BOYS.concat(GIRLS))} ${pick(SURNAMES)} (${pick(SECTIONS)})` : '', handedBy: status === 'Handed over' ? 'u_ad1' : '', createdBy: 'u_ad1' }));
  const mr = [['R-203', 'Electrical', 'Tube lights flickering, two not working', 'Medium', 'In progress', 'u_ad3'], ['Science Lab A', 'Plumbing', 'Sink tap leaking at station 4', 'High', 'Assigned', 'u_ad3'], ['R-201', 'IT', 'Smart board not responding to touch', 'High', 'In progress', 'u_ad3'], ['Girls\' washroom, Block B', 'Plumbing', 'Flush not working in cubicle 2', 'Urgent', 'Open', ''], ['Sports Room', 'Carpentry', 'Shelf bracket loose', 'Low', 'Resolved', 'u_ad3'], ['Main gate', 'Security', 'Visitor register pen holder broken', 'Low', 'Resolved', 'u_ad3'], ['Computer Lab 2', 'IT', 'Three systems not booting (PC 7, 12, 19)', 'High', 'Open', ''], ['R-102', 'Civil', 'Wall seepage before painting', 'Medium', 'Assigned', 'u_ad3'], ['Corridor, 2nd floor', 'Electrical', 'Exit sign light off', 'Urgent', 'Assigned', 'u_ad3']];
  mr.forEach(([location, category, issue, priority, status, assignedTo], i) => put('maintenance', { id: `mr_${i + 1}`, location, category, issue, priority, status, assignedTo, reportedBy: pick(['u_t04', 'u_t09', 'u_t03', 'u_ad1', 'u_sl1', 'u_t15']), createdBy: 'u_ad1', reportedOn: addDays(D0, -i), resolvedOn: status === 'Resolved' ? addDays(D0, -i + 1) : null }));
  const inc = [['Injury', 'Low', 'Sports ground', 0, 'Student twisted ankle during relay practice; first aid given, parent informed.', 'First aid; ice pack; parent called at 1:40 PM.', 'Closed', false, ['10B']], ['Behaviour', 'Medium', 'Corridor near R-301', -1, 'Pushing and name-calling between two students after lunch.', 'Both students counselled; diary note sent.', 'Follow-up', false, ['9A']], ['Bullying concern', 'High', 'Bus 7', -2, 'Report of repeated teasing of a Class 6 student on the bus.', 'Counsellor informed; bus attendant briefed; parents to meet VP.', 'Under review', true, ['6B']], ['Property damage', 'Low', 'Computer Lab 2', -3, 'Keyboard keys removed from PC 12.', 'Replaced; lab rules re-explained.', 'Closed', false, ['8B']], ['Safety', 'Medium', 'Staircase B', -4, 'Wet floor without signage during cleaning.', 'Housekeeping supervisor reminded about signboards.', 'Closed', false, []], ['Health', 'Medium', 'R-104', 0, 'Student felt dizzy in Period 3; rested in medical room.', 'Nurse checked vitals; parent collected student.', 'Open', false, ['7B']]];
  inc.forEach(([type, severity, location, dd, description, actionTaken, status, confidential, secs], i) => put('incidents', { id: `ic_${i + 1}`, type, severity, location, date: addDays(D0, dd), time: `${10 + i}:15`, students: secs.map((s) => students[s][Math.floor(rand() * 25)].id), description, actionTaken, status, confidential, by: pick(['u_t17', 'u_vp', 'u_t11', 'u_t15', 'u_ad3', 'u_t07']), createdBy: 'u_vp' }));
  const pc = [['Phone call', 'Absent three days without note', 'Parent confirmed viral fever; medical note tomorrow.', 'Closed'], ['Email', 'Maths test performance', 'Shared remedial worksheet plan; follow up after PT2.', 'Follow-up'], ['Meeting', 'Behaviour on bus', 'Parent met VP; agreed on seat change.', 'Closed'], ['Diary note', 'Incomplete homework (Science)', 'Parent signed; promised regular checks.', 'Closed'], ['Phone call', 'Fee receipt query', 'Forwarded to accounts.', 'Closed'], ['SMS', 'Sports Day selection', 'Consent form requested.', 'Follow-up'], ['Email', 'Appreciation: Science Olympiad', 'Congratulated parents on state rank.', 'Closed']];
  pc.forEach(([channel, subject, summary, status], i) => { const sec = pick(SECTIONS); put('parentComms', { id: `pc_${i + 1}`, studentId: students[sec][Math.floor(rand() * 25)].id, channel, subject, summary, status, by: pick(['u_t04', 'u_t03', 'u_vp', 'u_t09', 'u_ad1']), createdBy: 'u_ad1', date: addDays(D0, -i), followUp: status === 'Follow-up' ? addDays(D0, 3 + i) : '' }); });

  const doc = (id, title, category, audience, text, by, daysAgo) => put('documents', { id, title, category, audience, by, createdBy: by, version: 1, at: now - daysAgo * 86400e3, desc: text.split('\n')[0], file: { name: title.replace(/[^a-z0-9]+/gi, '-').toLowerCase() + '.txt', type: 'text/plain', size: text.length, dataUrl: 'data:text/plain;charset=utf-8,' + encodeURIComponent(text) }, acks: {} });
  doc('dc_1', 'Exam duty guidelines', 'Examinations', 'Teachers', 'Exam duty guidelines\n\n1. Report to the exam cell 15 minutes before the paper.\n2. Collect sealed packets and attendance sheets.\n3. No phones in the exam hall.\n4. Record absentees and unfair means in School OS.\n', 'u_co', 6);
  doc('dc_2', 'PT2 question paper template', 'Examinations', 'Teachers', 'PT2 template\n\nSection A: MCQ (10 x 1)\nSection B: Short answer (5 x 2)\nSection C: Long answer (4 x 5)\n', 'u_co', 9);
  doc('dc_3', 'Notebook correction norms', 'Academic policy', 'Teachers', 'Notebook correction norms\n\n- Correct within 3 working days.\n- Sign and date every checked page.\n- Record every hand-over in School OS > Exercise Books.\n', 'u_pr', 14);
  doc('dc_4', 'Fire evacuation plan', 'Safety', 'Everyone', 'Fire evacuation plan\n\nAssembly points by house on the main ground. Floor wardens: one per corridor.\n', 'u_vp', 30);
  doc('dc_5', 'Leave policy 2027–28', 'HR', 'Staff', 'Leave policy\n\nCasual leave: 10 days. Sick leave: 10 days. Apply in School OS at least 2 days in advance where possible.\n', 'u_pr', 40);
  doc('dc_6', 'Sports Day circular (parents)', 'Circulars', 'Parents', 'Sports Day circular\n\nParents are invited to the Annual Sports Day. Gates open at 8:00 AM.\n', 'u_vp', 1);

  // ---- notifications for demo users
  const nt = (to, title, body, link, minsAgo, kind = 'info') => put('notifications', { id: 'nt_' + Math.floor(rand() * 1e9), to, title, body, link, at: now - minsAgo * 60e3, read: false, kind });
  nt('u_t04', 'You are covering a period today', 'Check My Day for the class, subject and room.', '#/myday', 60, 'cover');
  nt('u_t04', `Classroom change: ${rSec}`, `Your ${rSec} Mathematics period moves to the AV Room today.`, '#/roomChanges', 120, 'room');
  nt('u_t04', 'Lesson plan returned for revision', 'Ms. Rao left comments on "Section formula introduction".', '#/lessonPlans', 95, 'approval');
  nt('u_pr', '3 approvals waiting for you', 'Leave, purchase and event requests need a decision.', '#/approvals', 30, 'approval');
  nt('u_vp', 'Periods without cover', 'Some periods for absent teachers still need a substitute.', '#/substitutions', 25, 'alert');
  nt('u_co', 'Lesson plans to review', 'Four plans submitted this week.', '#/lessonPlans', 70, 'approval');
  nt('u_ad1', 'Urgent maintenance reported', 'Girls\' washroom, Block B: flush not working.', '#/maintenance', 40, 'alert');
  nt('u_sl1', 'New task: Road Safety assembly script', 'Assigned by Mr. Malhotra, due in 2 days.', '#/tasks', 300, 'task');

  put('audit', { id: 'a_seed', at: now, userId: 'u_pr', role: 'principal', action: 'create', coll: 'settings', recId: 'workspace', summary: 'Demo workspace created with fictional data' });
  for (const s of colls.students) { delete s._ability; }
  return colls;
}
