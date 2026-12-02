package com.erp.game.service;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Service;

import java.io.File;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.sql.PreparedStatement;
import java.sql.Statement;
import java.util.*;

@Service
@Slf4j
public class GameAvatarService {

    @Value("${avatar.datasource.url:jdbc:mysql://127.0.0.1:3306/avatar_2x?useSSL=false&serverTimezone=UTC&characterEncoding=UTF-8}")
    private String avatarDbUrl;

    @Value("${avatar.datasource.username:root}")
    private String avatarDbUser;

    @Value("${avatar.datasource.password:}")
    private String avatarDbPass;

    @Value("${avatar.game.host:127.0.0.1}")
    private String gameHost;

    @Value("${avatar.game.port:19128}")
    private int gamePort;

    @Value("${avatar.game.server-dir:Avatar-Sv-full-20261202T133720Z-1-001/Avatar-Sv-full/Avatar-Sv-master-master}")
    private String serverDirConfig;

    @Value("${avatar.game.java-bin:C:\\Program Files\\Java\\jdk-19\\bin\\java.exe}")
    private String javaBinPath;

    @Value("${avatar.game.emulator-dir:NSO_SETUP_SERVER_FREE/NSO_SETUP_SERVER_FREE}")
    private String emulatorDirConfig;

    @Value("${avatar.game.client-jar:Avatar258.jar}")
    private String clientJarName;

    private volatile HikariDataSource avatarDataSource;
    private volatile JdbcTemplate avatarJdbcTemplate;

    private JdbcTemplate getJdbc() {
        if (avatarJdbcTemplate == null) {
            synchronized (this) {
                if (avatarJdbcTemplate == null) {
                    HikariConfig config = new HikariConfig();
                    config.setDriverClassName("com.mysql.cj.jdbc.Driver");
                    config.setJdbcUrl(avatarDbUrl);
                    config.setUsername(avatarDbUser);
                    config.setPassword(avatarDbPass);
                    config.setPoolName("AvatarGameHikariPool");
                    config.setMaximumPoolSize(5);
                    config.setMinimumIdle(1);
                    config.setConnectionTimeout(5000);
                    config.setIdleTimeout(300000);
                    avatarDataSource = new HikariDataSource(config);
                    avatarJdbcTemplate = new JdbcTemplate(avatarDataSource);
                    log.info("[AVATAR-GAME] Khởi tạo HikariPool thành công tới {}", avatarDbUrl);
                }
            }
        }
        return avatarJdbcTemplate;
    }

    @PreDestroy
    public void shutdownPool() {
        if (avatarDataSource != null && !avatarDataSource.isClosed()) {
            avatarDataSource.close();
        }
    }

