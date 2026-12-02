package com.erp.game;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
public class GameAvatarIntegrationTest {

    @Autowired
    private WebApplicationContext context;

    private MockMvc mockMvc() {
        return MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();
    }

    @Test
    @WithMockUser(username = "admin", roles = {"ADMIN"})
    void testGetGameAvatarOverviewAndLists() throws Exception {
        MockMvc mvc = mockMvc();

        mvc.perform(get("/api/game-avatar/status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.serverHost", notNullValue()))
                .andExpect(jsonPath("$.serverPort").value(19128))
                .andExpect(jsonPath("$.totalUsers", notNullValue()));

        mvc.perform(get("/api/game-avatar/users").param("page", "0").param("size", "5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", notNullValue()));

        mvc.perform(get("/api/game-avatar/players").param("page", "0").param("size", "5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", notNullValue()));

        mvc.perform(get("/api/game-avatar/clans").param("page", "0").param("size", "5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", notNullValue()));

        mvc.perform(get("/api/game-avatar/giftcodes").param("page", "0").param("size", "5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", notNullValue()));

        mvc.perform(get("/api/game-avatar/items").param("page", "0").param("size", "5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", notNullValue()));

        mvc.perform(get("/api/game-avatar/icons/327"))
                .andExpect(status().isOk());

        mvc.perform(get("/api/game-avatar/logs").param("lines", "50"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lines", notNullValue()));
    }

    @Test
    @WithMockUser(username = "sales_staff", roles = {"SALES"})
    void testSalesUserForbiddenForAdminAvatarManagement() throws Exception {
        MockMvc mvc = mockMvc();

        mvc.perform(get("/api/game-avatar/status"))
                .andExpect(status().isOk());

        mvc.perform(get("/api/game-avatar/users"))
                .andExpect(status().isForbidden());
    }
}
