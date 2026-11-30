package com.popcollection.api.foto;

import java.net.URI;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.util.UriComponentsBuilder;

import com.popcollection.api.auth.SupabaseProperties;

/**
 * Fala com a API do Storage do Supabase usando a chave secreta do projeto.
 * Só a API tem essa chave; o site recebe apenas links assinados, que valem por pouco tempo.
 */
@Component
public class StorageClient {

    /** O bucket privado das fotos (o mesmo do schema.sql). */
    public static final String BUCKET = "photocards";
    private static final int POR_LISTAGEM = 1000;

    private final RestClient http;
    private final String storageUrl;
    private final boolean configurado;

    @Autowired
    public StorageClient(SupabaseProperties supabase) {
        this(supabase, RestClient.builder().requestFactory(fabrica()));
    }

    StorageClient(SupabaseProperties supabase, RestClient.Builder builder) {
        this.storageUrl = supabase.storageUrl();
        this.configurado = supabase.temChaveSecreta();
        this.http = builder
                .baseUrl(storageUrl)
                .defaultHeaders(h -> {
                    if (configurado) {
                        h.set("apikey", supabase.secretKey());
                        h.setBearerAuth(supabase.secretKey());
                    }
                })
                .build();
    }

    public boolean configurado() {
        return configurado;
    }

    /** Pede ao Storage um envio assinado para aquele caminho e devolve o token (vale 2 horas, só para ele). */
    public String assinarEnvio(String path) {
        RespostaEnvio r = chamar(() -> http.post()
                .uri("/object/upload/sign/" + BUCKET + "/" + path)
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of())
                .retrieve()
                .body(RespostaEnvio.class));
        String token = r == null || r.url() == null ? null
                : UriComponentsBuilder.fromUri(URI.create(r.url())).build().getQueryParams().getFirst("token");
        if (token == null) {
            throw new FotosIndisponiveis("O Storage não devolveu o envio assinado.");
        }
        return token;
    }

    /** Links assinados para ler as fotos; os caminhos que não existem no Storage ficam de fora. */
    public Map<String, String> assinarLeitura(Collection<String> paths, int segundos) {
        List<LinkAssinado> r = chamar(() -> http.post()
                .uri("/object/sign/" + BUCKET)
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("expiresIn", segundos, "paths", List.copyOf(paths)))
                .retrieve()
                .body(new org.springframework.core.ParameterizedTypeReference<List<LinkAssinado>>() {
                }));
        Map<String, String> links = new LinkedHashMap<>();
        if (r != null) {
            for (LinkAssinado l : r) {
                if (l.path() != null && l.signedURL() != null && l.error() == null) {
                    links.put(l.path(), storageUrl + l.signedURL());
                }
            }
        }
        return links;
    }

    /** Apaga os arquivos do bucket. Caminho que já não existe não dá erro. */
    public void apagar(Collection<String> paths) {
        if (paths.isEmpty()) {
            return;
        }
        chamar(() -> http.method(HttpMethod.DELETE)
                .uri("/object/" + BUCKET)
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("prefixes", List.copyOf(paths)))
                .retrieve()
                .toBodilessEntity());
    }

    /**
     * Os arquivos guardados numa pasta do bucket (só aquele nível, sem as subpastas),
     * já com o caminho completo. Lê em partes de 1.000.
     */
    public List<String> listar(String pasta) {
        String prefixo = pasta.endsWith("/") ? pasta : pasta + "/";
        List<String> arquivos = new java.util.ArrayList<>();
        for (int offset = 0; ; offset += POR_LISTAGEM) {
            int inicio = offset;
            List<ItemListado> r = chamar(() -> http.post()
                    .uri("/object/list/" + BUCKET)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("prefix", prefixo, "limit", POR_LISTAGEM, "offset", inicio))
                    .retrieve()
                    .body(new org.springframework.core.ParameterizedTypeReference<List<ItemListado>>() {
                    }));
            if (r == null) {
                break;
            }
            // as subpastas voltam na lista sem id
            r.stream().filter(i -> i.id() != null && i.name() != null).forEach(i -> arquivos.add(prefixo + i.name()));
            if (r.size() < POR_LISTAGEM) {
                break;
            }
        }
        return arquivos;
    }

    private <T> T chamar(java.util.function.Supplier<T> chamada) {
        if (!configurado) {
            throw new FotosIndisponiveis("As fotos ainda não estão ligadas na API (falta a chave SUPABASE_SECRET_KEY).");
        }
        try {
            return chamada.get();
        } catch (RestClientException e) {
            throw new FotosIndisponiveis("O Storage do Supabase não respondeu. Tente de novo.", e);
        }
    }

    private static JdkClientHttpRequestFactory fabrica() {
        HttpClient cliente = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
        JdkClientHttpRequestFactory f = new JdkClientHttpRequestFactory(cliente);
        f.setReadTimeout(Duration.ofSeconds(15));
        return f;
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record RespostaEnvio(String url) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record ItemListado(String name, String id) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record LinkAssinado(String path, String signedURL, String error) {
    }
}
