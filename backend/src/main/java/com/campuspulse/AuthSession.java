package com.campuspulse;

import jakarta.persistence.*;
import java.time.LocalDateTime;

/** A login token stored in the database so that sign-ins survive a backend restart. */
@Entity
@Table(name = "auth_sessions")
public class AuthSession {
  @Id
  @Column(length = 64)
  private String token;
  @Column(nullable = false)
  private String username;
  @Column(nullable = false)
  private String role;
  @Column(nullable = false)
  private LocalDateTime createdAt = LocalDateTime.now();

  protected AuthSession() {}
  public AuthSession(String token, String username, String role) {
    this.token = token;
    this.username = username;
    this.role = role;
  }

  public String getToken() { return token; }
  public String getUsername() { return username; }
  public String getRole() { return role; }
  public LocalDateTime getCreatedAt() { return createdAt; }
}
