// Regras de dinheiro: categorias de compra, fretes, o que já foi pago e em que etapa cada card está.
// São as mesmas regras da CalculadoraFinanceira da API: os casos de testes/casos-financeiro.json valem para as duas.
import { estado } from "./estado.js";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const money = (n) => brl.format(Number(n) || 0);
export const cents = (v) => Math.round((parseFloat(String(v ?? "").replace(",", ".")) || 0) * 100) / 100;

// ---------- categorias de compra ----------
// Individual Nacional: 1 frete (GOM → você).
// Individual Internacional: frete até a GOM + frete GOM → você + taxa de importação opcional.
// CEG Nacional: frete da seller até a GOM (dividido) + frete GOM → você.
// CEG Internacional: frete até a GOM e taxa opcional (divididos) + frete GOM → você.
// Na CEG, os valores divididos guardam só a parte da pessoa.
const isCeg = (t) => t === "ceg";
export const isIntl = (o) => o === "internacional";
export const hasToGom = (t, o) => isCeg(t) || isIntl(o);
const KIND_NAME = { individual: "Individual", ceg: "CEG" };
export const kindLabel = (c) => `${KIND_NAME[c.purchase_type] || "Individual"} ${isIntl(c.origin) ? "Internacional" : "Nacional"}`;
export function toGomLabel(t, o) {
  if (!isCeg(t)) return "Frete do país de origem até a GOM";
  return isIntl(o) ? "Frete internacional até a GOM · sua parte" : "Frete da seller até a GOM · sua parte";
}
export const taxLabel = (t) => (isCeg(t) ? "Taxa de importação · sua parte" : "Taxa de importação");

// ---------- modalidades ----------
// Só cards de compra têm valores e entram nos totais. Cards antigos são todos compra.
export const isBuy = (c) => (c.kind || "compra") === "compra";
export const buys = () => estado.cards.filter(isBuy);

// ---------- pedidos ----------
// Num card com pedido valem só o preço e o "preço pago" do card. Os fretes e a taxa ficam no
// pedido e contam uma vez só. Os fretes próprios do card ficam guardados e voltam a contar se
// ele sair do pedido.
export const grp = (c) => (c.group_id && estado.groupsById.get(c.group_id)) || null;
export const members = (g) => estado.cards.filter((c) => c.group_id === g.id);
export function setGroups(list) {
  estado.groups = list;
  estado.groupsById = new Map(estado.groups.map((g) => [g.id, g]));
}
export const addGroupLocal = (g) => setGroups([g, ...estado.groups.filter((x) => x.id !== g.id)]);

// fretes e taxa de um card sem pedido ou de um pedido, cada um com o seu "pago"
export function feeParts(src) {
  const p = [];
  if (hasToGom(src.purchase_type, src.origin)) p.push({ key: "shipping_to_gom", paid: "paid_shipping_to_gom", label: "Frete até a GOM", check: "Frete até a GOM pago" });
  if (isIntl(src.origin) && Number(src.import_tax) > 0) p.push({ key: "import_tax", paid: "paid_tax", label: "Taxa de importação", check: "Taxa paga" });
  p.push({ key: "shipping", paid: "paid_shipping", label: "Frete até você", check: "Frete até você pago" });
  return p;
}
const sumParts = (src, p) => cents(p.reduce((s, x) => s + (Number(src[x.key]) || 0), 0));
const dueParts = (src, p) => cents(p.reduce((s, x) => s + (src[x.paid] ? 0 : Number(src[x.key]) || 0), 0));
export const fees = (src) => sumParts(src, feeParts(src));
export const feesDue = (src) => dueParts(src, feeParts(src));
export const feesPaid = (src) => feeParts(src).every((x) => src[x.paid]);

// partes que o card paga sozinho: o preço e, se não tiver pedido, os próprios fretes e taxa
export function parts(c) {
  const p = [{ key: "price", paid: "paid_price", label: "Preço", check: "Preço pago" }];
  if (!grp(c)) p.push(...feeParts(c));
  return p;
}
export const allPaid = (c) => parts(c).every((x) => c[x.paid]) && (!grp(c) || feesPaid(grp(c)));
// presente: sem custo nenhum, vai direto para Chegada
export const stage = (c) => (c.arrived ? "col" : c.gift || allPaid(c) ? "arr" : "pay");
export const total = (c) => sumParts(c, parts(c));
export const due = (c) => dueParts(c, parts(c));
export const sumPrices = (list) => cents(list.reduce((s, c) => s + (Number(c.price) || 0), 0));
export const groupTotal = (g) => cents(sumPrices(members(g)) + fees(g));
export const groupDue = (g) => cents(feesDue(g) + members(g).reduce((s, c) => s + (c.paid_price ? 0 : Number(c.price) || 0), 0));

// ---------- números do resumo (Início e Financeiro): só compras ----------
export function sums() {
  const list = buys();
  const byStage = { pay: [], arr: [], col: [] };
  list.forEach((c) => byStage[stage(c)].push(c));
  // fretes e taxas de pedido entram uma vez só
  const live = list.reduce((s, c) => s + total(c), 0) + estado.groups.reduce((s, g) => s + fees(g), 0);
  const all = cents(live + estado.archived.total);
  const dueSum = cents(list.reduce((s, c) => s + due(c), 0) + estado.groups.reduce((s, g) => s + feesDue(g), 0));
  return { list, byStage, all, dueSum, paid: cents(all - dueSum), n: list.length + estado.archived.count };
}
