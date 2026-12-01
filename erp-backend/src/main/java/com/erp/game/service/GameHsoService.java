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
import java.sql.PreparedStatement;
import java.sql.Statement;
import java.util.*;

@Service
@Slf4j
public class GameHsoService {

    @Value("${hso.datasource.url:jdbc:mysql://127.0.0.1:3306/hsoodtest?useSSL=false&serverTimezone=UTC&characterEncoding=UTF-8}")
    private String hsoDbUrl;

    @Value("${hso.datasource.username:root}")
    private String hsoDbUser;

    @Value("${hso.datasource.password:}")
    private String hsoDbPass;

    @Value("${hso.game.host:127.0.0.1}")
    private String gameHost;

    @Value("${hso.game.port:19129}")
    private int gamePort;

    @Value("${hso.game.server-dir:share ong đất}")
    private String serverDirConfig;

    @Value("${hso.game.java-bin:C:\\Program Files\\Java\\jdk-19\\bin\\java.exe}")
    private String javaBinPath;

    @Value("${hso.game.emulator-dir:NSO_SETUP_SERVER_FREE/NSO_SETUP_SERVER_FREE}")
    private String emulatorDirConfig;

    @Value("${hso.game.client-jar:HSO.jar}")
    private String clientJarName;

    private volatile HikariDataSource hsoDataSource;
    private volatile JdbcTemplate hsoJdbcTemplate;

    private JdbcTemplate getJdbc() {
        if (hsoJdbcTemplate == null) {
            synchronized (this) {
                if (hsoJdbcTemplate == null) {
                    HikariConfig config = new HikariConfig();
                    config.setDriverClassName("com.mysql.cj.jdbc.Driver");
                    config.setJdbcUrl(hsoDbUrl);
                    config.setUsername(hsoDbUser);
                    config.setPassword(hsoDbPass);
                    config.setPoolName("HsoGameHikariPool");
                    config.setMaximumPoolSize(5);
                    config.setMinimumIdle(1);
                    config.setConnectionTimeout(5000);
                    config.setIdleTimeout(300000);
                    hsoDataSource = new HikariDataSource(config);
                    hsoJdbcTemplate = new JdbcTemplate(hsoDataSource);
                    log.info("[HSO-GAME] Khởi tạo HikariPool thành công tới {}", hsoDbUrl);
                }
            }
        }
        return hsoJdbcTemplate;
    }

