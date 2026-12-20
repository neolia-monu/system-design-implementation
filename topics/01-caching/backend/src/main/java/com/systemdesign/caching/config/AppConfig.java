package com.systemdesign.caching.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.atomic.AtomicInteger;

@Configuration
public class AppConfig {

    @Bean(destroyMethod = "shutdownNow")
    public ScheduledExecutorService writeBehindExecutor() {
        AtomicInteger counter = new AtomicInteger(1);
        return Executors.newScheduledThreadPool(4, runnable -> {
            Thread thread = new Thread(runnable, "write-behind-flusher-" + counter.getAndIncrement());
            thread.setDaemon(true);
            return thread;
        });
    }
}
