package com.erp.messaging;

import com.erp.order.dto.OrderDto;
import com.erp.order.model.OrderStatus;
import com.erp.service.TelegramService;
import org.junit.jupiter.api.Test;
import org.springframework.amqp.AmqpRejectAndDontRequeueException;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@Transactional
class OrderMessagingTest {

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private FailedQueueMessageRepository failedQueueMessageRepository;

    @Autowired
    private OutboxEventRepository outboxEventRepository;

    private MockMvc mockMvc() {
        return MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();
    }

    @Test
    void producerShouldPublishOrderCreatedEventToExchange() {
        RabbitTemplate rabbitTemplate = mock(RabbitTemplate.class);
        OutboxEventRepository outboxRepo = mock(OutboxEventRepository.class);
        when(outboxRepo.save(any(OutboxEvent.class))).thenAnswer(inv -> inv.getArgument(0));
        OutboxRelayScheduler relayScheduler = new OutboxRelayScheduler(outboxRepo, rabbitTemplate);
        ReflectionTestUtils.setField(relayScheduler, "rabbitMqEnabled", true);

        OrderEventProducer producer = new OrderEventProducer(rabbitTemplate, outboxRepo, relayScheduler);
        ReflectionTestUtils.setField(producer, "rabbitMqEnabled", true);

        OrderDto order = OrderDto.builder()
                .id(99L)
                .orderCode("ORD-20261221-0099")
                .customerName("Nguyễn Văn A")
                .customerPhone("0901234567")
                .totalAmount(new BigDecimal("500000"))
                .status(OrderStatus.PENDING)
                .build();

        producer.publishOrderEvent("CREATED", order, "admin");

        verify(outboxRepo, times(1)).save(argThat(saved ->
                "PENDING".equals(saved.getStatus())
                        && "ORD-20261221-0099".equals(saved.getAggregateId())
                        && RabbitMqConfig.ORDER_CREATED_ROUTING_KEY.equals(saved.getRoutingKey())
        ));
    }

    @Test
    void consumerShouldSendTelegramWhenEventSucceeds() {
        TelegramService telegramService = mock(TelegramService.class);
        FailedQueueMessageRepository repo = mock(FailedQueueMessageRepository.class);
        ProcessedEventRepository processedRepo = mock(ProcessedEventRepository.class);
        RabbitTemplate rabbitTemplate = mock(RabbitTemplate.class);

        OrderNotificationConsumer consumer = new OrderNotificationConsumer(telegramService, repo, processedRepo, rabbitTemplate);

        OrderNotificationEvent event = OrderNotificationEvent.builder()
                .eventId("evt-1")
                .eventType("CREATED")
                .orderCode("ORD-001")
                .customerName("Test User")
                .totalAmount(new BigDecimal("250000"))
                .status("PENDING")
                .triggeredBy("admin")
                .occurredAt(LocalDateTime.now().toString())
                .simulateFailure(false)
                .build();

        consumer.handleOrderNotification(event, new Message(new byte[0], new MessageProperties()));

        verify(telegramService, times(1)).sendMessage(contains("ORD-001"));
        verify(repo, never()).save(any());
    }

    @Test
    void consumerShouldRejectForRetryWhenUnderMaxRetries() {
        TelegramService telegramService = mock(TelegramService.class);
        FailedQueueMessageRepository repo = mock(FailedQueueMessageRepository.class);
        ProcessedEventRepository processedRepo = mock(ProcessedEventRepository.class);
        RabbitTemplate rabbitTemplate = mock(RabbitTemplate.class);

        OrderNotificationConsumer consumer = new OrderNotificationConsumer(telegramService, repo, processedRepo, rabbitTemplate);

        OrderNotificationEvent event = OrderNotificationEvent.builder()
                .eventId("evt-retry-1")
                .eventType("TEST")
                .orderCode("ORD-RETRY")
                .simulateFailure(true)
                .build();

        MessageProperties props = new MessageProperties();
        props.setHeader("x-death", List.of(Map.of(
                "queue", RabbitMqConfig.ORDER_NOTIFICATION_QUEUE,
                "count", 1L
        )));

        assertThrows(AmqpRejectAndDontRequeueException.class,
                () -> consumer.handleOrderNotification(event, new Message(new byte[0], props)));
        verify(repo, never()).save(any());
    }

    @Test
    void consumerShouldPersistAndForwardToDlqWhenMaxRetriesExceeded() {
        TelegramService telegramService = mock(TelegramService.class);
        FailedQueueMessageRepository repo = mock(FailedQueueMessageRepository.class);
        ProcessedEventRepository processedRepo = mock(ProcessedEventRepository.class);
        RabbitTemplate rabbitTemplate = mock(RabbitTemplate.class);

        OrderNotificationConsumer consumer = new OrderNotificationConsumer(telegramService, repo, processedRepo, rabbitTemplate);

        OrderNotificationEvent event = OrderNotificationEvent.builder()
                .eventId("evt-dlq-1")
                .eventType("TEST")
                .orderCode("ORD-DLQ")
                .simulateFailure(true)
                .build();

        MessageProperties props = new MessageProperties();
        props.setHeader("x-death", List.of(Map.of(
                "queue", RabbitMqConfig.ORDER_NOTIFICATION_QUEUE,
                "count", 3L
        )));

        assertDoesNotThrow(() -> consumer.handleOrderNotification(event, new Message(new byte[0], props)));
        verify(repo, times(1)).save(argThat(saved ->
                "evt-dlq-1".equals(saved.getEventId()) && "PENDING_REPLAY".equals(saved.getStatus())));
        verify(rabbitTemplate, times(1)).convertAndSend(
                eq(RabbitMqConfig.ORDER_DLX_EXCHANGE),
                eq(RabbitMqConfig.ORDER_DLQ_ROUTING_KEY),
                eq(event)
        );
    }

