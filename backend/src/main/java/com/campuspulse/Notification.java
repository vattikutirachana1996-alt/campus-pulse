package com.campuspulse;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "admin_notifications")
public class Notification {
  @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;
  @Column(nullable = false, length = 40)
  private String type;
  @Column(nullable = false, length = 1000)
  private String message;
  /** Null for notifications that are not about an issue (e.g. staff account requests). */
  private Long issueId;
  @Column(nullable = false)
  private LocalDateTime createdAt = LocalDateTime.now();
  @Column(name = "is_read", nullable = false)
  private boolean read;

  @PrePersist
  void onCreate() {
    if (createdAt == null) createdAt = LocalDateTime.now();
  }

  public Long getId() { return id; }
  public String getType() { return type; }
  public void setType(String value) { type = value; }
  public String getMessage() { return message; }
  public void setMessage(String value) { message = value; }
  public Long getIssueId() { return issueId; }
  public void setIssueId(Long value) { issueId = value; }
  public LocalDateTime getCreatedAt() { return createdAt; }
  public boolean isRead() { return read; }
  public void markRead() { read = true; }
}
