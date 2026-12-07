// O resumo do Financeiro para o modo demonstração, que não fala com a API.
// É a mesma conta da CalculadoraFinanceira da API (backend/.../finance), feita em centavos para não errar
// no arredondamento. Os casos de testes/casos-financeiro.json conferem os dois lados (testes/demo.test.mjs).

const CATEGORIAS = {
  "individual-nacional": "Individual Nacional",
  "individual-internacional": "Individual Internacional",
  "ceg-nacional": "CEG Nacional",
  "ceg-internacional": "CEG Internacional",
};
const centavos = (v) => Math.round((Number(v) || 0) * 100);
const reais = (c) => c / 100;
const categoria = (x) => `${x.purchase_type === "ceg" ? "ceg" : "individual"}-${x.origin === "internacional" ? "internacional" : "nacional"}`;

// as partes de frete e taxa de uma compra (ou de um grupo), conforme a categoria
function partes(x) {
  const ceg = x.purchase_type === "ceg", intl = x.origin === "internacional";
  const lista = [];
  if (ceg || intl) lista.push({ taxa: false, valor: centavos(x.shipping_to_gom), pago: !!x.paid_shipping_to_gom });
  if (intl && centavos(x.import_tax) > 0) lista.push({ taxa: true, valor: centavos(x.import_tax), pago: !!x.paid_tax });
  lista.push({ taxa: false, valor: centavos(x.shipping), pago: !!x.paid_shipping });
  return lista;
}
const soma = (l, f = () => true) => l.filter(f).reduce((s, p) => s + p.valor, 0);
const fretes = (x) => {
  const l = partes(x);
  return { total: soma(l), devido: soma(l, (p) => !p.pago), fretes: soma(l, (p) => !p.taxa), taxas: soma(l, (p) => p.taxa), quitado: l.every((p) => p.pago) };
};
const mesDe = (data) => (data ? String(data).slice(0, 7) : null);

/** O mesmo formato do GET /api/financeiro/resumo. Só conta os cards de compra. */
export function resumoFinanceiro(cards, grupos, arquivado = {}) {
  const compras = cards.filter((c) => (c.kind || "compra") === "compra");
  const porId = new Map(grupos.map((g) => [g.id, g]));
  let total = 0, devido = 0, precos = 0, emFretes = 0, emTaxas = 0, emAberto = 0, quitadas = 0, presentes = 0;
  const valorCat = new Map(), cardsCat = new Map(), meses = new Map();
  const somar = (mapa, k, v) => mapa.set(k, (mapa.get(k) || 0) + v);

  for (const c of compras) {
    const grupo = c.group_id ? porId.get(c.group_id) : null;
    const preco = centavos(c.price);
    const f = fretes(c);
    const custo = grupo ? preco : preco + f.total;
    total += custo;
    devido += (c.paid_price ? 0 : preco) + (grupo ? 0 : f.devido);
    precos += preco;
    if (!grupo) { emFretes += f.fretes; emTaxas += f.taxas; }
    const tudoPago = !!c.paid_price && (grupo ? fretes(grupo).quitado : f.quitado);
    if (c.arrived || c.gift || tudoPago) quitadas++; else emAberto++;
    const cat = c.gift ? "gift" : categoria(grupo || c);
    somar(valorCat, cat, custo);
    somar(cardsCat, cat, 1);
    if (c.gift) presentes++;
    const data = c.purchased_on || (c.created_at && new Date(c.created_at).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }));
    if (mesDe(data)) somar(meses, mesDe(data), custo);
  }
  for (const g of grupos) {
    const f = fretes(g);
    total += f.total; devido += f.devido; emFretes += f.fretes; emTaxas += f.taxas;
    somar(valorCat, categoria(g), f.total);
    const criado = g.created_at && new Date(g.created_at).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
    if (mesDe(criado)) somar(meses, mesDe(criado), f.total);
  }
  const arqTotal = centavos(arquivado.total), arqCards = Number(arquivado.cards) || 0;
  const investido = total + arqTotal;
  return {
    totalInvestido: reais(investido),
    jaPago: reais(investido - devido),
    faltaPagar: reais(devido),
    emPhotocards: reais(precos),
    emFretes: reais(emFretes),
    emTaxas: reais(emTaxas),
    cards: compras.length + arqCards,
    comprasEmAberto: emAberto,
    comprasQuitadas: quitadas,
    presentes,
    arquivado: { total: reais(arqTotal), cards: arqCards },
    porMes: [...meses].sort(([a], [b]) => a.localeCompare(b)).map(([mes, v]) => ({ mes, valor: reais(v) })),
    porCategoria: [...valorCat]
      .filter(([k, v]) => k !== "gift" && v > 0)
      .map(([k, v]) => ({ categoria: k, nome: CATEGORIAS[k], valor: reais(v), cards: cardsCat.get(k) || 0 }))
      .sort((a, b) => b.valor - a.valor),
  };
}