    public boolean isGameServerOnline() {
        try (Socket socket = new Socket()) {
            socket.connect(new InetSocketAddress(gameHost, gamePort), 600);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    public Map<String, Object> getOverviewStatus() {
        Map<String, Object> res = new LinkedHashMap<>();
        boolean online = isGameServerOnline();
        res.put("serverOnline", online);
        res.put("serverHost", gameHost);
        res.put("serverPort", gamePort);

        try {
            JdbcTemplate jdbc = getJdbc();
            Long totalUsers = jdbc.queryForObject("SELECT COUNT(*) FROM users", Long.class);
            Long totalPlayers = jdbc.queryForObject("SELECT COUNT(*) FROM players", Long.class);
            Long onlinePlayers = jdbc.queryForObject("SELECT COUNT(*) FROM players WHERE is_online = 1", Long.class);
            Long totalClans = jdbc.queryForObject("SELECT COUNT(*) FROM clans", Long.class);
            Long totalItems = jdbc.queryForObject("SELECT COUNT(*) FROM items", Long.class);
            Long totalGiftcodes = jdbc.queryForObject("SELECT COUNT(*) FROM giftcode", Long.class);

            res.put("dbConnected", true);
            res.put("totalUsers", totalUsers != null ? totalUsers : 0L);
            res.put("totalPlayers", totalPlayers != null ? totalPlayers : 0L);
            res.put("onlinePlayers", onlinePlayers != null ? onlinePlayers : 0L);
            res.put("totalClans", totalClans != null ? totalClans : 0L);
            res.put("totalItems", totalItems != null ? totalItems : 0L);
            res.put("totalGiftcodes", totalGiftcodes != null ? totalGiftcodes : 0L);
        } catch (Exception e) {
            log.warn("[AVATAR-GAME] Lỗi truy vấn DB Avatar: {}", e.getMessage());
            res.put("dbConnected", false);
            res.put("dbError", e.getMessage());
            res.put("totalUsers", 0L);
            res.put("totalPlayers", 0L);
            res.put("onlinePlayers", 0L);
            res.put("totalClans", 0L);
            res.put("totalItems", 0L);
            res.put("totalGiftcodes", 0L);
        }
        return res;
    }

    private Path resolveConfiguredPath(String configured) {
        Path p = Paths.get(configured);
        if (p.isAbsolute() && p.toFile().exists()) return p;
        Path inCwd = Paths.get(System.getProperty("user.dir")).resolve(configured);
        if (inCwd.toFile().exists()) return inCwd;
        Path inParent = Paths.get(System.getProperty("user.dir")).getParent().resolve(configured);
        if (inParent.toFile().exists()) return inParent;
        return inCwd;
    }

    public Map<String, Object> startGameServer() {
        if (isGameServerOnline()) {
            return Map.of("started", true, "alreadyRunning", true,
                    "message", "Server Avatar đang chạy sẵn tại cổng " + gamePort + "!");
        }
        Path serverDir = resolveConfiguredPath(serverDirConfig);
        File jarFile = serverDir.resolve("target").resolve("Avatar2D-1.0-SNAPSHOT.jar").toFile();
        if (!jarFile.exists()) {
            throw new IllegalStateException("Không tìm thấy file JAR Avatar tại: " + jarFile.getAbsolutePath());
        }
        try {
            File logFile = serverDir.resolve("logs").resolve("avatar-server-stdout.log").toFile();
            if (logFile.getParentFile() != null) {
                logFile.getParentFile().mkdirs();
            }
            ProcessBuilder pb = new ProcessBuilder(
                    "java", "-cp", "target/Avatar2D-1.0-SNAPSHOT.jar", "avatar.server.Avatar"
            );
            pb.directory(serverDir.toFile());
            pb.redirectErrorStream(true);
            pb.redirectOutput(logFile);
            pb.start();
            return Map.of("started", true, "alreadyRunning", false,
                    "message", "Đã gửi lệnh khởi chạy Server Avatar! Vui lòng đợi ~5 giây rồi bấm Làm mới.");
        } catch (Exception e) {
            throw new IllegalStateException("Không thể khởi chạy Server Avatar: " + e.getMessage(), e);
        }
    }

    public Map<String, Object> launchClientApp() {
        Path emulatorDir = resolveConfiguredPath(emulatorDirConfig);
        File emulatorJar = emulatorDir.resolve("AngelChipEmulator.jar").toFile();
        if (!emulatorJar.exists()) {
            throw new IllegalStateException("Không tìm thấy AngelChipEmulator.jar tại " + emulatorDir);
        }

        Path serverDir = resolveConfiguredPath(serverDirConfig);
        File clientJar = findAvatarClientJar(serverDir);

        try {
            String javaBin = new File(javaBinPath).exists() ? javaBinPath : "java";
            List<String> cmd = new ArrayList<>();
            cmd.add(javaBin);
            cmd.add("--add-opens");
            cmd.add("java.base/java.lang=ALL-UNNAMED");
            cmd.add("--add-opens");
            cmd.add("java.desktop/java.awt=ALL-UNNAMED");
            cmd.add("--add-opens");
            cmd.add("java.desktop/javax.swing=ALL-UNNAMED");
            cmd.add("-jar");
            cmd.add("AngelChipEmulator.jar");
            cmd.add("--resizableDevice");
            cmd.add("540");
            cmd.add("360");

            if (clientJar != null) {
                Path stagedJar = emulatorDir.resolve("Avatar_Local.jar");
                if (!stagedJar.toFile().exists()
                        || stagedJar.toFile().length() != clientJar.length()
                        || stagedJar.toFile().lastModified() < clientJar.lastModified()) {
                    Files.copy(clientJar.toPath(), stagedJar, StandardCopyOption.REPLACE_EXISTING);
                }
                cmd.add("Avatar_Local.jar");
            }

            ProcessBuilder pb = new ProcessBuilder(cmd);
            pb.directory(emulatorDir.toFile());
            pb.redirectErrorStream(true);
            pb.redirectOutput(emulatorDir.resolve("emulator_avatar_runtime.log").toFile());
            pb.start();

            String msg = clientJar != null
                    ? "Đã mở giả lập AngelChipEmulator kèm " + clientJar.getName() + "!"
                    : "Đã mở giả lập AngelChipEmulator! (Chưa có file Avatar258.jar/Avatar_Local.jar trong thư mục server Avatar — hãy chọn file .jar trực tiếp trên giả lập)";
            return Map.of(
                    "launched", true,
                    "hasClientJar", clientJar != null,
                    "message", msg
            );
        } catch (Exception e) {
            throw new IllegalStateException("Không thể mở giả lập Game Avatar: " + e.getMessage(), e);
        }
    }

    private File findAvatarClientJar(Path serverDir) {
        for (String candidate : List.of("Avatar_Local.jar", "Avatar_LAPRO.jar", clientJarName, "Avatar.jar", "avatar.jar")) {
            File f = serverDir.resolve(candidate).toFile();
            if (f.exists() && f.isFile()) return f;
        }
        return null;
    }

    // --- TÀI KHOẢN ---

    public Map<String, Object> listUsers(String keyword, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), 100);
        int offset = safePage * safeSize;
        JdbcTemplate jdbc = getJdbc();

        String kw = keyword != null ? keyword.trim() : "";
        boolean hasKw = !kw.isEmpty();
        String where = hasKw ? " WHERE username LIKE ? " : "";
        Object[] countArgs = hasKw ? new Object[]{"%" + kw + "%"} : new Object[]{};

        Long total = jdbc.queryForObject("SELECT COUNT(*) FROM users" + where, Long.class, countArgs);
        String sql = "SELECT id, username, role, active, vnd, tongnap, login_lock, gmail, phone, timeCreate " +
                "FROM users" + where + " ORDER BY id DESC LIMIT ? OFFSET ?";
        Object[] args = hasKw
                ? new Object[]{"%" + kw + "%", safeSize, offset}
                : new Object[]{safeSize, offset};

        List<Map<String, Object>> content = jdbc.queryForList(sql, args);
        return buildPageResponse(content, total, safePage, safeSize);
    }

