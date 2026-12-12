package com.campuspulse;

import java.util.Locale;
import java.util.regex.Pattern;

/** A student's college details: asked at registration, or on first sign-in if missing. */
public record StudentProfile(
    String department, String section, String block, String floor, String rollNumber, String mobile) {

  private static final Pattern ROLL = Pattern.compile("[A-Z0-9]{5,15}");
  private static final Pattern MOBILE = Pattern.compile("[6-9][0-9]{9}");
  private static final Pattern SECTION = Pattern.compile("[A-Z0-9]{1,3}");

  public boolean isComplete() {
    return notBlank(department) && notBlank(section) && notBlank(block)
        && notBlank(floor) && notBlank(rollNumber) && notBlank(mobile);
  }

  /** Trims and normalises every field, or throws IllegalArgumentException with a message for the user. */
  public StudentProfile validated() {
    String dept = clean(department, "Department", 80);
    String sec = clean(section, "Section", 3).toUpperCase(Locale.ROOT);
    if (!SECTION.matcher(sec).matches()) throw new IllegalArgumentException("Section should be like A, B or C1.");
    String blk = clean(block, "Block", 120);
    String flr = clean(floor, "Floor", 30);
    String roll = clean(rollNumber, "Roll number", 15).replaceAll("\\s+", "").toUpperCase(Locale.ROOT);
    if (!ROLL.matcher(roll).matches()) throw new IllegalArgumentException("Roll number should be 5 to 15 letters or digits.");
    String mob = clean(mobile, "Mobile number", 20).replaceAll("[\\s-]", "");
    if (mob.startsWith("+91")) mob = mob.substring(3);
    else if (mob.length() == 11 && mob.startsWith("0")) mob = mob.substring(1);
    if (!MOBILE.matcher(mob).matches()) throw new IllegalArgumentException("Enter a valid 10-digit Indian mobile number.");
    return new StudentProfile(dept, sec, blk, flr, roll, mob);
  }

  private static String clean(String value, String label, int max) {
    String v = value == null ? "" : value.trim();
    if (v.isEmpty()) throw new IllegalArgumentException(label + " is required.");
    if (v.length() > max) throw new IllegalArgumentException(label + " is too long.");
    return v;
  }

  private static boolean notBlank(String s) { return s != null && !s.isBlank(); }
}
