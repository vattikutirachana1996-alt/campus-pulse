package com.campuspulse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;
import java.util.stream.Collectors;

@RestController @RequestMapping("/api") @CrossOrigin(origins = "*")
public class IssueController {
  private final IssueRepository repo;
  private final AnalysisService ai;
  private final AuthService auth;
  private final NotificationService notifications;
  private final IssueVoteRepository votes;

  public IssueController(IssueRepository r, AnalysisService a, AuthService auth,
      NotificationService notifications, IssueVoteRepository votes) {
    repo = r; ai = a; this.auth = auth; this.notifications = notifications; this.votes = votes;
  }

  private static final Set<String> VALID_CATEGORIES = Set.of(
      "SAFETY", "ELECTRICAL", "WATER", "INTERNET", "HOSTEL", "ACADEMIC", "CLEANLINESS", "GENERAL");

  record AdminLoginRequest(@NotBlank(message = "Username is required") String username,
                           @NotBlank(message = "Password is required") String password) {}

  record RegisterRequest(@NotBlank(message = "Username is required") String username,
                         @NotBlank(message = "Password is required") String password,
                         @NotBlank(message = "Role is required") String role,
                         StudentProfile profile) {}

  @PostMapping("/auth/register")
  public ResponseEntity<?> register(@Valid @RequestBody RegisterRequest r) {
    try {
      AppUser user = auth.register(r.username(), r.password(), r.role(), r.profile());
      if (!user.isActive()) {
        notifications.staffRequested(user);
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(Map.of(
            "pending", true, "username", user.getUsername(), "role", user.getRole(),
            "message", "Request sent. You can sign in once an administrator approves your staff account."));
      }
      AuthService.Session session = new AuthService.Session(user.getUsername(), user.getRole());
      String token = auth.createToken(session);
      return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
          "token", token, "username", session.username(), "role", session.role(), "profileComplete", true));
    } catch (IllegalArgumentException ex) {
      return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
    }
  }

  @PostMapping("/auth/login")
  public ResponseEntity<?> authLogin(@Valid @RequestBody AdminLoginRequest r) {
    AuthService.Session session;
    try {
      session = auth.login(r.username(), r.password());
    } catch (AuthService.AccountNotActiveException ex) {
      return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", ex.getMessage()));
    }
    if (session == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
        .body(Map.of("error", "Invalid username or password"));
    String token = auth.createToken(session);
    return ResponseEntity.ok(Map.of("token", token, "username", session.username(), "role", session.role(),
        "profileComplete", profileComplete(session)));
  }

  @GetMapping("/auth/verify")
  public ResponseEntity<?> verifyAuth(
      @RequestHeader(value = "X-Auth-Token", required = false) String token) {
    AuthService.Session session = auth.getSession(token);
    if (session == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
        .body(Map.of("valid", false));
    return ResponseEntity.ok(Map.of("valid", true, "username", session.username(), "role", session.role(),
        "profileComplete", profileComplete(session)));
  }

  private boolean profileComplete(AuthService.Session session) {
    if (!"STUDENT".equals(session.role())) return true;
    return auth.findUser(session.username()).map(AppUser::isProfileComplete).orElse(true);
  }

  /** The signed-in student's college details. */
  @GetMapping("/me/profile")
  public ResponseEntity<?> myProfile(@RequestHeader(value = "X-Auth-Token", required = false) String token) {
    AuthService.Session session = auth.getSession(token);
    if (session == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Please sign in."));
    if (!"STUDENT".equals(session.role())) return ResponseEntity.ok(Map.of("profileComplete", true));
    return auth.findUser(session.username())
        .<ResponseEntity<?>>map(u -> ResponseEntity.ok(profileBody(u)))
        .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Account not found.")));
  }

  @PutMapping("/me/profile")
  public ResponseEntity<?> updateMyProfile(@RequestHeader(value = "X-Auth-Token", required = false) String token,
                                           @RequestBody StudentProfile profile) {
    AuthService.Session session = auth.getSession(token);
    if (session == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Please sign in."));
    if (!"STUDENT".equals(session.role())) return ResponseEntity.status(HttpStatus.FORBIDDEN)
        .body(Map.of("error", "Only students have college details."));
    try {
      return ResponseEntity.ok(profileBody(auth.updateProfile(session.username(), profile)));
    } catch (IllegalArgumentException ex) {
      return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
    }
  }

  private static Map<String, Object> profileBody(AppUser u) {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("username", u.getUsername());
    body.put("department", u.getDepartment());
    body.put("section", u.getSection());
    body.put("block", u.getBlock());
    body.put("floor", u.getFloor());
    body.put("rollNumber", u.getRollNumber());
    body.put("mobile", u.getMobile());
    body.put("profileComplete", u.isProfileComplete());
    return body;
  }

  @PostMapping("/auth/logout")
  public ResponseEntity<Void> authLogout(
      @RequestHeader(value = "X-Auth-Token", required = false) String token) {
    auth.logout(token);
    return ResponseEntity.noContent().build();
  }

  record IssueRequest(
      @NotBlank(message = "Title is required") String title,
      @NotBlank(message = "Description is required") String description,
      @NotBlank(message = "Location is required") String location,
      String category,
      String reportedBy,
      String photoDataUrl,
      String photoName) {}

  @PostMapping("/admin/login")
  public ResponseEntity<Map<String, String>> adminLogin(@Valid @RequestBody AdminLoginRequest r) {
    AuthService.Session session;
    try {
      session = auth.login(r.username(), r.password());
    } catch (AuthService.AccountNotActiveException ex) {
      session = null;
    }
    if (session == null || !"ADMIN".equals(session.role())) {
      return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
          .body(Map.of("error", "Invalid admin username or password"));
    }
    String token = auth.createToken(session);
    return ResponseEntity.ok(Map.of("token", token, "username", r.username().trim()));
  }

  @GetMapping("/admin/verify")
  public ResponseEntity<Map<String, Boolean>> verifyAdmin(
      @RequestHeader(value = "X-Auth-Token", required = false) String token) {
    if (!auth.isAdmin(token)) {
      return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("valid", false));
    }
    return ResponseEntity.ok(Map.of("valid", true));
  }

  @PostMapping("/admin/logout")
  public ResponseEntity<Void> adminLogout(
      @RequestHeader(value = "X-Auth-Token", required = false) String token) {
    auth.logout(token);
    return ResponseEntity.noContent().build();
  }

  @GetMapping("/issues")
  public List<Issue> all(@RequestParam(required = false) String status) {
    return repo.findAll().stream()
        .filter(i -> status == null || status.isBlank() || status.equals(i.getStatus()))
        .sorted(Comparator.comparingDouble(Issue::getScore).reversed()).toList();
  }

  @PostMapping("/issues")
  @Transactional
  public ResponseEntity<?> create(@Valid @RequestBody IssueRequest r,
      @RequestHeader(value = "X-Auth-Token", required = false) String token) {
    AuthService.Session session = auth.getSession(token);
    if (session == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
        .body(Map.of("error", "Login required"));
    String title = r.title().trim();
    String description = r.description().trim();
    String location = r.location().trim();
    String text = title + " " + description;
    String requestedCat = r.category() != null ? r.category().trim().toUpperCase() : "";
    String cat = VALID_CATEGORIES.contains(requestedCat) ? requestedCat : ai.detectCategory(text + " " + location);
    // duplicate detection: same category + location still open -> merge as one supporting vote
    var dup = repo.findByCategoryAndLocationIgnoreCaseAndStatusNot(cat, location, "RESOLVED");
    if (!dup.isEmpty()) {
      Issue d = dup.get(0);
      boolean firstTimeForUser = !votes.existsByIssueIdAndUsernameIgnoreCase(d.getId(), session.username());
      if (firstTimeForUser) {
        votes.save(new IssueVote(d.getId(), session.username()));
        d.setUpvotes(d.getUpvotes() + 1);
      }
      if (!d.isHasPhoto() && isValidPhoto(r.photoDataUrl())) {
        d.setPhotoDataUrl(r.photoDataUrl());
        d.setPhotoName(r.photoName());
      }
      Issue saved = repo.save(d);
      if (firstTimeForUser) notifications.duplicateReported(saved, session.username());
      saved.setMerged(true);
      return ResponseEntity.ok(saved);
    }
    Issue i = new Issue();
    i.setTitle(title); i.setDescription(description); i.setLocation(location);
    i.setCategory(cat); i.setUrgency(ai.detectUrgency(text));
    i.setReportedBy(session.username());
    if (isValidPhoto(r.photoDataUrl())) {
      i.setPhotoDataUrl(r.photoDataUrl());
      i.setPhotoName(r.photoName());
    }
    Issue saved = repo.save(i);
    votes.save(new IssueVote(saved.getId(), session.username())); // reporters can't upvote their own issue
    notifications.issueReported(saved);
    return ResponseEntity.status(HttpStatus.CREATED).body(saved);
  }

  private static final List<String> PHOTO_PREFIXES = List.of(
      "data:image/png;base64,", "data:image/jpeg;base64,", "data:image/gif;base64,", "data:image/webp;base64,");

  private boolean isValidPhoto(String photoDataUrl) {
    return photoDataUrl != null
        && PHOTO_PREFIXES.stream().anyMatch(photoDataUrl::startsWith)
        && photoDataUrl.length() <= 3000000;
  }

  @PostMapping("/issues/{id}/upvote")
  public ResponseEntity<?> upvote(@PathVariable Long id,
      @RequestHeader(value = "X-Auth-Token", required = false) String token) {
    AuthService.Session session = auth.getSession(token);
    if (session == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
        .body(Map.of("error", "Login required"));
    Issue issue = repo.findById(id).orElse(null);
    if (issue == null) return ResponseEntity.notFound().build();
    if (votes.existsByIssueIdAndUsernameIgnoreCase(id, session.username())) {
      return ResponseEntity.status(HttpStatus.CONFLICT)
          .body(Map.of("error", "You have already supported " + String.format("CP-%06d", id) + "."));
    }
    try {
      votes.saveAndFlush(new IssueVote(id, session.username()));
    } catch (DataIntegrityViolationException ex) { // double-click race
      return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", "Vote already recorded."));
    }
    issue.setUpvotes(issue.getUpvotes() + 1);
    return ResponseEntity.ok(repo.save(issue));
  }

  /** Issue IDs the signed-in user has reported or upvoted, so the UI can disable those buttons. */
  @GetMapping("/votes/mine")
  public ResponseEntity<?> myVotes(
      @RequestHeader(value = "X-Auth-Token", required = false) String token) {
    AuthService.Session session = auth.getSession(token);
    if (session == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
        .body(Map.of("error", "Login required"));
    return ResponseEntity.ok(votes.findByUsernameIgnoreCase(session.username()).stream()
        .map(IssueVote::getIssueId).toList());
  }

  @GetMapping("/issues/{id}/photo")
  public ResponseEntity<byte[]> photo(@PathVariable Long id) {
    Issue issue = repo.findById(id).orElse(null);
    if (issue == null || !issue.isHasPhoto()) return ResponseEntity.notFound().build();
    String dataUrl = issue.getPhotoDataUrl();
    int comma = dataUrl.indexOf(',');
    String header = comma > 0 ? dataUrl.substring(5, comma) : ""; // e.g. image/png;base64
    if (!header.endsWith(";base64")) return ResponseEntity.notFound().build();
    try {
      byte[] bytes = Base64.getDecoder().decode(dataUrl.substring(comma + 1));
      return ResponseEntity.ok()
          .contentType(MediaType.parseMediaType(header.substring(0, header.length() - 7)))
          .body(bytes);
    } catch (IllegalArgumentException ex) {
      return ResponseEntity.notFound().build();
    }
  }

  @PatchMapping("/issues/{id}/status")
  @Transactional
  public ResponseEntity<?> status(
      @PathVariable Long id,
      @RequestParam String value,
      @RequestHeader(value = "X-Auth-Token", required = false) String token) {
    if (!auth.canManage(token)) {
      return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Staff or Admin access required"));
    }
    if (!List.of("OPEN", "IN_PROGRESS", "RESOLVED").contains(value)) return ResponseEntity.badRequest().build();
    AuthService.Session actor = auth.getSession(token);
    return repo.findById(id).map(i -> {
      String previous = i.getStatus();
      i.setStatus(value);
      Issue saved = repo.save(i);
      if (!Objects.equals(previous, value)) {
        notifications.statusChanged(saved, previous, value, actor.username());
      }
      return ResponseEntity.ok(saved);
    })
        .orElse(ResponseEntity.notFound().build());
  }

  @DeleteMapping("/issues/{id}")
  @Transactional
  public ResponseEntity<?> delete(
      @PathVariable Long id,
      @RequestHeader(value = "X-Auth-Token", required = false) String token) {
    if (!auth.isAdmin(token)) {
      return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Admin access required"));
    }
    if (!repo.existsById(id)) return ResponseEntity.notFound().build();
    notifications.deleteForIssue(id);
    votes.deleteByIssueId(id);
    repo.deleteById(id);
    return ResponseEntity.noContent().build();
  }

  @GetMapping("/stats")
  public Map<String, Object> stats() {
    var l = repo.findAll();
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("total", l.size());
    m.put("open", l.stream().filter(i -> "OPEN".equals(i.getStatus())).count());
    m.put("inProgress", l.stream().filter(i -> "IN_PROGRESS".equals(i.getStatus())).count());
    m.put("resolved", l.stream().filter(i -> "RESOLVED".equals(i.getStatus())).count());
    m.put("critical", l.stream().filter(i -> !"RESOLVED".equals(i.getStatus()) && "CRITICAL".equals(i.getPriority())).count());
    m.put("byCategory", l.stream().collect(Collectors.groupingBy(
        i -> i.getCategory() != null ? i.getCategory() : "GENERAL", TreeMap::new, Collectors.counting())));
    return m;
  }

  @ExceptionHandler(MethodArgumentNotValidException.class)
  public ResponseEntity<Map<String, String>> handleValidation(MethodArgumentNotValidException ex) {
    String msg = ex.getBindingResult().getFieldErrors().stream()
        .map(e -> e.getDefaultMessage() != null ? e.getDefaultMessage() : e.getField() + " is invalid")
        .collect(Collectors.joining(", "));
    return ResponseEntity.badRequest().body(Map.of("error", msg.isEmpty() ? "Invalid request" : msg));
  }
}
