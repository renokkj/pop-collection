// Começo do app, depois que todos os módulos carregaram.
import { show } from "./base.js";
import { sb } from "./api.js";
import { setMode } from "./login.js";
import { resetForm } from "./cadastro.js";
import { showDeletedMsg } from "./conta.js";

setMode("login");
showDeletedMsg();
resetForm();

sb.auth.getSession().then(({ data }) => { if (!data.session) show("authView"); });
