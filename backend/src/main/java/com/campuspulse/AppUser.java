package com.campuspulse;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "app_users")
public class AppUser {
  @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;
  @Column(unique = true, nullable = false)
  private String username;
  @Column(nullable = false)
  private String passwordHash;
  @Column(nullable = false)
  private String role;
  /** ACTIVE, PENDING (staff awaiting admin approval) or REJECTED. Null = account created before approvals existed = ACTIVE. */
  private String status;
  private LocalDateTime createdAt;

  // Student details (null for staff; filled at registration or on first sign-in).
  private String department;
  private String section;
  private String block;
  private String floor;
  private String rollNumber;
  private String mobile;

  public AppUser() {}
  public AppUser(String username, String passwordHash, String role) {
    this.username = username;
    this.passwordHash = passwordHash;
    this.role = role;
    this.status = "STAFF".equals(role) ? "PENDING" : "ACTIVE";
    this.createdAt = LocalDateTime.now();
  }

  public Long getId() { return id; }
  public String getUsername() { return username; }
  public String getPasswordHash() { return passwordHash; }
  public String getRole() { return role; }
  public String getStatus() { return status == null ? "ACTIVE" : status; }
  public void setStatus(String value) { status = value; }
  public LocalDateTime getCreatedAt() { return createdAt; }
  public boolean isActive() { return "ACTIVE".equals(getStatus()); }

  public String getDepartment() { return department; }
  public String getSection() { return section; }
  public String getBlock() { return block; }
  public String getFloor() { return floor; }
  public String getRollNumber() { return rollNumber; }
  public String getMobile() { return mobile; }

  public StudentProfile getProfile() {
    return new StudentProfile(department, section, block, floor, rollNumber, mobile);
  }
  public void setProfile(StudentProfile p) {
    department = p.department(); section = p.section(); block = p.block();
    floor = p.floor(); rollNumber = p.rollNumber(); mobile = p.mobile();
  }
  /** Only students need the details; staff and admin are always complete. */
  public boolean isProfileComplete() {
    return !"STUDENT".equals(role) || getProfile().isComplete();
  }
}
