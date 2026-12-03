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
// a dica do "?" é uma janelinha: fecha ao tocar fora dela ou com Esc
const fechaDica = () => { $("cHelp").setAttribute("aria-expanded", "false"); $("secCompras").classList.remove("show-hint"); };
document.addEventListener("click", (e) => { if ($("secCompras").classList.contains("show-hint") && !$("cHelp").contains(e.target) && !$("stepHint").contains(e.target)) fechaDica(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && $("secCompras").classList.contains("show-hint")) { fechaDica(); $("cHelp").focus(); } });

// filtros no celular: o botão ao lado da busca abre uma janelinha flutuante com as opções
const celular = matchMedia("(max-width: 899px)");
function janelaDeFiltros(btn, barra) {
  const pop = document.createElement("div");
  pop.className = "filter-pop";
  pop.id = barra.id + "Pop";
  pop.setAttribute("role", "group");
  pop.setAttribute("aria-label", "Filtros");
  const titulo = document.createElement("p");
  titulo.className = "filter-pop-t";
  titulo.textContent = "Filtrar";
  pop.append(titulo);
  barra.append(pop);
  btn.setAttribute("aria-controls", pop.id);
  const opcoes = [...barra.querySelectorAll(":scope > select, :scope > .icon-btn")];
  // no celular as opções moram na janelinha; no computador voltam para a barra, ao lado da busca
  const arruma = () => { if (celular.matches) pop.append(...opcoes); else pop.before(...opcoes); };
  arruma();
  celular.addEventListener("change", () => { arruma(); fecha(); });
  const fecha = () => { btn.setAttribute("aria-expanded", "false"); barra.classList.remove("open"); };
  btn.addEventListener("click", () => {
    const on = btn.getAttribute("aria-expanded") !== "true";
    btn.setAttribute("aria-expanded", String(on));
    barra.classList.toggle("open", on);
  });
  document.addEventListener("click", (e) => { if (barra.classList.contains("open") && !barra.contains(e.target)) fecha(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && barra.classList.contains("open")) { fecha(); btn.focus(); } });
}
janelaDeFiltros($("qMore"), $("filters"));
janelaDeFiltros($("bMore"), $("bFilters"));

// Início: ao cruzar 1100 px de largura, redesenha (três colunas no computador, uma coluna no resto)
import { inicioLargo } from "./telas.js";
import { render } from "./render.js";
inicioLargo.addEventListener("change", () => render());
