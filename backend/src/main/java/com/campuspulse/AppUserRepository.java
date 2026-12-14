package com.campuspulse;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface AppUserRepository extends JpaRepository<AppUser, Long> {
  Optional<AppUser> findByUsernameIgnoreCase(String username);
  boolean existsByUsernameIgnoreCase(String username);
  List<AppUser> findByRoleAndStatusOrderByCreatedAtAsc(String role, String status);
  List<AppUser> findByRoleOrderByIdAsc(String role);
  Optional<AppUser> findByRollNumberIgnoreCase(String rollNumber);
}
