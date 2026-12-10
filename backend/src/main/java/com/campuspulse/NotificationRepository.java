package com.campuspulse;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface NotificationRepository extends JpaRepository<Notification, Long> {
  List<Notification> findTop50ByOrderByCreatedAtDesc();
  List<Notification> findAllByReadFalse();
  void deleteByIssueId(Long issueId);
}
