package com.popcollection.api.auth;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withResourceNotFound;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

/** Confere que a API pede a exclusão da conta ao Auth do Supabase do jeito que a documentação pede. */
class AuthAdminClientTest {

    static final UUID ID = UUID.fromString("11111111-2222-3333-4444-555555555555");
    static final String URL = "https://abcd.supabase.co/auth/v1/admin/users/" + ID;

    @Test
    void apagaAContaComAChaveSecreta() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer servidor = MockRestServiceServer.bindTo(builder).build();
        AuthAdminClient cliente = new AuthAdminClient(new SupabaseProperties("https://abcd.supabase.co/", null, "sb_secret_teste"), builder);
        servidor.expect(requestTo(URL))
                .andExpect(method(HttpMethod.DELETE))
                .andExpect(header("apikey", "sb_secret_teste"))
                .andExpect(header("Authorization", "Bearer sb_secret_teste"))
                .andRespond(withSuccess());

        cliente.apagarUsuario(ID);
        servidor.verify();
    }

    @Test
    void contaQueJaNaoExisteNaoEhErro() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer servidor = MockRestServiceServer.bindTo(builder).build();
        AuthAdminClient cliente = new AuthAdminClient(new SupabaseProperties("https://abcd.supabase.co", null, "sb_secret_teste"), builder);
        servidor.expect(requestTo(URL)).andRespond(withResourceNotFound());

        assertThatCode(() -> cliente.apagarUsuario(ID)).doesNotThrowAnyException();
    }

    @Test
    void erroDoSupabaseOuFaltaDeChaveViram503() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer servidor = MockRestServiceServer.bindTo(builder).build();
        AuthAdminClient cliente = new AuthAdminClient(new SupabaseProperties("https://abcd.supabase.co", null, "sb_secret_teste"), builder);
        servidor.expect(requestTo(URL)).andRespond(withServerError());
        assertThatThrownBy(() -> cliente.apagarUsuario(ID)).isInstanceOf(ContaIndisponivel.class);

        AuthAdminClient semChave = new AuthAdminClient(new SupabaseProperties("https://abcd.supabase.co", null, ""), RestClient.builder());
        assertThatThrownBy(() -> semChave.apagarUsuario(ID))
                .isInstanceOf(ContaIndisponivel.class)
                .hasMessageContaining("SUPABASE_SECRET_KEY");
    }

    static final String TOKEN = "https://abcd.supabase.co/auth/v1/token?grant_type=password";

    private static MockRestServiceServer servidor(RestClient.Builder builder) {
        return MockRestServiceServer.bindTo(builder).build();
    }

    @Test
    void pegaOEmailDaContaSoPelaApi() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer servidor = servidor(builder);
        AuthAdminClient cliente = new AuthAdminClient(new SupabaseProperties("https://abcd.supabase.co", null, "sb_secret_teste"), builder);
        servidor.expect(requestTo(URL)).andExpect(method(HttpMethod.GET))
                .andExpect(header("apikey", "sb_secret_teste"))
                .andRespond(withSuccess("{\"id\":\"" + ID + "\",\"email\":\"luna@exemplo.com\"}", MediaType.APPLICATION_JSON));
        servidor.expect(requestTo(URL)).andRespond(withResourceNotFound());

        assertThat(cliente.emailDe(ID)).contains("luna@exemplo.com");
        assertThat(cliente.emailDe(ID)).isEmpty();
    }

    @Test
    void confereASenhaNoSupabaseComOIpDeQuemEntra() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer servidor = servidor(builder);
        AuthAdminClient cliente = new AuthAdminClient(new SupabaseProperties("https://abcd.supabase.co", null, "sb_secret_teste"), builder);
        servidor.expect(requestTo(TOKEN)).andExpect(method(HttpMethod.POST))
                .andExpect(header("apikey", "sb_secret_teste"))
                .andExpect(header("Sb-Forwarded-For", "203.0.113.7"))
                .andExpect(content().json("{\"email\":\"luna@exemplo.com\",\"password\":\"senha-123\"}"))
                .andRespond(withSuccess("{\"access_token\":\"a\",\"refresh_token\":\"r\",\"user\":{\"email\":\"luna@exemplo.com\"}}",
                        MediaType.APPLICATION_JSON));

        AuthAdminClient.Sessao s = cliente.entrarComSenha("luna@exemplo.com", "senha-123", "203.0.113.7");
        assertThat(s.access_token()).isEqualTo("a");
        assertThat(s.refresh_token()).isEqualTo("r");
    }

    @Test
    void errosDoLoginViramMotivosEmPortugues() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer servidor = servidor(builder);
        AuthAdminClient cliente = new AuthAdminClient(new SupabaseProperties("https://abcd.supabase.co", null, "sb_secret_teste"), builder);
        servidor.expect(requestTo(TOKEN)).andRespond(withStatus(HttpStatus.BAD_REQUEST).contentType(MediaType.APPLICATION_JSON)
                .body("{\"code\":400,\"error_code\":\"invalid_credentials\",\"msg\":\"Invalid login credentials\"}"));
        servidor.expect(requestTo(TOKEN)).andRespond(withStatus(HttpStatus.BAD_REQUEST).contentType(MediaType.APPLICATION_JSON)
                .body("{\"code\":400,\"error_code\":\"email_not_confirmed\",\"msg\":\"Email not confirmed\"}"));
        servidor.expect(requestTo(TOKEN)).andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));
        servidor.expect(requestTo(TOKEN)).andRespond(withServerError());

        assertThatThrownBy(() -> cliente.entrarComSenha("a@b.c", "x", "1.1.1.1"))
                .isInstanceOfSatisfying(FalhaAoEntrar.class, e -> assertThat(e.motivo()).isEqualTo(FalhaAoEntrar.Motivo.SENHA_ERRADA));
        assertThatThrownBy(() -> cliente.entrarComSenha("a@b.c", "x", "1.1.1.1"))
                .isInstanceOfSatisfying(FalhaAoEntrar.class, e -> assertThat(e.motivo()).isEqualTo(FalhaAoEntrar.Motivo.EMAIL_NAO_CONFIRMADO));
        assertThatThrownBy(() -> cliente.entrarComSenha("a@b.c", "x", "1.1.1.1"))
                .isInstanceOfSatisfying(FalhaAoEntrar.class, e -> assertThat(e.motivo()).isEqualTo(FalhaAoEntrar.Motivo.MUITAS_TENTATIVAS));
        assertThatThrownBy(() -> cliente.entrarComSenha("a@b.c", "x", "1.1.1.1")).isInstanceOf(ContaIndisponivel.class);
    }
}
