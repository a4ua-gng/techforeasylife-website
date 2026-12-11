// The story's narration, one line per scene. The story shows these as captions, and
// tools/make-voice-free.mjs (or tools/make-audio.mjs) reads them to generate the voice-over clips.
// Change a line here, run the tool again, and caption and voice stay in step.
export const NARRATION = {
  // The TEL Education opening and the "Before you begin" card (o1 over the orbit, o2 on the
  // punchline, o3 when the card appears).
  o1: 'From TEL Education, a new way to run a school.',
  o2: 'School OS. School days that simply work.',
  o3: 'Before you begin, see the problem with your own eyes. One Monday at a school, seen through a teacher’s eyes. First without School OS. Then the same day, with it.',
  s1: 'This is Priya. She teaches Class 7B at Greenfield Valley. It’s Monday, 7:12 in the morning, and her school day has already begun.',
  s2: 'Ninety-six new messages in the staff group before breakfast. One of them matters to her. It scrolls past, and she never sees it.',
  s3: 'Her class was moved to another room overnight. Nobody told her. She finds out at the door of Room 204, just as the bell rings.',
  s4: 'At 9:58, she learns she is covering a class for an absent colleague. It started two minutes ago, and the students are already waiting.',
  s5: 'At the end of the day, one notebook is missing. The student says it was handed in. There is no record, so nobody can prove either way.',
  s6: 'And the Principal hears about all of it last: from complaints, phone calls and piles of paper, long after the problems began.',
  s7: 'Now, let’s rewind and replay the very same Monday. This time, with School OS.',
  s8: 'At seven o’clock, one message arrives. Her periods, her rooms, her cover class and the room change, all in one place. Only what’s hers.',
  s9: 'Attendance takes seconds. Every notebook is logged: who handed it in, who received it, and exactly when. No more lost work, and no more disputes.',
  s10: 'And the Principal sees the whole school at a glance: attendance, covers, approvals and alerts, all before the first bell rings.',
  s11: 'Five everyday problems: missed messages, room changes, surprise covers, lost notebooks, and a Principal left in the dark. One system solves them all.',
  s12: 'School OS by TEL Education. School days that simply work. Ready for the 2027 session.',
};

// Timing used by tools/make-soundtrack.mjs to build the two pre-mixed soundtracks (music and voice
// in one file each, which every browser, iPhones included, plays reliably from one tap).
// Each story scene lasts at least `dur` seconds, and longer if its voice line needs it.
export const SCENE_BASE = {
  s1: { dur: 8.5, act: 'before' }, s2: { dur: 9, act: 'before' }, s3: { dur: 9.5, act: 'before' },
  s4: { dur: 9, act: 'before' }, s5: { dur: 9, act: 'before' }, s6: { dur: 8.5, act: 'before' },
  s7: { dur: 6, act: 'turn' },
  s8: { dur: 10, act: 'after' }, s9: { dur: 10, act: 'after' }, s10: { dur: 9, act: 'after' },
  s11: { dur: 9.5, act: 'after' }, s12: { dur: 6.5, act: 'after' },
};
// Seconds into the opening: o1 over the orbit, o2 as TEL Education lands, the card, o3 on the card.
export const OPENING_CUES = { o1: 0.8, o2: 6.6, card: 10, o3: 10.5 };
// The voice starts this long into each scene, and the scene holds this long after it ends.
export const VO_LEAD = 0.3, VO_TAIL = 0.9;
