import { usePortfolio } from "./PortfolioContext";

function safeUrl(value) {
  if (typeof value !== "string") return null;
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  try {
    const url = new URL(value);
    return ["https:", "http:", "mailto:"].includes(url.protocol) ? value : null;
  } catch { return null; }
}
/** Renders published CMS content, otherwise preserves the original portfolio section. */
export function EditableSection({ id, children }) {
  const { sections } = usePortfolio();
  const item = sections[id];
  if (!item || item.hidden) return item?.hidden ? null : children;
  const href = safeUrl(item.buttonUrl);
  return <section id={id === "hero" ? "home" : id} aria-label={item.title || id}
    className="relative scroll-mt-24 border-t border-white/10 bg-black px-6 py-24 text-white">
    <div className="mx-auto grid max-w-6xl items-center gap-8 md:grid-cols-2">
      <div className="space-y-5">
        {item.subtitle && <p className="text-sm font-semibold uppercase tracking-widest text-cyan-400">{item.subtitle}</p>}
        {id === "hero" ? <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{item.title || id}</h1> : <h2 className="text-4xl font-bold tracking-tight sm:text-5xl">{item.title || id}</h2>}
        <p className="max-w-2xl whitespace-pre-wrap text-base leading-8 text-gray-200">{item.body}</p>
        {href && item.buttonText && <a href={href} rel={href.startsWith("http") ? "noopener noreferrer" : undefined}
          className="inline-flex rounded-full bg-cyan-400 px-6 py-3 font-semibold text-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-400">{item.buttonText}</a>}
      </div>
      {item.image && <img src={item.image} loading="lazy" alt={item.title || "Portfolio illustration"} className="max-h-[420px] w-full rounded-3xl object-cover"/>}
    </div>
  </section>;
}
export function Announcement() {
  const { sections } = usePortfolio();
  const data = sections.announcement;
  if (!data || data.hidden) return null;
  return <EditableSection id="announcement" />;
}
