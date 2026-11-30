package com.erp.game;

import com.erp.game.service.GameNsoService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest
class GameNsoSamplePlayerTest {

    @Autowired
    private GameNsoService gameNsoService;

    @Test
    void testCreateSamplePlayerKatar() {
        String tempName = "tkat" + (System.currentTimeMillis() % 100000);
        try {
            Map<String, Object> res = gameNsoService.createSamplePlayer(1L, tempName, 7, 1);
            assertTrue(Boolean.TRUE.equals(res.get("success")));
        } finally {
            JdbcTemplate jdbc = new JdbcTemplate(new DriverManagerDataSource(
                    "jdbc:mysql://127.0.0.1:3306/nsoz?useSSL=false&serverTimezone=UTC&characterEncoding=UTF-8",
                    "root", ""
            ));
            jdbc.update("DELETE FROM players WHERE name = ?", tempName);
        }
    }
}
