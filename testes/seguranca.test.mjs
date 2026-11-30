// Confere a Content-Security-Policy do index.html sem abrir o navegador.
// Rodar na pasta do projeto: node --test "testes/*.test.mjs"
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const meta = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
const regras = Object.fromEntries((meta ? meta[1] : "").split(";").map((r) => r.trim().split(/\s+/)).map(([nome, ...valores]) => [nome, valores]));

test("o index.html tem uma Content-Security-Policy", () => {
  assert.ok(meta, "faltou a <meta http-equiv=\"Content-Security-Policy\"> no index.html");
  assert.deepEqual(regras["default-src"], ["'self'"]);
  assert.deepEqual(regras["object-src"], ["'none'"]);
  assert.deepEqual(regras["base-uri"], ["'self'"]);
});

test("nenhum script ou estilo solto é liberado", () => {
  for (const nome of ["script-src", "style-src"]) {
    assert.ok(!regras[nome].includes("'unsafe-inline'"), `${nome} não pode ter 'unsafe-inline'`);
    assert.ok(!regras[nome].includes("'unsafe-eval'"), `${nome} não pode ter 'unsafe-eval'`);
  }
  assert.doesNotMatch(html, /<script(?![^>]*\ssrc=)[^>]*>/, "script dentro do HTML seria bloqueado: use um arquivo .js");
  assert.doesNotMatch(html, /\sstyle="/, "atributo style seria bloqueado: use uma classe no style.css");
  assert.doesNotMatch(html, /\son[a-z]+="/, "onclick e parecidos seriam bloqueados: use addEventListener");
});

test("o <style> do index.html bate com o sha256 liberado", () => {
  const blocos = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]);
  const liberados = regras["style-src"].filter((v) => v.startsWith("'sha256-"));
  assert.equal(liberados.length, blocos.length, "cada <style> precisa do próprio sha256 na style-src");
  for (const css of blocos) {
    const hash = `'sha256-${createHash("sha256").update(css).digest("base64")}'`;
    assert.ok(liberados.includes(hash), `mudou o <style> do index.html: troque o sha256 da style-src por ${hash}`);
  }
});

test("scripts de fora só do CDN, e com integrity", () => {
  for (const [, src, resto] of html.matchAll(/<script src="([^"]+)"([^>]*)>/g)) {
    if (!/^https?:/.test(src)) continue;
    assert.ok(regras["script-src"].some((o) => src.startsWith(o + "/")), `${src} não está na script-src`);
    assert.match(resto, /integrity="sha384-/, `${src} precisa de integrity`);
  }
});
