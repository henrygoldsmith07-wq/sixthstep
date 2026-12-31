import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const failures = [];
const fail = (check, message) => failures.push(check + ": " + message);

const hex = value => {
  const clean = value.trim().replace("#", "");
  const full = clean.length === 3 ? clean.split("").map(c => c + c).join("") : clean;
  if (!/^[0-9a-f]{6}$/i.test(full)) return null;
  return [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16));
};
const rgba = value => {
  const direct = hex(value);
  if (direct) return direct;
  const m = value.trim().match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/);
  if (!m) return null;
  const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const a = m[4] === undefined ? 1 : Number(m[4]);
  return [r, g, b, a];
};
const luminance = ([r, g, b]) => {
  const lin = c => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};
const flatten = (fg, bg) => fg.length === 4 ? [0, 1, 2].map(i => Math.round(fg[i] * fg[3] + bg[i] * (1 - fg[3]))) : fg;
const contrast = (fg, bg) => {
  const a = luminance(flatten(fg, bg)), b = luminance(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};

const css = read("app/design-pass.css");
const darkStart = css.indexOf("@media (prefers-color-scheme: dark)");
if (darkStart < 0) fail("dark-mode", "app/design-pass.css has no prefers-color-scheme: dark block");
const lightCss = darkStart < 0 ? css : css.slice(0, darkStart);
const darkCss = darkStart < 0 ? "" : css.slice(darkStart);
const tokenBlock = (text, selector) => {
  const i = text.indexOf(selector + "{");
  if (i < 0) return {};
  const body = text.slice(i + selector.length + 1, text.indexOf("}", i));
  const out = {};
  for (const m of body.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+)/gi)) out[m[1]] = m[2].trim();
  return out;
};
const viewTokens = text => {
  const out = {};
  for (const m of text.matchAll(/\.app-shell\[data-view="([a-z]+)"\][^{]*\{([^}]*)\}/g)) {
    const tokens = {};
    for (const t of m[2].matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+)/gi)) tokens[t[1]] = t[2].trim();
    out[m[1]] = tokens;
  }
  return out;
};
const checkTokens = (label, text) => {
  const rootTokens = tokenBlock(text, ":root");
  const views = viewTokens(text);
  const pairs = [];
  const paper = rgba(rootTokens["--paper"] || "");
  const surface = rgba(rootTokens["--surface"] || "");
  for (const bgName of ["paper", "surface"]) {
    const bg = bgName === "paper" ? paper : surface;
    if (!bg) { fail("contrast", label + " has no --" + bgName); continue; }
    for (const fgName of ["ink", "muted"]) {
      const fg = rgba(rootTokens["--" + fgName] || "");
      if (!fg) { fail("contrast", label + " has no --" + fgName); continue; }
      pairs.push([label + " --" + fgName + " on --" + bgName, flatten(fg, bg), bg]);
    }
  }
  for (const [view, tokens] of Object.entries(views)) {
    const accent = rgba(tokens["--accent"] || ""), tint = rgba(tokens["--accent-tint"] || "");
    if (!accent || !tint) { fail("contrast", label + " view " + view + " is missing --accent or --accent-tint"); continue; }
    pairs.push([label + " view " + view + " accent on tint", accent, tint]);
  }
  if (!Object.keys(views).length) fail("contrast", label + " has no per-view accent rules");
  for (const [name, fg, bg] of pairs) {
    const ratio = contrast(fg, bg);
    if (ratio < 4.5) fail("contrast", name + " is " + ratio.toFixed(2) + ":1 (needs 4.5:1)");
  }
  return pairs.length;
};
const lightPairs = checkTokens("light", lightCss);
const darkPairs = darkCss ? checkTokens("dark", darkCss) : 0;

const selectorClasses = text => {
  const names = new Set();
  for (const m of text.matchAll(/([^{}]+)\{/g)) {
    const selector = m[1].replace(/\/\*[\s\S]*?\*\//g, "").trim();
    if (!selector || selector.startsWith("@")) continue;
    for (const c of selector.matchAll(/\.([a-zA-Z][a-zA-Z0-9_-]*)/g)) names.add(c[1]);
  }
  return names;
};
const corpus = ["app", "components", "lib"].flatMap(dir =>
  fs.readdirSync(path.join(root, dir)).filter(f => /\.(tsx?|css)$/.test(f)).map(f => path.join(dir, f))
).filter(f => f !== path.join("app", "design-pass.css")).map(read).join("\n");
const missingClasses = [...selectorClasses(css)].filter(name => !corpus.includes(name));

const componentDir = path.join(root, "components");
const componentFiles = fs.readdirSync(componentDir).filter(f => f.endsWith(".tsx"));
const mounted = new Set();
for (const dir of ["app", "components", "lib"]) {
  for (const f of fs.readdirSync(path.join(root, dir)).filter(f => /\.tsx?$/.test(f))) {
    const text = read(path.join(dir, f));
    for (const m of text.matchAll(/from\s+"(?:\.\/|\.\.\/|@\/)(?:components\/)?([a-z0-9-]+)"/gi)) mounted.add(m[1] + ".tsx");
  }
}
const orphans = componentFiles.filter(f => !mounted.has(f));

console.log("Miss-class check - sixthstep");
console.log("  contrast pairs checked: " + (lightPairs + darkPairs) + " (light " + lightPairs + ", dark " + darkPairs + ")");
console.log("  design-pass classes not found in the app: " + missingClasses.length + (missingClasses.length ? " (" + missingClasses.join(", ") + ")" : ""));
console.log("  components never imported: " + orphans.length + (orphans.length ? " (" + orphans.join(", ") + ")" : ""));
if (missingClasses.length) fail("selectors", missingClasses.join(", "));
if (orphans.length) fail("mounted", orphans.join(", "));
if (failures.length) {
  console.error("\nFailed:");
  for (const f of failures) console.error("  - " + f);
  process.exit(1);
}
console.log("\nAll miss-class checks passed.");
