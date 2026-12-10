package com.campuspulse;
import org.springframework.web.bind.annotation.*;
@RestController
public class HomeController {
  @GetMapping("/")
  public String home() { return "Campus Pulse API is running. Open the web app at http://localhost:5173"; }
}
