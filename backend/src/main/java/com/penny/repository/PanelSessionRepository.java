package com.penny.repository;

import com.penny.model.PanelSession;
import com.penny.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface PanelSessionRepository extends JpaRepository<PanelSession, UUID> {

    @Query("select s.user from PanelSession s where s.tokenHash = :tokenHash and s.expiresAt > :now")
    Optional<User> findUserByActiveToken(String tokenHash, Instant now);

    void deleteByTokenHash(String tokenHash);

    void deleteByUserAndExpiresAtLessThanEqual(User user, Instant limit);
}