    public Map<String, Object> createUser(String username, String password, int vnd, int role) {
        String cleanUser = username != null ? username.trim() : "";
        String cleanPass = password != null ? password.trim() : "";
        if (cleanUser.length() < 3 || cleanUser.length() > 20) {
            throw new IllegalArgumentException("Tên tài khoản phải từ 3 đến 20 ký tự!");
        }
        if (cleanPass.length() < 3 || cleanPass.length() > 32) {
            throw new IllegalArgumentException("Mật khẩu phải từ 3 đến 32 ký tự!");
        }
        JdbcTemplate jdbc = getJdbc();
        Integer exists = jdbc.queryForObject("SELECT COUNT(*) FROM users WHERE username = ?", Integer.class, cleanUser);
        if (exists != null && exists > 0) {
            throw new IllegalArgumentException("Tài khoản '" + cleanUser + "' đã tồn tại!");
        }

        String md5Pass = md5Hex(cleanPass);
        int safeVnd = Math.max(0, vnd);
        KeyHolder keyHolder = new GeneratedKeyHolder();
        jdbc.update(con -> {
            PreparedStatement ps = con.prepareStatement(
                    "INSERT INTO users (username, password, role, active, phone, gmail, vnd, tongnap, login_lock) " +
                            "VALUES (?, ?, ?, 1, '0', ?, ?, ?, 0)",
                    Statement.RETURN_GENERATED_KEYS);
            ps.setString(1, cleanUser);
            ps.setString(2, md5Pass);
            ps.setInt(3, role);
            ps.setString(4, cleanUser + "@avatar.local");
            ps.setInt(5, safeVnd);
            ps.setInt(6, safeVnd);
            return ps;
        }, keyHolder);

        Number key = keyHolder.getKey();
        return Map.of(
                "id", key != null ? key.longValue() : 0L,
                "username", cleanUser,
                "vnd", safeVnd,
                "message", "Đã tạo tài khoản Avatar '" + cleanUser + "' thành công!"
        );
    }

