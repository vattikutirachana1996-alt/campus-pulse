package com.campuspulse;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.Optional;

@Service
public class NotificationService {
  private final NotificationRepository notifications;

  public NotificationService(NotificationRepository notifications) {
    this.notifications = notifications;
  }

  public void issueReported(Issue issue) {
    String priority = issue.getPriority();
    String type = "CRITICAL".equals(priority) || "HIGH".equals(priority)
        ? "HIGH_PRIORITY_ISSUE" : "NEW_ISSUE";
    String message = ("HIGH_PRIORITY_ISSUE".equals(type) ? priority + " complaint " : "New complaint ")
        + trackingId(issue.getId()) + ": " + issue.getTitle();
    save(type, message, issue.getId());
  }

  public void duplicateReported(Issue issue, String reporter) {
    String message = trackingId(issue.getId()) + " reported again by " + reporter
        + " (now " + issue.getUpvotes() + " supporters, priority " + issue.getPriority() + ").";
    save("DUPLICATE_REPORT", message, issue.getId());
  }

  public void staffRequested(AppUser user) {
    save("STAFF_REQUEST", "New staff account request from " + user.getUsername() + ".", null);
  }

  public void statusChanged(Issue issue, String previousStatus, String newStatus, String actor) {
    String message = trackingId(issue.getId()) + " status changed from "
        + previousStatus.replace('_', ' ') + " to " + newStatus.replace('_', ' ')
        + " by " + actor + ".";
    save("STATUS_CHANGED", message, issue.getId());
  }

  public List<Notification> recent() {
    return notifications.findTop50ByOrderByCreatedAtDesc();
  }

  public Optional<Notification> markRead(Long id) {
    return notifications.findById(id).map(notification -> {
      notification.markRead();
      return notifications.save(notification);
    });
  }

  @Transactional
  public void markAllRead() {
    notifications.findAllByReadFalse().forEach(Notification::markRead);
  }

  public void deleteForIssue(Long issueId) {
    notifications.deleteByIssueId(issueId);
  }

  private void save(String type, String message, Long issueId) {
    Notification notification = new Notification();
    notification.setType(type);
    notification.setMessage(message);
    notification.setIssueId(issueId);
    notifications.save(notification);
  }

  private static String trackingId(Long id) {
    return String.format("CP-%06d", id);
  }
}
