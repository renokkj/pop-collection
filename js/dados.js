// Carrega a coleção pela API: cards, grupos, pastas e o que ficou de coleções apagadas.
import { notice } from "./base.js";
import { signPhotos } from "./fotos.js";
import { setGroups } from "./contas.js";
import { api } from "./api.js";
import { estado } from "./estado.js";
import { render } from "./render.js";
import { entrarSemInternet, guardarCopia, lerCopia, sairSemInternet, semInternet, usarFotosDaCopia } from "./offline.js";

function aplicar(col) {
  estado.cards = col.cards || [];
  estado.folders = col.pastas || [];
  setGroups(col.grupos || []);
  estado.archived = { total: Number(col.arquivado?.total) || 0, count: Number(col.arquivado?.cards) || 0 };
}

// Ao entrar: mostra na hora a última cópia guardada neste aparelho (perfil, cards e links das fotos),
// enquanto a API responde. O que vem da API substitui a cópia logo depois.
export function mostrarCopia(copia) {
  estado.profile = copia.perfil;
  estado.followN = { seguidores: copia.perfil.followers, seguindo: copia.perfil.following };
  aplicar(copia.col);
  usarFotosDaCopia(copia);
  estado.loading = false;
  render();
}

// ---------- dados ----------
// pedido: a chamada a /api/colecao já começada (ao entrar, ela sai junto com a do perfil)
export async function loadAll(pedido) {
  // já tem algo na tela (a cópia do aparelho ou a coleção de antes): atualiza sem avisos de espera
  const naTela = !estado.loading;
  try {
    // a API pode estar acordando (plano grátis do Render): avisa se demorar
    const slow = naTela ? 0 : setTimeout(() => notice("Acordando o servidor do Pop Collection… pode levar até 3 minutos."), 5000);
    const col = await (pedido || api("/api/colecao")).finally(() => clearTimeout(slow));
    aplicar(col);
    await signPhotos();
    sairSemInternet();
    notice("");
    guardarCopia(col);
  } catch (err) {
    // sem internet: a última cópia guardada neste aparelho, só para ver
    const copia = semInternet(err) && estado.user && lerCopia(estado.user.id);
    if (copia) { aplicar(copia.col); entrarSemInternet(copia); }
    else if (naTela) notice("Não consegui atualizar seus cards agora. Confira a conexão e recarregue a página.");
    else notice("Não consegui carregar seus cards. Confira a conexão e recarregue a página.");
  } finally { estado.loading = false; render(); }
}
