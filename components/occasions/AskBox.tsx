import Icon from "../Icon";

/** "What are you planning?" It's an ordinary form, so it works before the page has finished loading. */
export default function AskBox({ start = "", big }: { start?: string; big?: boolean }) {
  return (
    <form action="/occasions" className={`oc-ask ${big ? "big" : ""}`} role="search">
      <Icon name="search" size={18} />
      <input name="q" defaultValue={start} maxLength={200} required placeholder="Birthday dinner for 8, she loves sushi" aria-label="What are you planning?" autoComplete="off" enterKeyHint="search" />
      <button className="btn primary sm">Get ideas</button>
    </form>
  );
}
