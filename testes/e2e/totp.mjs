// Código de 6 dígitos de um app autenticador (TOTP, RFC 6238: HMAC-SHA1, 30 segundos), a partir da chave em base32.
// O Supabase de mentira confere com ele, e os testes fazem o papel do app no celular.
import { createHmac } from "node:crypto";

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function deBase32(texto) {
  let bits = "";
  for (const c of texto.replace(/=+$/, "").toUpperCase()) bits += BASE32.indexOf(c).toString(2).padStart(5, "0");
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

export function novaChave() {
  let chave = "";
  for (let i = 0; i < 32; i++) chave += BASE32[Math.floor(Math.random() * 32)];
  return chave;
}

/** O código da chave agora (ou de outro "passo" de 30 s, para aceitar um relógio um pouco atrasado). */
export function codigo(chave, passo = Math.floor(Date.now() / 30000)) {
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(passo));
  const h = createHmac("sha1", deBase32(chave)).update(contador).digest();
  const o = h[h.length - 1] & 0xf;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

export function confere(chave, cod) {
  const agora = Math.floor(Date.now() / 30000);
  return [agora - 1, agora, agora + 1].some((p) => codigo(chave, p) === cod);
}
