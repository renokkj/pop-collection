// Começo do app, depois que todos os módulos carregaram.
import { show } from "./base.js";
import { acordarApi, sb } from "./api.js";
import { enterApp, entrarNaDemo, setMode } from "./login.js";
import { estado } from "./estado.js";
import { registrarServiceWorker, ultimaConta } from "./offline.js";
import { resetForm } from "./cadastro.js";
import { showDeletedMsg } from "./conta.js";
import "./visual.js";

acordarApi();
setMode("login");
showDeletedMsg();
resetForm();

// link direto para a demonstração (ex.: no README): ?demo
const pedeDemo = new URLSearchParams(location.search).has("demo");
if (pedeDemo) entrarNaDemo();

sb.auth.getSession().then(({ data }) => {
  if (pedeDemo || data.session || estado.user) return;
  // sem internet e com o login vencido: abre a última conta deste aparelho, só para ver
  const u = !navigator.onLine && ultimaConta();
  if (u) { estado.user = u; enterApp(); } else show("authView");
});
// a conexão voltou: busca tudo de novo (e o aviso some); sem login válido, volta para a tela de entrar
window.addEventListener("online", () => {
  if (!estado.user || !estado.offline || estado.demo) return;
  sb.auth.getSession().then(({ data }) => (data.session ? enterApp() : location.reload()));
});
registrarServiceWorker();
