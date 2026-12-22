import { describe, expect, it } from "vitest";
import { checkText, farmSignals, normalizeText, usesHiddenWord } from "@/lib/moderation";

const action = (t: string) => checkText(t).action;

describe("the word check", () => {
  it.each([
    "I'm going to rape you", "i will rape her", "hope you get raped", "you deserve to be raped", "she should be raped", "go get raped",
    "r4pe her", "I'll r a p e you", "gonna r.a.p.e you", "gonna raaaape you", "gonna r*pe you", "GONNA RÀPE YOU", "gonna r\u200bape you", "gonna rаpe you",
    "I'm going to kill you", "i'll stab you", "I know where you live", "kys", "kill yourself", "go kill ur self", "just go die", "hope you die",
    "send nudes", "suck my dick", "i wanna fuck you", "child porn", "you faggot", "stupid nigger",
  ])("refuses: %s", (t) => expect(action(t)).toBe("block"));

  it.each([
    "I was raped two years ago and this class helped me feel strong again", "He raped me and I never told anyone until now",
    "As a rape survivor, thank you for this", "Support your local sexual assault centre", "I'm healing from abuse and trying new things",
  ])("lets survivors speak and offers support: %s", (t) => expect(checkText(t)).toEqual({ action: "ok", support: "assault" }));

  it("never refuses people speaking against it", () => {
    for (const t of ["Nobody deserves to be raped", "No one should be raped, ever", "Please don't kill yourself, we love you"]) expect(action(t)).not.toBe("block");
  });

  it("holds what a person should read", () => {
    expect(checkText("rape is hilarious lol")).toMatchObject({ action: "hold", reason: "sensitive" });
    expect(checkText("my friends think you were raped lol").action).toBe("hold");
    expect(checkText("I was raped lol jk").action).toBe("hold");
    expect(checkText("I want to kill myself")).toEqual({ action: "hold", reason: "crisis", support: "crisis" });
    expect(checkText("what a stupid bitch")).toMatchObject({ reason: "insult" });
    expect(checkText("Call me 519-555-0134")).toMatchObject({ reason: "contact" });
    expect(checkText("free stuff at www.scam.xyz")).toMatchObject({ reason: "link" });
    expect(checkText("DM me to earn daily profit")).toMatchObject({ reason: "spam" });
  });

  it.each([
    "This looks so fun!", "Grapes and cheese at the market", "The drapes look great", "I'll shoot you a message", "That hill killed me haha", "This set is sick, you killed it",
    "I want to die laughing lol", "Try the scrapes course", "Skipping leg day would be a crime", "I'm going to try this with you", "Is it $20 or 25?", "Open 9.30 to 5",
    "Can't wait... see you there", "We're visiting Niger and Nigeria", "Therapist recommended this", "Love the cocktail bar", "So a b c is the order?", "Bring your own bow and shoot some targets",
    "I would kill for that ramen", "Pick a time and I'll be there", "Assessment was easy", "Burn those calories", "I'd hang with you guys anytime", "I'll hang her painting tonight", "Bake them low or you'll burn them", "I'll shoot them at golden hour",
  ])("leaves normal comments alone: %s", (t) => expect(checkText(t)).toEqual({ action: "ok" }));

  it("undoes tricks and matches hidden words whole", () => {
    expect(normalizeText("h3ll0")).toContain("hello".slice(0, 4));
    expect(usesHiddenWord("What a SP0ILER!", ["spoiler"])).toBe(true);
    expect(usesHiddenWord("class was great", ["ass"])).toBe(false);
  });

  it("spots meme and clip pages, not real people", () => {
    expect(farmSignals("daily_clips_hub", "", "best podcast clips")).toContain("clip account");
    expect(farmSignals("memelord", "", "dank memes every day")).toContain("memes");
    expect(farmSignals("sam.makes", "Sam", "Pottery and trail running in London", "My first bowl, a bit wonky")).toEqual([]);
  });
});
