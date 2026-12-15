// The intro film's narration, one line per scene. The film shows these as captions, and
// tools/make-intro-audio.mjs reads them to make the voice-over and the mixed soundtrack.
// Change a line here, run the tool again, and caption and voice stay in step.
export const NARRATION = {
  s1: 'It’s fee week at Greenfield Valley. The queue at the fee counter starts before the school gates even open.',
  s2: 'Cash, cheques and handwritten receipts. By evening, the register and the cash box don’t agree.',
  s3: 'Reminder slips go home in school bags. Many of them never reach a parent.',
  s4: 'And the principal still can’t answer one simple question: who has paid?',
  s5: 'Now, the same fee week. This time, with School Payment OS.',
  s6: 'One tap sends every family its own bill.',
  s7: 'It reaches parents on WhatsApp, as a text message, as a phone notification and by email, all at once.',
  s8: 'Parents pay in seconds, by UPI, card or net banking, through Razorpay.',
  s9: 'The receipt comes straight back. No queue, no paper, nothing to copy into a register.',
  s10: 'The principal watches every payment arrive, live, class by class.',
  s11: 'Families who haven’t paid get gentle reminders on their own, until the bill is settled.',
  s12: 'School Payment OS, by TEL Education. Fees, sorted.',
};

// Each scene lasts at least `dur` seconds, and longer if its voice line needs it.
// act: which music plays (before = the old way, after = with School Payment OS).
export const SCENE_BASE = {
  s1: { dur: 8, act: 'before' }, s2: { dur: 8, act: 'before' }, s3: { dur: 7, act: 'before' }, s4: { dur: 7, act: 'before' },
  s5: { dur: 5.5, act: 'turn' },
  s6: { dur: 6.5, act: 'after' }, s7: { dur: 9, act: 'after' }, s8: { dur: 9, act: 'after' }, s9: { dur: 8, act: 'after' },
  s10: { dur: 8, act: 'after' }, s11: { dur: 8, act: 'after' }, s12: { dur: 7, act: 'after' },
};
// The opening titles play over music only, before the first scene.
export const OPENING = 7.5;
// The voice starts this long into each scene, and the scene holds this long after it ends.
export const VO_LEAD = 0.35, VO_TAIL = 0.85;
export const TITLES = {
  s1: 'Fee week, the old way', s2: 'The register', s3: 'Reminder slips', s4: 'Who has paid?', s5: 'With School Payment OS',
  s6: 'One tap', s7: 'Four channels', s8: 'Pay in seconds', s9: 'Instant receipt', s10: 'Live dashboard', s11: 'Automatic reminders', s12: 'Fees, sorted',
};

// Default timeline when no soundtrack has been made yet (captions only, no sound).
export function defaultTimeline() {
  let t = OPENING;
  const scenes = Object.keys(NARRATION).map((id) => {
    const words = NARRATION[id].split(/\s+/).length, dur = Math.max(SCENE_BASE[id].dur, VO_LEAD + words / 2.6 + VO_TAIL);
    const s = { id, start: +t.toFixed(2), end: +(t + dur).toFixed(2), act: SCENE_BASE[id].act };
    t += dur;
    return s;
  });
  return { length: +(t + 1).toFixed(2), opening: OPENING, scenes };
}
