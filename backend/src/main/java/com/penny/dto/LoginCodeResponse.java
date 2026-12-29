package com.penny.dto;

import java.time.Instant;

public record LoginCodeResponse(Instant expiresAt) {
}
