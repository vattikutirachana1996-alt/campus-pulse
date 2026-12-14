package com.campuspulse;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Demo helper: student accounts created before college details existed get mock details at startup,
 * so every student in the demo has a department, section, block, floor, roll number and mobile.
 * Only empty fields are filled; nothing a student entered is ever overwritten.
 */
@Component
@Order(20)
public class StudentProfileBackfill implements ApplicationRunner {
  private static final Logger log = LoggerFactory.getLogger(StudentProfileBackfill.class);

  private static final List<String> DEPARTMENTS = List.of(
      "Computer Science and Engineering", "Information Technology", "Electronics and Communication Engineering",
      "Electrical and Electronics Engineering", "Mechanical Engineering", "Computer Science and Engineering (AI & ML)",
      "Biotechnology", "Civil Engineering");
  private static final List<String> SECTIONS = List.of("A", "B", "C", "D");
  private static final List<String> BLOCKS = List.of(
      "Class Room Block 4 (CRB 4)", "CSE Block & CS Labs", "St. Paul’s Block (Building 6)",
      "ECE Block & Labs", "Class Room Block 2 (CRB 2)", "IT Block & Labs");
  private static final List<String> FLOORS = List.of("Ground floor", "1st floor", "2nd floor", "3rd floor");

  private final AppUserRepository users;

  public StudentProfileBackfill(AppUserRepository users) { this.users = users; }

  @Override
  public void run(ApplicationArguments args) {
    int filled = 0;
    for (AppUser u : users.findByRoleOrderByIdAsc("STUDENT")) {
      if (u.isProfileComplete()) continue;
      StudentProfile p = u.getProfile();
      int n = (int) (u.getId() % 997);
      StudentProfile mock = new StudentProfile(
          or(p.department(), DEPARTMENTS.get(n % DEPARTMENTS.size())),
          or(p.section(), SECTIONS.get(n % SECTIONS.size())),
          or(p.block(), BLOCKS.get(n % BLOCKS.size())),
          or(p.floor(), FLOORS.get(n % FLOORS.size())),
          or(p.rollNumber(), freeRollNumber(n)),
          or(p.mobile(), String.format("98765%05d", n)));
      u.setProfile(mock);
      users.save(u);
      filled++;
    }
    if (filled > 0) log.info("Filled mock college details for {} existing student account(s).", filled);
  }

  private String freeRollNumber(int n) {
    for (int i = 0; ; i++) {
      String roll = String.format("4211%04d", 100 + n + i * 1000);
      if (users.findByRollNumberIgnoreCase(roll).isEmpty()) return roll;
    }
  }

  private static String or(String value, String fallback) {
    return value == null || value.isBlank() ? fallback : value;
  }
}
