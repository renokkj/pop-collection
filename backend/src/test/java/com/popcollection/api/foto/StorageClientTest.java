package com.popcollection.api.foto;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import com.popcollection.api.auth.SupabaseProperties;

/** Confere que a API conversa com o Storage do jeito que a documentação do Supabase pede. */
class StorageClientTest {

    static final String BASE = "https://abcd.supabase.co/storage/v1";
    static final SupabaseProperties PROJETO = new SupabaseProperties("https://abcd.supabase.co/", null, "sb_secret_teste");

    MockRestServiceServer storage;
    StorageClient cliente;

    @BeforeEach
    void preparar() {
        RestClient.Builder builder = RestClient.builder();
        storage = MockRestServiceServer.bindTo(builder).build();
        cliente = new StorageClient(PROJETO, builder);
    }

    @Test
    void envioAssinadoDevolveSoOToken() {
        storage.expect(requestTo(BASE + "/object/upload/sign/photocards/u1/pastas/a.jpg"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("apikey", "sb_secret_teste"))
                .andExpect(header("Authorization", "Bearer sb_secret_teste"))
                .andRespond(withSuccess("{\"url\":\"/object/upload/sign/photocards/u1/pastas/a.jpg?token=abc.def\"}",
                        MediaType.APPLICATION_JSON));

        assertThat(cliente.assinarEnvio("u1/pastas/a.jpg")).isEqualTo("abc.def");
        storage.verify();
    }

    @Test
    void linksDeLeituraComOEnderecoCompletoEDeixaDeForaOsQueFalharam() {
        storage.expect(requestTo(BASE + "/object/sign/photocards"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(content().json("{\"expiresIn\":3600,\"paths\":[\"u1/a.jpg\",\"u1/b.jpg\"]}"))
                .andRespond(withSuccess("""
                        [{"error":null,"path":"u1/a.jpg","signedURL":"/object/sign/photocards/u1/a.jpg?token=t1"},
                         {"error":"Either the object does not exist or you do not have access to it","path":"u1/b.jpg","signedURL":null}]
                        """, MediaType.APPLICATION_JSON));

        assertThat(cliente.assinarLeitura(List.of("u1/a.jpg", "u1/b.jpg"), 3600))
                .containsExactly(java.util.Map.entry("u1/a.jpg", BASE + "/object/sign/photocards/u1/a.jpg?token=t1"));
        storage.verify();
    }

    @Test
    void apagaPeloDeleteComPrefixos() {
        storage.expect(requestTo(BASE + "/object/photocards"))
                .andExpect(method(HttpMethod.DELETE))
                .andExpect(content().json("{\"prefixes\":[\"u1/a.jpg\"]}"))
                .andRespond(withSuccess("[]", MediaType.APPLICATION_JSON));

        cliente.apagar(List.of("u1/a.jpg"));
        storage.verify();
    }

    @Test
    void storageForaDoArViraFotosIndisponiveis() {
        storage.expect(requestTo(BASE + "/object/sign/photocards")).andRespond(withServerError());

        assertThatThrownBy(() -> cliente.assinarLeitura(List.of("u1/a.jpg"), 60))
                .isInstanceOf(FotosIndisponiveis.class);
    }

    @Test
    void semChaveNaoChamaOStorage() {
        StorageClient semChave = new StorageClient(new SupabaseProperties("https://abcd.supabase.co", null, " "),
                RestClient.builder());

        assertThat(semChave.configurado()).isFalse();
        assertThatThrownBy(() -> semChave.assinarEnvio("u1/a.jpg"))
                .isInstanceOf(FotosIndisponiveis.class)
                .hasMessageContaining("SUPABASE_SECRET_KEY");
    }

    @Test
    void listarDevolveOsArquivosComOCaminhoCompletoSemAsSubpastas() {
        storage.expect(requestTo(BASE + "/object/list/photocards"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(content().json("{\"prefix\":\"u1/\",\"limit\":1000,\"offset\":0}"))
                .andRespond(withSuccess("""
                        [{"name":"pastas","id":null},{"name":"a.jpg","id":"f1"},{"name":"b.jpg","id":"f2"}]
                        """, MediaType.APPLICATION_JSON));

        assertThat(cliente.listar("u1")).containsExactly("u1/a.jpg", "u1/b.jpg");
        storage.verify();
    }
}
