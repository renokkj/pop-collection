// Fotos: links assinados (renovados antes de vencer), envio e redução da imagem.
import { api, sb } from "./api.js";
import { estado } from "./estado.js";
import { render } from "./render.js";

const BUCKET = "photocards";

export async function signPhotos() {
  await signMore([...estado.cards.map((c) => c.image_path), ...estado.folders.map((f) => f.cover_path), estado.profile && estado.profile.avatar_path], 60 * 60 * 6);
}
// fotos: a API escolhe o lugar de cada uma, diz quem pode ver e apaga as que sobram; o arquivo vai direto ao Storage.
// Cada link vale um tempo (secs); photoExp guarda quando ele vence, para pedir outro antes disso.
// Fotos que acabaram de ser enviadas usam a prévia do próprio aparelho, que não vence.
export const photoExp = new Map(); // image_path -> quando o link vence (ms)
const RENEW_BEFORE = 10 * 60 * 1000; // pede um link novo 10 minutos antes de vencer
const fresh = (x) => estado.photoUrls.has(x) && (!photoExp.has(x) || photoExp.get(x) - Date.now() > RENEW_BEFORE);
export async function signMore(paths, secs) {
  const need = [...new Set(paths.filter((x) => x && !fresh(x)))];
  let changed = false;
  for (let i = 0; i < need.length; i += 500) {
    try {
      const until = Date.now() + secs * 1000;
      const r = await api("/api/fotos/links", { method: "POST", body: { paths: need.slice(i, i + 500), segundos: secs } });
      Object.entries(r.links || {}).forEach(([path, url]) => { estado.photoUrls.set(path, url); photoExp.set(path, until); changed = true; });
    } catch (e) {}
  }
  return changed;
}
// com a aba aberta por horas, renova os links que estão para vencer (e desenha de novo com os novos)
async function renewPhotos() {
  if (!estado.user) return;
  const soon = [...photoExp.keys()].filter((x) => !fresh(x));
  const mine = soon.filter((x) => x.startsWith(estado.user.id + "/"));
  const others = soon.filter((x) => !x.startsWith(estado.user.id + "/"));
  const a = await signMore(mine, 60 * 60 * 6), b = await signMore(others, 60 * 60);
  if (a || b) render();
}
setInterval(renewPhotos, 5 * 60 * 1000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) renewPhotos(); });
export async function uploadPhoto(tipo, blob) {
  const r = await api("/api/fotos/envio", { method: "POST", body: { tipo } });
  // na demonstração a foto não sai do aparelho: aparece pela prévia local
  if (estado.demo) { estado.photoUrls.set(r.path, URL.createObjectURL(blob)); return r.path; }
  const { error } = await sb.storage.from(BUCKET).uploadToSignedUrl(r.path, r.token, blob, { contentType: "image/jpeg" });
  if (error) throw error;
  return r.path;
}
// só para fotos que não chegaram a ser salvas; as trocadas e apagadas a API limpa sozinha
export const dropPhotos = (paths) => { if (paths.length) api("/api/fotos", { method: "DELETE", body: { paths } }).catch(() => {}); };

export async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const s = Math.min(1, 390 / img.width, 600 / img.height);
    const cv = document.createElement("canvas");
    cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
    cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
    return await new Promise((res) => cv.toBlob(res, "image/jpeg", 0.82));
  } finally { URL.revokeObjectURL(url); }
}
