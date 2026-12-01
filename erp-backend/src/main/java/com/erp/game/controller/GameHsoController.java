package com.erp.game.controller;

import com.erp.game.service.GameHsoService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/game-hso")
@RequiredArgsConstructor
public class GameHsoController {

    private final GameHsoService gameHsoService;

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, Object>> handleBadRequest(IllegalArgumentException ex) {
        return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
    }

    @GetMapping("/status")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<Map<String, Object>> getStatus() {
        return ResponseEntity.ok(gameHsoService.getOverviewStatus());
    }

    @PostMapping("/launch-client")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<Map<String, Object>> launchClient() {
        return ResponseEntity.ok(gameHsoService.launchClientApp());
    }

    @PostMapping("/start-server")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Map<String, Object>> startServer() {
        return ResponseEntity.ok(gameHsoService.startGameServer());
    }

    @GetMapping("/users")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Map<String, Object>> listUsers(
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "15") int size) {
        return ResponseEntity.ok(gameHsoService.listUsers(keyword, page, size));
    }

    @PostMapping("/users")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Map<String, Object>> createUser(@RequestBody Map<String, Object> body) {
        String username = String.valueOf(body.getOrDefault("username", ""));
        String password = String.valueOf(body.getOrDefault("password", ""));
        int coin = ((Number) body.getOrDefault("coin", 0)).intValue();
        return ResponseEntity.ok(gameHsoService.createUser(username, password, coin));
    }

    @PostMapping("/users/{id}/topup")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Map<String, Object>> topupUser(
            @PathVariable long id,
            @RequestBody Map<String, Object> body) {
        int coinDelta = ((Number) body.getOrDefault("coinDelta", 0)).intValue();
        return ResponseEntity.ok(gameHsoService.topupUser(id, coinDelta));
    }

    @PatchMapping("/users/{id}/toggle-lock")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Map<String, Object>> toggleLock(@PathVariable long id) {
        return ResponseEntity.ok(gameHsoService.toggleUserLock(id));
    }

    @GetMapping("/players")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Map<String, Object>> listPlayers(
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "15") int size) {
        return ResponseEntity.ok(gameHsoService.listPlayers(keyword, page, size));
    }

    @PostMapping("/players/{id}/buff")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Map<String, Object>> buffPlayer(
            @PathVariable long id,
            @RequestBody Map<String, Object> body) {
        long vangDelta = ((Number) body.getOrDefault("vangDelta", 0)).longValue();
        int kimcuongDelta = ((Number) body.getOrDefault("kimcuongDelta", 0)).intValue();
        int tiemnangDelta = ((Number) body.getOrDefault("tiemnangDelta", 0)).intValue();
        int kynangDelta = ((Number) body.getOrDefault("kynangDelta", 0)).intValue();
        Integer levelSet = body.get("levelSet") instanceof Number n ? n.intValue() : null;
        return ResponseEntity.ok(gameHsoService.buffPlayer(id, vangDelta, kimcuongDelta, tiemnangDelta, kynangDelta, levelSet));
    }

    @GetMapping("/clans")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Map<String, Object>> listClans(
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "15") int size) {
        return ResponseEntity.ok(gameHsoService.listClans(keyword, page, size));
    }

    @GetMapping("/giftcodes")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Map<String, Object>> listGiftcodes(
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "15") int size) {
        return ResponseEntity.ok(gameHsoService.listGiftcodes(keyword, page, size));
    }

    @PostMapping("/giftcodes")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Map<String, Object>> createGiftcode(@RequestBody Map<String, Object> body) {
        String giftname = String.valueOf(body.getOrDefault("giftname", ""));
        long vang = ((Number) body.getOrDefault("vang", 0)).longValue();
        int ngoc = ((Number) body.getOrDefault("ngoc", 0)).intValue();
        int limit = ((Number) body.getOrDefault("limit", 100)).intValue();
        String message = body.get("message") != null ? String.valueOf(body.get("message")) : "";
        return ResponseEntity.ok(gameHsoService.createGiftcode(giftname, vang, ngoc, limit, message));
    }

    @GetMapping("/items")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Map<String, Object>> listItems(
            @RequestParam(defaultValue = "item3") String category,
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(gameHsoService.listItems(category, keyword, page, size));
    }

    @GetMapping("/logs")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Map<String, Object>> getLogs(@RequestParam(defaultValue = "120") int lines) {
        return ResponseEntity.ok(gameHsoService.readGameLogs(lines));
    }
}
