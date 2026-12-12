package com.campuspulse;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
public class AuthService {
  private final AppUserRepository users;
  private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();
  private final String adminUsername;
  private final String adminPassword;
  private final AuthSessionRepository sessions;

  public AuthService(
      AppUserRepository users,
      AuthSessionRepository sessions,
      @Value("${campuspulse.admin.username:}") String adminUsername,
      @Value("${campuspulse.admin.password:}") String adminPassword) {
    this.users = users;
    this.sessions = sessions;
    this.adminUsername = adminUsername == null ? "" : adminUsername.trim();
    this.adminPassword = adminPassword == null ? "" : adminPassword;
  }

  public record Session(String username, String role) {}

  /** Thrown when the password is right but the account may not sign in yet (or at all). */
  public static class AccountNotActiveException extends RuntimeException {
    public AccountNotActiveException(String message) { super(message); }
  }

  /** Students are active immediately; staff accounts start PENDING until an admin approves them. */
  public AppUser register(String username, String password, String role, StudentProfile profile) {
    username = username == null ? "" : username.trim();
    role = role == null ? "" : role.trim().toUpperCase();
    if (username.length() < 3) throw new IllegalArgumentException("Username must be at least 3 characters.");
    if (password == null || password.length() < 8) throw new IllegalArgumentException("Password must be at least 8 characters.");
    if (!role.equals("STUDENT") && !role.equals("STAFF")) {
      throw new IllegalArgumentException("Only Student and Staff accounts can register.");
    }
    if (users.existsByUsernameIgnoreCase(username)
        || (!adminUsername.isEmpty() && adminUsername.equalsIgnoreCase(username))) {
      throw new IllegalArgumentException("Username is already registered.");
    }
    StudentProfile details = null;
    if (role.equals("STUDENT")) {
      if (profile == null) throw new IllegalArgumentException("Please fill in your college details.");
      details = profile.validated();
      ensureRollNumberFree(details.rollNumber(), null);
    }
    AppUser user = new AppUser(username, passwordEncoder.encode(password), role);
    if (details != null) user.setProfile(details);
    return users.save(user);
  }

  /** Saves a student's details (first sign-in, or later edits from the profile menu). */
  public AppUser updateProfile(String username, StudentProfile profile) {
    AppUser user = users.findByUsernameIgnoreCase(username)
        .orElseThrow(() -> new IllegalArgumentException("Account not found."));
    if (!"STUDENT".equals(user.getRole())) throw new IllegalArgumentException("Only students have college details.");
    if (profile == null) throw new IllegalArgumentException("Please fill in your college details.");
    StudentProfile details = profile.validated();
    ensureRollNumberFree(details.rollNumber(), user.getId());
    user.setProfile(details);
    return users.save(user);
  }

  public java.util.Optional<AppUser> findUser(String username) {
    return users.findByUsernameIgnoreCase(username == null ? "" : username.trim());
  }

  private void ensureRollNumberFree(String rollNumber, Long ownId) {
    users.findByRollNumberIgnoreCase(rollNumber)
        .filter(other -> !other.getId().equals(ownId))
        .ifPresent(other -> { throw new IllegalArgumentException("This roll number is already registered."); });
  }

  public Session login(String username, String password) {
    username = username == null ? "" : username.trim();
    if (constantTimeEquals(adminUsername, username) && constantTimeEquals(adminPassword, password)) {
      return new Session(username, "ADMIN");
    }
    var account = users.findByUsernameIgnoreCase(username).orElse(null);
    if (account == null || password == null || !passwordEncoder.matches(password, account.getPasswordHash())) return null;
    if ("PENDING".equals(account.getStatus())) {
      throw new AccountNotActiveException("Your staff account is waiting for admin approval. Please try again later.");
    }
    if ("REJECTED".equals(account.getStatus())) {
      throw new AccountNotActiveException("Your staff account request was not approved. Please contact the administrator.");
    }
    return new Session(account.getUsername(), account.getRole());
  }

  public String createToken(Session session) {
    String token = UUID.randomUUID().toString();
    sessions.save(new AuthSession(token, session.username(), session.role()));
    return token;
  }

  public Session getSession(String token) {
    if (token == null || token.isBlank()) return null;
    return sessions.findById(token.trim())
        .map(s -> new Session(s.getUsername(), s.getRole()))
        .orElse(null);
  }

  public void logout(String token) {
    if (token != null && !token.isBlank()) sessions.deleteById(token.trim());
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
