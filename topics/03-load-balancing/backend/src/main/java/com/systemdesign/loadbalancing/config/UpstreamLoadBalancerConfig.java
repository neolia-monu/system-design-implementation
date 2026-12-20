package com.systemdesign.loadbalancing.config;

import com.systemdesign.loadbalancing.model.UpstreamNodeState;
import com.systemdesign.loadbalancing.service.NodeRegistry;
import org.springframework.cloud.client.DefaultServiceInstance;
import org.springframework.cloud.client.ServiceInstance;
import org.springframework.cloud.loadbalancer.core.ServiceInstanceListSupplier;
import org.springframework.context.annotation.Bean;
import reactor.core.publisher.Flux;

import java.util.List;
import java.util.Map;

/**
 * Custom Spring Cloud LoadBalancer specification scoped ONLY to "upstream-pool".
 * Intentionally NOT annotated with @Configuration so component scanning does not
 * apply it globally to unrelated LoadBalancerClient service IDs.
 */
public class UpstreamLoadBalancerConfig {

    public static final String SERVICE_ID = "upstream-pool";

    @Bean
    public ServiceInstanceListSupplier upstreamServiceInstanceListSupplier(NodeRegistry nodeRegistry) {
        return new ServiceInstanceListSupplier() {
            @Override
            public String getServiceId() {
                return SERVICE_ID;
            }

            @Override
            public Flux<List<ServiceInstance>> get() {
                List<ServiceInstance> instances = nodeRegistry.getHealthyNodes().stream()
                        .map(this::toServiceInstance)
                        .toList();
                return Flux.just(instances);
            }

            private ServiceInstance toServiceInstance(UpstreamNodeState node) {
                return new DefaultServiceInstance(
                        node.getId(),
                        SERVICE_ID,
                        node.getHost(),
                        node.getPort(),
                        false,
                        Map.of(
                                "nodeId", node.getId(),
                                "zone", node.getZone(),
                                "weight", String.valueOf(node.getWeight())
                        )
                );
            }
        };
    }
}
