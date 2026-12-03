// Detalhes do visual que não mexem nos dados: busca de colecionadores na barra do topo (computador),
// botão "?" com a dica da etapa em Compras e botão de filtros (celular) em Compras, Binder e Wishlist.
import { $ } from "./base.js";

// busca no topo: leva para Colecionadores e repassa o texto para a busca da página
const navQuery = $("navQuery");
const irParaBusca = () => { if (location.hash !== "#busca") location.hash = "busca"; };
navQuery.addEventListener("focus", irParaBusca);
navQuery.addEventListener("input", () => {
  irParaBusca();
  $("sQuery").value = navQuery.value;
  $("sQuery").dispatchEvent(new Event("input"));
});
window.addEventListener("hashchange", () => { if (location.hash !== "#busca") navQuery.value = ""; });

// abre e fecha uma parte da tela, guardando o estado no aria-expanded do botão
function alterna(btn, alvo, classe) {
  btn.addEventListener("click", () => {
    const on = btn.getAttribute("aria-expanded") !== "true";
    btn.setAttribute("aria-expanded", String(on));
    alvo.classList.toggle(classe, on);
  });
}
alterna($("cHelp"), $("secCompras"), "show-hint");
alterna($("qMore"), $("filters"), "open");
alterna($("bMore"), $("bFilters"), "open");
