import { createContext, useContext, useEffect, useMemo, useState } from "react";
import fallbackProjects from "../data/projects";
import { cmsConfigured, readPublished } from "./api";

const Ctx = createContext({ projects: fallbackProjects, sections: {}, loading: false, refresh: () => {} });

function mergedProjects(rows) {
  const overrides = new Map(rows.filter(row => row.slug.startsWith("project:")).map(row => [row.slug.slice(8), row.content]));
  const base = fallbackProjects.map(item => ({ ...item, ...(overrides.get(item.id) || {}) }));
  for (const [id, content] of overrides) {
    if (!fallbackProjects.some(item => item.id === id)) base.push({ id, ...content });
  }
  return base.filter(item => !item.hidden).sort((a, b) => (Number(b.featured) - Number(a.featured)) || ((a.sortOrder ?? 999) - (b.sortOrder ?? 999)));
}
export function PortfolioProvider({ children }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(cmsConfigured);
  const [error, setError] = useState("");
  async function refresh() {
    if (!cmsConfigured) return;
    try {
      const result = await readPublished();
      setRows(result || []);
      setError("");
    } catch {
      // Preserve the last published data if a refresh fails.
      setError("Live content is temporarily unavailable; showing available portfolio information.");
    } finally { setLoading(false); }
  }
  useEffect(() => { refresh(); }, []);
  const value = useMemo(() => ({
    projects: mergedProjects(rows),
    sections: Object.fromEntries(rows.filter(row => row.slug.startsWith("section:")).map(row => [row.slug.slice(8), row.content])),
    loading, error, refresh,
  }), [rows, loading, error]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const usePortfolio = () => useContext(Ctx);
