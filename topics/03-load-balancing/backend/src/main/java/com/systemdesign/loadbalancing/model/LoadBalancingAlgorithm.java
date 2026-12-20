package com.systemdesign.loadbalancing.model;

public enum LoadBalancingAlgorithm {
    ROUND_ROBIN,
    WEIGHTED_ROUND_ROBIN,
    LEAST_CONNECTIONS,
    IP_HASH,
    SPRING_CLOUD_LB
}
