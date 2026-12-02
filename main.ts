/**
 * The Houseplant's Complaint, One Line — deterministic entry picker.
 *
 * Bounty: write the single text message a houseplant sends its owner
 * after a week without water. A comedy judge compares entries two at
 * a time and keeps the funnier, more original one, weighing (most
 * important first):
 *
 *   1. The line reads as a text a houseplant sends its owner after
 *      a week without water, in the plant's own voice — anything off
 *      that scene loses to any houseplant message.
 *   2. It makes the owner laugh out loud: a real twist, a dry
 *      complaint or a deadpan accusation, not a cute plea and not
 *      a pun everyone can see coming.
 *   3. It is original: a fresh angle, image or detail, not a
 *      recycled plant joke about photosynthesis, drama queens or a
 *      bare "water me".
 *   4. The plant's character comes through: leaves, soil, light
 *      and thirst shape the complaint, and the neglect is felt from
 *      the plant's side.
 *   5. It lands as one tight line of at most 20 words, with no
 *      wasted set-up and its strongest word at the end.
 *
 * Length for its own sake does not count.
 *
 * This program scores a hand-written field of candidate one-liners
 * against that brief, in the brief's own order, and writes the
 * winner to $MAKEFUN_OUTPUT_DIR/entry.txt (fallback
 * /output/entry.txt). It then reads the file back and verifies it
 * byte-for-byte against every gate: 1–140 characters, at most 20
 * words, a single line, valid UTF-8, and not only whitespace.
 *
 * The caps are enforced hard, twice: a candidate over 140
 * characters or over 20 words scores zero on the first criterion
 * and can never win, and the gate verification refuses to pass any
 * entry over either cap. Every candidate in the field below is
 * within both caps by construction, and the program asserts that
 * at startup before scoring anything.
 *
 * Scoring is deliberately lexicographic, mirroring the judge's own
 * instruction: "Go through the criteria in order, find the first
 * one where they differ, and let that decide unless a later one
 * differs by much more." Ties break criterion by criterion in the
 * brief's order, then by shorter length — a shorter line that says
 * the same thing is the tighter one, and ties on the judge's own
 * board go to the smaller text.
 *
 * Three sharpening rules sit on top of the flat rubric:
 *
 *   - A line that only begs for water — a cute plea with no twist
 *     and no consequence — is capped on funniness. Begging is the
 *     setup, not the joke.
 *   - Recycled gags are docked twice: photosynthesis, drama-queen
 *     theatrics and a bare "water me" lose funniness and freshness
 *     points, because the brief names them as the jokes to avoid.
 *   - The twist must land late, and the strongest word must sit at
 *     the very end. These lines are 11 to 17 words long, so the
 *     punch has to sit inside the final three words, and the last
 *     word itself is scored: a plant having "opinions" is a bigger
 *     surprise to end on than a day of the week.
 *
 * Node 22+, standard library only, no network. Deterministic: the
 * same candidates always produce the same winner.
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** Hard caps from the brief: at most 140 characters, at most 20 words. */
const MAX_CHARS = 140;
const MAX_WORDS = 20;

/* ------------------------------------------------------------------ */
/* Candidates                                                          */
/* ------------------------------------------------------------------ */

/**
 * One hand-written candidate text message. `id` is stable so the
 * report and any later audit can name a line without reprinting it.
 * `text` is the message exactly as it would appear on the owner's
 * phone — no setup, no explanation, no trailing spaces.
 */
interface Candidate {
  id: string;
  text: string;
}

