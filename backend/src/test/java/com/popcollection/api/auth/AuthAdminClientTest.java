package com.popcollection.api.auth;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withResourceNotFound;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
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
}
