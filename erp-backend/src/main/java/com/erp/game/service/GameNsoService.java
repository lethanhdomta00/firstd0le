package com.erp.game.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Service;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStreamReader;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.CharsetDecoder;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.sql.PreparedStatement;
import java.sql.Statement;
import java.util.*;

@Service
@Slf4j
public class GameNsoService {

    @Value("${nso.datasource.url:jdbc:mysql://127.0.0.1:3306/nsoz?useSSL=false&serverTimezone=UTC&characterEncoding=UTF-8}")
    private String nsoDbUrl;

    @Value("${nso.datasource.username:root}")
    private String nsoDbUser;

    @Value("${nso.datasource.password:}")
    private String nsoDbPass;

    @Value("${nso.game.host:127.0.0.1}")
    private String gameHost;

    @Value("${nso.game.port:14444}")
    private int gamePort;

    @Value("${nso.game.java-bin:C:\\Program Files\\Java\\jdk-19\\bin\\java.exe}")
    private String javaBinPath;

    @Value("${nso.game.server-dir:NSO_SETUP_SERVER_FREE/nso_server}")
    private String serverDirConfig;

    @Value("${nso.game.client-dir:NSO_SETUP_SERVER_FREE/NSO_SETUP_SERVER_FREE}")
    private String clientDirConfig;

    private volatile HikariDataSource nsoDataSource;
    private volatile JdbcTemplate nsoJdbcTemplate;
    private final ObjectMapper objectMapper = new ObjectMapper();

    private JdbcTemplate getJdbc() {
        if (nsoJdbcTemplate == null) {
            synchronized (this) {
                if (nsoJdbcTemplate == null) {
                    HikariConfig config = new HikariConfig();
                    config.setDriverClassName("com.mysql.cj.jdbc.Driver");
                    config.setJdbcUrl(nsoDbUrl);
                    config.setUsername(nsoDbUser);
                    config.setPassword(nsoDbPass);
                    config.setPoolName("NsoGameHikariPool");
                    config.setMaximumPoolSize(5);
                    config.setMinimumIdle(1);
                    config.setConnectionTimeout(5000);
                    config.setIdleTimeout(300000);
                    nsoDataSource = new HikariDataSource(config);
                    nsoJdbcTemplate = new JdbcTemplate(nsoDataSource);
                    log.info("[NSO-GAME] Khởi tạo HikariPool thành công tới {}", nsoDbUrl);
                }
            }
        }
        return nsoJdbcTemplate;
    }

    @PreDestroy
    public void shutdownPool() {
        if (nsoDataSource != null && !nsoDataSource.isClosed()) {
            nsoDataSource.close();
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
            Long onlineUsers = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM users u WHERE u.online = 1 OR EXISTS (" +
                            "SELECT 1 FROM players p WHERE p.user_id = u.id AND (p.online = 1 OR p.last_login_time > p.last_logout_time))",
                    Long.class);
            Long totalPlayers = jdbc.queryForObject("SELECT COUNT(*) FROM players", Long.class);
            Long totalItems = jdbc.queryForObject("SELECT COUNT(*) FROM item", Long.class);

            res.put("dbConnected", true);
            res.put("totalUsers", totalUsers != null ? totalUsers : 0L);
            res.put("onlineUsers", onlineUsers != null ? onlineUsers : 0L);
            res.put("totalPlayers", totalPlayers != null ? totalPlayers : 0L);
            res.put("totalItems", totalItems != null ? totalItems : 0L);
        } catch (Exception e) {
            log.warn("Không thể truy vấn thống kê DB nsoz: {}", e.getMessage());
            res.put("dbConnected", false);
            res.put("totalUsers", 0L);
            res.put("onlineUsers", 0L);
            res.put("totalPlayers", 0L);
            res.put("totalItems", 0L);
        }
        return res;
    }

    public Map<String, Object> launchClientApp() {
        Path clientDir = resolveConfiguredPath(clientDirConfig);
        File jarFile = clientDir.resolve("AngelChipEmulator.jar").toFile();
        if (!jarFile.exists()) {
            throw new IllegalStateException("Không tìm thấy AngelChipEmulator.jar tại " + clientDir);
        }
        try {
            String javaBin = new File(javaBinPath).exists() ? javaBinPath : "java";
            File localJar = clientDir.resolve("Local.jar").toFile();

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
            if (localJar.exists()) {
                cmd.add("Local.jar");
            }

            ProcessBuilder pb = new ProcessBuilder(cmd);
            pb.directory(clientDir.toFile());
            // Quan trọng: Redirect output ra file log để tránh đầy pipe 64KB trên Windows gây đơ Swing UI
            pb.redirectErrorStream(true);
            File clientLog = clientDir.resolve("client-emulator.log").toFile();
            pb.redirectOutput(clientLog);
            pb.start();

            return Map.of(
                    "launched", true,
                    "message", "Đã mở trình giả lập AngelChipEmulator (tự nạp Local.jar)! Tài khoản mặc định: admin / 112233."
            );
        } catch (Exception e) {
            throw new RuntimeException("Không thể khởi chạy client game: " + e.getMessage(), e);
        }
    }

