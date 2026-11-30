// O estado do app: o que várias telas leem e mudam (cards, grupos, perfil, seção aberta...).
export const SECS = ["inicio", "compras", "binder", "wishlist", "financeiro", "perfil", "busca"];
export const estado = {
  user: null, // quem está logado (vem do login do Supabase)
  profile: null, // o seu perfil (@username, nome, foto, grupos, visibilidade)
  followN: { seguidores: 0, seguindo: 0 }, // contadores do seu perfil
  cards: [],
  groups: [], // grupos de cards da mesma compra
  groupsById: new Map(),
  folders: [], // pastas do Binder e da Wishlist
  archived: { total: 0, count: 0 }, // o que ficou de coleções apagadas antes
  photoUrls: new Map(), // image_path -> link assinado da foto
  loading: true,
  // seção aberta (fica no endereço: #inicio, #compras, #financeiro...) e aba de Compras
  sec: SECS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "inicio",
  tab: "pay",
  colView: "cards", // Coleção: "cards" (um por um) ou "groups" (por grupo)
  confirmDelete: null,
  editing: null, // card em edição no formulário de compra
  saving: false,
  groupTouched: false, // a pessoa mexeu na escolha de grupo no formulário
  gDetailId: null, // grupo aberto na janela do grupo
  gReturnTo: null, // grupo para onde o ← e o Cancelar voltam
  cdId: null, // card aberto na janela de detalhes
  cdVisit: false, // a janela de detalhes mostra um card de outra pessoa
  visit: null, // perfil de outra pessoa aberto
  myFollowing: null, // quem você segue (para "Quem você segue" na pesquisa)
  notifRows: [], // avisos
  unreadN: 0,
  offline: null, // sem internet: quando foi guardada a cópia que está na tela (ms)
};
try { const t = localStorage.getItem("pc-tab"); if (["pay", "arr", "col"].includes(t)) estado.tab = t; } catch (e) {}
try { if (localStorage.getItem("pc-colview") === "groups") estado.colView = "groups"; } catch (e) {}
// filtros de Compras
export const filt = { q: "", artist: "", kind: "" };
export const busy = new Set();
