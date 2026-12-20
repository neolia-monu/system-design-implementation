package com.systemdesign.loadbalancing;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class LoadBalancingLabApplication {
    public static void main(String[] args) {
        SpringApplication.run(LoadBalancingLabApplication.class, args);
    }
}
