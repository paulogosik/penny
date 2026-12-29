package com.penny.repository;

import com.penny.model.LoginCode;
import com.penny.model.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface LoginCodeRepository extends JpaRepository<LoginCode, UUID> {

    List<LoginCode> findByUserOrderByCreatedAtDesc(User user);

    Optional<LoginCode> findFirstByUserOrderByCreatedAtDesc(User user);

    void deleteByUserAndCreatedAtLessThanEqual(User user, Instant limit);
}
