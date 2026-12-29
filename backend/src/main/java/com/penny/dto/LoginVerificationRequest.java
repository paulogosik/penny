package com.penny.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record LoginVerificationRequest(
    @NotBlank @Size(max = 32) String phoneNumber,
    @NotNull @Pattern(regexp = "^[0-9]{6}$", message = "Digite os 6 números do código.") String code
) {
}
