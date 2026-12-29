package com.penny.service;

import com.penny.exception.ApiException;
import com.penny.exception.BusinessRuleException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

import java.net.URI;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Map;

@Service
public class TelegramLoginCodeSender implements LoginCodeSender {

    private static final Logger log = LoggerFactory.getLogger(TelegramLoginCodeSender.class);

    private static final String MESSAGE = """
        Seu código para entrar no painel do Penny: %s

        Ele vale por %d minutos e só funciona uma vez. Se não foi você que pediu, ignore esta mensagem e não passe o código para ninguém.""";

    private final RestClient restClient;
    private final String baseUrl;
    private final String botToken;

    public TelegramLoginCodeSender(
        RestClient.Builder restClientBuilder,
        @Value("${telegram.api.base-url}") String baseUrl,
        @Value("${telegram.bot.token}") String botToken,
        @Value("${telegram.api.timeout:10s}") Duration timeout
    ) {
        HttpClient httpClient = HttpClient.newBuilder().connectTimeout(timeout).build();
        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(httpClient);
        requestFactory.setReadTimeout(timeout);
        this.restClient = restClientBuilder.requestFactory(requestFactory).build();
        this.baseUrl = baseUrl;
        this.botToken = botToken;
    }

    @Override
    public void send(long telegramUserId, String code) {
        if (botToken.isBlank()) {
            log.warn("BOT_TOKEN não configurado no backend: o código de login não foi enviado.");
            throw unavailable();
        }
        String text = MESSAGE.formatted(code, LoginService.CODE_VALIDITY.toMinutes());
        HttpStatusCode status = post(Map.of("chat_id", telegramUserId, "text", text));
        if (status.is2xxSuccessful()) {
            return;
        }
        log.warn("O Telegram respondeu {} ao enviar o código de login.", status.value());
        if (status.value() == 400 || status.value() == 403) {
            throw new BusinessRuleException(
                "TELEGRAM_CHAT_UNAVAILABLE",
                "Não consegui te mandar mensagem no Telegram. Abra o bot, toque em Iniciar e tente de novo."
            );
        }
        throw unavailable();
    }

    private HttpStatusCode post(Map<String, Object> body) {
        try {
            return restClient.post()
                .uri(URI.create(baseUrl + "/bot" + botToken + "/sendMessage"))
                .body(body)
                .retrieve()
                .toBodilessEntity()
                .getStatusCode();
        } catch (RestClientResponseException e) {
            return e.getStatusCode();
        } catch (RestClientException | IllegalArgumentException e) {
            log.warn("Falha ao chamar o Telegram: {}", e.getClass().getSimpleName());
            throw unavailable();
        }
    }

    private static ApiException unavailable() {
        return new ApiException(
            HttpStatus.BAD_GATEWAY,
            "TELEGRAM_UNAVAILABLE",
            "Não consegui enviar o código pelo Telegram agora. Tente de novo em instantes."
        );
    }
}