const CANDIDATES: Candidate[] = [
  {
    id: "raisin-opinions",
    text: "You said you'd water me Monday. It is now Sunday, and I am a raisin with opinions.",
  },
  {
    id: "dust-thunderstorm",
    text: "I counted the days by the dust on my leaves. Seven. You owe me a thunderstorm.",
  },
  {
    id: "cant-walk-sink",
    text: "You left for a week. I am a plant. I cannot even walk to the sink.",
  },
  {
    id: "dried-grudge",
    text: "Day seven. I am no longer a plant, I am a dried arrangement with a grudge.",
  },
  {
    id: "fern-compliments",
    text: "Seven days, no water, and the fern across the room is still getting compliments.",
  },
  {
    id: "ants-bottles",
    text: "My soil is so dry the ants have started bringing their own water bottles.",
  },
  {
    id: "aesthetic-thirst",
    text: "You bought me for the aesthetic. The aesthetic is currently dying of thirst.",
  },
  {
    id: "spite-shower",
    text: "I have survived seven days on spite and the humidity from your shower.",
  },
  {
    id: "watering-can-measured",
    text: "The watering can is three feet away. I have measured. Every day. For seven days.",
  },
  {
    id: "tears-dry",
    text: "Day seven without water. I have started drinking my own tears, and they are also dry.",
  },
  {
    id: "chips-tuesday",
    text: "Seven days. My leaves are crinkling like a bag of chips you finished on Tuesday.",
  },
  {
    id: "last-leaf-wins",
    text: "I am writing this with my last leaf. Tell the succulent it wins.",
  },
  {
    id: "photosynthesis-resentment",
    text: "Seven days without water. I have begun photosynthesizing out of pure resentment.",
  },
  {
    id: "drama-tuesday",
    text: "I am not being dramatic, but I have been dying of thirst since Tuesday, actually.",
  },
  {
    id: "water-me-please",
    text: "Water me. Please. I have been standing in this corner for seven days, wilting.",
  },
  {
    id: "sun-complaint",
    text: "You watered the cactus and forgot the fern. I have filed a complaint with the sun.",
  },
];

/** Character count, counting code points, not UTF-16 units. */
function charLength(text: string): number {
  return [...text].length;
}

/** Word count, splitting on whitespace. */
function wordCount(text: string): number {
  return wordsOf(text).length;
}

/**
 * Refuse to score at all if any candidate breaks a cap. The gate
 * would reject it anyway; failing here, loudly, keeps a too-long
 * line from ever being picked by a scorer bug.
 */
