package com.campuspulse;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
@CrossOrigin(origins = "*")
public class NotificationController {
  private final NotificationService notifications;
  private final AuthService auth;

  public NotificationController(NotificationService notifications, AuthService auth) {
    this.notifications = notifications;
    this.auth = auth;
  }

  @GetMapping
  public ResponseEntity<?> recent(
      @RequestHeader(value = "X-Auth-Token", required = false) String token) {
    if (auth.getSession(token) == null) {
      return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Login required"));
    }
    if (!auth.isAdmin(token)) {
      return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Admin access required"));
    }
    return ResponseEntity.ok(notifications.recent());
  }

  @PatchMapping("/{id}/read")
  public ResponseEntity<?> markRead(
      @PathVariable Long id,
      @RequestHeader(value = "X-Auth-Token", required = false) String token) {
    if (auth.getSession(token) == null) {
      return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Login required"));
    }
    if (!auth.isAdmin(token)) {
      return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Admin access required"));
    }
    return notifications.markRead(id)
        .<ResponseEntity<?>>map(ResponseEntity::ok)
        .orElseGet(() -> ResponseEntity.notFound().build());
  }

  @PatchMapping("/read-all")
  public ResponseEntity<Void> markAllRead(
      @RequestHeader(value = "X-Auth-Token", required = false) String token) {
    if (!auth.isAdmin(token)) return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
    notifications.markAllRead();
    return ResponseEntity.noContent().build();
  }
}
