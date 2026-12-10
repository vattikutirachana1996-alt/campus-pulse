package com.campuspulse;
import org.springframework.stereotype.Service;
import java.util.*;

/** Rule-based NLP: detects category and urgency from free text. Swap for an ML/LLM model later. */
@Service
public class AnalysisService {
  private static final Map<String, List<String>> CATEGORIES = new LinkedHashMap<>();
  private static final Map<String, Integer> URGENT = new LinkedHashMap<>();
  static {
    CATEGORIES.put("SAFETY", List.of("fire", "harass", "theft", "ragging", "fight", "unsafe", "smoke", "threat"));
    CATEGORIES.put("ELECTRICAL", List.of("electric", "power", "light", "fan", "wire", "socket", "short circuit", "ac ", "air condition"));
    CATEGORIES.put("WATER", List.of("water", "leak", "tap", "pipe", "drain", "flood", "toilet", "washroom", "restroom"));
    CATEGORIES.put("INTERNET", List.of("wifi", "wi-fi", "internet", "network", "router", "lan", "sist-campus", "erp", "signal", "access point"));
    CATEGORIES.put("HOSTEL", List.of("hostel", "hostel room", "mess", "food", "warden", "illam", "canteen", "laundry"));
    CATEGORIES.put("ACADEMIC", List.of("class", "lab", "projector", "exam", "library", "faculty", "crb", "st. paul", "st paul", "remibai", "auditorium", "seminar", "moot court", "irc", "drawing hall", "coe", "oat"));
    CATEGORIES.put("CLEANLINESS", List.of("garbage", "dirty", "waste", "smell", "pest", "cockroach", "dustbin", "clean"));
    URGENT.put("fire", 60); URGENT.put("short circuit", 55); URGENT.put("harass", 55); URGENT.put("threat", 55);
    URGENT.put("flood", 45); URGENT.put("injur", 50); URGENT.put("smoke", 50); URGENT.put("unsafe", 40);
    URGENT.put("leak", 30); URGENT.put("not working", 20); URGENT.put("broken", 20); URGENT.put("urgent", 25);
    URGENT.put("exam", 20); URGENT.put("dirty", 10);
  }
  public String detectCategory(String text) {
    if (text == null || text.isBlank()) return "GENERAL";
    String t = text.toLowerCase();
    return CATEGORIES.entrySet().stream()
        .filter(e -> e.getValue().stream().anyMatch(t::contains))
        .map(Map.Entry::getKey).findFirst().orElse("GENERAL");
  }
  public int detectUrgency(String text) {
    if (text == null || text.isBlank()) return 10;
    String t = text.toLowerCase();
    int best = 10;
    for (var e : URGENT.entrySet()) if (t.contains(e.getKey())) best = Math.max(best, e.getValue());
    return best;
  }
}
