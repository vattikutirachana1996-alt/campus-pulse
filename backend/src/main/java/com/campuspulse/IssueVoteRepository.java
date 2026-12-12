package com.campuspulse;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface IssueVoteRepository extends JpaRepository<IssueVote, Long> {
  boolean existsByIssueIdAndUsernameIgnoreCase(Long issueId, String username);
  List<IssueVote> findByUsernameIgnoreCase(String username);
  void deleteByIssueId(Long issueId);
}
