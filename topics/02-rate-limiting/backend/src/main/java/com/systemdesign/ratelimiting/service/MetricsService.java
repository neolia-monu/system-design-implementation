package com.systemdesign.ratelimiting.service;

import com.systemdesign.ratelimiting.model.Algorithm;
import com.systemdesign.ratelimiting.model.MetricsModels.AlgorithmStat;
import com.systemdesign.ratelimiting.model.MetricsModels.CommandLogEntry;
import com.systemdesign.ratelimiting.model.MetricsModels.LatencyPoint;
import com.systemdesign.ratelimiting.model.MetricsModels.MetricsResponse;
import com.systemdesign.ratelimiting.model.MetricsModels.TimelineBucket;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;

@Service
public class MetricsService {

    private static final int MAX_LATENCY_POINTS = 120;
    private static final int MAX_COMMAND_LOG = 80;
    private static final int MAX_TIMELINE_BUCKETS = 30;
    private static final DateTimeFormatter BUCKET_FMT = DateTimeFormatter.ofPattern("HH:mm:ss").withZone(ZoneOffset.UTC);

    private final AtomicLong seqCounter = new AtomicLong(0);
    private final AtomicLong cmdSeqCounter = new AtomicLong(0);

    private long allowed = 0;
    private long rejected = 0;
    private long bypassed = 0;
    private double latencySumMs = 0.0;

    private final Map<Algorithm, MutableAlgoStat> perAlgo = new EnumMap<>(Algorithm.class);
    private final Deque<LatencyPoint> latencySeries = new ArrayDeque<>();
    private final Deque<CommandLogEntry> commandLog = new ArrayDeque<>();
    private final Map<String, MutableBucket> timelineBuckets = new LinkedHashMap<>();

    public MetricsService() {
        for (Algorithm a : Algorithm.values()) {
            perAlgo.put(a, new MutableAlgoStat());
        }
    }

    public synchronized void recordDecision(Algorithm algorithm, boolean isAllowed, boolean isBypassed, double latencyMs) {
        String nowIso = Instant.now().toString();
        String bucketLabel = BUCKET_FMT.format(Instant.now());

        if (isBypassed) {
            bypassed++;
        } else if (isAllowed) {
            allowed++;
        } else {
            rejected++;
        }
        latencySumMs += latencyMs;

        MutableAlgoStat stat = perAlgo.computeIfAbsent(algorithm, k -> new MutableAlgoStat());
        if (isBypassed) {
            stat.bypassed++;
        } else if (isAllowed) {
            stat.allowed++;
        } else {
            stat.rejected++;
        }
        stat.latencySum += latencyMs;
        stat.count++;

        long seq = seqCounter.incrementAndGet();
        latencySeries.addLast(new LatencyPoint(seq, nowIso, algorithm, round2(latencyMs), isAllowed, isBypassed));
        while (latencySeries.size() > MAX_LATENCY_POINTS) {
            latencySeries.removeFirst();
        }

        MutableBucket bucket = timelineBuckets.computeIfAbsent(bucketLabel, k -> new MutableBucket());
        if (isBypassed) {
            bucket.bypassed++;
        } else if (isAllowed) {
            bucket.allowed++;
        } else {
            bucket.rejected++;
        }
        while (timelineBuckets.size() > MAX_TIMELINE_BUCKETS) {
            String firstKey = timelineBuckets.keySet().iterator().next();
            timelineBuckets.remove(firstKey);
        }
    }

    public synchronized void recordCommand(String command, String key, String result, double durationMs) {
        long seq = cmdSeqCounter.incrementAndGet();
        commandLog.addFirst(new CommandLogEntry(
                seq,
                Instant.now().toString(),
                command,
                key,
                result,
                round2(durationMs)
        ));
        while (commandLog.size() > MAX_COMMAND_LOG) {
            commandLog.removeLast();
        }
    }

    public synchronized MetricsResponse snapshot() {
        long total = allowed + rejected + bypassed;
        double rejectionRate = total == 0 ? 0.0 : round2((rejected * 100.0) / total);
        double avgLatency = total == 0 ? 0.0 : round2(latencySumMs / total);

        Map<Algorithm, AlgorithmStat> algoStats = new EnumMap<>(Algorithm.class);
        for (Algorithm a : Algorithm.values()) {
            MutableAlgoStat s = perAlgo.get(a);
            double avg = s.count == 0 ? 0.0 : round2(s.latencySum / s.count);
            algoStats.put(a, new AlgorithmStat(s.allowed, s.rejected, s.bypassed, avg));
        }

        List<TimelineBucket> timeline = new ArrayList<>();
        for (Map.Entry<String, MutableBucket> entry : timelineBuckets.entrySet()) {
            MutableBucket b = entry.getValue();
            timeline.add(new TimelineBucket(entry.getKey(), b.allowed, b.rejected, b.bypassed));
        }

        return new MetricsResponse(
                total,
                allowed,
                rejected,
                bypassed,
                rejectionRate,
                avgLatency,
                algoStats,
                new ArrayList<>(latencySeries),
                new ArrayList<>(commandLog),
                timeline
        );
    }

    public synchronized void reset() {
        allowed = 0;
        rejected = 0;
        bypassed = 0;
        latencySumMs = 0.0;
        for (MutableAlgoStat s : perAlgo.values()) {
            s.allowed = 0;
            s.rejected = 0;
            s.bypassed = 0;
            s.latencySum = 0.0;
            s.count = 0;
        }
        latencySeries.clear();
        commandLog.clear();
        timelineBuckets.clear();
    }

    private static double round2(double v) {
        return Math.round(v * 100.0) / 100.0;
    }

    private static final class MutableAlgoStat {
        long allowed;
        long rejected;
        long bypassed;
        double latencySum;
        long count;
    }

    private static final class MutableBucket {
        long allowed;
        long rejected;
        long bypassed;
    }
}
