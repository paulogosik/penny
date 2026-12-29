package com.penny.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.penny.exception.ApiException;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.client.RestClient;

import java.io.IOException;
import java.io.OutputStream;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

@ExtendWith(OutputCaptureExtension.class)
class TelegramLoginCodeSenderTest {

    private static final String TOKEN = "123456789:TOKEN-SECRETO-DO-BOT";
    private static final String CODE = "482913";
    private static final long CHAT_ID = 7_777_777_777L;

    private record Received(String method, String uri, JsonNode body) {
    }

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final List<Received> received = new CopyOnWriteArrayList<>();
    private HttpServer server;
    private volatile int replyStatus = 200;
    private volatile long replyDelayMillis;

    @BeforeEach
    void startServer() throws IOException {
        server = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
        server.createContext("/", exchange -> {
            received.add(new Received(
                exchange.getRequestMethod(),
                exchange.getRequestURI().toString(),
                objectMapper.readTree(exchange.getRequestBody())
            ));
            pause(replyDelayMillis);
            byte[] bytes = "{\"ok\":%s,\"description\":\"resposta de teste\"}".formatted(replyStatus == 200).getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            if (replyStatus == 302) {
                exchange.getResponseHeaders().add("Location", "/outro-lugar");
            }
            exchange.sendResponseHeaders(replyStatus, bytes.length);
            try (OutputStream output = exchange.getResponseBody()) {
                output.write(bytes);
            }
        });
        server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        server.start();
    }

    @AfterEach
    void stopServer() {
        server.stop(0);
    }

    @Test
    void sendsTheCodeToTheChatWithInstructions(CapturedOutput output) {
        sender(TOKEN).send(CHAT_ID, CODE);

        assertThat(received).hasSize(1);
        Received request = received.getFirst();
        assertThat(request.method()).isEqualTo("POST");
        assertThat(request.uri()).isEqualTo("/bot" + TOKEN + "/sendMessage");
        assertThat(request.body().path("chat_id").asLong()).isEqualTo(CHAT_ID);
        assertThat(request.body().path("text").asText()).contains(CODE, "5 minutos", "ignore");
        assertThat(request.body().has("parse_mode")).isFalse();
        assertThat(output.getAll()).doesNotContain(TOKEN, CODE);
    }

    @Test
    void blockedBotOrMissingChatAsksThePersonToOpenTheBot(CapturedOutput output) {
        for (int status : List.of(403, 400)) {
            replyStatus = status;
            ApiException error = failure(sender(TOKEN));

            assertThat(error.getStatus()).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
            assertThat(error.getCode()).isEqualTo("TELEGRAM_CHAT_UNAVAILABLE");
            assertThat(error.getMessage()).containsIgnoringCase("bot");
            assertNothingLeaks(error, output);
        }
        assertThat(received).hasSize(2);
    }

    @Test
    void otherErrorsAreReportedAsUnavailableWithoutRetrying(CapturedOutput output) {
        List<Integer> statuses = List.of(302, 401, 404, 429, 500, 502);
        for (int status : statuses) {
            replyStatus = status;
            ApiException error = failure(sender(TOKEN));

            assertUnavailable(error);
            assertNothingLeaks(error, output);
        }
        assertThat(received).hasSize(statuses.size());
    }

    @Test
    void refusedConnectionIsReportedWithoutLeakingTheToken(CapturedOutput output) {
        LoginCodeSender sender = sender(TOKEN);
        server.stop(0);

        ApiException error = failure(sender);

        assertUnavailable(error);
        assertNothingLeaks(error, output);
    }

    @Test
    void connectionDroppedAfterTheRequestIsNotRetried(CapturedOutput output) throws Exception {
        AtomicInteger connections = new AtomicInteger();
        try (ServerSocket socket = new ServerSocket(0)) {
            Thread.ofVirtual().start(() -> {
                while (!socket.isClosed()) {
                    try (Socket client = socket.accept()) {
                        client.getInputStream().read(new byte[8192]);
                        connections.incrementAndGet();
                    } catch (IOException e) {
                        return;
                    }
                }
            });

            ApiException error = failure(sender(TOKEN, "http://localhost:" + socket.getLocalPort(), Duration.ofSeconds(5)));
            pause(300);

            assertUnavailable(error);
            assertNothingLeaks(error, output);
            assertThat(connections).hasValue(1);
        }
    }

    @Test
    void slowAnswersTimeOutWithoutRetrying(CapturedOutput output) {
        replyDelayMillis = 1_500;

        ApiException error = failure(sender(TOKEN, baseUrl(), Duration.ofMillis(500)));
        pause(300);

        assertUnavailable(error);
        assertNothingLeaks(error, output);
        assertThat(received).hasSize(1);
    }

    @Test
    void missingTokenFailsWithoutCallingTelegram() {
        for (String token : List.of("", "   ")) {
            assertUnavailable(failure(sender(token)));
        }
        assertThat(received).isEmpty();
    }

    @Test
    void malformedTokenIsReportedWithoutLeakingIt(CapturedOutput output) {
        for (String token : List.of(TOKEN + " com espaço", TOKEN + "\r\n", TOKEN + "%")) {
            ApiException error = failure(sender(token));

            assertUnavailable(error);
            assertNothingLeaks(error, output);
        }
        assertThat(received).isEmpty();
    }

    private String baseUrl() {
        return "http://localhost:" + server.getAddress().getPort();
    }

    private LoginCodeSender sender(String token) {
        return sender(token, baseUrl(), Duration.ofSeconds(5));
    }

    private LoginCodeSender sender(String token, String baseUrl, Duration timeout) {
        return new TelegramLoginCodeSender(RestClient.builder(), baseUrl, token, timeout);
    }

    private ApiException failure(LoginCodeSender sender) {
        ApiException error = catchThrowableOfType(ApiException.class, () -> sender.send(CHAT_ID, CODE));
        assertThat(error).isNotNull();
        return error;
    }

    private void assertUnavailable(ApiException error) {
        assertThat(error.getStatus()).isEqualTo(HttpStatus.BAD_GATEWAY);
        assertThat(error.getCode()).isEqualTo("TELEGRAM_UNAVAILABLE");
    }

    private void assertNothingLeaks(ApiException error, CapturedOutput output) {
        StringWriter stackTrace = new StringWriter();
        error.printStackTrace(new PrintWriter(stackTrace));
        assertThat(stackTrace.toString()).doesNotContain(TOKEN, "TOKEN-SECRETO", CODE);
        assertThat(output.getAll()).doesNotContain(TOKEN, "TOKEN-SECRETO", CODE);
    }

    private static void pause(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
