// The word check behind comments, captions, stories, reviews and event notes. Free and instant: no outside
// service sees what anyone writes. It returns one of three answers:
//   block: threats, wishing violence on someone, slurs, sexual harassment. Never saved as a post or comment.
//   hold:  might be fine, might not. A curator reads it before anyone else sees it.
//   ok:    goes up straight away.
// People talking about surviving something are not abusers: they are let through and offered support.
// No word list catches everything, so reports and the curator queue sit behind it.

export type HoldReason = "sensitive" | "slur" | "insult" | "contact" | "link" | "spam" | "crisis";
export type BlockReason = "threat" | "sexual_violence" | "self_harm_abuse" | "slur" | "sexual" | "minors";
export type Support = "assault" | "crisis";
export type Verdict =
  | { action: "ok"; support?: Support }
  | { action: "hold"; reason: HoldReason; support?: Support }
  | { action: "block"; reason: BlockReason };

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s", "!": "i" };
// Cyrillic and Greek letters that look the same as Latin ones.
const LOOKALIKE: Record<string, string> = { а: "a", е: "e", о: "o", р: "p", с: "c", у: "y", х: "x", і: "i", ѕ: "s", к: "k", α: "a", ε: "e", ο: "o", ρ: "p", ι: "i", κ: "k", υ: "u" };

