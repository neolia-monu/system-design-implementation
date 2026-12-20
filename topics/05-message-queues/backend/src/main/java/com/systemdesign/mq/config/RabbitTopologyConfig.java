package com.systemdesign.mq.config;

import org.springframework.amqp.core.AcknowledgeMode;
import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.DirectExchange;
import org.springframework.amqp.core.FanoutExchange;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.rabbit.config.SimpleRabbitListenerContainerFactory;
import org.springframework.amqp.rabbit.connection.ConnectionFactory;
import org.springframework.amqp.rabbit.core.RabbitAdmin;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RabbitTopologyConfig {

    public static final String DIRECT_EXCHANGE = "orders.direct";
    public static final String FANOUT_EXCHANGE = "orders.fanout";
    public static final String DLX_EXCHANGE = "orders.dlx";

    public static final String ORDERS_QUEUE = "orders.queue";
    public static final String ORDERS_ROUTING_KEY = "order.created";

    public static final String AUDIT_QUEUE = "audit.queue";
    public static final String ANALYTICS_QUEUE = "analytics.queue";

    public static final String DLQ_QUEUE = "orders.dlq";
    public static final String DLQ_ROUTING_KEY = "orders.dlq";

    public static final String ORDERS_LISTENER_ID = "ordersCompetingListener";
    public static final String AUDIT_LISTENER_ID = "auditFanoutListener";
    public static final String ANALYTICS_LISTENER_ID = "analyticsFanoutListener";

    @Bean
    public DirectExchange ordersDirectExchange() {
        return new DirectExchange(DIRECT_EXCHANGE, true, false);
    }

    @Bean
    public FanoutExchange ordersFanoutExchange() {
        return new FanoutExchange(FANOUT_EXCHANGE, true, false);
    }

    @Bean
    public DirectExchange ordersDlxExchange() {
        return new DirectExchange(DLX_EXCHANGE, true, false);
    }

    @Bean
    public Queue ordersQueue() {
        return QueueBuilder.durable(ORDERS_QUEUE)
                .withArgument("x-dead-letter-exchange", DLX_EXCHANGE)
                .withArgument("x-dead-letter-routing-key", DLQ_ROUTING_KEY)
                .build();
    }

    @Bean
    public Queue auditQueue() {
        return QueueBuilder.durable(AUDIT_QUEUE).build();
    }

    @Bean
    public Queue analyticsQueue() {
        return QueueBuilder.durable(ANALYTICS_QUEUE).build();
    }

    @Bean
    public Queue dlqQueue() {
        return QueueBuilder.durable(DLQ_QUEUE).build();
    }

    @Bean
    public Binding ordersDirectBinding(Queue ordersQueue, DirectExchange ordersDirectExchange) {
        return BindingBuilder.bind(ordersQueue).to(ordersDirectExchange).with(ORDERS_ROUTING_KEY);
    }

    @Bean
    public Binding auditFanoutBinding(Queue auditQueue, FanoutExchange ordersFanoutExchange) {
        return BindingBuilder.bind(auditQueue).to(ordersFanoutExchange);
    }

    @Bean
    public Binding analyticsFanoutBinding(Queue analyticsQueue, FanoutExchange ordersFanoutExchange) {
        return BindingBuilder.bind(analyticsQueue).to(ordersFanoutExchange);
    }

    @Bean
    public Binding dlqBinding(Queue dlqQueue, DirectExchange ordersDlxExchange) {
        return BindingBuilder.bind(dlqQueue).to(ordersDlxExchange).with(DLQ_ROUTING_KEY);
    }

    @Bean
    public RabbitAdmin rabbitAdmin(ConnectionFactory connectionFactory) {
        RabbitAdmin admin = new RabbitAdmin(connectionFactory);
        admin.setAutoStartup(true);
        admin.setIgnoreDeclarationExceptions(true);
        return admin;
    }

    @Bean
    public SimpleRabbitListenerContainerFactory manualAckContainerFactory(ConnectionFactory connectionFactory) {
        SimpleRabbitListenerContainerFactory factory = new SimpleRabbitListenerContainerFactory();
        factory.setConnectionFactory(connectionFactory);
        factory.setAcknowledgeMode(AcknowledgeMode.MANUAL);
        factory.setPrefetchCount(1);
        factory.setConcurrentConsumers(2);
        factory.setMaxConcurrentConsumers(2);
        factory.setDefaultRequeueRejected(false);
        factory.setMissingQueuesFatal(false);
        return factory;
    }

    @Bean
    public SimpleRabbitListenerContainerFactory fanoutContainerFactory(ConnectionFactory connectionFactory) {
        SimpleRabbitListenerContainerFactory factory = new SimpleRabbitListenerContainerFactory();
        factory.setConnectionFactory(connectionFactory);
        factory.setAcknowledgeMode(AcknowledgeMode.MANUAL);
        factory.setPrefetchCount(5);
        factory.setConcurrentConsumers(1);
        factory.setMaxConcurrentConsumers(1);
        factory.setDefaultRequeueRejected(false);
        factory.setMissingQueuesFatal(false);
        return factory;
    }
}
