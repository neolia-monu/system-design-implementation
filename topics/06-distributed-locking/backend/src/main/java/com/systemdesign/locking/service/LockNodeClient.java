package com.systemdesign.locking.service;

import com.systemdesign.locking.dto.ApiDtos.NodeHealthStatus;
import com.systemdesign.locking.dto.ApiDtos.RedisLockEntry;

import java.util.List;

public interface LockNodeClient {

    int getIndex();

    String getName();

    String getHost();

    int getPort();

    boolean isPartitioned();

    void setPartitioned(boolean partitioned);

    boolean acquire(String key, String value, long leaseMs);

    boolean renew(String key, String value, long leaseMs);

    boolean release(String key, String value);

    NodeHealthStatus health();

    List<RedisLockEntry> listLocks(String pattern);
}