    private String md5Hex(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("MD5");
            byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(32);
            for (byte b : digest) {
                sb.append(String.format("%02x", b & 0xff));
            }
            return sb.toString();
        } catch (Exception e) {
            throw new IllegalStateException("Lỗi mã hóa MD5: " + e.getMessage(), e);
        }
    }

    public Map<String, Object> topupUser(long id, int vndDelta) {
        if (vndDelta == 0) {
            throw new IllegalArgumentException("Số VNĐ thay đổi phải khác 0!");
        }
        JdbcTemplate jdbc = getJdbc();
        int updated = jdbc.update(
                "UPDATE users SET vnd = GREATEST(0, vnd + ?), tongnap = GREATEST(0, tongnap + ?) WHERE id = ?",
                vndDelta, Math.max(0, vndDelta), id);
        if (updated == 0) {
            throw new IllegalArgumentException("Không tìm thấy tài khoản #" + id);
        }
        Map<String, Object> row = jdbc.queryForMap("SELECT id, username, vnd, tongnap FROM users WHERE id = ?", id);
        row.put("message", "Cập nhật VNĐ cho tài khoản #" + id + " thành công!");
        return row;
    }

    public Map<String, Object> toggleUserLock(long id) {
        JdbcTemplate jdbc = getJdbc();
        int updated = jdbc.update("UPDATE users SET login_lock = CASE WHEN COALESCE(login_lock, 0) = 1 THEN 0 ELSE 1 END WHERE id = ?", id);
        if (updated == 0) {
            throw new IllegalArgumentException("Không tìm thấy tài khoản #" + id);
        }
        Map<String, Object> row = jdbc.queryForMap("SELECT id, username, login_lock FROM users WHERE id = ?", id);
        boolean isLocked = ((Number) row.get("login_lock")).intValue() == 1;
        row.put("message", isLocked ? "Đã khóa tài khoản #" + id : "Đã mở khóa tài khoản #" + id);
        return row;
    }

    public Map<String, Object> toggleUserActive(long id) {
        JdbcTemplate jdbc = getJdbc();
        int updated = jdbc.update("UPDATE users SET active = CASE WHEN active = 1 THEN 0 ELSE 1 END WHERE id = ?", id);
        if (updated == 0) {
            throw new IllegalArgumentException("Không tìm thấy tài khoản #" + id);
        }
        Map<String, Object> row = jdbc.queryForMap("SELECT id, username, active FROM users WHERE id = ?", id);
        boolean isActive = ((Number) row.get("active")).intValue() == 1;
        row.put("message", isActive ? "Đã kích hoạt tài khoản #" + id : "Đã hủy kích hoạt tài khoản #" + id);
        return row;
    }

    // --- NHÂN VẬT ---

    public Map<String, Object> listPlayers(String keyword, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), 100);
        int offset = safePage * safeSize;
        JdbcTemplate jdbc = getJdbc();

        String kw = keyword != null ? keyword.trim() : "";
        boolean hasKw = !kw.isEmpty();
        String where = hasKw ? " WHERE u.username LIKE ? OR CAST(p.user_id AS CHAR) = ? " : "";
        Object[] countArgs = hasKw ? new Object[]{"%" + kw + "%", kw} : new Object[]{};

        Long total = jdbc.queryForObject(
                "SELECT COUNT(*) FROM players p LEFT JOIN users u ON p.user_id = u.id" + where,
                Long.class, countArgs);
        String sql = "SELECT p.id, p.user_id, u.username, p.is_online, p.xu, p.luong, p.luong_khoa, p.xeng, " +
                "p.level_main, p.exp_main, p.exp_farm, p.scores, p.gender " +
                "FROM players p LEFT JOIN users u ON p.user_id = u.id" + where +
                " ORDER BY p.id DESC LIMIT ? OFFSET ?";
        Object[] args = hasKw
                ? new Object[]{"%" + kw + "%", kw, safeSize, offset}
                : new Object[]{safeSize, offset};

        List<Map<String, Object>> content = jdbc.queryForList(sql, args);
        return buildPageResponse(content, total, safePage, safeSize);
    }

    public Map<String, Object> buffPlayer(long id, long xuDelta, int luongDelta, int xengDelta, Integer levelSet) {
        JdbcTemplate jdbc = getJdbc();
        if (levelSet != null && levelSet > 0) {
            jdbc.update("UPDATE players SET level_main = ? WHERE id = ?", levelSet, id);
        }
        int updated = jdbc.update(
                "UPDATE players SET " +
                        "xu = GREATEST(0, xu + ?), " +
                        "luong = GREATEST(0, luong + ?), " +
                        "xeng = GREATEST(0, xeng + ?) " +
                        "WHERE id = ?",
                xuDelta, luongDelta, xengDelta, id);
        if (updated == 0) {
            throw new IllegalArgumentException("Không tìm thấy nhân vật #" + id);
        }
        Map<String, Object> row = jdbc.queryForMap(
                "SELECT id, user_id, xu, luong, xeng, level_main FROM players WHERE id = ?", id);
        row.put("message", "Đã buff tài sản cho nhân vật #" + id + "!");
        return row;
    }

    // --- BANG HỘI, GIFTCODE, VẬT PHẨM & LOGS ---

    public Map<String, Object> listClans(String keyword, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), 100);
        int offset = safePage * safeSize;
        JdbcTemplate jdbc = getJdbc();

        String kw = keyword != null ? keyword.trim() : "";
        boolean hasKw = !kw.isEmpty();
        String where = hasKw ? " WHERE name LIKE ? " : "";
        Object[] countArgs = hasKw ? new Object[]{"%" + kw + "%"} : new Object[]{};

        Long total = jdbc.queryForObject("SELECT COUNT(*) FROM clans" + where, Long.class, countArgs);
        String sql = "SELECT id, users_id, name, xu, luong, max_members, description " +
                "FROM clans" + where + " ORDER BY id DESC LIMIT ? OFFSET ?";
        Object[] args = hasKw
                ? new Object[]{"%" + kw + "%", safeSize, offset}
                : new Object[]{safeSize, offset};

        List<Map<String, Object>> content = jdbc.queryForList(sql, args);
        return buildPageResponse(content, total, safePage, safeSize);
    }

    public Map<String, Object> listGiftcodes(String keyword, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), 100);
        int offset = safePage * safeSize;
        JdbcTemplate jdbc = getJdbc();

        String kw = keyword != null ? keyword.trim() : "";
        boolean hasKw = !kw.isEmpty();
        String where = hasKw ? " WHERE code LIKE ? " : "";
        Object[] countArgs = hasKw ? new Object[]{"%" + kw + "%"} : new Object[]{};

        Long total = jdbc.queryForObject("SELECT COUNT(*) FROM giftcode" + where, Long.class, countArgs);
        String sql = "SELECT id, code, message, data, num, start_time, end_time " +
                "FROM giftcode" + where + " ORDER BY id DESC LIMIT ? OFFSET ?";
        Object[] args = hasKw
                ? new Object[]{"%" + kw + "%", safeSize, offset}
                : new Object[]{safeSize, offset};

        List<Map<String, Object>> content = jdbc.queryForList(sql, args);
        return buildPageResponse(content, total, safePage, safeSize);
    }

    public Map<String, Object> createGiftcode(String code, String message, int num, String dataJson) {
        String cleanCode = code != null ? code.trim().toUpperCase() : "";
        if (cleanCode.length() < 3 || cleanCode.length() > 50) {
            throw new IllegalArgumentException("Mã Giftcode phải từ 3 đến 50 ký tự!");
        }
        JdbcTemplate jdbc = getJdbc();
        Integer exists = jdbc.queryForObject("SELECT COUNT(*) FROM giftcode WHERE code = ?", Integer.class, cleanCode);
        if (exists != null && exists > 0) {
            throw new IllegalArgumentException("Giftcode '" + cleanCode + "' đã tồn tại!");
        }
        String msg = (message != null && !message.isBlank()) ? message.trim() : "Quà tặng từ ERP Cloud!";
        String data = (dataJson != null && !dataJson.isBlank()) ? dataJson.trim() : "[]";
        int safeNum = Math.max(1, num);

        KeyHolder keyHolder = new GeneratedKeyHolder();
        jdbc.update(con -> {
            PreparedStatement ps = con.prepareStatement(
                    "INSERT INTO giftcode (code, message, data, num, create_by) VALUES (?, ?, ?, ?, 1)",
                    Statement.RETURN_GENERATED_KEYS);
            ps.setString(1, cleanCode);
            ps.setString(2, msg);
            ps.setString(3, data);
            ps.setInt(4, safeNum);
            return ps;
        }, keyHolder);

        Number key = keyHolder.getKey();
        return Map.of(
                "id", key != null ? key.longValue() : 0L,
                "code", cleanCode,
                "message", "Đã phát hành Giftcode Avatar '" + cleanCode + "' thành công!"
        );
    }

    public Map<String, Object> listItems(String keyword, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), 100);
        int offset = safePage * safeSize;
        JdbcTemplate jdbc = getJdbc();

        String kw = keyword != null ? keyword.trim() : "";
        boolean hasKw = !kw.isEmpty();
        String where = hasKw ? " WHERE name LIKE ? OR CAST(id AS CHAR) = ? " : "";
        Object[] countArgs = hasKw ? new Object[]{"%" + kw + "%", kw} : new Object[]{};
        Object[] queryArgs = hasKw ? new Object[]{"%" + kw + "%", kw, safeSize, offset} : new Object[]{safeSize, offset};

        Long total = jdbc.queryForObject("SELECT COUNT(*) FROM items" + where, Long.class, countArgs);
        String sql = "SELECT id, name, coin, gold, type, icon, level, gender, sell " +
                "FROM items" + where + " ORDER BY id ASC LIMIT ? OFFSET ?";
        List<Map<String, Object>> content = jdbc.queryForList(sql, queryArgs);
        return buildPageResponse(content, total, safePage, safeSize);
    }

    public byte[] getItemIconBytes(int iconId) {
        if (iconId < 0) return null;
        Path base = resolveConfiguredPath(serverDirConfig);
        for (String sub : List.of("res/medium/item", "res/hd/item", "res/medium/big", "res/hd/big")) {
            File f = base.resolve(sub).resolve(iconId + ".png").toFile();
            if (f.exists() && f.isFile()) {
                try {
                    return Files.readAllBytes(f.toPath());
                } catch (Exception ignored) {
                    return null;
                }
            }
        }
        return null;
    }

    public Map<String, Object> readGameLogs(int lines) {
        int safeLines = Math.min(Math.max(10, lines), 500);
        Path logsDir = resolveConfiguredPath(serverDirConfig).resolve("logs");
        File stdoutFile = logsDir.resolve("avatar-server-stdout.log").toFile();
        File log4jFile = logsDir.resolve("log4j-avatar.log").toFile();
        File target = stdoutFile.exists() && stdoutFile.length() > 0 ? stdoutFile : log4jFile;

        if (!target.exists()) {
            return Map.of("fileName", "", "lines", List.of(), "message", "Chưa có file log Avatar.");
        }
        try {
            List<String> all = Files.readAllLines(target.toPath(), StandardCharsets.UTF_8);
            int from = Math.max(0, all.size() - safeLines);
            return Map.of(
                    "fileName", target.getName(),
                    "totalLines", all.size(),
                    "lines", all.subList(from, all.size())
            );
        } catch (Exception e) {
            return Map.of("fileName", target.getName(), "lines", List.of(), "message", "Lỗi đọc log: " + e.getMessage());
        }
    }

    private Map<String, Object> buildPageResponse(List<Map<String, Object>> content, Long total, int page, int size) {
        long totalElements = total != null ? total : 0L;
        int totalPages = (int) Math.ceil((double) totalElements / size);
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("content", content);
        res.put("totalElements", totalElements);
        res.put("totalPages", totalPages);
        res.put("page", page);
        res.put("size", size);
        return res;
    }
}
