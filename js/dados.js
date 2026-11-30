// Carrega a coleção pela API: cards, grupos, pastas e o que ficou de coleções apagadas.
import { notice } from "./base.js";
import { signPhotos } from "./fotos.js";
import { setGroups } from "./contas.js";
import { api } from "./api.js";
import { estado } from "./estado.js";
import { render } from "./render.js";
import { entrarSemInternet, guardarCopia, lerCopia, sairSemInternet, semInternet } from "./offline.js";

function aplicar(col) {
  estado.cards = col.cards || [];
  estado.folders = col.pastas || [];
  setGroups(col.grupos || []);
  estado.archived = { total: Number(col.arquivado?.total) || 0, count: Number(col.arquivado?.cards) || 0 };
}

// ---------- dados ----------
export async function loadAll() {
  try {
    // a API pode estar acordando (plano grátis do Render): avisa se demorar
    const slow = setTimeout(() => notice("Acordando o servidor do Pop Collection… pode levar até um minuto."), 5000);
    const col = await api("/api/colecao").finally(() => clearTimeout(slow));
    aplicar(col);
    await signPhotos();
    sairSemInternet();
    notice("");
    guardarCopia(col);
  } catch (err) {
    // sem internet: a última cópia guardada neste aparelho, só para ver
    const copia = semInternet(err) && estado.user && lerCopia(estado.user.id);
    if (copia) { aplicar(copia.col); entrarSemInternet(copia); }
    else notice("Não consegui carregar seus cards. Confira a conexão e recarregue a página.");
  } finally { estado.loading = false; render(); }
}
