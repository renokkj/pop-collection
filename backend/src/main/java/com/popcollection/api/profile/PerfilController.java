package com.popcollection.api.profile;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.popcollection.api.auth.UsuarioLogado;
import com.popcollection.api.common.Pagina;
import com.popcollection.api.profile.PerfilRespostas.Aviso;
import com.popcollection.api.profile.PerfilRespostas.CardDoPerfil;
import com.popcollection.api.profile.PerfilRespostas.Disponivel;
import com.popcollection.api.profile.PerfilRespostas.MeuPerfil;
import com.popcollection.api.profile.PerfilRespostas.PerfilVisitado;
import com.popcollection.api.profile.PerfilRespostas.Pessoa;

@RestController
@Tag(name = "Perfis", description = "Meu perfil, perfis de outros colecionadores, seguir e avisos")
public class PerfilController {

    private final PerfilService service;

    public PerfilController(PerfilService service) {
        this.service = service;
    }

    @GetMapping("/api/perfil")
    @Operation(summary = "Meu perfil, com seguidores e seguindo", description = "404 se a conta ainda não criou o perfil.")
    public MeuPerfil meu(@AuthenticationPrincipal Jwt jwt) {
        return service.meu(UsuarioLogado.de(jwt));
    }

    @PostMapping("/api/perfil")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Cria o meu perfil", description = "username e display_name são obrigatórios; "
            + "binder_visibility e wishlist_visibility: todos ou so_eu. 409 se o @username já estiver em uso.")
    public MeuPerfil criar(@AuthenticationPrincipal Jwt jwt, @RequestBody Map<String, Object> dados) {
        return service.criar(UsuarioLogado.de(jwt), dados);
    }

    @PatchMapping("/api/perfil")
    @Operation(summary = "Edita o meu perfil", description = "Só os campos enviados mudam. Trocar a foto apaga a antiga do Storage.")
    public MeuPerfil alterar(@AuthenticationPrincipal Jwt jwt, @RequestBody Map<String, Object> alteracao) {
        return service.alterar(UsuarioLogado.de(jwt), alteracao);
    }

    @GetMapping("/api/perfil/disponivel")
    @Operation(summary = "Confere se um @username está livre")
    public Disponivel disponivel(@AuthenticationPrincipal Jwt jwt, @RequestParam String username) {
        return service.disponivel(UsuarioLogado.de(jwt), username);
    }

    @GetMapping("/api/perfis")
    @Operation(summary = "Pesquisa colecionadores por @username, nome ou grupo favorito, de 20 em 20",
            description = "Com `pagina` (0, 1, 2…), devolve uma página com `itens` e `tem_mais`. "
                    + "Sem `pagina`, devolve só a lista da primeira página, como as versões antigas do site esperam.")
    public Object pesquisar(@AuthenticationPrincipal Jwt jwt, @RequestParam String busca,
            @RequestParam(required = false) Integer pagina) {
        Pagina<Pessoa> p = service.pesquisar(UsuarioLogado.de(jwt), busca, pagina);
        return pagina == null ? p.itens() : p;
    }

    @GetMapping("/api/perfis/{username}")
    @Operation(summary = "Perfil de alguém", description = "Cabeçalho e, se estiverem visíveis, Binder e Wishlist "
            + "(só foto, nome, grupo e pasta de cada card; nunca valores ou compras).")
    public PerfilVisitado visitar(@AuthenticationPrincipal Jwt jwt, @PathVariable String username) {
        return service.visitar(UsuarioLogado.de(jwt), username);
    }

    @GetMapping("/api/perfis/{username}/cards")
    @Operation(summary = "Mais cards do Binder ou da Wishlist de alguém, de 120 em 120",
            description = "A página 0 já vem com o perfil; com `tem_mais`, peça a página 1, 2… "
                    + "Só foto, nome, grupo e pasta de cada card.")
    public Pagina<CardDoPerfil> cardsDoPerfil(@AuthenticationPrincipal Jwt jwt, @PathVariable String username,
            @RequestParam String parte, @RequestParam(required = false) Integer pagina) {
        return service.cardsDoPerfil(UsuarioLogado.de(jwt), username, parte, pagina);
    }

    @GetMapping("/api/perfis/{id}/seguidores")
    @Operation(summary = "Quem segue o perfil")
    public List<Pessoa> seguidores(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return service.lista(UsuarioLogado.de(jwt), id, true);
    }

    @GetMapping("/api/perfis/{id}/seguindo")
    @Operation(summary = "Quem o perfil segue")
    public List<Pessoa> seguindo(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return service.lista(UsuarioLogado.de(jwt), id, false);
    }

    @PutMapping("/api/seguindo/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Segue o perfil", description = "Repetir não dá erro. A pessoa seguida ganha um aviso.")
    public void seguir(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        service.seguir(UsuarioLogado.de(jwt), id);
    }

    @DeleteMapping("/api/seguindo/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Deixa de seguir o perfil")
    public void deixarDeSeguir(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        service.deixarDeSeguir(UsuarioLogado.de(jwt), id);
    }

    @GetMapping("/api/avisos")
    @Operation(summary = "Meus avisos (os 50 mais recentes), com quem fez cada um")
    public List<Aviso> avisos(@AuthenticationPrincipal Jwt jwt) {
        return service.avisos(UsuarioLogado.de(jwt));
    }

    @PostMapping("/api/avisos/lidos")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Marca todos os meus avisos como lidos")
    public void marcarComoLidos(@AuthenticationPrincipal Jwt jwt) {
        service.marcarAvisosComoLidos(UsuarioLogado.de(jwt));
    }
}
