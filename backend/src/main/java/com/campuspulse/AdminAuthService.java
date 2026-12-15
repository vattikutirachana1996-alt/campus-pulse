package com.campuspulse;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class AdminAuthService {
  private final String adminUsername;
  private final String adminPassword;
  private final Set<String> activeTokens = ConcurrentHashMap.newKeySet();

  public AdminAuthService(
      @Value("${campuspulse.admin.username}") String adminUsername,
      @Value("${campuspulse.admin.password}") String adminPassword) {
    this.adminUsername = adminUsername;
    this.adminPassword = adminPassword;
  }

  public String login(String username, String password) {
    if (username == null || password == null) return null;
    boolean userMatch = constantTimeEquals(adminUsername, username.trim());
    boolean passMatch = constantTimeEquals(adminPassword, password);
    if (!userMatch || !passMatch) return null;
    String token = UUID.randomUUID().toString();
    activeTokens.add(token);
    return token;
  }

  public boolean isValid(String token) {
    return token != null && !token.isBlank() && activeTokens.contains(token.trim());
  }

  public void logout(String token) {
    if (token != null && !token.isBlank()) {
      activeTokens.remove(token.trim());
    }
  }

  private static boolean constantTimeEquals(String a, String b) {
    return MessageDigest.isEqual(
        a.getBytes(StandardCharsets.UTF_8),
        b.getBytes(StandardCharsets.UTF_8));
  }
}
