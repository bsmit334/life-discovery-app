import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

// Two files that import each other, even through a chain of others, work or break depending on which
// page a server opens first. On Dec 22, 2026 that took most of Lively down: opening /food first on a
// fresh server broke every page after it, and no other test could see it.
//
// If this fails, cut one link of the circle it names: move the shared piece to its own file, use
// `import type` when only types are needed, or load it where it's used with `await import("./x")`.
const ROOT = process.cwd();
const files = ["app", "components", "lib"].flatMap((d) => fs.readdirSync(path.join(ROOT, d), { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f)).map((f) => path.join(d, f)));
const known = new Set(files);

function target(from: string, spec: string): string | null {
  const base = spec.startsWith("@/") ? spec.slice(2) : spec.startsWith(".") ? path.join(path.dirname(from), spec) : null;
  return base === null ? null : [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts"), path.join(base, "index.tsx")].find((f) => known.has(f)) ?? null;
}
/** The files this one loads as it starts. Types vanish when the app is built, and `await import()` waits until it's called. */
function loads(file: string): string[] {
  const src = ts.createSourceFile(file, fs.readFileSync(path.join(ROOT, file), "utf8"), ts.ScriptTarget.Latest);
  return src.statements.flatMap((s) => {
    if (!(ts.isImportDeclaration(s) || ts.isExportDeclaration(s)) || !s.moduleSpecifier) return [];
    const names = ts.isImportDeclaration(s) ? s.importClause?.namedBindings : s.exportClause;
    const typeOnly = ts.isImportDeclaration(s) ? s.importClause?.isTypeOnly : s.isTypeOnly;
    const allTypes = !!names && (ts.isNamedImports(names) || ts.isNamedExports(names)) && names.elements.length > 0 && names.elements.every((e) => e.isTypeOnly) && !(ts.isImportDeclaration(s) && s.importClause?.name);
    const to = typeOnly || allTypes ? null : target(file, (s.moduleSpecifier as ts.StringLiteral).text);
    return to ? [to] : [];
  });
}
function circle(graph: Map<string, string[]>): string[] | null {
  const done = new Set<string>(), trail: string[] = [];
  const walk = (f: string): string[] | null => {
    const at = trail.indexOf(f);
    if (at >= 0) return [...trail.slice(at), f];
    if (done.has(f)) return null;
    trail.push(f);
    for (const to of graph.get(f) ?? []) { const c = walk(to); if (c) return c; }
    trail.pop();
    done.add(f);
    return null;
  };
  for (const f of graph.keys()) { const c = walk(f); if (c) return c; }
  return null;
}

describe("imports", () => {
  it("can spot a circle", () => {
    expect(circle(new Map([["a", ["b"]], ["b", ["c"]], ["c", ["b"]]]))).toEqual(["b", "c", "b"]);
    expect(circle(new Map([["a", ["b", "c"]], ["b", ["c"]], ["c", []]]))).toBeNull();
  });
  it("never go in a circle", () => {
    const graph = new Map(files.map((f) => [f, loads(f)]));
    expect([...graph.values()].flat().length).toBeGreaterThan(1000); // it's really reading them
    expect(circle(graph)?.join(" -> ") ?? "no circles").toBe("no circles");
  });
});