    @Test
    @WithMockUser(username = "admin", roles = {"ADMIN"})
    void adminShouldListAndReplayDlqMessages() throws Exception {
        FailedQueueMessage saved = failedQueueMessageRepository.save(FailedQueueMessage.builder()
                .eventId("evt-replay-99")
                .queueName(RabbitMqConfig.ORDER_NOTIFICATION_QUEUE)
                .routingKey(RabbitMqConfig.ORDER_CREATED_ROUTING_KEY)
                .payloadJson("{\"eventId\":\"evt-replay-99\",\"eventType\":\"CREATED\",\"orderCode\":\"ORD-999\",\"simulateFailure\":true}")
                .errorMessage("Simulated error")
                .retryCount(3)
                .status("PENDING_REPLAY")
                .createdAt(LocalDateTime.now())
                .build());

        mockMvc().perform(get("/api/admin/rabbitmq/dlq-messages"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].eventId").value("evt-replay-99"));

        mockMvc().perform(post("/api/admin/rabbitmq/dlq-messages/" + saved.getId() + "/replay"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REPLAYED"));

        FailedQueueMessage updated = failedQueueMessageRepository.findById(saved.getId()).orElseThrow();
        assertEquals("REPLAYED", updated.getStatus());
        assertNotNull(updated.getReplayedAt());
    }

    @Test
    @WithMockUser(username = "staff", roles = {"STAFF"})
    void nonAdminShouldBeForbiddenFromRabbitMqMonitor() throws Exception {
        mockMvc().perform(get("/api/admin/rabbitmq/dlq-messages"))
                .andExpect(status().isForbidden());
    }

    @Test
    void consumerShouldSkipDuplicateEventForIdempotency() {
        TelegramService telegramService = mock(TelegramService.class);
        FailedQueueMessageRepository failedRepo = mock(FailedQueueMessageRepository.class);
        ProcessedEventRepository processedRepo = mock(ProcessedEventRepository.class);
        RabbitTemplate rabbitTemplate = mock(RabbitTemplate.class);

        when(processedRepo.existsByEventId("evt-dup-1")).thenReturn(false).thenReturn(true);

        OrderNotificationConsumer consumer = new OrderNotificationConsumer(
                telegramService, failedRepo, processedRepo, rabbitTemplate);

        OrderNotificationEvent event = OrderNotificationEvent.builder()
                .eventId("evt-dup-1")
                .eventType("CREATED")
                .orderCode("ORD-DUP-001")
                .customerName("Dup User")
                .totalAmount(new BigDecimal("100000"))
                .status("PENDING")
                .triggeredBy("admin")
                .occurredAt(LocalDateTime.now().toString())
                .simulateFailure(false)
                .build();

        consumer.handleOrderNotification(event, new Message(new byte[0], new MessageProperties()));
        consumer.handleOrderNotification(event, new Message(new byte[0], new MessageProperties()));

        verify(processedRepo, times(1)).save(any(ProcessedEvent.class));
        verify(telegramService, times(1)).sendMessage(contains("ORD-DUP-001"));
    }

    @Test
    void outboxRelayShouldPublishPendingEventAndMarkSent() {
        RabbitTemplate rabbitTemplate = mock(RabbitTemplate.class);
        OutboxEvent pending = outboxEventRepository.save(OutboxEvent.builder()
                .eventId("outbox-test-1")
                .aggregateType("ORDER")
                .aggregateId("ORD-OUTBOX-001")
                .routingKey(RabbitMqConfig.ORDER_CREATED_ROUTING_KEY)
                .payloadJson("{\"eventId\":\"outbox-test-1\",\"eventType\":\"CREATED\",\"orderCode\":\"ORD-OUTBOX-001\"}")
                .status("PENDING")
                .retryCount(0)
                .createdAt(LocalDateTime.now())
                .build());

        OutboxRelayScheduler scheduler = new OutboxRelayScheduler(outboxEventRepository, rabbitTemplate);
        ReflectionTestUtils.setField(scheduler, "rabbitMqEnabled", true);

        int sent = scheduler.relayPendingEvents();
        assertTrue(sent >= 1);

        OutboxEvent reloaded = outboxEventRepository.findById(pending.getId()).orElseThrow();
        assertEquals("SENT", reloaded.getStatus());
        assertNotNull(reloaded.getSentAt());
        verify(rabbitTemplate, atLeastOnce()).convertAndSend(
                eq(RabbitMqConfig.ORDER_EXCHANGE),
                eq(RabbitMqConfig.ORDER_CREATED_ROUTING_KEY),
                any(OrderNotificationEvent.class)
        );
    }
}
