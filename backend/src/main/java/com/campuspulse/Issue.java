package com.campuspulse;
import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.Duration;
import java.time.LocalDateTime;

@Entity
public class Issue {
  @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
  private String title;
  @Column(length = 2000) private String description;
  private String location;
  private String category;
  private String reportedBy;
  @Column(columnDefinition = "text")
  private String photoDataUrl;
  private String photoName;
  private int urgency;
  private int upvotes = 0;
  private Integer staffVotes = 0;
  private String status = "OPEN";
  private LocalDateTime createdAt = LocalDateTime.now();
  /** Set only in the response to a report that was merged into this existing issue. */
  @Transient private boolean merged;

  @PrePersist
  void onCreate() {
    if (createdAt == null) createdAt = LocalDateTime.now();
    if (status == null || status.isBlank()) status = "OPEN";
  }

  public double getScore() {
    double age = ("RESOLVED".equals(status) || createdAt == null)
        ? 0
        : Math.max(0, Duration.between(createdAt, LocalDateTime.now()).toHours()) * 0.5;
    return Math.min(100, urgency + upvotes * 5 + getStaffVotes() * 20 + age);
  }
  public String getPriority() {
    double s = getScore();
    return s >= 70 ? "CRITICAL" : s >= 45 ? "HIGH" : s >= 25 ? "MEDIUM" : "LOW";
  }
  public Long getId() { return id; }
  public String getTitle() { return title; } public void setTitle(String v) { title = v; }
  public String getDescription() { return description; } public void setDescription(String v) { description = v; }
  public String getLocation() { return location; } public void setLocation(String v) { location = v; }
  public String getCategory() { return category; } public void setCategory(String v) { category = v; }
  public String getReportedBy() { return reportedBy; } public void setReportedBy(String v) { reportedBy = v; }
  /** Kept out of JSON so the issue list stays small; served by GET /api/issues/{id}/photo. */
  @JsonIgnore public String getPhotoDataUrl() { return photoDataUrl; } public void setPhotoDataUrl(String v) { photoDataUrl = v; }
  public String getPhotoName() { return photoName; } public void setPhotoName(String v) { photoName = v; }
  public int getUrgency() { return urgency; } public void setUrgency(int v) { urgency = v; }
  public int getUpvotes() { return upvotes; } public void setUpvotes(int v) { upvotes = v; }
  public int getStaffVotes() { return staffVotes == null ? 0 : staffVotes; } public void setStaffVotes(int v) { staffVotes = v; }
  public String getStatus() { return status; } public void setStatus(String v) { status = v; }
  public LocalDateTime getCreatedAt() { return createdAt; }
  public boolean isHasPhoto() { return photoDataUrl != null && !photoDataUrl.isBlank(); }
  public boolean isMerged() { return merged; }
  public void setMerged(boolean v) { merged = v; }
}
