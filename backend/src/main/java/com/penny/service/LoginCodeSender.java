package com.penny.service;

public interface LoginCodeSender {

    void send(long telegramUserId, String code);
}
