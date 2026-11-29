// render(): desenha de novo a seção aberta depois de qualquer mudança.
import { $ } from "./base.js";
import { money, sums } from "./contas.js";
import { estado } from "./estado.js";
import { gdlg, renderGroupList, showGroupDetail, showGroupList } from "./grupos.js";
import { setFab } from "./acoes.js";
import { cdlg, refreshCard, renderBinder } from "./binder.js";
import { renderPerfil } from "./perfil.js";
import { renderBusca } from "./social.js";
import { renderVisit } from "./visita.js";
import { plural, renderInicio, renderNav, updateArtistList, updateSellerList } from "./telas.js";
import { renderCompras } from "./compras.js";
import { renderFin } from "./financeiro.js";

export function render() {
  updateSellerList();
  updateArtistList();
  const sm = sums();
  $("sTotal").textContent = money(sm.all);
  $("sTotalSub").textContent = plural(sm.n, "card", "cards") + (estado.archived.count ? ` · inclui ${estado.archived.count} de coleções apagadas` : " · preço, fretes e taxas");
  $("sPaid").textContent = money(sm.paid);
  $("sPaidSub").textContent = plural(sm.byStage.arr.length + sm.byStage.col.length, "quitado", "quitados");
  $("sDue").textContent = money(sm.dueSum);
  $("sDueSub").textContent = `${sm.byStage.pay.length} em aberto`;
  if (gdlg.open && !$("gListView").hidden) renderGroupList();
  if (gdlg.open && estado.gDetailId && !$("gDetailView").hidden) {
    const g = estado.groupsById.get(estado.gDetailId);
    if (g) showGroupDetail(g); else showGroupList();
  }
  renderNav(sm);
  if (estado.sec === "inicio") renderInicio(sm);
  else if (estado.sec === "compras") renderCompras(sm);
  else if (estado.sec === "binder" || estado.sec === "wishlist") renderBinder();
  else if (estado.sec === "perfil") renderPerfil();
  else if (estado.sec === "busca") renderBusca();
  else if (estado.sec === "visita") renderVisit();
  else renderFin();
  if (cdlg.open && !estado.cdVisit) refreshCard();
  setFab(!$("fabMenu").hidden);
}
