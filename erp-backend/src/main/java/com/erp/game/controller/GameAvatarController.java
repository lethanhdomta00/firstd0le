package com.erp.game.controller;

import com.erp.game.service.GameAvatarService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.concurrent.TimeUnit;

@RestController
@RequestMapping("/api/game-avatar")
@RequiredArgsConstructor
public class GameAvatarController {

    private final GameAvatarService gameAvatarService;

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, Object>> handleBadRequest(IllegalArgumentException ex) {
        return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
    }

    @GetMapping("/status")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<Map<String, Object>> getStatus() {
        return ResponseEntity.ok(gameAvatarService.getOverviewStatus());
    }

    @PostMapping("/launch-client")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<Map<String, Object>> launchClient() {
        return ResponseEntity.ok(gameAvatarService.launchClientApp());
    }

    @PostMapping("/start-server")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Map<String, Object>> startServer() {
        return ResponseEntity.ok(gameAvatarService.startGameServer());
    }

    @GetMapping("/users")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Map<String, Object>> listUsers(
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "15") int size) {
        return ResponseEntity.ok(gameAvatarService.listUsers(keyword, page, size));
    }

    @PostMapping("/users")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Map<String, Object>> createUser(@RequestBody Map<String, Object> body) {
        String username = String.valueOf(body.getOrDefault("username", ""));
        String password = String.valueOf(body.getOrDefault("password", ""));
        int vnd = ((Number) body.getOrDefault("vnd", 0)).intValue();
        int role = ((Number) body.getOrDefault("role", -1)).intValue();
        return ResponseEntity.ok(gameAvatarService.createUser(username, password, vnd, role));
    }

    @PostMapping("/users/{id}/topup")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Map<String, Object>> topupUser(
            @PathVariable long id,
            @RequestBody Map<String, Object> body) {
        int vndDelta = ((Number) body.getOrDefault("vndDelta", 0)).intValue();
        return ResponseEntity.ok(gameAvatarService.topupUser(id, vndDelta));
    }

    @PatchMapping("/users/{id}/toggle-lock")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Map<String, Object>> toggleLock(@PathVariable long id) {
        return ResponseEntity.ok(gameAvatarService.toggleUserLock(id));
    }

    @PatchMapping("/users/{id}/toggle-active")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Map<String, Object>> toggleActive(@PathVariable long id) {
        return ResponseEntity.ok(gameAvatarService.toggleUserActive(id));
    }

    @GetMapping("/players")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Map<String, Object>> listPlayers(
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "15") int size) {
        return ResponseEntity.ok(gameAvatarService.listPlayers(keyword, page, size));
    }

    @PostMapping("/players/{id}/buff")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Map<String, Object>> buffPlayer(
            @PathVariable long id,
            @RequestBody Map<String, Object> body) {
        long xuDelta = ((Number) body.getOrDefault("xuDelta", 0)).longValue();
        int luongDelta = ((Number) body.getOrDefault("luongDelta", 0)).intValue();
        int xengDelta = ((Number) body.getOrDefault("xengDelta", 0)).intValue();
        Integer levelSet = body.get("levelSet") instanceof Number n ? n.intValue() : null;
        return ResponseEntity.ok(gameAvatarService.buffPlayer(id, xuDelta, luongDelta, xengDelta, levelSet));
    }

    @GetMapping("/clans")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Map<String, Object>> listClans(
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "15") int size) {
        return ResponseEntity.ok(gameAvatarService.listClans(keyword, page, size));
    }

    @GetMapping("/giftcodes")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Map<String, Object>> listGiftcodes(
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "15") int size) {
        return ResponseEntity.ok(gameAvatarService.listGiftcodes(keyword, page, size));
    }

    @PostMapping("/giftcodes")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Map<String, Object>> createGiftcode(@RequestBody Map<String, Object> body) {
        String code = String.valueOf(body.getOrDefault("code", ""));
        String message = body.get("message") != null ? String.valueOf(body.get("message")) : "";
        int num = ((Number) body.getOrDefault("num", 100)).intValue();
        String data = body.get("data") != null ? String.valueOf(body.get("data")) : "[]";
        return ResponseEntity.ok(gameAvatarService.createGiftcode(code, message, num, data));
    }

    @GetMapping("/items")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Map<String, Object>> listItems(
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(gameAvatarService.listItems(keyword, page, size));
    }

    @GetMapping("/icons/{iconId}")
    public ResponseEntity<byte[]> getItemIcon(@PathVariable int iconId) {
        byte[] bytes = gameAvatarService.getItemIconBytes(iconId);
        if (bytes == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(1, TimeUnit.DAYS))
                .contentType(MediaType.IMAGE_PNG)
                .body(bytes);
    }

    @GetMapping("/logs")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Map<String, Object>> getLogs(@RequestParam(defaultValue = "120") int lines) {
        return ResponseEntity.ok(gameAvatarService.readGameLogs(lines));
    }
}
