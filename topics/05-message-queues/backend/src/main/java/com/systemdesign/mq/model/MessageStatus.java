package com.systemdesign.mq.model;

public enum MessageStatus {
    QUEUED,
    PROCESSING,
    PROCESSED,
    RETRYING,
    DEAD_LETTERED,
    DEDUPLICATED,
    REPLAYED
}