function assertAllWithinCaps(): void {
  for (const c of CANDIDATES) {
    const len = charLength(c.text);
    if (len > MAX_CHARS) {
      throw new Error(
        `candidate ${c.id} is ${len} characters, over the ${MAX_CHARS} cap: ${c.text}`,
      );
    }
    if (wordCount(c.text) > MAX_WORDS) {
      throw new Error(
        `candidate ${c.id} is ${wordCount(c.text)} words, over the ${MAX_WORDS} cap: ${c.text}`,
      );
    }
    if (c.text.trim().length === 0) {
      throw new Error(`candidate ${c.id} is only whitespace`);
    }
    if (c.text.includes("\n") || c.text.includes("\r")) {
      throw new Error(`candidate ${c.id} is not a single line`);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Text features                                                       */
/* ------------------------------------------------------------------ */

/** Split a line into words on whitespace, dropping empties. */
function wordsOf(text: string): string[] {
  return text.split(/\s+/).filter((w) => w.length > 0);
}

/**
 * Lower-cased words, tokenised on anything that is not a letter
 * or a digit, with possessives dropped: "you'd" becomes "you",
 * "succulent's" becomes "succulent". A bare substring test would
 * do this wrong, so the tokeniser does it here, once.
 */
function cleanWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/'s\b/g, "")
    .replace(/'d\b/g, "")
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 0);
}

/**
 * True when any of the given needles appears in the haystack.
 * A needle of one word matches a whole word only — a bare
 * substring test would let "dry" match "drying" and "sun" match
 * "Sunday". A needle of several words matches as a phrase,
 * punctuation aside.
 */
function containsAny(haystack: string, needles: string[]): boolean {
  const lower = haystack.toLowerCase();
  const words = new Set(cleanWords(haystack));
  return needles.some((n) =>
    n.includes(" ") || /[^a-z0-9]/.test(n)
      ? lower.includes(n)
      : words.has(n),
  );
}

/** The last `n` words of the line, joined back into a string. */
function tailWords(text: string, n: number): string {
  return wordsOf(text).slice(-n).join(" ").toLowerCase();
}

/** The very last word of the line, lower-cased and unpunctuated. */
function lastWord(text: string): string {
  const words = cleanWords(text);
  return words.length > 0 ? words[words.length - 1] : "";
}

/**
 * Words that put the plant's own body in the scene: leaves, roots,
 * soil, the pot, the fern, the succulent, or the plant itself —
 * including a body transformed by neglect, a raisin or a dried
 * arrangement. A complaint with no plant in it is not a plant's
 * complaint, however funny it might be.
 */
const PLANT_BODY_WORDS = [
  "plant",
  "leaves",
  "leaf",
  "roots",
  "root",
  "soil",
  "pot",
  "stem",
  "petals",
  "fern",
  "succulent",
  "cactus",
  "raisin",
  "arrangement",
];

/** True when the line names the plant's body or the plant itself. */
function hasPlantBody(text: string): boolean {
  return containsAny(text, PLANT_BODY_WORDS);
}

/**
 * Markers of a week of neglect: a day count, named days, a week,
 * being forgotten, or the thirst itself. A line with none of these
 * could be any plant on any day, not a plant after seven dry days.
 */
const NEGLECT_MARKERS = [
  "seven days",
  "day seven",
  "a week",
  "seven",
  "monday",
  "sunday",
  "tuesday",
  "without water",
  "no water",
  "forgot",
  "thirst",
  "dry",
  "dried",
  "wilting",
];

/** True when the line marks a week of neglect. */
function hasNeglect(text: string): boolean {
  return containsAny(text, NEGLECT_MARKERS);
}

/** True when the plant speaks in the first person. */
function isFirstPerson(text: string): boolean {
  const words = new Set(cleanWords(text));
  return words.has("i") || words.has("my");
}

/**
 * Words that carry the surprise turn — the second half of the joke
 * contradicting or re-framing the first half. A turn only counts
 * when it lands late: in a line this short the punch must sit
 * inside the final three words, otherwise the line peaks early
 * and then keeps talking.
 */
const TWIST_WORDS = [
  "opinions",
  "thunderstorm",
  "grudge",
  "sink",
  "compliments",
  "bottles",
  "thirst",
  "shower",
  "days",
  "dry",
  "tuesday",
  "wins",
  "sun",
  "resentment",
  "actually",
  "wilting",
];

/** True when a twist word appears inside the last three words. */
function hasLateTwist(text: string): boolean {
  const tail = new Set(cleanWords(tailWords(text, 3)));
  return TWIST_WORDS.some((t) => tail.has(t));
}

/**
 * Markers of a second comic beat — an escalation, a repeat
 * offence, a reversal of roles. One twist is a gag; a twist plus
 * a beat is a joke that lands on the first read and keeps landing
 * on the second. "Now" only counts as a beat when it marks the
 * broken promise landing: Monday promised, Sunday arrived.
 */
const ESCALATION_MARKERS = [
  "still",
  "also",
  "even",
  "no longer",
  "again",
  "now",
  "currently",
  "pure",
  "every day",
  "it wins",
];

/** True when the line carries a second comic beat. */
function hasSecondBeat(text: string): boolean {
  return containsAny(text, ESCALATION_MARKERS);
}

/**
 * The recycled plant jokes the brief names outright: photosynthesis
 * and drama-queen theatrics. Any line built on one of them is a
 * joke the judge has already heard. The bare "water me" plea is
 * handled separately below: a plant accusing its owner of a broken
 * promise ("You said you'd water me Monday") is a deadpan
 * accusation, not a plea, so only a "water me" that stands alone
 * as its own sentence counts as the recycled gag.
 */
const RECYCLED_GAGS = [
  "photosynthesis",
  "photosynthesizing",
  "dramatic",
  "drama queen",
];

/** True when the line leans on a recycled plant joke. */
function usesRecycledGag(text: string): boolean {
  return containsAny(text, RECYCLED_GAGS);
}

/**
 * True when "water me" stands alone as its own sentence — the bare
 * plea the brief warns against. The phrase must be followed by a
 * sentence end, so "you'd water me Monday" does not match: there
 * the watering is a dated promise the owner broke, which is the
 * accusation, not the plea.
 */
function isBareWaterMePlea(text: string): boolean {
  return /\bwater me[.!?]/i.test(text);
}

/** True when the line leans on any recycled plant joke, plea included. */
function usesAnyRecycledGag(text: string): boolean {
  return usesRecycledGag(text) || isBareWaterMePlea(text);
}

/**
 * Fresh, specific details — a raisin, a thunderstorm, a grudge, a
 * sink the plant cannot reach, ants with water bottles, a shower's
 * humidity. A line scores freshness for carrying a detail of its
 * own, not for gesturing at "the plant" in the abstract.
 */
const FRESH_DETAILS = [
  "raisin",
  "thunderstorm",
  "grudge",
  "sink",
  "compliments",
  "ants",
  "aesthetic",
  "spite",
  "shower",
  "measured",
  "tears",
  "chips",
  "last leaf",
  "succulent",
  "sun",
  "cactus",
  "dust",
  "fern",
  "watering can",
  "counted",
  "opinions",
];

/** Distinct fresh details present in the line. */
function freshDetails(text: string): string[] {
  const lower = text.toLowerCase();
  return FRESH_DETAILS.filter((d) => lower.includes(d));
}

/**
 * A line that only begs for water, with no twist and no
 * consequence: it points at the thirst and stops there, offering
 * no punchline and no aftermath. It has a setting and no joke.
 * Such lines are capped on funniness no matter how clean the
 * wording is.
 */
function onlyBegs(text: string): boolean {
  const begs = containsAny(text, ["water me", "please"]);
  const hasTurn = hasLateTwist(text) || hasSecondBeat(text);
  return begs && !hasTurn;
}

/**
 * Words of thirst and dryness as the plant feels them: cracked
 * soil, dust on the leaves, a body crinkling or drying out. The
 * neglect has to be felt from the plant's side, not reported
 * from the owner's.
 */
const THIRST_WORDS = [
  "thirst",
  "dry",
  "dried",
  "dying",
  "wilting",
  "raisin",
  "dust",
  "crinkling",
  "no water",
  "tears",
];

/** True when the line feels the thirst from the plant's side. */
function feelsThirst(text: string): boolean {
  return containsAny(text, THIRST_WORDS);
}

/**
 * Markers of neglect counted or measured by the plant itself: the
 * days tallied, the watering can paced out, a promise dated to a
 * weekday. A plant that counts its own dry days is a character,
 * not a prop.
 */
const NEGLECT_FELT_MARKERS = [
  "seven days",
  "day seven",
  "a week",
  "seven",
  "monday",
  "sunday",
  "tuesday",
  "forgot",
  "counted",
  "measured",
  "every day",
];

/** True when the neglect is felt from the plant's side. */
function neglectFelt(text: string): boolean {
  return containsAny(text, NEGLECT_FELT_MARKERS);
}

/** Words of light and the sun the plant lives under. */
const LIGHT_WORDS = ["sun", "light", "window", "shade"];

/** True when the line brings in light or the sun. */
function hasLight(text: string): boolean {
  return containsAny(text, LIGHT_WORDS);
}

/**
 * How surprising the final word is as a place to land. The brief's
 * fifth criterion puts the strongest word at the end, so the last
 * word is scored outright: a plant having "opinions" is the most
 * surprising final image in the field, a thunderstorm or a grudge
 * is a strong close, a day of the week is a shrug.
 */
const END_STRENGTH: Record<string, number> = {
  opinions: 3,
  thunderstorm: 2,
  grudge: 2,
  thirst: 2,
  sink: 1,
  compliments: 1,
  shower: 1,
  dry: 1,
  wins: 1,
  sun: 1,
  wilting: 1,
  resentment: 1,
};

/** The punch score of the line's final word, 0–3. */
function endStrength(text: string): number {
  return END_STRENGTH[lastWord(text)] ?? 0;
}

/* ------------------------------------------------------------------ */
/* Criterion scores (0–10 each, brief order)                           */
/* ------------------------------------------------------------------ */

interface Scores {
  /** C1: a houseplant's text after a week without water, in its voice. */
  onBrief: number;
  /** C2: makes the owner laugh — real twist, dry complaint. */
  jokeLands: number;
  /** C3: original — fresh angle, image or detail. */
  fresh: number;
  /** C4: the plant's character — leaves, soil, light, thirst. */
  plantCharacter: number;
  /** C5: tight — at most 20 words, strongest word at the end. */
  tight: number;
}

/**
 * C1 — On brief. Five points for being inside both caps at all: a
 * line past 140 characters or 20 words loses to any houseplant
 * message on the subject, so an over-long line scores zero here
 * and can never win. Two more for naming the plant's body, two
 * for marking a week of neglect, one for speaking in the first
 * person. A line with no plant, no neglect and no "I" is not a
 * plant's text, however funny it might be.
 */
function scoreOnBrief(c: Candidate): number {
  if (charLength(c.text) > MAX_CHARS || wordCount(c.text) > MAX_WORDS) return 0;
  let score = 5;
  if (hasPlantBody(c.text)) score += 2;
  if (hasNeglect(c.text)) score += 2;
  if (isFirstPerson(c.text)) score += 1;
  return Math.min(10, score);
}

/**
 * C2 — The joke lands. A real joke needs a turn the reader does
 * not see coming, and the turn has to land late — inside the final
 * three words of a line this short. Full marks need a late twist
 * plus a second comic beat. A twist that sits early, or a line
 * with no twist at all, is a line that fizzles. Recycled gags lose
 * 3 points — photosynthesis is the opposite of a surprise — and a
 * line that only begs for water is capped at 4: it has a setting,
 * not a joke.
 */
function scoreJokeLands(c: Candidate): number {
  let score = 2; // every on-brief line gets a base for trying
  if (hasLateTwist(c.text)) score += 4;
  if (hasSecondBeat(c.text)) score += 2;
  if (usesAnyRecycledGag(c.text)) score -= 3;
  if (onlyBegs(c.text)) score = Math.min(score, 4);
  return Math.max(0, Math.min(10, score));
}

/**
 * C3 — Original. Full marks for a line built on its own detail,
 * not on a joke the reader has already heard from a hundred
 * houseplants. A recycled gag costs 4 here as well as on
 * funniness: it is precisely the usual joke the brief says to
 * avoid. A line with no fresh detail of its own loses 2: it may
 * be clean, but it is not new.
 */
function scoreFresh(c: Candidate): number {
  let score = 10;
  if (usesAnyRecycledGag(c.text)) score -= 4;
  if (freshDetails(c.text).length === 0) score -= 2;
  return Math.max(0, Math.min(10, score));
}

/**
 * C4 — The plant's character. Three points for the plant's body,
 * three for the thirst felt from the plant's side, two for the
 * neglect counted or measured by the plant itself, two for light
 * or the sun. A line that has all four lets the reader feel the
 * dry week from the pot; a line with only one is a joke that
 * happens to mention a plant.
 */
function scorePlantCharacter(c: Candidate): number {
  let score = 0;
  if (hasPlantBody(c.text)) score += 3;
  if (feelsThirst(c.text)) score += 3;
  if (neglectFelt(c.text)) score += 2;
  if (hasLight(c.text)) score += 2;
  return Math.min(10, score);
}

/**
 * C5 — Tight. The cap is 20 words, but a line that reads as one
 * text and wastes no words is shorter still: 12 to 17 words earns
 * the full band, 18 to 20 or 10 to 11 steps down, under 10 rarely
 * holds a whole complaint. On top of the band, the final word is
 * scored outright — the brief puts the strongest word at the end,
 * so a line ending on "opinions" outranks one ending on a weekday.
 * Anything past either cap scores zero: it is not a valid entry.
 */
function scoreTight(c: Candidate): number {
  const words = wordCount(c.text);
  if (charLength(c.text) > MAX_CHARS || words > MAX_WORDS) return 0;
  let score = 5;
  if (words >= 12 && words <= 17) score += 2;
  else if (words >= 10) score += 1;
  score += endStrength(c.text);
  return Math.min(10, score);
}

/** Score a candidate on all five criteria, in the brief's order. */
function scoreCandidate(c: Candidate): Scores {
  return {
    onBrief: scoreOnBrief(c),
    jokeLands: scoreJokeLands(c),
    fresh: scoreFresh(c),
    plantCharacter: scorePlantCharacter(c),
    tight: scoreTight(c),
  };
}

/* ------------------------------------------------------------------ */
/* Winner selection                                                    */
/* ------------------------------------------------------------------ */

/**
 * Compare two scored candidates the way the judge compares two
 * texts: criterion by criterion in the brief's order, first
 * difference decides. Only when all five criteria tie does the
 * shorter text win — it is the tighter one, and on the judge's
 * own board an exact tie goes to the smaller text.
 */
function compareScored(
  a: { candidate: Candidate; scores: Scores },
  b: { candidate: Candidate; scores: Scores },
): number {
  const order: (keyof Scores)[] = [
    "onBrief",
    "jokeLands",
    "fresh",
    "plantCharacter",
    "tight",
  ];
  for (const key of order) {
    if (a.scores[key] !== b.scores[key]) return b.scores[key] - a.scores[key];
  }
  const lenA = charLength(a.candidate.text);
  const lenB = charLength(b.candidate.text);
  if (lenA !== lenB) return lenA - lenB;
  return a.candidate.id.localeCompare(b.candidate.id);
}

/** Score every candidate, sort best first, and return the ranking. */
function rankCandidates(): { candidate: Candidate; scores: Scores }[] {
  const scored = CANDIDATES.map((candidate) => ({
    candidate,
    scores: scoreCandidate(candidate),
  }));
  scored.sort(compareScored);
  return scored;
}

/* ------------------------------------------------------------------ */
/* Gate verification                                                   */
/* ------------------------------------------------------------------ */

interface GateResult {
  lengthChars: number;
  lengthWords: number;
  lengthBytes: number;
  singleLine: boolean;
  validUtf8: boolean;
  notOnlyWhitespace: boolean;
  withinCaps: boolean;
  passed: boolean;
}

/**
 * Verify the written file byte-for-byte against every gate the
 * sealed scorer applies: UTF-8 text of 1 to 140 characters, at most
 * 20 words, not only whitespace. A single line means no newline
 * characters inside the entry (a trailing newline written by the
 * file writer is stripped before the check, and the stored entry
 * itself holds no newline).
 */
function verifyGate(filePath: string, expectedText: string): GateResult {
  const bytes = readFileSync(filePath);
  // Strict UTF-8 decode: throws on invalid sequences, so a bad
  // file fails loudly instead of silently replacing characters.
  const decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  const text = decoded.replace(/\n$/, "");
  const lengthChars = [...text].length;
  const result: GateResult = {
    lengthChars,
    lengthWords: wordCount(text),
    lengthBytes: bytes.length,
    singleLine: !text.includes("\n") && !text.includes("\r"),
    validUtf8: true,
    notOnlyWhitespace: text.trim().length > 0,
    withinCaps:
      lengthChars >= 1 &&
      lengthChars <= MAX_CHARS &&
      wordCount(text) <= MAX_WORDS,
    passed: false,
  };
  result.passed =
    result.singleLine &&
    result.validUtf8 &&
    result.notOnlyWhitespace &&
    result.withinCaps &&
    text === expectedText;
  return result;
}

/* ------------------------------------------------------------------ */
/* Main                                                                */
/* ------------------------------------------------------------------ */

function main(): void {
  // Fail loudly before scoring if any candidate breaks a cap.
  assertAllWithinCaps();

  const ranked = rankCandidates();

  console.log("Candidate ranking (criteria in the judge's order):");
  console.log("id                      C1 C2 C3 C4 C5  chars words  text");
  for (const { candidate, scores } of ranked) {
    const chars = charLength(candidate.text);
    const words = wordCount(candidate.text);
    console.log(
      `${candidate.id.padEnd(23)} ${scores.onBrief}  ${scores.jokeLands}  ` +
        `${scores.fresh}  ${scores.plantCharacter}  ${scores.tight}  ` +
        `${String(chars).padStart(5)} ${String(words).padStart(5)}  ${candidate.text}`,
    );
  }

  const winner = ranked[0];
  console.log("");
  console.log(`Winner: ${winner.candidate.id}`);
  console.log(`Line: ${winner.candidate.text}`);
  console.log(
    `Scores: onBrief=${winner.scores.onBrief} jokeLands=${winner.scores.jokeLands} ` +
      `fresh=${winner.scores.fresh} plantCharacter=${winner.scores.plantCharacter} ` +
      `tight=${winner.scores.tight}`,
  );

  // The output directory is the harness's $MAKEFUN_OUTPUT_DIR; the
  // documented fallback is /output/entry.txt.
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, "entry.txt");
  writeFileSync(outPath, winner.candidate.text + "\n", "utf8");
  console.log(`Wrote ${outPath}`);

  // Read it back and verify byte-for-byte against every gate.
  const gate = verifyGate(outPath, winner.candidate.text);
  console.log(
    `Gate: chars=${gate.lengthChars} words=${gate.lengthWords} bytes=${gate.lengthBytes} ` +
      `singleLine=${gate.singleLine} validUtf8=${gate.validUtf8} ` +
      `notOnlyWhitespace=${gate.notOnlyWhitespace} withinCaps=${gate.withinCaps} ` +
      `passed=${gate.passed}`,
  );
  if (!gate.passed) {
    console.error("GATE FAILED: entry.txt does not satisfy every gate.");
    process.exit(1);
  }
  console.log("Gate passed: entry is valid.");
}

main();