    @PreDestroy
    public void shutdownPool() {
        if (hsoDataSource != null && !hsoDataSource.isClosed()) {
            hsoDataSource.close();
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
            Long totalUsers = jdbc.queryForObject("SELECT COUNT(*) FROM account", Long.class);
            Long totalPlayers = jdbc.queryForObject("SELECT COUNT(*) FROM player", Long.class);
            Long totalClans = jdbc.queryForObject("SELECT COUNT(*) FROM clan", Long.class);
            Long totalGiftcodes = jdbc.queryForObject("SELECT COUNT(*) FROM giftcode", Long.class);
            Long item3Cnt = jdbc.queryForObject("SELECT COUNT(*) FROM item3", Long.class);
            Long item4Cnt = jdbc.queryForObject("SELECT COUNT(*) FROM item4", Long.class);
            Long item7Cnt = jdbc.queryForObject("SELECT COUNT(*) FROM item7", Long.class);

            long totalItems = (item3Cnt != null ? item3Cnt : 0L)
                    + (item4Cnt != null ? item4Cnt : 0L)
                    + (item7Cnt != null ? item7Cnt : 0L);

            res.put("dbConnected", true);
            res.put("totalUsers", totalUsers != null ? totalUsers : 0L);
            res.put("totalPlayers", totalPlayers != null ? totalPlayers : 0L);
            res.put("totalClans", totalClans != null ? totalClans : 0L);
            res.put("totalGiftcodes", totalGiftcodes != null ? totalGiftcodes : 0L);
            res.put("totalItems", totalItems);
        } catch (Exception e) {
            log.warn("[HSO-GAME] Lỗi truy vấn DB HSO: {}", e.getMessage());
            res.put("dbConnected", false);
            res.put("dbError", e.getMessage());
            res.put("totalUsers", 0L);
            res.put("totalPlayers", 0L);
            res.put("totalClans", 0L);
            res.put("totalGiftcodes", 0L);
            res.put("totalItems", 0L);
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

    public Map<String, Object> launchClientApp() {
        Path emulatorDir = resolveConfiguredPath(emulatorDirConfig);
        File emulatorJar = emulatorDir.resolve("AngelChipEmulator.jar").toFile();
        if (!emulatorJar.exists()) {
            throw new IllegalStateException("Không tìm thấy AngelChipEmulator.jar tại " + emulatorDir);
        }

        Path serverDir = resolveConfiguredPath(serverDirConfig);
        File clientJar = findHsoClientJar(serverDir);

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
                Path stagedJar = emulatorDir.resolve("HSO_Local.jar");
                if (!stagedJar.toFile().exists()
                        || stagedJar.toFile().length() != clientJar.length()
                        || stagedJar.toFile().lastModified() < clientJar.lastModified()) {
                    Files.copy(clientJar.toPath(), stagedJar, java.nio.file.StandardCopyOption.REPLACE_EXISTING);
                }
                cmd.add("HSO_Local.jar");
            }

            ProcessBuilder pb = new ProcessBuilder(cmd);
            pb.directory(emulatorDir.toFile());
            pb.redirectErrorStream(true);
            pb.redirectOutput(emulatorDir.resolve("emulator_hso_runtime.log").toFile());
            pb.start();

            String msg = clientJar != null
                    ? "Đã mở giả lập AngelChipEmulator kèm " + clientJar.getName() + "!"
                    : "Đã mở giả lập AngelChipEmulator! (Chưa có file " + clientJarName + " trong '" + serverDirConfig + "' — hãy mở file .jar HSO trực tiếp trên giả lập)";
            return Map.of(
                    "launched", true,
                    "hasClientJar", clientJar != null,
                    "message", msg
            );
        } catch (Exception e) {
            throw new IllegalStateException("Không thể mở giả lập Game HSO: " + e.getMessage(), e);
        }
    }

    private File findHsoClientJar(Path serverDir) {
        for (String candidate : List.of(clientJarName, "HSO_Local.jar", "HSO.jar", "hso.jar", "client.jar")) {
            File f = serverDir.resolve(candidate).toFile();
            if (f.exists() && f.isFile()) return f;
        }
        return null;
    }

    public Map<String, Object> startGameServer() {
        if (isGameServerOnline()) {
            return Map.of("started", true, "alreadyRunning", true,
                    "message", "Server HSO đang chạy sẵn tại cổng " + gamePort + "!");
        }
        Path serverDir = resolveConfiguredPath(serverDirConfig);
        File jarFile = serverDir.resolve("target").resolve("HSO_Re_2-1.0-jar-with-dependencies.jar").toFile();
        if (!jarFile.exists()) {
            throw new IllegalStateException("Không tìm thấy file JAR HSO tại: " + jarFile.getAbsolutePath());
        }
        try {
            ProcessBuilder pb = new ProcessBuilder(
                    "java", "-jar", "-server", "target/HSO_Re_2-1.0-jar-with-dependencies.jar"
            );
            pb.directory(serverDir.toFile());
            pb.redirectOutput(ProcessBuilder.Redirect.DISCARD);
            pb.redirectError(ProcessBuilder.Redirect.DISCARD);
            pb.start();
            return Map.of("started", true, "alreadyRunning", false,
                    "message", "Đã gửi lệnh khởi chạy Server HSO! Vui lòng đợi ~5 giây rồi bấm Làm mới.");
        } catch (Exception e) {
            throw new IllegalStateException("Không thể khởi chạy Server HSO: " + e.getMessage(), e);
        }
    }

    // --- TÀI KHOẢN ---

