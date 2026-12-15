// The intro film: twelve short scenes drawn in HTML and CSS, played in step with one premixed
// soundtrack (music and voice, audio/intro.m4a). The soundtrack's clock drives the film, so a
// voice line is never cut short. With no soundtrack the film still plays, with captions only.
import { esc, icon, $, $$, countTo, reduceMotion } from './util.js';
import { NARRATION, TITLES, defaultTimeline, VO_LEAD } from './narration.js';

const W = 1600, H = 900;
const d = (s) => `style="--d:${s}s"`;
const CH4 = [['chat', 'WhatsApp', 'a-wa'], ['sms', 'SMS', 'a-sms'], ['bell', 'Notification', 'a-app'], ['mail', 'Email', 'a-mail']];
const mark = (cls = '') => `<span class="i-mark ${cls}"><svg viewBox="0 0 64 64" aria-hidden="true"><rect x=".75" y=".75" width="62.5" height="62.5" rx="14" fill="#16161A" stroke="rgba(255,255,255,.2)" stroke-width="1.5"/><path d="M19 14h26v36l-6.5-4-6.5 4-6.5-4-6.5 4z" fill="#F4F4F1"/><path d="M25 24h14M25 31h9" stroke="#16161A" stroke-width="3.2" stroke-linecap="round"/><circle cx="44" cy="44" r="10" fill="#FF4A2B"/><path d="m39.5 44.2 3 3 6-6.2" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
const chip = (t, x = 80, y = 64) => `<div class="i-chip a-up" style="left:${x}px;top:${y}px;--d:.15s">${esc(t)}</div>`;
const person = (i, x, c) => `<div class="i-person a-left" style="left:${x}px;--d:${(0.3 + i * 0.16).toFixed(2)}s;--c:${c}"><i class="i-head"></i><i class="i-body"></i>${i % 3 === 1 ? '<i class="i-paper"></i>' : ''}</div>`;

// ------------------------------------------------------------------ scenes
const SCENES = {
  open: () => `<div class="sc-bg deep"></div><div class="glow g1"></div><div class="glow g2"></div>
    <div class="o-pre a-up a-out" style="--d:.3s;--o:2.6s"><span class="o-plate"><img src="assets/tel-logo.webp" alt=""></span><p>presents</p></div>
    <div class="o-title">${mark('a-pop big" style="--d:3s')}<h1 class="a-up" ${d(3.3)}>School Payment OS</h1><p class="a-up" ${d(4.3)}>Fee bills, straight to WhatsApp.</p>
      <div class="o-ch">${CH4.map(([ic, l, c], i) => `<span class="a-pop" ${d(5 + i * 0.15)}><b class="${c}">${icon(ic)}</b>${l}</span>`).join('')}</div></div>`,

  s1: () => `<div class="sc-bg paper"></div>${chip(TITLES.s1)}
    <div class="i-clock a-up" ${d(0.5)}>${icon('clock')} 7:40 am</div>
    <div class="i-booth a-up" ${d(0.1)}><div class="i-sign">FEE COUNTER</div><div class="i-window"><i></i><i></i><i></i><i></i></div><div class="i-note">Opens 8:30 am</div></div>
    <div class="i-floor"></div>
    ${['#8A6E55', '#6F7F8C', '#A07C5B', '#5F6B5A', '#7C6A86', '#94765E', '#667A86', '#8B5E5E'].map((c, i) => person(i, 960 - i * 110, c)).join('')}`,

  s2: () => `<div class="sc-bg paper"></div>${chip(TITLES.s2)}
    <div class="i-ledger a-up" ${d(0.2)}><div class="i-page"><h3>Fee register · 14 Oct</h3>${[['A. Sharma', '19,200'], ['D. Iyer', '16,200'], ['K. Nair', '14,100'], ['S. Gupta', '12,600'], ['I. Reddy', '22,200'], ['M. Das', '13,800'], ['A. Menon', '16,800']].map(([n, a], i) => `<p class="a-write" ${d(0.5 + i * 0.28)}><span>${n}</span><span>₹${a}</span></p>`).join('')}<p class="tot a-up" ${d(2.6)}><span>Total</span><span>₹4,86,200</span></p></div></div>
    <div class="i-cash a-up" ${d(0.6)}><div class="i-box"><i></i><i></i><i></i><i></i><i></i></div><p>Cash box <b>₹4,73,800</b></p></div>
    <div class="i-neq a-pop a-shake" ${d(3.1)}>≠</div>
    <div class="i-bad a-up" ${d(3.6)}>${icon('alert')} ₹12,400 doesn’t match</div>`,

  s3: () => `<div class="sc-bg paper"></div>${chip(TITLES.s3)}
    <div class="i-bag a-up" ${d(0.1)}><i class="strap"></i><i class="flap"></i><span>Class 6-B</span></div>
    <div class="i-home a-up" ${d(0.2)}><i></i></div>
    ${[[840, -250, -8, 0.5, 1], [560, -120, -18, 0.8, 0], [980, -200, 10, 1.1, 1], [420, 170, -40, 1.4, 0], [700, 120, 52, 1.7, 0], [620, 230, -65, 2.0, 0], [900, -150, -4, 2.3, 1]].map(([x, y, r, dl, ok]) => `<div class="i-slip ${ok ? 'ok' : 'lost'}" style="--x:${x}px;--y:${y}px;--r:${r}deg;--d:${dl}s"><b>FEE REMINDER</b><i></i><i></i><i></i></div>`).join('')}
    <div class="i-tally a-up" ${d(3.3)}><span>${icon('x')} 4 of 7 slips</span> never reached home</div>`,

  s4: () => `<div class="sc-bg paper"></div>${chip(TITLES.s4)}
    <div class="i-principal a-up" ${d(0.1)}><span class="i-pav">MK</span><p><b>Dr. Meera Krishnan</b>Principal</p></div>
    <div class="i-think a-pop" ${d(1.1)}>Who has paid?</div>
    <div class="i-list a-up" ${d(0.4)}><h3>Class 6-B · Term 3 fees</h3>${['Aarav Sharma', 'Diya Iyer', 'Kabir Nair', 'Saanvi Gupta', 'Ishaan Reddy', 'Myra Das', 'Arjun Menon', 'Anaya Joshi'].map((n, i) => `<p class="a-up" ${d(0.6 + i * 0.1)}><span>${n}</span><em class="a-blink" style="--d:${(1.2 + i * 0.13).toFixed(2)}s">?</em></p>`).join('')}</div>
    ${[[1480, 160, 0.9], [640, 600, 1.6], [1500, 700, 2.1], [700, 230, 2.6]].map(([x, y, dl]) => `<span class="i-q a-float" style="left:${x}px;top:${y}px;--d:${dl}s">?</span>`).join('')}`,

  s5: () => `<div class="sc-bg paper"></div><div class="i-wipe"></div>
    <div class="i-rewind a-spinback" ${d(0)}>${icon('replay')}</div>
    <div class="i-turn"><p class="a-up" ${d(1.1)}>The same fee week.</p><div class="a-up" ${d(1.9)}>${mark()}<h2>With School Payment OS</h2></div></div>`,

  s6: () => `<div class="sc-bg deep"></div><div class="glow g1"></div>${chip(TITLES.s6)}
    <div class="i-win a-up" ${d(0.1)}><div class="i-bar"><i></i><i></i><i></i><span>Principal’s dashboard · Greenfield Valley Public School</span></div>
      <div class="i-win-b"><p class="i-k">Send bills</p><h3>Term 4 (January to March 2027)</h3><p class="i-s">540 families · due 10 Jan 2027</p>
        <div class="i-send a-press" ${d(2.05)}>${icon('send')} Send Term 4 bills</div>
        <div class="i-prog"><i class="a-fill" ${d(2.4)}></i></div><p class="i-done a-up" ${d(4.1)}>${icon('check')} Sent to 540 of 540 families</p>
        <div class="i-chs">${CH4.map(([ic, l, c], i) => `<span class="a-pop" ${d(4.4 + i * 0.12)}><b class="${c}">${icon(ic)}</b>${l} ${icon('check')}</span>`).join('')}</div></div></div>
    <div class="i-cursor a-tap" ${d(0.6)}><svg viewBox="0 0 24 24"><path d="M5 3l14 8-6 1.6L10 19z" fill="#fff" stroke="#0B0B0C" stroke-width="1.4" stroke-linejoin="round"/></svg><i class="i-ripple"></i></div>`,

  s7: () => `<div class="sc-bg deep"></div><div class="glow g2"></div>${chip(TITLES.s7)}
    <div class="i-bill a-up" ${d(0.1)}><p class="i-k">Fee bill · Term 4</p><h3>Aarav Sharma</h3><p class="i-s">Class 6-B · due 10 Jan 2027</p>
      ${[['Tuition fee', '12,600'], ['Activities and clubs', '1,200'], ['Computer lab', '900'], ['School bus (zone 2)', '4,500']].map(([a, b]) => `<p class="row"><span>${a}</span><span>₹${b}</span></p>`).join('')}<p class="row tot"><span>Total</span><span>₹19,200</span></p></div>
    <svg class="i-wires" viewBox="0 0 ${W} ${H}">${[250, 380, 510, 640].map((y, i) => `<path class="a-draw" ${d(0.7 + i * 0.6)} d="M560 450 C 640 450, 640 ${y}, 720 ${y}"/>`).join('')}</svg>
    <div class="i-nodes">${CH4.map(([ic, l, c], i) => `<span class="a-pop" style="top:${214 + i * 130}px;--d:${(1 + i * 0.6).toFixed(1)}s"><b class="${c}">${icon(ic)}</b>${l}</span>`).join('')}</div>
    <div class="i-phone lock a-up" ${d(0.3)}><div class="i-ph-time">9:41</div><div class="i-ph-date">Saturday, 12 December</div>
      ${[['a-wa', 'chat', 'WhatsApp', 'Term 4 fee bill for Aarav', 'Amount ₹19,200 · Due by 10 Jan 2027'], ['a-sms', 'sms', 'Messages', 'VM-GVPSFE', 'GVPS: Term 4 fee of Rs 19,200 for Aarav is due by 10 Jan.'], ['a-app', 'bell', 'School app', 'Fee bill ready', 'Term 4 · Aarav · ₹19,200 due by 10 Jan'], ['a-mail', 'mail', 'Mail', 'Fee bill for Aarav: ₹19,200', 'Your fee bill is ready. Pay securely in a few taps.']].map(([c, ic, app, t, b], i) => `<div class="i-ban a-drop" ${d(1.1 + i * 0.6)}><b class="${c}">${icon(ic)}</b><span><small>${app} · now</small><strong>${t}</strong><em>${b}</em></span></div>`).join('')}</div>`,

  s8: () => `<div class="sc-bg deep"></div><div class="glow g1"></div>${chip(TITLES.s8)}
    <div class="i-ways">${[['upi', 'UPI'], ['card', 'Card'], ['bank', 'Net banking']].map(([ic, l], i) => `<span class="a-up" ${d(2 + i * 0.3)}>${icon(ic)} ${l}</span>`).join('')}<p class="a-up" ${d(3)}>through Razorpay Checkout</p></div>
    <div class="i-phone chat a-up" ${d(0.1)}><div class="i-ph-head"><b>GV</b><span>Greenfield Valley School</span></div>
      <div class="i-bub a-pop" ${d(0.5)}><strong>Term 4 fee bill for Aarav</strong>Amount: <b>₹19,200</b><br>Due by: <b>10 Jan 2027</b><div class="i-paybtn a-press" ${d(1.45)}>${icon('lock')} Pay ₹19,200</div></div>
      <div class="i-sheet a-sheet" ${d(1.8)}><p class="i-k">Secure checkout</p><h4>₹19,200</h4>
        ${[['upi', 'UPI', 'Any UPI app'], ['card', 'Card', 'Debit or credit'], ['bank', 'Net banking', 'All major banks']].map(([ic, l, s], i) => `<div class="i-m ${i ? '' : 'on'}"><b>${icon(ic)}</b><span>${l}<small>${s}</small></span></div>`).join('')}
        <div class="i-go a-press" ${d(3.55)}>Pay ₹19,200</div>
        <div class="i-wait a-show" ${d(3.9)}><i class="spin"></i>Approve on your UPI app…</div>
        <div class="i-ok a-show" ${d(5.2)}><span class="a-pop" ${d(5.3)}>${icon('check')}</span><b>₹19,200 paid</b></div></div></div>
    <ol class="i-steps">${['Tap Pay', 'Choose UPI', 'Approve'].map((s, i) => `<li class="a-up" ${d([1.4, 2.6, 3.9][i])}><b>${i + 1}</b>${s}</li>`).join('')}</ol>`,

  s9: () => `<div class="sc-bg deep"></div><div class="glow g2"></div>${chip(TITLES.s9)}
    <div class="i-phone chat small a-up" ${d(0.1)}><div class="i-ph-head"><b>GV</b><span>Greenfield Valley School</span></div>
      <div class="i-bub a-pop" ${d(0.5)}><strong>Payment received ✓</strong>Thank you! We received <b>₹19,200</b> for Aarav Sharma, Term 4.<br>Receipt: RCT-5494<div class="i-paybtn">${icon('receipt')} View receipt</div></div></div>
    <div class="i-receipt a-up" ${d(0.9)}><span class="i-stamp a-pop" ${d(1.3)}>${icon('check')}</span><p class="i-k">Receipt RCT-5494</p><h3>₹19,200 received</h3><p class="i-s">Aarav Sharma · Class 6-B · Term 4</p>
      <p class="row"><span>Paid by</span><span>UPI</span></p><p class="row"><span>For</span><span>Term 4 fees</span></p><p class="row"><span>Sent on</span><span>WhatsApp, SMS, app, email</span></p></div>
    <div class="i-nos">${['No queue', 'No paper', 'Nothing to copy into a register'].map((t, i) => `<span class="a-pop" ${d(2.3 + i * 0.6)}>${icon('check')} ${t}</span>`).join('')}</div>`,

  s10: () => `<div class="sc-bg deep"></div>${chip(TITLES.s10)}
    <div class="i-dash a-up" ${d(0.1)}><div class="i-dash-h"><b>Principal’s dashboard · Term 3</b><span class="i-live"><i></i>Live</span></div>
      <div class="i-kpis"><div class="k dark"><small>Collected</small><b data-count="8000000" data-fmt="L">₹0</b><em>92% of ₹87.3 L billed</em><i class="i-meter"><i class="a-fill" ${d(0.4)}></i></i></div>
        <div class="k"><small>Families paid</small><b data-count="493">0</b><em>of 540</em></div><div class="k"><small>Paid online</small><b data-count="91" data-fmt="%">0%</b><em>UPI, card, net banking</em></div></div>
      <div class="i-dash-g"><svg viewBox="0 0 640 260" class="i-line"><path class="grid" d="M40 40H630M40 110H630M40 180H630M40 250H630"/><path class="a-draw slow" ${d(0.5)} d="M40 250 C 90 240, 110 150, 160 120 S 240 96, 300 82 S 380 60, 430 52 S 560 44, 630 40"/></svg>
        <div class="i-bars">${[92, 88, 95, 81, 97, 90, 86, 93, 99, 84].map((v, i) => `<i class="a-growy" style="height:${v}%;--d:${(0.8 + i * 0.12).toFixed(2)}s"></i>`).join('')}</div>
        <ul class="i-feed">${[['Rohan Sharma paid ₹19,200 for Aarav (6-B) by UPI', 1.4], ['Priya Iyer paid ₹16,200 for Diya (3-A) by Card', 2.6], ['Imran Khan paid ₹22,200 for Zoya (9-C) by UPI', 3.8], ['Neha Gupta paid ₹14,100 for Kabir (LKG-B) by Net banking', 5]].reverse().map(([t, dl]) => `<li class="a-drop" ${d(dl)}>${icon('check')}<span>${t}<small>just now</small></span></li>`).join('')}</ul></div></div>`,

  s11: () => `<div class="sc-bg deep"></div><div class="glow g2"></div>${chip(TITLES.s11)}
    <div class="i-tl"><i class="i-tl-line"><i class="a-fill slow" ${d(0.3)}></i></i>
      ${[['3 days before', 0.6], ['On the due date', 1.6], ['7 days after', 2.6]].map(([t, dl], i) => `<div class="i-node" style="left:${200 + i * 360}px"><b class="a-pop a-ring" ${d(dl)}>${icon('bell')}</b><span class="a-up" ${d(dl + 0.1)}>${t}</span><div class="i-mini a-pop" ${d(dl + 0.3)}><strong>Gentle reminder</strong>Term 4 fee for Aarav, ₹19,200<em>${icon('lock')} Pay</em></div></div>`).join('')}
      <div class="i-node paid" style="left:1280px"><b class="a-pop" ${d(3.7)}>${icon('check')}</b><span class="a-up" ${d(3.8)}>Paid: reminders stop</span></div></div>
    <p class="i-only a-up" ${d(4.4)}>Only families who haven’t paid get them. Nobody has to chase anyone.</p>`,

  s12: () => `<div class="sc-bg deep"></div><div class="glow g1"></div><div class="glow g2"></div>
    <div class="i-end">${mark('a-pop big" style="--d:.2s')}<h2 class="a-up" ${d(0.5)}>School Payment OS</h2>
      <p class="by a-up" ${d(0.9)}>by <span class="o-plate sm"><img src="assets/tel-logo.webp" alt="TEL Education"></span></p>
      <p class="tag a-up" ${d(1.4)}>Fees, sorted.</p>
      <div class="feat">${[['chat', 'WhatsApp'], ['sms', 'SMS'], ['bell', 'Notifications'], ['mail', 'Email'], ['shield', 'Razorpay payments'], ['home', 'Principal’s dashboard']].map(([ic, l], i) => `<span class="a-up" ${d(2 + i * 0.1)}>${icon(ic)} ${l}</span>`).join('')}</div></div>`,
};

// ------------------------------------------------------------------ player
let open = null;
export async function openIntro({ onDone } = {}) {
  if (open) return;
  let tl = defaultTimeline(), audioSrc = null, credit = '';
  try {
    const r = await fetch('audio/intro.json', { cache: 'no-cache' });
    if (r.ok) { const m = await r.json(); if (m.scenes?.length) { tl = m; audioSrc = 'audio/' + m.src; credit = m.credit || ''; } }
  } catch { /* no soundtrack: captions only */ }
  const ids = ['open', ...tl.scenes.map((s) => s.id)];
  const el = document.createElement('div');
  el.className = 'intro gate paused';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'School Payment OS intro film');
  const len = tl.length, mm = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  el.innerHTML = `<div class="i-view"><div class="stage" aria-hidden="true">${ids.map((id) => `<section class="sc sc-${id}" data-id="${id}">${SCENES[id]()}</section>`).join('')}</div>
      <p class="icap" aria-live="polite"></p>
      <div class="igate"><div class="igate-in"><span class="o-plate"><img src="assets/tel-logo.webp" alt="TEL Education"></span><h2>School Payment OS</h2>
        <p>A ${Math.round(len / 10) * 10 >= 120 ? '2-minute' : `${Math.round(len / 10) * 10}-second`} film: how fee bills reach every parent on WhatsApp, SMS, notifications and email, and how the principal tracks every payment.</p>
        <button type="button" class="igo" data-i="play">${icon('play', 'fill')}<span>Play the intro${audioSrc ? ' with sound' : ''}</span></button>
        <button type="button" class="iskip-l" data-i="skip">Skip to the live demo ${icon('arrow')}</button></div></div>
      <div class="iend" hidden><button type="button" class="btn primary lg" data-i="skip">${icon('arrow')} Try the live demo</button><button type="button" class="btn lg ghost-d" data-i="again">${icon('replay')} Watch again</button>
        <p>${esc(credit || 'Captions only: the soundtrack is not in this preview.')}${tl.voiceCredit ? `<br>${esc(tl.voiceCredit)}` : ''}</p></div></div>
    <div class="ictl"><button type="button" class="ib" data-i="toggle" aria-label="Pause">${icon('pause')}</button>
      <div class="iprog" role="slider" tabindex="0" aria-label="Scene" aria-valuemin="0" aria-valuemax="${ids.length - 1}" aria-valuenow="0">${tl.scenes.map((s) => `<i class="tick" style="left:${(s.start / len) * 100}%"></i>`).join('')}<b></b></div>
      <span class="itime">0:00 / ${mm(len)}</span>
      <button type="button" class="ib" data-i="cc" aria-pressed="true" aria-label="Captions">${icon('cc')}</button>
      ${audioSrc ? `<button type="button" class="ib" data-i="mute" aria-pressed="false" aria-label="Mute">${icon('sound')}</button>` : ''}
      <button type="button" class="iskip" data-i="skip">Skip intro ${icon('skip')}</button></div>`;
  document.body.append(el);
  document.body.classList.add('intro-on');
  const stage = $('.stage', el), view = $('.i-view', el), cap = $('.icap', el), bar = $('.iprog b', el), time = $('.itime', el), end = $('.iend', el);
  const audio = audioSrc ? new Audio(audioSrc) : null;
  if (audio) audio.preload = 'auto';
  let playing = false, clock = 0, t0 = 0, raf = 0, cur = null, finished = false, useAudio = !!audio;
  open = el;

  const fit = () => {
    const r = view.getBoundingClientRect(), k = Math.min(r.width / W, r.height / H);
    stage.style.transform = `translate(-50%, -50%) scale(${k})`;
    const gap = (r.height - H * k) / 2;
    if (gap >= 84) { cap.style.top = `${r.height / 2 + (H * k) / 2 + 14}px`; cap.style.bottom = 'auto'; } else { cap.style.top = 'auto'; cap.style.bottom = '14px'; }
  };
  fit();
  const ro = new ResizeObserver(fit); ro.observe(view);
  const now = () => (useAudio ? audio.currentTime : playing ? clock + (performance.now() - t0) / 1000 : clock);
  const sceneAt = (t) => (t < tl.opening ? 'open' : (tl.scenes.find((s) => t >= s.start && t < s.end) || tl.scenes.at(-1)).id);
  function show(id) {
    if (id === cur) return;
    cur = id;
    $$('.sc', stage).forEach((s) => { if (s.dataset.id === id) { s.classList.remove('on'); void s.offsetWidth; s.classList.add('on'); } else s.classList.remove('on'); });
    const prog = $('.iprog', el); prog.setAttribute('aria-valuenow', ids.indexOf(id)); prog.setAttribute('aria-valuetext', id === 'open' ? 'Opening titles' : TITLES[id]);
    if (id === 's10') $$('[data-count]', stage).forEach((b) => { b.dataset.v = 0; countTo(b, Number(b.dataset.count), b.dataset.fmt === 'L' ? (v) => `₹${(v / 1e5).toFixed(1)} L` : b.dataset.fmt === '%' ? (v) => `${Math.round(v)}%` : (v) => String(Math.round(v)), reduceMotion() ? 0 : 2600); });
  }
  function frame() {
    const t = now();
    if (t >= len - 0.05 || (useAudio && audio.ended)) { finish(); return; }
    const id = sceneAt(t);
    show(id);
    const s = tl.scenes.find((x) => x.id === id);
    const endOn = id === 's12' && t > s.start + 2.6;
    const text = s && !endOn && t >= s.start + (s.voiceStart ?? VO_LEAD) - 0.1 ? NARRATION[id] : '';
    if (cap.textContent !== text) cap.textContent = text;
    bar.style.width = `${Math.min(100, (t / len) * 100)}%`;
    time.textContent = `${mm(t)} / ${mm(len)}`;
    end.hidden = !endOn;
    if (playing) raf = requestAnimationFrame(frame);
  }
  function play() {
    if (el.classList.contains('gate')) cur = null; // start the opening titles from their first frame
    finished = false; el.classList.remove('gate', 'paused', 'done');
    const go = () => { playing = true; t0 = performance.now(); setBtn(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); };
    if (useAudio) audio.play().then(go).catch(() => { useAudio = false; el.classList.add('silent'); go(); });
    else go();
  }
  function pause() { if (!playing) return; clock = now(); playing = false; if (useAudio) audio.pause(); el.classList.add('paused'); setBtn(); cancelAnimationFrame(raf); frame(); }
  function seek(t) {
    t = Math.max(0, Math.min(len - 0.1, t));
    clock = t; t0 = performance.now(); if (useAudio) audio.currentTime = t;
    cur = null; frame();
  }
  function finish() {
    if (finished) return; finished = true;
    playing = false; if (useAudio) audio.pause(); cancelAnimationFrame(raf);
    show('s12'); cap.textContent = ''; bar.style.width = '100%'; time.textContent = `${mm(len)} / ${mm(len)}`;
    end.hidden = false; el.classList.add('done'); setBtn();
    end.querySelector('.btn.primary')?.focus();
  }
  function close() {
    cancelAnimationFrame(raf); playing = false; audio?.pause(); ro.disconnect();
    el.classList.add('out'); document.body.classList.remove('intro-on');
    document.removeEventListener('keydown', keys, true);
    setTimeout(() => el.remove(), 400); open = null;
    onDone?.();
  }
  const setBtn = () => { const b = $('[data-i="toggle"]', el); b.innerHTML = playing ? icon('pause') : finished ? icon('replay') : icon('play', 'fill'); b.setAttribute('aria-label', playing ? 'Pause' : finished ? 'Watch again' : 'Play'); };
  const jump = (dir) => { const i = Math.max(0, Math.min(ids.length - 1, ids.indexOf(cur || 'open') + dir)); seek(i === 0 ? 0 : tl.scenes[i - 1].start); };
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-i]'); if (!b) return;
    const a = b.dataset.i;
    if (a === 'play') play();
    else if (a === 'skip') close();
    else if (a === 'again') { seek(0); play(); }
    else if (a === 'toggle') { if (finished) { seek(0); play(); } else if (playing) pause(); else play(); }
    else if (a === 'cc') { const on = el.classList.toggle('nocc'); b.setAttribute('aria-pressed', String(!on)); }
    else if (a === 'mute' && audio) { audio.muted = !audio.muted; b.setAttribute('aria-pressed', String(audio.muted)); b.innerHTML = icon(audio.muted ? 'mute' : 'sound'); b.setAttribute('aria-label', audio.muted ? 'Unmute' : 'Mute'); }
  });
  $('.iprog', el).addEventListener('click', (e) => {
    if (el.classList.contains('gate')) return;
    const r = e.currentTarget.getBoundingClientRect(), t = ((e.clientX - r.left) / r.width) * len;
    const id = sceneAt(t), s = tl.scenes.find((x) => x.id === id);
    seek(id === 'open' ? 0 : s.start); if (!playing && !finished) frame();
  });
  $('.iprog', el).addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); jump(e.key === 'ArrowRight' ? 1 : -1); } });
  function keys(e) {
    if (!open) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if ((e.key === ' ' || e.key === 'k') && !e.target.closest('button')) { e.preventDefault(); if (el.classList.contains('gate')) play(); else $('[data-i="toggle"]', el).click(); }
    else if (e.key === 'c') $('[data-i="cc"]', el).click();
    else if (e.key === 'm') $('[data-i="mute"]', el)?.click();
    else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !e.target.closest('.iprog')) jump(e.key === 'ArrowRight' ? 1 : -1);
  }
  document.addEventListener('keydown', keys, true);
  audio?.addEventListener('ended', finish);
  show('open');
  requestAnimationFrame(() => $('.igo', el).focus());
}