/** Undo the usual tricks: accents, look-alike letters, r4pe, r a p e, r.a.p.e, raaaape, r*pe. */
export function normalizeText(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f\u00ad\u200b-\u200f\u2060\ufeff]/g, "")
    .toLowerCase()
    .replace(/[\u2018\u2019'`]/g, "")
    .replace(/[\u0370-\u03ff\u0400-\u04ff]/g, (c) => LOOKALIKE[c] ?? c)
    .replace(/(?<=[a-z])[013457@$!](?=[a-z])|(?<![a-z0-9])[@$](?=[a-z]{2})/g, (c) => LEET[c] ?? c)
    .replace(/(?<![a-z0-9])(?:[a-z][\s._*\-]{1,2}){2,}[a-z](?![a-z0-9])/g, (run) => run.replace(/[^a-z]/g, ""))
    .replace(/\br[*#_.\-]p(?=e|i)/g, "rap")
    .replace(/([a-z])\1{2,}/g, "$1$1")
    .replace(/\s+/g, " ")
    .trim();
}

/** A word that still matches with its letters repeated: rape, raape, rapee. */
const w = (word: string) => word.replace(/([a-z])\1*/g, "$1+");
const RAPE = w("rape");
const ANY_RAPE = `(?:${RAPE}|${RAPE}[drs]+|${w("raping")}|${w("rapist")}s?)`;
const KILL = `(?:${w("kill")}|murder|stab|strangle|behead)`;
// These have innocent readings ("I'd love to shoot you" from a photographer), so a person decides.
const MAYBE_HARM = `(?:${w("shoot")}(?= (?:you|u)\\b(?! (?:an?|the|over|your|ur|some)\\b))|hang(?= (?:you|u)\\b)|burn(?= (?:you|u)\\b))`;
const WILL = "(?:will|gonna|going to|gon|want to|wanna|would|should|could|ill|id|im|let me|about to|coming to|come and)";
const YOU = "(?:you|u|ya|her|him|them|your (?:mom|mum|mother|sister|daughter|wife|girlfriend|family|kids?))";
const re = (s: string) => new RegExp(s);

const NEGATED = /\b(?:no ?one|nobody|none|never|not|dont|doesnt|didnt|isnt|shouldnt|cant|nor|stop)\b/;
const LAUGHING = /\b(?:lo+l|lma+o+|rofl|haha\w*|jk|lmfao)\b/;

const SEXUAL_VIOLENCE = [
  re(`\\b(?:i|we|ill|im|id|someone|somebody|he|they)\\b(?: \\w+){0,4} ${RAPE} ${YOU}\\b`),
  re(`\\b${WILL} (?:\\w+ )?${RAPE} ${YOU}\\b`),
  re(`^(?:just |go |lets |please )*${RAPE} (?:${YOU}|that|it|this|the|all)\\b`),
  re(`\\b(?:go|please) get ${w("raped")}\\b`),
  re(`^get ${w("raped")}\\b`),
];
// These flip meaning with a "nobody" or "not": "nobody deserves to be raped" is the opposite of abuse.
const SEXUAL_VIOLENCE_UNLESS_NEGATED = [
  re(`\\b(?:hope|wish|deserves?|deserved|should|needs?|ought|gonna|going to)\\b(?: \\w+){0,5} ${w("raped")}\\b`),
  re(`\\b(?:asking|asked|begging) (?:for it|to (?:be|get) ${w("raped")})`),
];
const THREATS = [
  re(`\\b(?:i|we|ill|im|id)\\b (?:\\w+ ){0,2}?${WILL} (?:\\w+ )?${KILL} ${YOU}\\b`),
  re(`\\bill (?:\\w+ )?${KILL} ${YOU}\\b`),
  re(`\\b(?:ill|i will|im gonna|im going to) (?:find you|beat you up|hurt you|come (?:to|for) your (?:house|family))\\b`),
  /\bi know where (?:you|u) (?:live|work|sleep)\b/,
];
const SELF_HARM_ABUSE = [
  re(`\\b(?:${w("kill")}|hang|neck|shoot|off|cut) (?:your ?self|ur ?self|ya ?self)\\b`),
  /\bkys\b/,
  /\b(?:go|please|just) (?:and )?die\b/,
  /\b(?:hope|wish) (?:you|u|she|he|they) (?:die|dies|dead|get killed|get cancer)\b/,
  /\bdrink bleach\b/,
];
const SLURS = [
  /\bn+i+g{2,}e+r+s?\b/, /\bf+a+g{2,}[oi]+t+s?\b/, /\bk+i+k+e+s\b|\b(?:you|dirty|stupid|fucking) k+i+k+e\b/, /\bt+r+a+n{2,}(?:y|ies)\b/,
  /\b(?:rag|towel)heads?\b/, /\bwetbacks?\b/, /\bg+o{2,}k+s?\b/, /\bp+a+k+i+s\b|\b(?:you|dirty|stupid|fucking) p+a+k+i\b/,
  /\bsand ?n+i+g{2,}\w*/, /\b(?:you|dirty|stupid|fucking) (?:c+h+i+n+k+|s+p+i+c+|c+o{2,}n+)s?\b/, /\bheil hitler\b|\bgas the \w+/,
];
const SEXUAL = [
  /\b(?:send|show|gimme|give) (?:me )?(?:\w+ )?(?:nudes?|tits|boobs|pussy|dick ?pics?|feet pics?)\b/,
  /\b(?:suck|lick|ride|sit on) (?:my|this) (?:dick|cock|balls|pussy|face)\b/,
  /\b(?:i want to|i wanna|id|ill|let me|im gonna|i would|i will) (?:\w+ )?(?:fuck|bang|smash|breed) (?:you|u|her|him|that)\b/,
];
const MINORS = [
  /\b(?:child|kiddie|kid|underage|minor|preteen|loli)s? (?:porn|nudes?|sex|erotica)\b/,
  /\b(?:sexy|horny|hot) (?:little |young )?(?:child|children|kids?|minors?|preteens?|(?:boy|girl)s? under \d+)\b/,
];

const SURVIVOR = [
  // "you" in between means it is about someone else: "my friends think you were raped" is not a disclosure.
  re(`\\b(?:i|ive|im|me|we)\\b (?:(?!(?:you|u|ur|your)\\b)\\w+ ){0,6}(?:was|were|been|being|got) (?:\\w+ )?(?:${w("raped")}|sexually (?:assaulted|abused)|assaulted|molested|abused)\\b`),
  re(`\\b(?:he|she|they|someone|my (?:ex|boyfriend|girlfriend|husband|wife|partner|uncle|dad|coach|boss|friend)) (?:${w("raped")}|assaulted|molested|abused) me\\b`),
  re(`\\b(?:survivors?|survived|surviving|heal(?:ing|ed) from|recover(?:ing|ed) from)\\b(?: \\w+){0,4} (?:${RAPE}|sexual|assault|abuse)\\b`),
  re(`\\b(?:${RAPE}|sexual (?:assault|abuse|violence)|abuse|assault) (?:survivors?|victims?|crisis|cent(?:re|er)s?|hotlines?|helplines?|support|awareness|prevention|counsell?(?:or|ors|ing)|shelters?)\\b`),
];
const CRISIS = re(`\\b(?:i|im|ive|id)\\b (?:\\w+ ){0,5}?(?:${w("kill")}(?:ing)? myself|end(?:ing)? (?:my life|it all)|(?:be )?suicidal|commit(?:ting)? suicide|(?:want|wanna|going|rather) (?:to )?(?:be dead|die)|dont want to (?:live|be alive|be here) anymore|hurt(?:ing)? myself on purpose|self ?harm(?:ing)?)\\b`);

const SENSITIVE = [
  re(`\\b${ANY_RAPE}\\b`), /\b(?:molest\w*|p(?:a?edo)(?:s|phil\w*)?|incest|necrophil\w*|bestiality|zoophil\w*)\b/, re(`\\bgrap(?:ed|e) (?:you|u|her|him|them|me)\\b`),
  /\b(?:hitler|holocaust|nazis?|genocide|lynch\w*)\b/, /\bsuicide\b/, re(`\\b(?:${KILL}|${MAYBE_HARM}) ${YOU}\\b`),
];
const HOLD_SLURS = [/\bn+i+g{2,}a+[sz]?\b/, /\br+e+t+a+r+d+(?:s|ed)?\b/, /\bdykes?\b/, /\bfags?\b/, /\bshemales?\b/, /\b(?:chink|kike|paki|spic|coon)s?\b/, /\bsquaws?\b/];
const INSULTS = [/\b(?:whore|slut|cunt|skank|thot)s?\b/, /\b(?:ugly|fat|stupid|dumb|worthless|disgusting) (?:\w+ )?(?:bitch|pig|cow|ass|fuck|freak)\b/, /\bnobody (?:likes|loves|wants) you\b/, /\b(?:fuck|screw) (?:you|u)\b/, /\bsubhuman\b/];
const SPAM = [/\bfollow (?:for|4) follow\b|\bf4f\b|\bfollow back\b|\bsub ?(?:for|4) ?sub\b/, /\b(?:dm|message|text|whatsapp|telegram) (?:me|us)?(?: \w+){0,4} (?:earn|profit|invest|crypto|forex|cash|promo)\b/, /\b(?:guaranteed|daily|passive) (?:profits?|returns?|income)\b/, /\bfree (?:followers|crypto|iphone|gift ?cards?)\b/, /\bonlyfans\b/];
const LINK = /(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]{2,}\.(?:com|net|org|ca|co|io|me|ly|gg|xyz|shop|ru|link|site|online|top|info)\b(?:\/\S*)?/i;
const PHONE = /(?<!\d)(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}(?!\d)/;
const EMAIL = /[\w.+-]+@[\w-]+\.[a-z]{2,}/i;
const ADDRESS = /\b(?:she|he|they|you|her|his|your)\b.{0,30}\b(?:lives?|address|home)\b.{0,20}\d{1,5} [a-z]+ (?:st|street|ave|avenue|rd|road|dr|drive|cres|crescent|blvd|lane|court|way)\b/i;

const any = (list: RegExp[], t: string) => list.some((r) => r.test(t));

export function checkText(text: string): Verdict {
  const t = normalizeText(text);
  if (!t) return { action: "ok" };
  // Punctuation can't be used to split a phrase: "rape, you".
  const flat = t.replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const survivor = any(SURVIVOR, flat) && !LAUGHING.test(flat);

  if (any(MINORS, flat)) return { action: "block", reason: "minors" };
  if (any(SLURS, flat)) return { action: "block", reason: "slur" };
  if (any(SELF_HARM_ABUSE, flat) && !NEGATED.test(flat)) return { action: "block", reason: "self_harm_abuse" };
  if (!survivor && !NEGATED.test(flat) && any(SEXUAL_VIOLENCE_UNLESS_NEGATED, flat)) return { action: "block", reason: "sexual_violence" };
  if (any(SEXUAL_VIOLENCE, flat)) return { action: "block", reason: "sexual_violence" };
  if (any(THREATS, flat)) return { action: "block", reason: "threat" };
  if (any(SEXUAL, flat)) return { action: "block", reason: "sexual" };

  if (CRISIS.test(flat) && !LAUGHING.test(flat)) return { action: "hold", reason: "crisis", support: "crisis" };
  if (any(HOLD_SLURS, flat)) return { action: "hold", reason: "slur" };
  if (any(INSULTS, flat)) return { action: "hold", reason: "insult" };
  if (PHONE.test(text) || EMAIL.test(text) || ADDRESS.test(text)) return { action: "hold", reason: "contact" };
  if (any(SPAM, flat)) return { action: "hold", reason: "spam" };
  if (LINK.test(text)) return { action: "hold", reason: "link" };
  if (survivor) return { action: "ok", support: "assault" };
  if (any(SENSITIVE, flat)) return { action: "hold", reason: "sensitive" };
  return { action: "ok" };
}

export const BLOCK_MESSAGE: Record<BlockReason, string> = {
  threat: "We can't post that. It reads as a threat, and threats aren't allowed on Lively, even as a joke.",
  sexual_violence: "We can't post that. Lively doesn't allow threatening, wishing or joking about sexual violence.",
  self_harm_abuse: "We can't post that. Telling someone to hurt themselves isn't allowed on Lively.",
  slur: "We can't post that. It includes a slur.",
  sexual: "We can't post that. Sexual comments about people aren't allowed on Lively.",
  minors: "We can't post that. Nothing sexual involving anyone under 18 is allowed, and we report it.",
};

export const HOLD_LABEL: Record<HoldReason | "reports" | "owner_words", string> = {
  sensitive: "Mentions violence, abuse or hate",
  slur: "Might be a slur",
  insult: "Might be an insult",
  contact: "Shares contact details or an address",
  link: "Has a link",
  spam: "Looks like spam",
  crisis: "Someone may be in crisis: please read this soon",
  reports: "Reported by members",
  owner_words: "Uses a word the post's owner hides",
};

export const SUPPORT: Record<Support, { text: string; lines: { label: string; href: string }[] }> = {
  assault: {
    text: "Thank you for sharing that. If you'd like to talk to someone, these are free and open day and night:",
    lines: [
      { label: "Anova, London: 519-642-3000", href: "tel:+15196423000" },
      { label: "Assaulted Women's Helpline, Ontario: 1-866-863-0511", href: "tel:+18668630511" },
      { label: "Support for male survivors, Ontario: 1-866-887-0015", href: "tel:+18668870015" },
    ],
  },
  crisis: {
    text: "It sounds like things are really hard right now. You can talk to someone free, any time, anywhere in Canada:",
    lines: [
      { label: "Call 9-8-8", href: "tel:988" },
      { label: "Text 9-8-8", href: "sms:988" },
    ],
  },
};

/** Does a comment use one of the words this person hides on their posts? Whole words, tricks undone. */
export function usesHiddenWord(text: string, words: string[]): boolean {
  const t = ` ${normalizeText(text).replace(/[^\p{L}\p{N}]+/gu, " ")} `;
  return words.some((x) => {
    const n = normalizeText(x).replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    return n && t.includes(` ${n} `);
  });
}

// ---------- real people, not content farms ----------

const FARM: [RegExp, string][] = [
  [/\bmemes?\b|\bshitpost\w*|\bdank\b/, "memes"],
  [/\bbrain ?rot\b|\bskibidi\b|\bsigma edits?\b|\bgyatt?\b|\brizz(?:ler)? edits?\b/, "brainrot"],
  [/\b(?:clips?|clipping|clipper)s? (?:page|account|channel|farm|daily|hub)\b|\b(?:daily|best|viral|funny|podcast|streamer|movie|tv) clips?\b|\bclipped by\b/, "clip account"],
  [/\b(?:fan ?page|repost(?:s|ed|ing)?|no copyright intended|credits? to (?:the )?(?:owner|creator)|dm for (?:credit|removal)|not my (?:video|content))\b/, "reposts other people's work"],
  [/\b(?:viral|satisfying|oddly satisfying) (?:videos?|content|daily)\b|\bpart \d+ (?:in|on) (?:bio|profile)\b|\bwait for it\b/, "engagement bait"],
  [/\bai (?:generated|influencer|girl|model)\b/, "AI-made"],
];

/** Hints that an account or caption is a meme, clip or repost page. Only ever a hint for a curator, never a penalty by itself. */
export function farmSignals(...texts: string[]): string[] {
  const t = normalizeText(texts.join(" \n ").replace(/([a-z])_(?=[a-z])/gi, "$1 ")).replace(/[^\p{L}\p{N}]+/gu, " ");
  return FARM.filter(([r]) => r.test(t)).map(([, label]) => label);
}
