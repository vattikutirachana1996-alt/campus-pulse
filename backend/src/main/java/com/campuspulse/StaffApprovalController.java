package com.campuspulse;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;

/** Admin-only: list pending staff sign-ups and approve or reject them. */
@RestController
@RequestMapping("/api/admin/staff-requests")
@CrossOrigin(origins = "*")
public class StaffApprovalController {
  private final AppUserRepository users;
  private final AuthService auth;

  public StaffApprovalController(AppUserRepository users, AuthService auth) {
    this.users = users;
    this.auth = auth;
  }

  record StaffRequest(Long id, String username, String requestedAt) {}

  @GetMapping
  public ResponseEntity<?> pending(@RequestHeader(value = "X-Auth-Token", required = false) String token) {
    if (!auth.isAdmin(token)) return forbidden();
    List<StaffRequest> list = users.findByRoleAndStatusOrderByCreatedAtAsc("STAFF", "PENDING").stream()
        .map(u -> new StaffRequest(u.getId(), u.getUsername(),
            u.getCreatedAt() == null ? null : u.getCreatedAt().toString()))
        .toList();
    return ResponseEntity.ok(list);
  }

  @PostMapping("/{id}/approve")
  public ResponseEntity<?> approve(@PathVariable Long id,
      @RequestHeader(value = "X-Auth-Token", required = false) String token) {
    return decide(id, token, "ACTIVE");
  }

  @PostMapping("/{id}/reject")
  public ResponseEntity<?> reject(@PathVariable Long id,
      @RequestHeader(value = "X-Auth-Token", required = false) String token) {
    return decide(id, token, "REJECTED");
  }

  private ResponseEntity<?> decide(Long id, String token, String newStatus) {
    if (!auth.isAdmin(token)) return forbidden();
    AppUser user = users.findById(id).orElse(null);
    if (user == null || !"STAFF".equals(user.getRole())) return ResponseEntity.notFound().build();
    if (!"PENDING".equals(user.getStatus())) {
      return ResponseEntity.status(HttpStatus.CONFLICT)
          .body(Map.of("error", user.getUsername() + " has already been " + ("ACTIVE".equals(user.getStatus()) ? "approved." : "rejected.")));
    }
    user.setStatus(newStatus);
    users.save(user);
    return ResponseEntity.ok(Map.of("id", user.getId(), "username", user.getUsername(), "status", newStatus));
  }

  private static ResponseEntity<?> forbidden() {
    return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Admin access required"));
  }
}
