const ALCOHOL = /\b(bars?|pubs?|beers?|wine|winery|wineries|vineyards?|brewery|breweries|brewing|brewpub|cocktails?|distillery|distilleries|cider|cidery|nightclubs?|club night|pub crawl|taproom|speakeasy|happy hour)\b/i;
const RISK = /\b(climb(ing)?|bouldering|ski|skiing|snowboard(ing)?|skat(e|ing)|skateboarding|snowmobil\w*|martial arts|boxing|muay thai|kickboxing|mma|bjj|jiu.jitsu|axe|archery|hunting|fishing|canoe\w*|kayak\w*|paddle ?board\w*|surf\w*|raft\w*|swim\w*|scuba|diving|skydiv\w*|parachut\w*|zip ?lin\w*|bungee|hang gliding|paraglid\w*|mountain bik\w*|motocross|kart\w*|parkour|aerial|pole danc\w*|horseback|camping|backcountry|caving)\b/i;

/** Which safety line a listing needs, judged from its own words. Alcohol wins when both apply. */
export function safetyKind(title: string, category: string, tags: string[]): "alcohol" | "risk" | null {
  const words = [title, ...tags.map((t) => t.replace(/-/g, " "))].join(" | ").replace(/\b(coffee|juice|salad|snack|milk|chocolate|dessert|oyster|smoothie|tea) bars?\b/gi, "");
  if (category === "nightlife" || ALCOHOL.test(words)) return "alcohol";
  // Watching a sport or shopping for gear isn't risky; doing it is.
  if ((category === "movement" || category === "travel") && RISK.test(words)) return "risk";
  return null;
}
