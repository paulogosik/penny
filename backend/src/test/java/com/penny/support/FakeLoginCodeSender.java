package com.penny.support;

import com.penny.service.LoginCodeSender;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

public class FakeLoginCodeSender implements LoginCodeSender {

    public record Sent(long telegramUserId, String code) {
    }

    private static final Runnable NOTHING = () -> {
    };

    private final List<Sent> sent = new CopyOnWriteArrayList<>();
    private final List<String> attemptedCodes = new CopyOnWriteArrayList<>();
    private volatile Runnable duringDelivery = NOTHING;
    private volatile RuntimeException failure;
    private volatile boolean calledInsideTransaction;

    public void failWith(RuntimeException failure) {
        this.failure = failure;
    }

    public void recover() {
        failure = null;
    }

    public void duringDelivery(Runnable action) {
        duringDelivery = action;
    }

    public List<String> attemptedCodes() {
        return List.copyOf(attemptedCodes);
    }

    public List<Sent> sentTo(long telegramUserId) {
        return sent.stream().filter(message -> message.telegramUserId() == telegramUserId).toList();
    }

    public String lastCodeFor(long telegramUserId) {
        return sentTo(telegramUserId).getLast().code();
    }

    public int totalSent() {
        return sent.size();
    }

    public boolean wasCalledInsideTransaction() {
        return calledInsideTransaction;
    }

    public void reset() {
        sent.clear();
        attemptedCodes.clear();
        failure = null;
        duringDelivery = NOTHING;
        calledInsideTransaction = false;
    }

    @Override
    public void send(long telegramUserId, String code) {
        calledInsideTransaction |= TransactionSynchronizationManager.isActualTransactionActive();
        attemptedCodes.add(code);
        duringDelivery.run();
        if (failure != null) {
            throw failure;
        }
        sent.add(new Sent(telegramUserId, code));
    }
}
