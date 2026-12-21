package com.erp.messaging;

import org.springframework.amqp.core.*;
import org.springframework.amqp.rabbit.connection.ConnectionFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Cấu hình RabbitMQ Topic Exchange, Main Queue, Retry Queue (TTL 10s) và Dead Letter Queue (DLQ).
 */
@Configuration
public class RabbitMqConfig {

    public static final String ORDER_EXCHANGE = "erp.order.exchange";
    public static final String ORDER_DLX_EXCHANGE = "erp.order.dlx.exchange";

    public static final String ORDER_NOTIFICATION_QUEUE = "erp.order.notification.queue";
    public static final String ORDER_RETRY_QUEUE = "erp.order.notification.retry.queue";
    public static final String ORDER_DLQ = "erp.order.notification.dlq";

    public static final String ORDER_NOTIFICATION_ROUTING_KEY = "order.notification.#";
    public static final String ORDER_CREATED_ROUTING_KEY = "order.notification.created";
    public static final String ORDER_STATUS_ROUTING_KEY = "order.notification.status";
    public static final String ORDER_RETRY_ROUTING_KEY = "order.notification.retry";
    public static final String ORDER_DLQ_ROUTING_KEY = "order.notification.dlq";

    public static final int RETRY_TTL_MS = 10_000;

    @Bean
    public TopicExchange orderExchange() {
        return ExchangeBuilder.topicExchange(ORDER_EXCHANGE).durable(true).build();
    }

    @Bean
    public DirectExchange orderDlxExchange() {
        return ExchangeBuilder.directExchange(ORDER_DLX_EXCHANGE).durable(true).build();
    }

    @Bean
    public Queue orderNotificationQueue() {
        return QueueBuilder.durable(ORDER_NOTIFICATION_QUEUE)
                .withArgument("x-dead-letter-exchange", ORDER_DLX_EXCHANGE)
                .withArgument("x-dead-letter-routing-key", ORDER_RETRY_ROUTING_KEY)
                .build();
    }

    @Bean
    public Queue orderRetryQueue() {
        return QueueBuilder.durable(ORDER_RETRY_QUEUE)
                .withArgument("x-message-ttl", RETRY_TTL_MS)
                .withArgument("x-dead-letter-exchange", ORDER_EXCHANGE)
                .withArgument("x-dead-letter-routing-key", ORDER_CREATED_ROUTING_KEY)
                .build();
    }

    @Bean
    public Queue orderDeadLetterQueue() {
        return QueueBuilder.durable(ORDER_DLQ).build();
    }

    @Bean
    public Binding orderNotificationBinding(Queue orderNotificationQueue, TopicExchange orderExchange) {
        return BindingBuilder.bind(orderNotificationQueue).to(orderExchange).with(ORDER_NOTIFICATION_ROUTING_KEY);
    }

    @Bean
    public Binding orderRetryBinding(Queue orderRetryQueue, DirectExchange orderDlxExchange) {
        return BindingBuilder.bind(orderRetryQueue).to(orderDlxExchange).with(ORDER_RETRY_ROUTING_KEY);
    }

    @Bean
    public Binding orderDlqBinding(Queue orderDeadLetterQueue, DirectExchange orderDlxExchange) {
        return BindingBuilder.bind(orderDeadLetterQueue).to(orderDlxExchange).with(ORDER_DLQ_ROUTING_KEY);
    }

    @Bean
    public MessageConverter jacksonMessageConverter() {
        return new Jackson2JsonMessageConverter();
    }

    @Bean
    public RabbitTemplate rabbitTemplate(ConnectionFactory connectionFactory, MessageConverter jacksonMessageConverter) {
        RabbitTemplate template = new RabbitTemplate(connectionFactory);
        template.setMessageConverter(jacksonMessageConverter);
        return template;
    }
}