    public Map<String, Object> listUsers(String keyword, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), 100);
        int offset = safePage * safeSize;
        JdbcTemplate jdbc = getJdbc();

        String kw = keyword != null ? keyword.trim() : "";
        boolean hasKw = !kw.isEmpty();
        String where = hasKw ? " WHERE `user` LIKE ? " : "";
        Object[] countArgs = hasKw ? new Object[]{"%" + kw + "%"} : new Object[]{};

        Long total = jdbc.queryForObject("SELECT COUNT(*) FROM account" + where, Long.class, countArgs);
        String sql = "SELECT id, `user`, `char` AS charsJson, status, `lock` AS locked, coin, tiennap, tongnap " +
                "FROM account" + where + " ORDER BY id DESC LIMIT ? OFFSET ?";
        Object[] args = hasKw
                ? new Object[]{"%" + kw + "%", safeSize, offset}
                : new Object[]{safeSize, offset};

        List<Map<String, Object>> content = jdbc.queryForList(sql, args);
        return buildPageResponse(content, total, safePage, safeSize);
    }

    public Map<String, Object> createUser(String username, String password, int coin) {
        String cleanUser = username != null ? username.trim() : "";
        String cleanPass = password != null ? password.trim() : "";
        if (cleanUser.length() < 3 || cleanUser.length() > 32) {
            throw new IllegalArgumentException("Tên tài khoản phải từ 3 đến 32 ký tự!");
        }
        if (cleanPass.length() < 3 || cleanPass.length() > 32) {
            throw new IllegalArgumentException("Mật khẩu phải từ 3 đến 32 ký tự!");
        }
        JdbcTemplate jdbc = getJdbc();
        Integer exists = jdbc.queryForObject("SELECT COUNT(*) FROM account WHERE `user` = ?", Integer.class, cleanUser);
        if (exists != null && exists > 0) {
            throw new IllegalArgumentException("Tài khoản '" + cleanUser + "' đã tồn tại!");
        }

        int safeCoin = Math.max(0, coin);
        KeyHolder keyHolder = new GeneratedKeyHolder();
        jdbc.update(con -> {
            PreparedStatement ps = con.prepareStatement(
                    "INSERT INTO account (`user`, pass, `char`, status, `lock`, coin, phone, ip, tiennap, pass2, tongnap) " +
                            "VALUES (?, ?, '[]', 1, 0, ?, '0', '127.0.0.1', ?, '0', ?)",
                    Statement.RETURN_GENERATED_KEYS);
            ps.setString(1, cleanUser);
            ps.setString(2, cleanPass);
            ps.setInt(3, safeCoin);
            ps.setInt(4, safeCoin);
            ps.setInt(5, safeCoin);
            return ps;
        }, keyHolder);

        Number key = keyHolder.getKey();
        return Map.of(
                "id", key != null ? key.longValue() : 0L,
                "user", cleanUser,
                "coin", safeCoin,
                "message", "Đã tạo tài khoản HSO '" + cleanUser + "' thành công!"
        );
    }

    public Map<String, Object> topupUser(long id, int coinDelta) {
        if (coinDelta == 0) {
            throw new IllegalArgumentException("Số Coin thay đổi phải khác 0!");
        }
        JdbcTemplate jdbc = getJdbc();
        int updated = jdbc.update(
                "UPDATE account SET coin = GREATEST(0, coin + ?), tiennap = GREATEST(0, tiennap + ?), tongnap = GREATEST(0, tongnap + ?) WHERE id = ?",
                coinDelta, Math.max(0, coinDelta), Math.max(0, coinDelta), id);
        if (updated == 0) {
            throw new IllegalArgumentException("Không tìm thấy tài khoản #" + id);
        }
        Map<String, Object> row = jdbc.queryForMap("SELECT id, `user`, coin, tiennap, tongnap FROM account WHERE id = ?", id);
        row.put("message", "Cập nhật Coin cho tài khoản #" + id + " thành công!");
        return row;
    }

    public Map<String, Object> toggleUserLock(long id) {
        JdbcTemplate jdbc = getJdbc();
        int updated = jdbc.update("UPDATE account SET `lock` = CASE WHEN `lock` = 1 THEN 0 ELSE 1 END WHERE id = ?", id);
        if (updated == 0) {
            throw new IllegalArgumentException("Không tìm thấy tài khoản #" + id);
        }
        Map<String, Object> row = jdbc.queryForMap("SELECT id, `user`, `lock` AS locked FROM account WHERE id = ?", id);
        boolean isLocked = ((Number) row.get("locked")).intValue() == 1;
        row.put("message", isLocked ? "Đã khóa tài khoản #" + id : "Đã mở khóa tài khoản #" + id);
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
        String where = hasKw ? " WHERE name LIKE ? " : "";
        Object[] countArgs = hasKw ? new Object[]{"%" + kw + "%"} : new Object[]{};

        Long total = jdbc.queryForObject("SELECT COUNT(*) FROM player" + where, Long.class, countArgs);
        String sql = "SELECT id, name, clazz, level, chuyensinh, vang, kimcuong, tiemnang, kynang, hieuchien " +
                "FROM player" + where + " ORDER BY level DESC, id DESC LIMIT ? OFFSET ?";
        Object[] args = hasKw
                ? new Object[]{"%" + kw + "%", safeSize, offset}
                : new Object[]{safeSize, offset};

        List<Map<String, Object>> content = jdbc.queryForList(sql, args);
        return buildPageResponse(content, total, safePage, safeSize);
    }

    public Map<String, Object> buffPlayer(long id, long vangDelta, int kimcuongDelta, int tiemnangDelta, int kynangDelta, Integer levelSet) {
        JdbcTemplate jdbc = getJdbc();
        if (levelSet != null && levelSet > 0) {
            jdbc.update("UPDATE player SET level = ? WHERE id = ?", levelSet, id);
        }
        int updated = jdbc.update(
                "UPDATE player SET " +
                        "vang = GREATEST(0, COALESCE(vang, 0) + ?), " +
                        "kimcuong = GREATEST(0, COALESCE(kimcuong, 0) + ?), " +
                        "tiemnang = GREATEST(0, COALESCE(tiemnang, 0) + ?), " +
                        "kynang = GREATEST(0, COALESCE(kynang, 0) + ?) " +
                        "WHERE id = ?",
                vangDelta, kimcuongDelta, tiemnangDelta, kynangDelta, id);
        if (updated == 0) {
            throw new IllegalArgumentException("Không tìm thấy nhân vật #" + id);
        }
        Map<String, Object> row = jdbc.queryForMap(
                "SELECT id, name, clazz, level, vang, kimcuong, tiemnang, kynang FROM player WHERE id = ?", id);
        row.put("message", "Đã buff chỉ số cho nhân vật '" + row.get("name") + "'!");
        return row;
    }

    // --- BANG HỘI & GIFTCODE ---

    public Map<String, Object> listClans(String keyword, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), 100);
        int offset = safePage * safeSize;
        JdbcTemplate jdbc = getJdbc();

        String kw = keyword != null ? keyword.trim() : "";
        boolean hasKw = !kw.isEmpty();
        String where = hasKw ? " WHERE name LIKE ? OR name_short LIKE ? " : "";
        Object[] countArgs = hasKw ? new Object[]{"%" + kw + "%", "%" + kw + "%"} : new Object[]{};

        Long total = jdbc.queryForObject("SELECT COUNT(*) FROM clan" + where, Long.class, countArgs);
        String sql = "SELECT id, name, name_short, level, exp, vang, kimcuong, max_mem, slogan " +
                "FROM clan" + where + " ORDER BY level DESC, id DESC LIMIT ? OFFSET ?";
        Object[] args = hasKw
                ? new Object[]{"%" + kw + "%", "%" + kw + "%", safeSize, offset}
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
        String where = hasKw ? " WHERE giftname LIKE ? " : "";
        Object[] countArgs = hasKw ? new Object[]{"%" + kw + "%"} : new Object[]{};

        Long total = jdbc.queryForObject("SELECT COUNT(*) FROM giftcode" + where, Long.class, countArgs);
        String sql = "SELECT id, giftname, vang, ngoc, `limit`, message, spec " +
                "FROM giftcode" + where + " ORDER BY id DESC LIMIT ? OFFSET ?";
        Object[] args = hasKw
                ? new Object[]{"%" + kw + "%", safeSize, offset}
                : new Object[]{safeSize, offset};

        List<Map<String, Object>> content = jdbc.queryForList(sql, args);
        return buildPageResponse(content, total, safePage, safeSize);
    }

    public Map<String, Object> createGiftcode(String giftname, long vang, int ngoc, int limit, String message) {
        String code = giftname != null ? giftname.trim().toUpperCase() : "";
        if (code.length() < 3 || code.length() > 32) {
            throw new IllegalArgumentException("Mã Giftcode phải từ 3 đến 32 ký tự!");
        }
        JdbcTemplate jdbc = getJdbc();
        Integer exists = jdbc.queryForObject("SELECT COUNT(*) FROM giftcode WHERE giftname = ?", Integer.class, code);
        if (exists != null && exists > 0) {
            throw new IllegalArgumentException("Giftcode '" + code + "' đã tồn tại!");
        }
        int nextId = 1;
        Integer maxId = jdbc.queryForObject("SELECT COALESCE(MAX(id), 0) FROM giftcode", Integer.class);
        if (maxId != null) nextId = maxId + 1;

        String msg = (message != null && !message.isBlank()) ? message.trim() : "Quà tặng từ Quản trị viên ERP Cloud!";
        int safeLimit = Math.max(1, limit);
        jdbc.update(
                "INSERT INTO giftcode (id, giftname, item3, item4, item7, vang, ngoc, message, `limit`, spec) " +
                        "VALUES (?, ?, '[]', '[]', '[]', ?, ?, ?, ?, '[]')",
                nextId, code, Math.max(0L, vang), Math.max(0, ngoc), msg, safeLimit);

        return Map.of(
                "id", nextId,
                "giftname", code,
                "message", "Đã phát hành Giftcode '" + code + "' thành công!"
        );
    }

    // --- VẬT PHẨM & LOGS ---

    public Map<String, Object> listItems(String category, String keyword, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), 100);
        int offset = safePage * safeSize;
        JdbcTemplate jdbc = getJdbc();

        String cat = category != null ? category.trim().toLowerCase() : "item3";
        String kw = keyword != null ? keyword.trim() : "";
        boolean hasKw = !kw.isEmpty();
        String where = hasKw ? " WHERE name LIKE ? OR CAST(id AS CHAR) = ? " : "";
        Object[] countArgs = hasKw ? new Object[]{"%" + kw + "%", kw} : new Object[]{};
        Object[] queryArgs = hasKw ? new Object[]{"%" + kw + "%", kw, safeSize, offset} : new Object[]{safeSize, offset};

        String table;
        String selectCols;
        switch (cat) {
            case "item4" -> {
                table = "item4";
                selectCols = "id, name, icon AS iconid, price, content AS description, typepotion AS subType";
            }
            case "item7" -> {
                table = "item7";
                selectCols = "id, name, imgid AS iconid, price, content AS description, type AS subType";
            }
            default -> {
                table = "item3";
                selectCols = "id, name, iconid, level, clazz, type AS subType, color";
            }
        }

        Long total = jdbc.queryForObject("SELECT COUNT(*) FROM " + table + where, Long.class, countArgs);
        String sql = "SELECT " + selectCols + " FROM " + table + where + " ORDER BY id ASC LIMIT ? OFFSET ?";
        List<Map<String, Object>> content = jdbc.queryForList(sql, queryArgs);
        Map<String, Object> res = buildPageResponse(content, total, safePage, safeSize);
        res.put("category", table);
        return res;
    }

    public Map<String, Object> readGameLogs(int lines) {
        int safeLines = Math.min(Math.max(10, lines), 500);
        Path logDir = resolveConfiguredPath(serverDirConfig).resolve("log");
        File dirFile = logDir.toFile();
        if (!dirFile.exists() || !dirFile.isDirectory()) {
            return Map.of("fileName", "", "lines", List.of(), "message", "Chưa có thư mục log HSO.");
        }
        File[] files = dirFile.listFiles(File::isFile);
        if (files == null || files.length == 0) {
            return Map.of("fileName", "", "lines", List.of(), "message", "Thư mục log HSO đang trống.");
        }
        Arrays.sort(files, Comparator.comparingLong(File::lastModified).reversed());
        File latest = files[0];
        try {
            List<String> all = Files.readAllLines(latest.toPath(), StandardCharsets.UTF_8);
            int from = Math.max(0, all.size() - safeLines);
            return Map.of(
                    "fileName", latest.getName(),
                    "totalLines", all.size(),
                    "lines", all.subList(from, all.size())
            );
        } catch (Exception e) {
            return Map.of("fileName", latest.getName(), "lines", List.of(), "message", "Lỗi đọc log: " + e.getMessage());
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
