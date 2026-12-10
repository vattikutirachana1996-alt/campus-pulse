package com.campuspulse;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface IssueRepository extends JpaRepository<Issue, Long> {
  List<Issue> findByCategoryAndLocationIgnoreCaseAndStatusNot(String category, String location, String status);
}
