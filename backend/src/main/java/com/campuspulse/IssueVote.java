package com.campuspulse;

import jakarta.persistence.*;

/** One row per (issue, user): a user can support each issue only once. */
@Entity
@Table(name = "issue_votes",
    uniqueConstraints = @UniqueConstraint(columnNames = {"issueId", "username"}))
public class IssueVote {
  @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;
  @Column(nullable = false)
  private Long issueId;
  @Column(nullable = false)
  private String username;

  protected IssueVote() {}
  public IssueVote(Long issueId, String username) {
    this.issueId = issueId;
    this.username = username;
  }

  public Long getIssueId() { return issueId; }
  public String getUsername() { return username; }
}
