package com.campuspulse;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class AuthService {
  private final AppUserRepository users;
  private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();
  private final String adminUsername;
  private final String adminPassword;
  private final Map<String, Session> sessions = new ConcurrentHashMap<>();

  public AuthService(
      AppUserRepository users,
      @Value("${campuspulse.admin.username:}") String adminUsername,
      @Value("${campuspulse.admin.password:}") String adminPassword) {
    this.users = users;
    this.adminUsername = adminUsername == null ? "" : adminUsername.trim();
    this.adminPassword = adminPassword == null ? "" : adminPassword;
  }

  public record Session(String username, String role) {}

  public Session register(String username, String password, String role) {
    username = username == null ? "" : username.trim();
    role = role == null ? "" : role.trim().toUpperCase();
    if (username.length() < 3) throw new IllegalArgumentException("Username must be at least 3 characters.");
    if (password == null || password.length() < 8) throw new IllegalArgumentException("Password must be at least 8 characters.");
    if (!role.equals("STUDENT") && !role.equals("STAFF")) {
      throw new IllegalArgumentException("Only Student and Staff accounts can register.");
    }
    if (users.existsByUsernameIgnoreCase(username)) throw new IllegalArgumentException("Username is already registered.");
    users.save(new AppUser(username, passwordEncoder.encode(password), role));
    return new Session(username, role);
  }

  public Session login(String username, String password) {
    username = username == null ? "" : username.trim();
    if (constantTimeEquals(adminUsername, username) && constantTimeEquals(adminPassword, password)) {
      return new Session(username, "ADMIN");
    }
    var account = users.findByUsernameIgnoreCase(username).orElse(null);
    if (account == null || password == null || !passwordEncoder.matches(password, account.getPasswordHash())) return null;
    return new Session(account.getUsername(), account.getRole());
  }

  public String createToken(Session session) {
    String token = UUID.randomUUID().toString();
    sessions.put(token, session);
    return token;
  }

  public Session getSession(String token) {
    if (token == null) return null;
    return sessions.get(token.trim());
  }

  public void logout(String token) {
    if (token != null) sessions.remove(token.trim());
  }

  public boolean isAdmin(String token) {
    Session session = getSession(token);
    return session != null && "ADMIN".equals(session.role());
  }

  public boolean canManage(String token) {
    Session session = getSession(token);
    return session != null && ("ADMIN".equals(session.role()) || "STAFF".equals(session.role()));
  }

  private static boolean constantTimeEquals(String a, String b) {
    if (a == null || b == null) return false;
    return java.security.MessageDigest.isEqual(
        a.getBytes(java.nio.charset.StandardCharsets.UTF_8),
        b.getBytes(java.nio.charset.StandardCharsets.UTF_8));
  }
}
