"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.resolve(__dirname, "..");

function read(relative) {
  return fs.readFileSync(path.join(root, relative), "utf8");
}
function localPath(value, fromFile) {
  const clean = value.split(/[?#]/, 1)[0];
  if (!clean || clean.startsWith("#") || /^(?:https?:|data:|mailto:|tel:|javascript:|blob:)/i.test(clean)) return null;
  const resolved = path.resolve(root, path.dirname(fromFile), clean);
  if (!resolved.startsWith(root + path.sep) && resolved !== root) return null;
  return resolved;
}

const catalogContext = { window: {} };
vm.runInNewContext(read("dados/acervoPDF.js"), catalogContext);
const catalog = catalogContext.window.ACERVO_PDF;
assert.ok(Array.isArray(catalog), "O catálogo PDF deve ser uma lista.");
assert.equal(catalog.length, 74, "O catálogo deve conter os 74 documentos registados.");
for (const entry of catalog) {
  assert.ok(entry.name && entry.url && entry.subject && entry.kind, "Cada documento deve ter metadados.");
  assert.ok(entry.class === null || (entry.class >= 1 && entry.class <= 6), "Classe fora do intervalo esperado: " + entry.name);
  const file = localPath(entry.url, "index.html");
  assert.ok(file && fs.existsSync(file), "PDF em falta: " + entry.url);
}

const sw = read("service-worker.js");
const coreMatch = sw.match(/const CORE_ASSETS\s*=\s*\[([\s\S]*?)\];/);
assert.ok(coreMatch, "Não foi possível ler CORE_ASSETS do service worker.");
const coreAssets = [...coreMatch[1].matchAll(/["']([^"']+)["']/g)].map(match => match[1]);
for (const asset of coreAssets) {
  const file = localPath(asset, "index.html");
  assert.ok(file && fs.existsSync(file), "Recurso essencial em falta no cache inicial: " + asset);
}

const htmlFiles = [];
function walk(dir) {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    if (item.name === ".git" || item.name === "node_modules") continue;
    const full = path.join(dir, item.name);
    if (item.isDirectory()) walk(full);
    else if (item.isFile() && item.name.endsWith(".html")) htmlFiles.push(path.relative(root, full));
  }
}
walk(root);
for (const htmlFile of htmlFiles) {
  const html = read(htmlFile);
  for (const match of html.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/gi)) {
    const file = localPath(match[1], htmlFile);
    if (file) assert.ok(fs.existsSync(file), "Ligação local quebrada em " + htmlFile + ": " + match[1]);
  }
  for (const match of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attrs = match[1] || "";
    const type = (attrs.match(/\btype\s*=\s*["']([^"']+)["']/i) || [])[1] || "";
    if (/\bsrc\s*=/.test(attrs) || (type && !/^(?:text\/javascript|application\/javascript|module|text\/ecmascript)$/i.test(type))) continue;
    if (match[2].trim()) new vm.Script(match[2], { filename: htmlFile + " inline script" });
  }
}

for (const file of ["js/vunongue.js", "dados/acervoPDF.js", "dados/BaseConhecimentoIA.js", "service-worker.js"]) {
  new vm.Script(read(file), { filename: file });
}

const ai = read("js/vunongue.js");
assert.ok(ai.includes("mathProblemSignal"), "A VUNONGUE deve detectar problemas matemáticos sem depender da palavra Matemática.");
assert.ok(ai.includes("detectedGrade"), "A VUNONGUE deve reconhecer a classe indicada.");
assert.ok(ai.includes("pdfjsLib.getDocument"), "A VUNONGUE deve abrir o manual PDF seleccionado.");
assert.ok(ai.includes('"Página "+x.page'), "A resposta deve identificar a página dos excertos.");

const manifest = JSON.parse(read("manifest.json"));
for (const icon of manifest.icons || []) {
  const file = localPath(icon.src, "index.html");
  assert.ok(file && fs.existsSync(file), "Ícone do manifesto em falta: " + icon.src);
}

console.log("Validação concluída: " + catalog.length + " PDFs, " + coreAssets.length + " recursos essenciais, " + htmlFiles.length + " páginas HTML e scripts verificados.");