    public Map<String, Object> readGameLogs(String source, int lines) {
        int safeLines = Math.min(Math.max(lines, 20), 500);
        Path logPath;
        if ("client".equalsIgnoreCase(source)) {
            logPath = resolveConfiguredPath(clientDirConfig).resolve("client-emulator.log");
        } else if ("console".equalsIgnoreCase(source)) {
            logPath = resolveConfiguredPath(serverDirConfig).resolve("logs").resolve("erp-launcher.log");
        } else {
            logPath = resolveConfiguredPath(serverDirConfig).resolve("logs").resolve("nso.log");
        }

        if (!Files.exists(logPath)) {
            return Map.of(
                    "exists", false,
                    "path", logPath.toString(),
                    "lines", List.of("Chưa tìm thấy file log: " + logPath.getFileName())
            );
        }

        try {
            CharsetDecoder decoder = StandardCharsets.UTF_8.newDecoder()
                    .onMalformedInput(CodingErrorAction.REPLACE)
                    .onUnmappableCharacter(CodingErrorAction.REPLACE);
            Deque<String> deque = new ArrayDeque<>(safeLines);
            long totalLines = 0;
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(new FileInputStream(logPath.toFile()), decoder))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    totalLines++;
                    if (deque.size() >= safeLines) {
                        deque.pollFirst();
                    }
                    deque.offerLast(line);
                }
            }
            return Map.of(
                    "exists", true,
                    "path", logPath.getFileName().toString(),
                    "totalLines", totalLines,
                    "lines", new ArrayList<>(deque)
            );
        } catch (Exception e) {
            return Map.of(
                    "exists", true,
                    "path", logPath.getFileName().toString(),
                    "lines", List.of("Không thể đọc file log: " + e.getMessage())
            );
        }
    }

    public Map<String, Object> startGameServer() {
        if (isGameServerOnline()) {
            return Map.of("started", true, "alreadyRunning", true, "message", "Game Server NSO đang chạy sẵn trên cổng " + gamePort + "!");
        }
        Path serverDir = resolveConfiguredPath(serverDirConfig);
        File jarFile = serverDir.resolve("target").resolve("Nso-jar-with-dependencies.jar").toFile();
        if (!jarFile.exists()) {
            throw new IllegalStateException("Không tìm thấy file Server JAR tại " + jarFile.getAbsolutePath());
        }
        try {
            String javaBin = new File(javaBinPath).exists() ? javaBinPath : "java";
            ProcessBuilder pb = new ProcessBuilder(
                    javaBin, "-server", "-Dfile.encoding=UTF-8", "-Xms1G", "-Xmx2G",
                    "-jar", "target" + File.separator + "Nso-jar-with-dependencies.jar"
            );
            pb.directory(serverDir.toFile());
            pb.redirectErrorStream(true);
            File logFile = serverDir.resolve("logs").resolve("erp-launcher.log").toFile();
            if (logFile.getParentFile() != null) {
                logFile.getParentFile().mkdirs();
            }
            pb.redirectOutput(logFile);
            pb.start();
            return Map.of("started", true, "alreadyRunning", false, "message", "Đang khởi động Game Server NSO trên cổng " + gamePort + " (mất khoảng 10-15 giây để nạp Map)!");
        } catch (Exception e) {
            throw new RuntimeException("Không thể khởi động Game Server: " + e.getMessage(), e);
        }
    }

    // =========================================================
    // 1. QUẢN LÝ TÀI KHOẢN GAME (nsoz.users)
    // =========================================================

    public Map<String, Object> listUsers(String keyword, int page, int size) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        int offset = Math.max(page, 0) * safeSize;
        JdbcTemplate jdbc = getJdbc();

        String kw = (keyword != null && !keyword.isBlank()) ? "%" + keyword.trim() + "%" : null;
        String where = kw != null ? " WHERE username LIKE ? " : "";

        Long total = kw != null
                ? jdbc.queryForObject("SELECT COUNT(*) FROM users" + where, Long.class, kw)
                : jdbc.queryForObject("SELECT COUNT(*) FROM users", Long.class);

        String sql = "SELECT u.id, u.username, u.status, u.activated, u.luong, u.coin, u.balance, u.`lock`, u.role, u.created_at, " +
                "CASE WHEN u.online = 1 OR EXISTS (SELECT 1 FROM players p WHERE p.user_id = u.id AND (p.online = 1 OR p.last_login_time > p.last_logout_time)) THEN 1 ELSE 0 END AS online " +
                "FROM users u" + (kw != null ? " WHERE u.username LIKE ? " : "") + " ORDER BY u.id DESC LIMIT ? OFFSET ?";

        List<Map<String, Object>> rows = kw != null
                ? jdbc.queryForList(sql, kw, safeSize, offset)
                : jdbc.queryForList(sql, safeSize, offset);

        return Map.of("content", rows, "totalElements", total != null ? total : 0L);
    }

    public Map<String, Object> createUser(String username, String password, int luong, int coin) {
        if (username == null || username.isBlank() || password == null || password.isBlank()) {
            throw new IllegalArgumentException("Tên đăng nhập và mật khẩu không được để trống!");
        }
        JdbcTemplate jdbc = getJdbc();
        Long exists = jdbc.queryForObject("SELECT COUNT(*) FROM users WHERE username = ?", Long.class, username.trim());
        if (exists != null && exists > 0) {
            throw new IllegalArgumentException("Tài khoản '" + username.trim() + "' đã tồn tại!");
        }

        jdbc.update(
                "INSERT INTO users (username, password, status, activated, kichhoat, kh, luong, coin, balance, online, `lock`, created_at) " +
                        "VALUES (?, ?, 1, 1, 1, 1, ?, ?, 0, 0, 0, NOW())",
                username.trim(), password.trim(), Math.max(luong, 0), Math.max(coin, 0)
        );
        return Map.of("success", true, "message", "Đã tạo tài khoản game '" + username.trim() + "' thành công!");
    }

    public Map<String, Object> topupUser(long userId, int luongDelta, int coinDelta) {
        JdbcTemplate jdbc = getJdbc();
        int updated = jdbc.update(
                "UPDATE users SET luong = GREATEST(0, luong + ?), coin = GREATEST(0, coin + ?) WHERE id = ?",
                luongDelta, coinDelta, userId
        );
        if (updated == 0) {
            throw new IllegalArgumentException("Không tìm thấy tài khoản #" + userId);
        }
        return Map.of("success", true, "message", "Đã cập nhật Lượng/Coin cho tài khoản #" + userId);
    }

    public Map<String, Object> toggleUserLock(long userId) {
        JdbcTemplate jdbc = getJdbc();
        Integer currentLock = jdbc.queryForObject("SELECT `lock` FROM users WHERE id = ?", Integer.class, userId);
        int nextLock = (currentLock != null && currentLock == 1) ? 0 : 1;
        int nextStatus = nextLock == 1 ? 0 : 1;
        jdbc.update("UPDATE users SET `lock` = ?, status = ? WHERE id = ?", nextLock, nextStatus, userId);
        return Map.of("success", true, "locked", nextLock == 1,
                "message", nextLock == 1 ? "Đã khóa tài khoản #" + userId : "Đã mở khóa tài khoản #" + userId);
    }

    // =========================================================
    // 2. QUẢN LÝ NHÂN VẬT & TIỀN TỆ (nsoz.players)
    // =========================================================

    public Map<String, Object> listPlayers(String keyword, int page, int size) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        int offset = Math.max(page, 0) * safeSize;
        JdbcTemplate jdbc = getJdbc();

        String kw = (keyword != null && !keyword.isBlank()) ? "%" + keyword.trim() + "%" : null;
        String where = kw != null ? " WHERE p.name LIKE ? " : "";

        Long total = kw != null
                ? jdbc.queryForObject("SELECT COUNT(*) FROM players p" + where, Long.class, kw)
                : jdbc.queryForObject("SELECT COUNT(*) FROM players p", Long.class);

        String sql = "SELECT p.id, p.user_id, u.username, u.luong, p.name, p.class AS charClass, p.gender, " +
                "p.xu, p.xuInBox, p.yen, p.point, p.spoint, p.potential, p.clan, p.numberCellBag, p.bag, " +
                "CASE WHEN p.online = 1 OR p.last_login_time > p.last_logout_time THEN 1 ELSE 0 END AS online " +
                "FROM players p LEFT JOIN users u ON p.user_id = u.id" + where +
                " ORDER BY p.id DESC LIMIT ? OFFSET ?";

        List<Map<String, Object>> rows = kw != null
                ? jdbc.queryForList(sql, kw, safeSize, offset)
                : jdbc.queryForList(sql, safeSize, offset);

        return Map.of("content", rows, "totalElements", total != null ? total : 0L);
    }

    public Map<String, Object> buffPlayerCurrency(long playerId, long xuDelta, long yenDelta) {
        JdbcTemplate jdbc = getJdbc();
        int updated = jdbc.update(
                "UPDATE players SET xu = GREATEST(0, xu + ?), yen = GREATEST(0, yen + ?) WHERE id = ?",
                xuDelta, yenDelta, playerId
        );
        if (updated == 0) {
            throw new IllegalArgumentException("Không tìm thấy nhân vật #" + playerId);
        }
        return Map.of("success", true, "message", "Đã buff Xu/Yên cho nhân vật #" + playerId);
    }

    /**
     * Tiện ích GM: Buff toàn diện chỉ số cho 1 nhân vật cụ thể (Tiềm năng, Kỹ năng, Phái, Uy danh, EXP, Xu/Yên/Lượng)
     */
    @SuppressWarnings("unchecked")
    public Map<String, Object> buffPlayerStats(long playerId,
                                               long xuDelta,
                                               long yenDelta,
                                               int luongDelta,
                                               int pointDelta,
                                               int spointDelta,
                                               Integer charClass,
                                               String potentialOverride,
                                               long uydanhDelta,
                                               long expDelta) {
        JdbcTemplate jdbc = getJdbc();
        List<Map<String, Object>> rows = jdbc.queryForList(
                "SELECT id, user_id, name, class AS charClass, point, spoint, potential, data, online, last_login_time, last_logout_time FROM players WHERE id = ?",
                playerId
        );
        if (rows.isEmpty()) {
            throw new IllegalArgumentException("Không tìm thấy nhân vật #" + playerId);
        }
        Map<String, Object> player = rows.get(0);
        Long userId = player.get("user_id") != null ? ((Number) player.get("user_id")).longValue() : null;
        long lastLogin = player.get("last_login_time") != null ? ((Number) player.get("last_login_time")).longValue() : 0L;
        long lastLogout = player.get("last_logout_time") != null ? ((Number) player.get("last_logout_time")).longValue() : 0L;
        int onlineFlag = player.get("online") != null ? ((Number) player.get("online")).intValue() : 0;
        boolean isOnline = (onlineFlag == 1 || lastLogin > lastLogout) && isGameServerOnline();

        // Nếu nhân vật đang Online trên Server Game: Đẩy lệnh vào erp_gm_commands để Server cộng thẳng vào RAM Realtime!
        if (isOnline && (charClass == null) && (potentialOverride == null || potentialOverride.isBlank())) {
            try {
                jdbc.execute(
                        "CREATE TABLE IF NOT EXISTS `erp_gm_commands` (" +
                                "`id` BIGINT AUTO_INCREMENT PRIMARY KEY," +
                                "`player_id` INT NOT NULL," +
                                "`xu_delta` BIGINT NOT NULL DEFAULT 0," +
                                "`yen_delta` BIGINT NOT NULL DEFAULT 0," +
                                "`luong_delta` INT NOT NULL DEFAULT 0," +
                                "`point_delta` INT NOT NULL DEFAULT 0," +
                                "`spoint_delta` INT NOT NULL DEFAULT 0," +
                                "`uydanh_delta` INT NOT NULL DEFAULT 0," +
                                "`exp_delta` BIGINT NOT NULL DEFAULT 0," +
                                "`message` VARCHAR(255) NULL," +
                                "`status` VARCHAR(20) NOT NULL DEFAULT 'PENDING'," +
                                "`created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP" +
                                ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
                );
                String msg = String.format("🎁 [ERP GM] Bạn vừa được buff: +%d Xu, +%d Yên, +%d Lượng!", xuDelta, yenDelta, luongDelta);
                jdbc.update(
                        "INSERT INTO erp_gm_commands (player_id, xu_delta, yen_delta, luong_delta, point_delta, spoint_delta, uydanh_delta, exp_delta, message, status) " +
                                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')",
                        playerId, xuDelta, yenDelta, luongDelta, pointDelta, spointDelta, (int) uydanhDelta, expDelta, msg
                );
                return Map.of(
                        "success", true,
                        "realtime", true,
                        "message", "Đã gửi lệnh Buff Realtime tới '" + player.get("name") + "'! Nhân vật sẽ nhận ngay trong 2 giây."
                );
            } catch (Exception ex) {
                log.warn("Không thể đẩy lệnh Buff Realtime, chuyển sang cập nhật DB trực tiếp: {}", ex.getMessage());
            }
        }

        String nextDataJson = String.valueOf(player.get("data"));
        try {
            Map<String, Object> dataMap = objectMapper.readValue(nextDataJson, Map.class);
            if (uydanhDelta != 0) {
                long curUyDanh = ((Number) dataMap.getOrDefault("pointUyDanh", 0)).longValue();
                dataMap.put("pointUyDanh", Math.max(0L, curUyDanh + uydanhDelta));
            }
            if (expDelta != 0) {
                long curExp = ((Number) dataMap.getOrDefault("exp", 0)).longValue();
                dataMap.put("exp", Math.max(0L, curExp + expDelta));
            }
            nextDataJson = objectMapper.writeValueAsString(dataMap);
        } catch (Exception e) {
            log.warn("Không thể parse JSON data của nhân vật #{}: {}", playerId, e.getMessage());
        }

        String nextPotential = (potentialOverride != null && !potentialOverride.isBlank())
                ? potentialOverride.trim()
                : String.valueOf(player.get("potential"));
        int nextClass = charClass != null
                ? charClass
                : ((Number) player.getOrDefault("class", 0)).intValue();

        jdbc.update(
                "UPDATE players SET xu = GREATEST(0, xu + ?), yen = GREATEST(0, yen + ?), " +
                        "point = GREATEST(0, point + ?), spoint = GREATEST(0, spoint + ?), " +
                        "class = ?, potential = ?, data = ? WHERE id = ?",
                xuDelta, yenDelta, pointDelta, spointDelta, nextClass, nextPotential, nextDataJson, playerId
        );

        if (luongDelta != 0 && userId != null) {
            jdbc.update("UPDATE users SET luong = GREATEST(0, luong + ?) WHERE id = ?", luongDelta, userId);
        }

        return Map.of(
                "success", true,
                "message", "Đã buff chỉ số thành công cho nhân vật '" + player.get("name") + "'! (Nếu đang online, thoát ra vào lại để nhận hiệu lực)"
        );
    }

    // =========================================================
    // 4. QUẢN LÝ & TẠO BANG HỘI (nsoz.clan & clan_member)
    // =========================================================

    public Map<String, Object> listClans(String keyword, int page, int size) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        int offset = Math.max(page, 0) * safeSize;
        JdbcTemplate jdbc = getJdbc();

        String kw = (keyword != null && !keyword.isBlank()) ? "%" + keyword.trim() + "%" : null;
        String where = kw != null ? " WHERE c.name LIKE ? OR c.main_name LIKE ? " : "";

        Long total = kw != null
                ? jdbc.queryForObject("SELECT COUNT(*) FROM clan c" + where, Long.class, kw, kw)
                : jdbc.queryForObject("SELECT COUNT(*) FROM clan c", Long.class);

        String sql = "SELECT c.id, c.name, c.main_name, c.assist_name, c.level, c.exp, c.coin, c.alert, c.reg_date, " +
                "(SELECT COUNT(*) FROM clan_member cm WHERE cm.clan = c.id) AS memberCount " +
                "FROM clan c" + where + " ORDER BY c.id DESC LIMIT ? OFFSET ?";

        List<Map<String, Object>> rows = kw != null
                ? jdbc.queryForList(sql, kw, kw, safeSize, offset)
                : jdbc.queryForList(sql, safeSize, offset);

        return Map.of("content", rows, "totalElements", total != null ? total : 0L);
    }

    public Map<String, Object> createClan(String clanName, String leaderPlayerName, int level, int coin, String alert) {
        if (clanName == null || clanName.isBlank() || leaderPlayerName == null || leaderPlayerName.isBlank()) {
            throw new IllegalArgumentException("Tên bang hội và tên nhân vật Bang chủ không được để trống!");
        }
        String cleanClanName = clanName.trim();
        String cleanLeader = leaderPlayerName.trim();
        JdbcTemplate jdbc = getJdbc();

        Long dupClan = jdbc.queryForObject("SELECT COUNT(*) FROM clan WHERE LOWER(name) = LOWER(?)", Long.class, cleanClanName);
        if (dupClan != null && dupClan > 0) {
            throw new IllegalArgumentException("Bang hội '" + cleanClanName + "' đã tồn tại!");
        }

        List<Map<String, Object>> players = jdbc.queryForList(
                "SELECT id, name, class AS charClass, clan FROM players WHERE name = ?",
                cleanLeader
        );
        if (players.isEmpty()) {
            throw new IllegalArgumentException("Không tìm thấy nhân vật '" + cleanLeader + "' trong game!");
        }
        Map<String, Object> leader = players.get(0);
        int leaderId = ((Number) leader.get("id")).intValue();
        int leaderClass = ((Number) leader.getOrDefault("charClass", 0)).intValue();
        int currentClan = ((Number) leader.getOrDefault("clan", 0)).intValue();
        if (currentClan > 0) {
            throw new IllegalArgumentException("Nhân vật '" + cleanLeader + "' đang thuộc bang hội #" + currentClan + "!");
        }

        KeyHolder keyHolder = new GeneratedKeyHolder();
        String finalAlert = alert != null ? alert.trim() : "Chào mừng đến với bang hội " + cleanClanName;
        jdbc.update(connection -> {
            PreparedStatement ps = connection.prepareStatement(
                    "INSERT INTO clan (server_id, name, main_name, assist_name, alert, coin, level, exp, box, item_level, open_dun, use_card, reg_date, updated_at) " +
                            "VALUES (1, ?, ?, '', ?, ?, ?, 0, '[]', 0, 1, 1, NOW(), CURDATE())",
                    Statement.RETURN_GENERATED_KEYS
            );
            ps.setString(1, cleanClanName);
            ps.setString(2, cleanLeader);
            ps.setString(3, finalAlert);
            ps.setInt(4, Math.max(coin, 0));
            ps.setInt(5, Math.max(level, 1));
            return ps;
        }, keyHolder);

        int newClanId = keyHolder.getKey() != null ? keyHolder.getKey().intValue() : 0;
        if (newClanId > 0) {
            jdbc.update(
                    "INSERT INTO clan_member (name, class_id, level, clan, point_clan, point_clan_week, type, updated_at) " +
                            "VALUES (?, ?, 1, ?, 0, 0, 4, CURDATE())",
                    cleanLeader, leaderClass, newClanId
            );
            jdbc.update("UPDATE players SET clan = ? WHERE id = ?", newClanId, leaderId);
        }

        return Map.of(
                "success", true,
                "clanId", newClanId,
                "message", "Đã thành lập bang hội '" + cleanClanName + "' (Bang chủ: " + cleanLeader + ") thành công!"
        );
    }

    public Map<String, Object> buffClan(int clanId, int coinDelta, int levelDelta, int expDelta, String alert) {
        JdbcTemplate jdbc = getJdbc();
        int updated = jdbc.update(
                "UPDATE clan SET coin = GREATEST(0, coin + ?), level = GREATEST(1, level + ?), " +
                        "exp = GREATEST(0, exp + ?), alert = COALESCE(?, alert) WHERE id = ?",
                coinDelta, levelDelta, expDelta, (alert != null && !alert.isBlank()) ? alert.trim() : null, clanId
        );
        if (updated == 0) {
            throw new IllegalArgumentException("Không tìm thấy bang hội #" + clanId);
        }
        return Map.of("success", true, "message", "Đã cập nhật chỉ số/ngân quỹ cho bang hội #" + clanId);
    }

    // =========================================================
    // 3. QUẢN LÝ DANH MỤC VẬT PHẨM / ITEM (nsoz.item)
    // =========================================================

    public Map<String, Object> listItems(String keyword, Integer type, int page, int size) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        int offset = Math.max(page, 0) * safeSize;
        JdbcTemplate jdbc = getJdbc();

        StringBuilder where = new StringBuilder(" WHERE 1=1 ");
        List<Object> params = new ArrayList<>();
        if (keyword != null && !keyword.isBlank()) {
            String trimmed = keyword.trim();
            where.append(" AND (CAST(id AS CHAR) = ? OR LOWER(name) LIKE LOWER(?)) ");
            params.add(trimmed);
            params.add("%" + trimmed + "%");
        }
        if (type != null) {
            where.append(" AND type = ? ");
            params.add(type);
        }

        Long total = jdbc.queryForObject("SELECT COUNT(*) FROM item" + where, Long.class, params.toArray());

        List<Object> queryParams = new ArrayList<>(params);
        queryParams.add(safeSize);
        queryParams.add(offset);

        String sql = "SELECT id, name, type, gender, level, description, icon, isUpToUp FROM item" +
                where + " ORDER BY id ASC LIMIT ? OFFSET ?";

        List<Map<String, Object>> rows = jdbc.queryForList(sql, queryParams.toArray());
        return Map.of("content", rows, "totalElements", total != null ? total : 0L);
    }

    public Map<String, Object> updateItem(int itemId, String name, String description, int level) {
        JdbcTemplate jdbc = getJdbc();
        int updated = jdbc.update(
                "UPDATE item SET name = ?, description = ?, level = ? WHERE id = ?",
                name, description, level, itemId
        );
        if (updated == 0) {
            throw new IllegalArgumentException("Không tìm thấy vật phẩm #" + itemId);
        }
        return Map.of(
                "success", true,
                "message", "Đã cập nhật thông tin vật phẩm #" + itemId
        );
    }

    private void ensureErpGmCommandsTable(JdbcTemplate jdbc) {
        jdbc.execute(
                "CREATE TABLE IF NOT EXISTS `erp_gm_commands` (" +
                        "`id` BIGINT AUTO_INCREMENT PRIMARY KEY," +
                        "`cmd_type` VARCHAR(40) NOT NULL DEFAULT 'BUFF_STATS'," +
                        "`player_id` INT NOT NULL DEFAULT 0," +
                        "`xu_delta` BIGINT NOT NULL DEFAULT 0," +
                        "`yen_delta` BIGINT NOT NULL DEFAULT 0," +
                        "`luong_delta` INT NOT NULL DEFAULT 0," +
                        "`point_delta` INT NOT NULL DEFAULT 0," +
                        "`spoint_delta` INT NOT NULL DEFAULT 0," +
                        "`uydanh_delta` INT NOT NULL DEFAULT 0," +
                        "`exp_delta` BIGINT NOT NULL DEFAULT 0," +
                        "`message` VARCHAR(255) NULL," +
                        "`status` VARCHAR(20) NOT NULL DEFAULT 'PENDING'," +
                        "`created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP" +
                        ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
        );
        try {
            jdbc.execute("ALTER TABLE `erp_gm_commands` ADD COLUMN `cmd_type` VARCHAR(40) NOT NULL DEFAULT 'BUFF_STATS'");
        } catch (Exception ignored) {
            // Cột cmd_type đã tồn tại
        }
    }

    public Map<String, Object> skipAllPlayerTasks(long playerId) {
        JdbcTemplate jdbc = getJdbc();
        List<Map<String, Object>> rows = jdbc.queryForList(
                "SELECT id, name, online FROM players WHERE id = ? LIMIT 1", playerId);
        if (rows.isEmpty()) {
            throw new IllegalArgumentException("Không tìm thấy nhân vật #" + playerId);
        }
        String charName = String.valueOf(rows.get(0).get("name"));
        int online = rows.get(0).get("online") != null ? ((Number) rows.get(0).get("online")).intValue() : 0;

        if (online == 1 && isGameServerOnline()) {
            jdbc.update("UPDATE players SET taskId = 42, task = NULL WHERE id = ?", playerId);
            ensureErpGmCommandsTable(jdbc);
            jdbc.update(
                    "INSERT INTO erp_gm_commands (cmd_type, player_id, message, status) VALUES ('SKIP_TASKS', ?, ?, 'PENDING')",
                    playerId, "GM đã hoàn thành toàn bộ nhiệm vụ giúp bạn!"
            );
            return Map.of(
                    "success", true,
                    "message", "Đã gửi lệnh bỏ hết nhiệm vụ cho [" + charName + "] (đang Online)! Có hiệu lực sau 1-2 giây."
            );
        }

        jdbc.update("UPDATE players SET taskId = 42, task = NULL WHERE id = ?", playerId);
        return Map.of(
                "success", true,
                "message", "Đã hoàn thành toàn bộ nhiệm vụ (taskId = 42) cho nhân vật [" + charName + "] trong Database!"
        );
    }

    public Map<String, Object> createSamplePlayer(long userId, String rawName, int charClass, int gender) {
        if (charClass < 1 || charClass > 8) {
            throw new IllegalArgumentException("Phái (hệ) không hợp lệ! Vui lòng chọn từ 1 đến 8.");
        }
        String cleanName = rawName == null ? "" : rawName.trim();
        if (!cleanName.matches("^[a-zA-Z0-9]{4,15}$")) {
            throw new IllegalArgumentException("Tên nhân vật chỉ gồm chữ/số không dấu, dài từ 4 đến 15 ký tự.");
        }
        int cleanGender = (gender == 0) ? 0 : 1;

        JdbcTemplate jdbc = getJdbc();
        List<Map<String, Object>> userRows = jdbc.queryForList("SELECT id, username FROM users WHERE id = ? LIMIT 1", userId);
        if (userRows.isEmpty()) {
            throw new IllegalArgumentException("Không tìm thấy tài khoản #" + userId);
        }
        List<Map<String, Object>> dupRows = jdbc.queryForList("SELECT id FROM players WHERE name = ? LIMIT 1", cleanName);
        if (!dupRows.isEmpty()) {
            throw new IllegalArgumentException("Tên nhân vật '" + cleanName + "' đã tồn tại!");
        }

        int charSys = (charClass <= 2) ? 1 : (charClass <= 4 ? 2 : (charClass <= 6 ? 3 : 4));
        long now = System.currentTimeMillis();

        try {
            List<Map<String, Object>> equipedList = buildSample10xEquiped(charClass, cleanGender, charSys, now);
            equipedList.addAll(buildSampleTrangBi2(charClass, cleanGender, charSys, now));
            List<Map<String, Object>> mountList = buildSampleMount(now);

            List<Map<String, Object>> skillTemplates = jdbc.queryForList(
                    "SELECT id, type, max_point FROM skill_template WHERE class = ? ORDER BY id ASC", charClass);
            List<Map<String, Object>> skills = new ArrayList<>();
            List<Integer> activeIds = new ArrayList<>();
            for (Map<String, Object> st : skillTemplates) {
                int sId = ((Number) st.get("id")).intValue();
                int sType = ((Number) st.get("type")).intValue();
                int maxPt = Math.max(1, ((Number) st.get("max_point")).intValue());
                skills.add(Map.of("id", sId, "point", maxPt));
                if (sType == 1 || sType == 2 || sType == 4) {
                    activeIds.add(sId);
                }
            }
            int mainSkill = activeIds.isEmpty() ? -1 : activeIds.get(activeIds.size() - 1);
            List<Integer> onCSkill = List.of(mainSkill, -1, -1, -1, -1);
            List<Integer> onKSkill = List.of(
                    mainSkill,
                    activeIds.size() > 1 ? activeIds.get(0) : -1,
                    activeIds.size() > 2 ? activeIds.get(1) : -1
            );
            List<Integer> onOSkill = List.of(
                    mainSkill,
                    activeIds.size() > 1 ? activeIds.get(0) : -1,
                    activeIds.size() > 2 ? activeIds.get(1) : -1,
                    activeIds.size() > 3 ? activeIds.get(2) : -1,
                    activeIds.size() > 4 ? activeIds.get(3) : -1
            );

            Map<String, Object> dataMap = new LinkedHashMap<>();
            dataMap.put("sevenbeasts_id", -1);
            dataMap.put("numberUseExpanedBag", 5);
            dataMap.put("pointAo", 0);
            dataMap.put("limitKyNangSo", 0);
            dataMap.put("auto", Map.of("type_pick_item", 0, "range", -1));
            dataMap.put("pointPhu", 0);
            dataMap.put("not_received_exp", false);
            dataMap.put("pointVuKhi", 0);
            dataMap.put("countLoopBoss", 2);
            dataMap.put("pointUyDanh", 50000);
            dataMap.put("type_sevenbeasts", -1);
            dataMap.put("lastTimeOutClan", -1);
            dataMap.put("countGlory", 20);
            dataMap.put("pointNon", 0);
            dataMap.put("countPB", 1);
            dataMap.put("timeCountDown", 0);
            dataMap.put("countUseItemGlory", 6);
            dataMap.put("hieuChien", 0);
            dataMap.put("limitBangHoa", 0);
            dataMap.put("count_arena", 1);
            dataMap.put("pointNgocBoi", 0);
            dataMap.put("exp", 10342006351149L);
            dataMap.put("pointPB", 0);
            dataMap.put("pointTinhTu", 50000);
            dataMap.put("reward", "[false,false,false,false,false]");
            dataMap.put("limitPhongLoi", 0);
            dataMap.put("level", 130);
            dataMap.put("pointGangTay", 0);
            dataMap.put("tayTiemNang", 0);
            dataMap.put("tayKyNang", 0);
            dataMap.put("war", Map.of("rewarded", false, "faction", -1, "dead", 0, "time", -1, "kill", 0, "point", 0));
            dataMap.put("pointNhan", 0);
            dataMap.put("maskId", -1);
            dataMap.put("pointLien", 0);
            dataMap.put("taskOrder", "[]");
            dataMap.put("countEnterFujukaSanctuary", 1);
            dataMap.put("pointGiay", 0);
            dataMap.put("countUseItemDungeo", 1);
            dataMap.put("countFinishDay", 20);
            dataMap.put("levelUpTime", now);
            dataMap.put("expDown", 0);
            dataMap.put("countUseItemBeast", 2);
            dataMap.put("limitTiemNangSo", 0);
            dataMap.put("coinMax", 1500000000L);
            dataMap.put("pointQuan", 0);

            int[] weaponParts = {12, 15, 41, 14, 13, 16, 41, 16};
            int weaponPart = weaponParts[charClass - 1];
            int head = cleanGender == 1 ? 26 : 25;
            int body = cleanGender == 1 ? 10 : 1;
            int leg = cleanGender == 1 ? 9 : 0;

            List<Map<String, Object>> starterBag = buildSampleBag(now);

            jdbc.update(
                    "INSERT INTO players (user_id, server_id, name, gender, clan, `class`, data, point, potential, spoint, " +
                            "skill, equiped, fashion, bijuu, map, saveCoordinate, head, head2, weapon, body, leg, " +
                            "xu, xuInBox, yen, numberCellBag, numberCellBox, bag, box, onCSkill, onOSkill, onKSkill, " +
                            "mount, effect, friends, enemies, taskId, task, rewardPB, spending_point, last_login_time, last_logout_time, online, " +
                            "mask_box, collection_box, activated, tongnap, napdau, fancung, loantin, rewardMOC, quatop, rewardtop, created_at, updated_at) " +
                            "VALUES (?, 1, ?, ?, 0, ?, ?, 5000, '[1500,500,1500,500]', 500, " +
                            "?, ?, '[]', '[]', '[22,1741,264]', 22, ?, -1, ?, ?, ?, " +
                            "100000000, 0, 100000000, 60, 60, ?, '[]', ?, ?, ?, " +
                            "?, '[]', '[]', '[]', 42, NULL, 0, 0, 0, 0, 0, " +
                            "'[]', '[]', 1, 0, 0, 0, 0, 0, 0, 0, NOW(), NOW())",
                    userId, cleanName, cleanGender, charClass,
                    objectMapper.writeValueAsString(dataMap),
                    objectMapper.writeValueAsString(skills),
                    objectMapper.writeValueAsString(equipedList),
                    head, weaponPart, body, leg,
                    objectMapper.writeValueAsString(starterBag),
                    objectMapper.writeValueAsString(onCSkill),
                    objectMapper.writeValueAsString(onOSkill),
                    objectMapper.writeValueAsString(onKSkill),
                    objectMapper.writeValueAsString(mountList)
            );

            String username = String.valueOf(userRows.get(0).get("username"));
            String sysLabel = switch (charSys) {
                case 1 -> "Hỏa";
                case 2 -> "Thủy";
                case 3 -> "Phong";
                default -> "Ám Khí";
            };
            return Map.of(
                    "success", true,
                    "message", "Đã tạo nhân vật mẫu '" + cleanName + "' (Lv130, Hệ " + sysLabel + ", Full 10x +16 Tinh Luyện/Ngọc Max + Trang bị 2) cho tài khoản '" + username + "'!"
            );
        } catch (Exception e) {
            throw new RuntimeException("Không thể tạo nhân vật mẫu: " + e.getMessage(), e);
        }
    }

    private List<Map<String, Object>> buildSample10xEquiped(int charClass, int gender, int charSys, long now) {
        int weaponId = (charClass == 7) ? 1263 : (charClass == 8 ? 1273 : (1093 + charClass));
        int[] armorIds = (gender == 1)
                ? new int[]{1100, 1102, 1104, 1106, 1108}
                : new int[]{1101, 1103, 1105, 1107, 1109};
        int[] jewelryIds = {1110, 1111, 1112, 1113};

        List<Map<String, Object>> list = new ArrayList<>();
        list.add(build10xEquipItem(weaponId, charClass, charSys, now));
        for (int armorId : armorIds) {
            list.add(build10xEquipItem(armorId, charClass, charSys, now));
        }
        for (int jId : jewelryIds) {
            list.add(build10xEquipItem(jId, charClass, charSys, now));
        }
        return list;
    }

    private List<Map<String, Object>> buildSampleBag(long now) {
        int[][] starterItems = {
                {37, 1, 1},      // Vô hạn khả di lệnh (khóa)
                {1253, 5, 0},    // 5x Hộp Đồ 10X Vĩnh Viễn
                {383, 10, 1},    // 10x Bát bảo
                {275, 1000, 0},  // Minh Mẫn Đan
                {276, 1000, 0},  // Long Lực Đan
                {277, 1000, 0},  // Kháng Thể Đan
                {278, 1000, 0}   // Sinh Mệnh Đan
        };
        List<Map<String, Object>> bag = new ArrayList<>();
        for (int i = 0; i < starterItems.length; i++) {
            Map<String, Object> entry = new LinkedHashMap<>();
            entry.put("id", starterItems[i][0]);
            entry.put("quantity", starterItems[i][1]);
            entry.put("isLock", starterItems[i][2] == 1);
            entry.put("expire", -1);
            entry.put("yen", 0);
            entry.put("index", i);
            entry.put("new", true);
            entry.put("created_at", now);
            entry.put("updated_at", now);
            bag.add(entry);
        }
        return bag;
    }

    private Map<String, Object> build10xEquipItem(int itemId, int charClass, int charSys, long now) {
        List<List<Integer>> opts = new ArrayList<>();
        if (itemId >= 1094 && itemId <= 1099) {
            int atkOpt = (charClass == 2 || charClass == 4 || charClass == 6) ? 9 : 8;
            int eleOpt = 21 + (charClass - 1);
            int sysBonusOpt = (charSys == 1) ? 55 : (charSys == 2 ? 56 : 54);
            opts.add(List.of(0, 700));
            opts.add(List.of(1, 700));
            opts.add(List.of(atkOpt, 170 + 160));
            opts.add(List.of(10, (charClass == 3 ? 60 : 80) + 80));
            opts.add(List.of(eleOpt, 2000 + 2400));
            opts.add(List.of(19, 170 + 160));
            opts.add(List.of(27, 18));
            opts.add(List.of(37, 110));
            opts.add(List.of(38, 1100));
            opts.add(List.of(39, 160));
            opts.add(List.of(sysBonusOpt, 60));
        } else if (itemId >= 1100 && itemId <= 1109) {
            int resOpt = (charSys == 1) ? 2 : (charSys == 2 ? 3 : 4);
            int sysOpt = (charSys == 1) ? 11 : (charSys == 2 ? 12 : 13);
            int eleDefOpt = (charSys == 1) ? 35 : (charSys == 2 ? 33 : 34);
            int eleAtkOpt = (charSys == 1) ? 50 : (charSys == 2 ? 48 : 49);
            opts.add(List.of(47, 60));
            opts.add(List.of(resOpt, 80 + 80));
            opts.add(List.of(6, 170 + 240));
            opts.add(List.of(7, 170 + 240));
            opts.add(List.of(sysOpt, 80 + 80));
            opts.add(List.of(15, 80 + 80));
            opts.add(List.of(27, 18));
            opts.add(List.of(28, 11));
            opts.add(List.of(29, 750));
            opts.add(List.of(eleDefOpt, 200));
            opts.add(List.of(eleAtkOpt, 700));
        } else {
            int sysOpt = (charSys == 1) ? 12 : (charSys == 2 ? 13 : 11);
            int eleDefOpt = (charSys == 1) ? 33 : (charSys == 2 ? 34 : 35);
            int eleAtkOpt = (charSys == 1) ? 51 : (charSys == 2 ? 52 : 53);
            opts.add(List.of(47, 40));
            opts.add(List.of(5, 80));
            opts.add(List.of(6, 170 + 240));
            opts.add(List.of(7, 170 + 240));
            opts.add(List.of(sysOpt, 80 + 80));
            opts.add(List.of(14, 80 + 80));
            opts.add(List.of(30, 18));
            opts.add(List.of(31, 11));
            opts.add(List.of(32, 750));
            opts.add(List.of(eleDefOpt, 200));
            opts.add(List.of(eleAtkOpt, 1000));
        }
        // Tinh luyen max (Lv9) + Khai hoa max (Lv9)
        int tlOpt = (charSys >= 1 && charSys <= 3) ? (87 + charSys) : 90;
        opts.add(List.of(85, 9));
        opts.add(List.of(tlOpt, 1100));
        opts.add(List.of(156, 9));
        opts.add(List.of(157, 9));
        opts.add(List.of(73, 2200));
        opts.add(List.of(67, 35));
        opts.add(List.of(69, 40));
        opts.add(List.of(116, 115));

        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", itemId);
        item.put("sys", charSys);
        item.put("upgrade", 16);
        item.put("isLock", true);
        item.put("expire", -1);
        item.put("yen", 1800);
        item.put("new", true);
        item.put("created_at", now);
        item.put("updated_at", now);
        item.put("options", opts);
        item.put("gems", buildMaxGems(now));
        return item;
    }

    private List<Map<String, Object>> buildMaxGems(long now) {
        int[] gemIds = {652, 653, 654, 655};
        List<List<List<Integer>>> gemOpts = List.of(
                List.of(List.of(106, 0), List.of(102, 500), List.of(115, 250), List.of(107, 0), List.of(126, 25), List.of(105, 500), List.of(108, 0), List.of(114, 25), List.of(118, 250), List.of(104, 0), List.of(123, 800000)),
                List.of(List.of(106, 0), List.of(73, 2350), List.of(114, 25), List.of(107, 0), List.of(124, 30), List.of(114, 25), List.of(108, 0), List.of(115, 250), List.of(119, 250), List.of(104, 0), List.of(123, 800000)),
                List.of(List.of(106, 0), List.of(103, 450), List.of(125, 100), List.of(107, 0), List.of(121, 25), List.of(120, 250), List.of(108, 0), List.of(116, 30), List.of(126, 25), List.of(104, 0), List.of(123, 800000)),
                List.of(List.of(106, 0), List.of(105, 500), List.of(116, 30), List.of(107, 0), List.of(125, 100), List.of(117, 100), List.of(108, 0), List.of(117, 100), List.of(124, 30), List.of(104, 0), List.of(123, 800000))
        );
        List<Map<String, Object>> gems = new ArrayList<>();
        for (int i = 0; i < gemIds.length; i++) {
            Map<String, Object> g = new LinkedHashMap<>();
            g.put("id", gemIds[i]);
            g.put("sys", 0);
            g.put("upgrade", 10);
            g.put("isLock", true);
            g.put("expire", -1);
            g.put("yen", 0);
            g.put("new", true);
            g.put("created_at", now);
            g.put("updated_at", now);
            g.put("options", gemOpts.get(i));
            gems.add(g);
        }
        return gems;
    }

    private List<Map<String, Object>> buildSampleTrangBi2(int charClass, int gender, int charSys, long now) {
        List<Map<String, Object>> list = new ArrayList<>();
        // type 10: Pet Ung Long (851)
        list.add(buildSimpleEquip(851, 0, 0, List.of(List.of(6, 5000), List.of(7, 5000), List.of(73, 1500), List.of(94, 15)), now));
        // type 11: Mat na theo gioi tinh (1133 Nam / 1132 Nu)
        int maskId = (gender == 1) ? 1133 : 1132;
        list.add(buildSimpleEquip(maskId, 0, 16, List.of(List.of(6, 5000), List.of(7, 5000), List.of(73, 1000), List.of(114, 15)), now));
        // type 12: Yoroi theo he (420 Hoa, 421 Thuy, 422 Phong, 1278 Am Khi)
        int yoroiId = (charSys == 4) ? 1278 : (419 + charSys);
        list.add(buildSimpleEquip(yoroiId, charSys, 0, List.of(List.of(85, 0), List.of(82, 350), List.of(83, 350), List.of(84, 100), List.of(81, 5), List.of(80, 25), List.of(79, 5)), now));
        // type 13: Nhan thuat gia toc cap 5 (427)
        list.add(buildSimpleEquip(427, 0, 0, List.of(List.of(6, 3000), List.of(7, 3000), List.of(73, 800)), now));
        // type 14: Linh An Lv90 theo he (1226 Hoa, 1230 Thuy, 1234 Phong, 1279 Am Khi)
        int linhAnId = switch (charSys) {
            case 1 -> 1226;
            case 2 -> 1230;
            case 3 -> 1234;
            default -> 1279;
        };
        list.add(buildSimpleEquip(linhAnId, charSys, 16, List.of(List.of(6, 6000), List.of(7, 6000), List.of(73, 1800), List.of(67, 25), List.of(69, 25)), now));
        // type 15: Bi kip theo phai (397..402, 1274 Katar, 1275 Fukiya)
        int biKipId = (charClass == 7) ? 1274 : (charClass == 8 ? 1275 : (396 + charClass));
        list.add(buildSimpleEquip(biKipId, charSys, 16, List.of(List.of(6, 4000), List.of(7, 4000), List.of(73, 1200), List.of(58, 15)), now));
        return list;
    }

    private List<Map<String, Object>> buildSampleBag(long now) {
        int[][] starterItems = {
                {37, 1, 1},      // Vô hạn khả di lệnh (khóa)
                {1253, 5, 0},    // 5x Hộp Đồ 10X Vĩnh Viễn
                {383, 10, 1},    // 10x Bát bảo
                {275, 1000, 0},  // Minh Mẫn Đan
                {276, 1000, 0},  // Long Lực Đan
                {277, 1000, 0},  // Kháng Thể Đan
                {278, 1000, 0}   // Sinh Mệnh Đan
        };
        List<Map<String, Object>> bag = new ArrayList<>();
        for (int i = 0; i < starterItems.length; i++) {
            Map<String, Object> entry = new LinkedHashMap<>();
            entry.put("id", starterItems[i][0]);
            entry.put("quantity", starterItems[i][1]);
            entry.put("isLock", starterItems[i][2] == 1);
            entry.put("expire", -1);
            entry.put("yen", 0);
            entry.put("index", i);
            entry.put("new", true);
            entry.put("created_at", now);
            entry.put("updated_at", now);
            bag.add(entry);
        }
        return bag;
    }

    private Map<String, Object> buildSimpleEquip(int id, int sys, int upgrade, List<List<Integer>> opts, long now) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", id);
        item.put("sys", sys);
        item.put("upgrade", upgrade);
        item.put("isLock", true);
        item.put("expire", -1);
        item.put("yen", 1000);
        item.put("new", true);
        item.put("created_at", now);
        item.put("updated_at", now);
        item.put("options", opts);
        return item;
    }

    private List<Map<String, Object>> buildSampleMount(long now) {
        List<Map<String, Object>> list = new ArrayList<>();
        Map<String, Object> mount = new LinkedHashMap<>();
        mount.put("id", 443); // Xich Nhan Ngan Lang (Lv99)
        mount.put("sys", 4);
        mount.put("level", 99);
        mount.put("isLock", true);
        mount.put("expire", -1);
        mount.put("yen", 5);
        mount.put("new", true);
        mount.put("created_at", now);
        mount.put("updated_at", now);
        mount.put("options", List.of(
                List.of(65, 0), List.of(66, 1000), List.of(68, 190), List.of(10, 190),
                List.of(67, 95), List.of(69, 190), List.of(73, 1900), List.of(58, 20),
                List.of(94, 20), List.of(134, 100), List.of(135, 100)
        ));
        list.add(mount);
        for (int gearId : new int[]{439, 440, 441, 442}) {
            Map<String, Object> gear = new LinkedHashMap<>();
            gear.put("id", gearId);
            gear.put("sys", 0);
            gear.put("level", 1);
            gear.put("isLock", true);
            gear.put("expire", -1);
            gear.put("yen", 5);
            gear.put("new", true);
            gear.put("created_at", now);
            gear.put("updated_at", now);
            gear.put("options", List.of(List.of(6, 1500), List.of(7, 1500), List.of(73, 500)));
            list.add(gear);
        }
        return list;
    }

    private List<Map<String, Object>> buildSampleBag(long now) {
        int[][] starterItems = {
                {37, 1, 1},      // Vô hạn khả di lệnh (khóa)
                {1253, 5, 0},    // 5x Hộp Đồ 10X Vĩnh Viễn
                {383, 10, 1},    // 10x Bát bảo
                {275, 1000, 0},  // Minh Mẫn Đan
                {276, 1000, 0},  // Long Lực Đan
                {277, 1000, 0},  // Kháng Thể Đan
                {278, 1000, 0}   // Sinh Mệnh Đan
        };
        List<Map<String, Object>> bag = new ArrayList<>();
        for (int i = 0; i < starterItems.length; i++) {
            Map<String, Object> entry = new LinkedHashMap<>();
            entry.put("id", starterItems[i][0]);
            entry.put("quantity", starterItems[i][1]);
            entry.put("isLock", starterItems[i][2] == 1);
            entry.put("expire", -1);
            entry.put("yen", 0);
            entry.put("index", i);
            entry.put("new", true);
            entry.put("created_at", now);
            entry.put("updated_at", now);
            bag.add(entry);
        }
        return bag;
    }

    public Map<String, Object> sendServerCommand(String cmdType, String message) {
        if (!isGameServerOnline()) {
            throw new IllegalStateException("Game Server NSO đang tắt, không thể gửi lệnh điều khiển!");
        }
        String cleanType = cmdType != null ? cmdType.trim().toUpperCase() : "";
        if (!Set.of("GLOBAL_CHAT", "SAVE_ALL", "RELOAD_DATA", "OPTIMIZE_MEM", "MAINTENANCE").contains(cleanType)) {
            throw new IllegalArgumentException("Lệnh điều khiển không hợp lệ: " + cmdType);
        }
        JdbcTemplate jdbc = getJdbc();
        ensureErpGmCommandsTable(jdbc);
        jdbc.update(
                "INSERT INTO erp_gm_commands (cmd_type, player_id, message, status) VALUES (?, 0, ?, 'PENDING')",
                cleanType, message != null ? message.trim() : ""
        );
        return Map.of(
                "success", true,
                "message", "Đã gửi lệnh [" + cleanType + "] tới Game Server NSO! Sẽ thực thi trong 1-2 giây."
        );
    }

    public byte[] getItemIconBytes(int iconId) {
        Path smallBase = resolveConfiguredPath(serverDirConfig).resolve("Data").resolve("Img").resolve("Small");
        String[] candidates = {
                "2/Small" + iconId + ".png",
                "1/Small" + iconId + ".png",
                "4/Small" + iconId + ".png",
                "2/" + iconId + ".png",
                "1/" + iconId + ".png"
        };
        for (String rel : candidates) {
            Path p = smallBase.resolve(rel);
            if (Files.exists(p) && Files.isRegularFile(p)) {
                try {
                    return Files.readAllBytes(p);
                } catch (Exception ignored) {
                }
            }
        }
        return null;
    }

    public List<Map<String, Object>> getPlayerBagDetailed(long playerId) {
        return getPlayerItemListDetailed(playerId, "bag");
    }

    public List<Map<String, Object>> getPlayerEquipedDetailed(long playerId) {
        return getPlayerItemListDetailed(playerId, "equiped");
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> getPlayerItemListDetailed(long playerId, String column) {
        JdbcTemplate jdbc = getJdbc();
        String sql = "equiped".equals(column)
                ? "SELECT equiped AS items_json FROM players WHERE id = ?"
                : "SELECT bag AS items_json FROM players WHERE id = ?";
        List<Map<String, Object>> rows = jdbc.queryForList(sql, playerId);
        if (rows.isEmpty() || rows.get(0).get("items_json") == null) {
            return List.of();
        }
        String rawBag = String.valueOf(rows.get(0).get("items_json"));
        if (rawBag.isBlank() || "null".equalsIgnoreCase(rawBag.trim())) {
            return List.of();
        }

        try {
            List<Map<String, Object>> bagEntries = objectMapper.readValue(rawBag, List.class);
            if (bagEntries.isEmpty()) {
                return List.of();
            }

            Set<Integer> itemIds = new HashSet<>();
            for (Map<String, Object> entry : bagEntries) {
                Object idObj = entry.get("id");
                if (idObj instanceof Number n) {
                    itemIds.add(n.intValue());
                }
            }

            Map<Integer, Map<String, Object>> itemMetaMap = new HashMap<>();
            if (!itemIds.isEmpty()) {
                String placeholders = String.join(",", Collections.nCopies(itemIds.size(), "?"));
                List<Map<String, Object>> metaRows = jdbc.queryForList(
                        "SELECT id, name, type, icon, description, level FROM item WHERE id IN (" + placeholders + ")",
                        itemIds.toArray()
                );
                for (Map<String, Object> m : metaRows) {
                    itemMetaMap.put(((Number) m.get("id")).intValue(), m);
                }
            }

            List<Map<String, Object>> enriched = new ArrayList<>();
            for (Map<String, Object> entry : bagEntries) {
                Map<String, Object> out = new LinkedHashMap<>(entry);
                Object idObj = entry.get("id");
                if (idObj instanceof Number n) {
                    Map<String, Object> meta = itemMetaMap.get(n.intValue());
                    if (meta != null) {
                        out.put("name", meta.get("name"));
                        out.put("icon", meta.get("icon"));
                        out.put("type", meta.get("type"));
                        out.put("description", meta.get("description"));
                        out.put("level", meta.get("level"));
                    }
                }
                enriched.add(out);
            }
            return enriched;
        } catch (Exception e) {
            log.warn("Không thể parse túi đồ của nhân vật #{}: {}", playerId, e.getMessage());
            return List.of();
        }
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> giveItemToPlayer(long playerId, int itemId, int quantity, boolean isLock) {
        JdbcTemplate jdbc = getJdbc();
        List<Map<String, Object>> rows = jdbc.queryForList("SELECT name, online, last_login_time, last_logout_time, bag FROM players WHERE id = ?", playerId);
        if (rows.isEmpty()) {
            throw new IllegalArgumentException("Không tìm thấy nhân vật #" + playerId);
        }
        List<Map<String, Object>> itemCheck = jdbc.queryForList("SELECT id, name FROM item WHERE id = ?", itemId);
        if (itemCheck.isEmpty()) {
            throw new IllegalArgumentException("Không tìm thấy vật phẩm #" + itemId);
        }

        int qty = Math.max(quantity, 1);
        String playerName = String.valueOf(rows.get(0).get("name"));
        String itemName = String.valueOf(itemCheck.get(0).get("name"));

        try {
            // Sử dụng cơ chế gift_codes + giftcode_unpaid của Server NSO để phát quà Realtime ngay cả khi đang Online!
            String giftCode = "ERP" + Long.toString(System.currentTimeMillis(), 36).toUpperCase();
            if (giftCode.length() > 25) {
                giftCode = giftCode.substring(0, 25);
            }

            Map<String, Object> giftItem = new LinkedHashMap<>();
            giftItem.put("id", itemId);
            giftItem.put("quantity", qty);
            giftItem.put("isLock", isLock);
            giftItem.put("expire", -1);
            giftItem.put("yen", 0);
            giftItem.put("sys", 0);
            giftItem.put("upgrade", 0);
            giftItem.put("options", List.of());
            String itemsJson = objectMapper.writeValueAsString(List.of(giftItem));

            jdbc.update(
                    "INSERT INTO gift_codes (server_id, type, code, coin, gold, yen, items, status, expires_at, created_at, updated_at) " +
                            "VALUES (1, 0, ?, 0, 0, 0, ?, 0, DATE_ADD(NOW(), INTERVAL 1 DAY), NOW(), NOW())",
                    giftCode, itemsJson
            );
            jdbc.update("UPDATE players SET giftcode_unpaid = ? WHERE id = ?", giftCode, playerId);

            return Map.of(
                    "success", true,
                    "giftCode", giftCode,
                    "message", "Đã gửi quà " + qty + "x [" + itemName + "] tới '" + playerName + "' (Mã đồng bộ: " + giftCode + ")! Vào game sẽ nhận được ngay."
            );
        } catch (Exception e) {
            throw new RuntimeException("Không thể gửi quà cho nhân vật: " + e.getMessage(), e);
        }
    }

    public Map<String, Object> removePlayerBagItem(long playerId, int slotIndex, Integer expectedItemId) {
        Map<String, Object> target = new LinkedHashMap<>();
        target.put("slotIndex", slotIndex);
        if (expectedItemId != null) {
            target.put("itemId", expectedItemId);
        }
        return removePlayerBagItems(playerId, List.of(target));
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> removePlayerBagItems(long playerId, List<Map<String, Object>> targets) {
        if (targets == null || targets.isEmpty()) {
            throw new IllegalArgumentException("Chưa chọn vật phẩm nào để xóa.");
        }

        JdbcTemplate jdbc = getJdbc();
        List<Map<String, Object>> rows = jdbc.queryForList("SELECT name, online, bag FROM players WHERE id = ?", playerId);
        if (rows.isEmpty()) {
            throw new IllegalArgumentException("Không tìm thấy nhân vật #" + playerId);
        }

        String playerName = String.valueOf(rows.get(0).get("name"));
        boolean isOnline = rows.get(0).get("online") instanceof Number n && n.intValue() == 1;
        Object bagObj = rows.get(0).get("bag");
        String rawBag = bagObj != null ? String.valueOf(bagObj) : "[]";
        if (rawBag.isBlank() || "null".equalsIgnoreCase(rawBag.trim())) {
            rawBag = "[]";
        }

        Map<Integer, Integer> targetMap = new LinkedHashMap<>();
        for (Map<String, Object> t : targets) {
            if (t.get("slotIndex") instanceof Number s) {
                int expectedId = t.get("itemId") instanceof Number idNum ? idNum.intValue() : 0;
                targetMap.put(s.intValue(), expectedId);
            }
        }
        if (targetMap.isEmpty()) {
            throw new IllegalArgumentException("Danh sách ô vật phẩm cần xóa không hợp lệ.");
        }

        try {
            List<Map<String, Object>> bagEntries = new ArrayList<>(objectMapper.readValue(rawBag, List.class));
            List<Map<String, Object>> remaining = new ArrayList<>(bagEntries.size());
            List<int[]> deletedPairs = new ArrayList<>();

            for (int i = 0; i < bagEntries.size(); i++) {
                Map<String, Object> entry = bagEntries.get(i);
                int entrySlot = entry.get("index") instanceof Number n ? n.intValue() : i;
                int entryItemId = entry.get("id") instanceof Number n ? n.intValue() : 0;
                if (targetMap.containsKey(entrySlot)) {
                    int expectedId = targetMap.get(entrySlot);
                    if (expectedId <= 0 || entryItemId == expectedId) {
                        deletedPairs.add(new int[]{entrySlot, entryItemId});
                        continue;
                    }
                }
                remaining.add(entry);
            }

            if (deletedPairs.isEmpty()) {
                if (!isOnline) {
                    throw new IllegalArgumentException("Không tìm thấy vật phẩm phù hợp trong túi đồ.");
                }
                targetMap.forEach((slotIdx, itemId) -> deletedPairs.add(new int[]{slotIdx, itemId}));
            } else {
                String updatedBag = objectMapper.writeValueAsString(remaining);
                jdbc.update("UPDATE players SET bag = ? WHERE id = ?", updatedBag, playerId);
            }

            int deletedCount = deletedPairs.size();
            if (isOnline) {
                ensureErpGmCommandsTable(jdbc);
                for (int i = 0; i < deletedCount; i++) {
                    int[] pair = deletedPairs.get(i);
                    String msg = (i == deletedCount - 1)
                            ? "Admin đã xóa " + deletedCount + " vật phẩm khỏi hành trang!"
                            : "";
                    jdbc.update(
                            "INSERT INTO erp_gm_commands (cmd_type, player_id, point_delta, spoint_delta, message, status) " +
                                    "VALUES ('REMOVE_BAG_ITEM', ?, ?, ?, ?, 'PENDING')",
                            playerId, pair[0], pair[1], msg
                    );
                }
            }

            return Map.of(
                    "success", true,
                    "deletedCount", deletedCount,
                    "message", isOnline
                            ? "Đã gửi lệnh xóa " + deletedCount + " vật phẩm khỏi túi của '" + playerName + "' (đồng bộ Realtime)!"
                            : "Đã xóa " + deletedCount + " vật phẩm khỏi hành trang '" + playerName + "'!"
            );
        } catch (IllegalArgumentException e) {
            throw e;
        } catch (Exception e) {
            throw new RuntimeException("Không thể xóa vật phẩm trong túi đồ: " + e.getMessage(), e);
        }
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> updatePlayerBagItem(long playerId, int slotIndex, Integer expectedItemId, boolean isLock, long expire) {
        JdbcTemplate jdbc = getJdbc();
        List<Map<String, Object>> rows = jdbc.queryForList("SELECT name, online, bag FROM players WHERE id = ?", playerId);
        if (rows.isEmpty()) {
            throw new IllegalArgumentException("Không tìm thấy nhân vật #" + playerId);
        }

        String playerName = String.valueOf(rows.get(0).get("name"));
        boolean isOnline = rows.get(0).get("online") instanceof Number n && n.intValue() == 1;
        Object bagObj = rows.get(0).get("bag");
        String rawBag = bagObj != null ? String.valueOf(bagObj) : "[]";
        if (rawBag.isBlank() || "null".equalsIgnoreCase(rawBag.trim())) {
            rawBag = "[]";
        }

        long normalizedExpire = expire > 0 ? expire : -1L;
        int targetItemId = expectedItemId != null ? expectedItemId : 0;

        try {
            List<Map<String, Object>> bagEntries = new ArrayList<>(objectMapper.readValue(rawBag, List.class));
            boolean found = false;

            for (int i = 0; i < bagEntries.size(); i++) {
                Map<String, Object> entry = bagEntries.get(i);
                int entrySlot = entry.get("index") instanceof Number n ? n.intValue() : i;
                int entryItemId = entry.get("id") instanceof Number n ? n.intValue() : 0;
                if (entrySlot == slotIndex && (expectedItemId == null || expectedItemId <= 0 || entryItemId == expectedItemId)) {
                    entry.put("isLock", isLock);
                    entry.put("expire", normalizedExpire);
                    entry.put("updated_at", System.currentTimeMillis());
                    targetItemId = entryItemId;
                    found = true;
                    break;
                }
            }

            if (found) {
                String updatedBag = objectMapper.writeValueAsString(bagEntries);
                jdbc.update("UPDATE players SET bag = ? WHERE id = ?", updatedBag, playerId);
            } else if (!isOnline) {
                throw new IllegalArgumentException("Không tìm thấy vật phẩm ở ô #" + slotIndex + " trong túi đồ.");
            }

            if (isOnline && isGameServerOnline()) {
                ensureErpGmCommandsTable(jdbc);
                jdbc.update(
                        "INSERT INTO erp_gm_commands (cmd_type, player_id, luong_delta, point_delta, spoint_delta, exp_delta, message, status) " +
                                "VALUES ('UPDATE_BAG_ITEM', ?, ?, ?, ?, ?, ?, 'PENDING')",
                        playerId, isLock ? 1 : 0, slotIndex, targetItemId, normalizedExpire,
                        "Admin đã cập nhật trạng thái/hạn sử dụng vật phẩm ở ô #" + slotIndex + "!"
                );
            }

            return Map.of(
                    "success", true,
                    "message", isOnline && isGameServerOnline()
                            ? "Đã gửi lệnh cập nhật vật phẩm ô #" + slotIndex + " cho '" + playerName + "' (đồng bộ Realtime)!"
                            : "Đã cập nhật trạng thái & thời hạn vật phẩm ô #" + slotIndex + " trong hành trang '" + playerName + "'!"
            );
        } catch (IllegalArgumentException e) {
            throw e;
        } catch (Exception e) {
            throw new RuntimeException("Không thể cập nhật vật phẩm trong túi đồ: " + e.getMessage(), e);
        }
    }

    private Path resolveConfiguredPath(String configuredPath) {
        Path p = Paths.get(configuredPath);
        if (p.isAbsolute()) {
            return p;
        }
        Path cwd = Paths.get("").toAbsolutePath();
        if (cwd.getFileName() != null && "erp-backend".equalsIgnoreCase(cwd.getFileName().toString())) {
            cwd = cwd.getParent();
        }
        return cwd.resolve(p);
    }
}
