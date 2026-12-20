export interface ChecklistItem {
  id: string;
  step: number;
  title: string;
  description: string;
  hint: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const CHECKLIST_ITEMS: ChecklistItem[] = [
  {
    id: "competing-consumers",
    step: 1,
    title: "Observe Competing Consumers Load-Sharing",
    description:
      "Keep routing mode on COMPETING_CONSUMERS, send a burst of 12 normal orders, and check the consumer breakdown.",
    hint: "Because prefetch=1 with manual ACK, two workers pull orders one at a time so each message is handled exactly once.",
  },
  {
    id: "pub-sub-fanout",
    step: 2,
    title: "Switch to Pub/Sub Fanout Broadcast",
    description:
      "Toggle routing mode to PUB_SUB_FANOUT, publish 2 orders, and verify both audit and analytics subscribers incremented.",
    hint: "orders.fanout ignores routing keys and copies every message into both audit.queue and analytics.queue.",
  },
  {
    id: "backpressure-burst",
    step: 3,
    title: "Create & Drain Backpressure",
    description:
      "Pause consumers in the header, fire a burst of 15 orders, inspect orders.queue depth stacking, then Resume Consumers.",
    hint: "Pausing listener containers keeps messages safely queued inside RabbitMQ instead of overwhelming downstream workers.",
  },
  {
    id: "poison-dlq",
    step: 4,
    title: "Trace a Poison Pill to the DLQ",
    description:
      "Publish a poison pill message and watch it retry with exponential backoff until RabbitMQ routes it to orders.dlq.",
    hint: "On the final failure, basicNack(deliveryTag, false, false) triggers orders.dlx using x-dead-letter-routing-key.",
  },
  {
    id: "dlq-replay",
    step: 5,
    title: "Inspect & Replay from the DLQ",
    description:
      "Open the DLQ & Message Inspector tab, inspect the rejected JSON payload, and click Replay All with Clear Poison checked.",
    hint: "Peeking uses basicGet + basicNack(requeue=true) so inspecting never drops messages from orders.dlq.",
  },
  {
    id: "idempotency-lab",
    step: 6,
    title: "Compare Idempotency OFF vs ON",
    description:
      "In Backpressure & Failure Labs, run duplicate delivery with Idempotency OFF (double-processed) and then ON (DEDUPLICATED).",
    hint: "Message brokers guarantee at-least-once delivery; a PostgreSQL PRIMARY KEY on idempotency_key makes processing effectively once.",
  },
];

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: "q1",
    question:
      "In RabbitMQ, what is the key difference between a DirectExchange and a FanoutExchange?",
    options: [
      "DirectExchange drops unacknowledged messages; FanoutExchange persists them.",
      "DirectExchange routes by matching the binding/routing key; FanoutExchange broadcasts to every bound queue ignoring routing keys.",
      "FanoutExchange only allows one consumer per queue.",
      "DirectExchange requires polling; FanoutExchange uses webhooks.",
    ],
    correctIndex: 1,
    explanation:
      "orders.direct delivers messages to queues whose binding key matches order.created, whereas orders.fanout copies every message into both audit.queue and analytics.queue regardless of routing key.",
  },
  {
    id: "q2",
    question:
      "Why does this lab configure prefetchCount = 1 on the competing consumers listener factory?",
    options: [
      "To enforce FIFO ordering across multiple nodes.",
      "To disable manual acknowledgments.",
      "To ensure fair dispatch so a slow worker doesn't hoard buffered messages while another worker sits idle.",
      "To reduce the maximum size of each AMQP payload.",
    ],
    correctIndex: 2,
    explanation:
      "With prefetch=1, RabbitMQ withholds the next message from a worker until it sends basicAck/basicNack for the current one, preventing head-of-line hoarding.",
  },
  {
    id: "q3",
    question:
      "What happens when a listener calls channel.basicNack(deliveryTag, false, false) on orders.queue?",
    options: [
      "The message is immediately put back at the front of orders.queue.",
      "The broker pauses the entire queue for 60 seconds.",
      "The message is rejected without requeue and routed via x-dead-letter-exchange (orders.dlx) to orders.dlq.",
      "The message is silently discarded even when a DLX is configured.",
    ],
    correctIndex: 2,
    explanation:
      "Setting requeue=false triggers dead-lettering when x-dead-letter-exchange is declared on the queue, preventing infinite poison-pill retry loops.",
  },
  {
    id: "q4",
    question:
      "Why is exponential backoff preferred over immediate tight-loop retries for transient failures?",
    options: [
      "It guarantees zero message duplication.",
      "It gives failing downstream dependencies breathing room to recover instead of amplifying traffic into a retry storm.",
      "It bypasses the need for a Dead Letter Queue.",
      "It increases broker memory usage intentionally.",
    ],
    correctIndex: 1,
    explanation:
      "Exponential backoff (e.g. baseBackoffMs * 2^(attempt-1)) spaces out retries so struggling services can recover instead of getting slammed simultaneously.",
  },
  {
    id: "q5",
    question:
      "Most message queues (including RabbitMQ with manual ACK) provide what delivery guarantee by default?",
    options: [
      "Exactly-once delivery",
      "At-least-once delivery",
      "At-most-zero delivery",
      "Strongly consistent linearizable delivery",
    ],
    correctIndex: 1,
    explanation:
      "If a consumer crashes after executing side effects but before sending basicAck, the broker redelivers the message—making idempotent consumers essential.",
  },
  {
    id: "q6",
    question:
      "How does PostgreSQL enforce idempotency under concurrent duplicate deliveries in this lab?",
    options: [
      "By comparing timestamps in memory inside the producer.",
      "By setting RabbitMQ delivery mode to non-persistent.",
      "By enforcing a PRIMARY KEY / UNIQUE constraint on idempotency_key inside the idempotency_keys table.",
      "By hashing the consumer's thread name.",
    ],
    correctIndex: 2,
    explanation:
      "An atomic insert against a unique constraint guarantees only the first worker claims the key; concurrent or replayed duplicates fail the constraint and are ACKed as DEDUPLICATED.",
  },
  {
    id: "q7",
    question:
      "Why does inspecting orders.dlq use basicGet(..., autoAck=false) followed by basicNack(tag, false, true)?",
    options: [
      "To delete corrupted messages automatically.",
      "To trigger a replay back to orders.direct.",
      "To peek at message bodies non-destructively so they remain safely requeued in orders.dlq.",
      "To increase the x-first-death-reason header value.",
    ],
    correctIndex: 2,
    explanation:
      "Auto-acking would drain the DLQ on inspection. Requeuing each peeked delivery tag in a finally block preserves the queue contents.",
  },
  {
    id: "q8",
    question:
      "When replaying a poison-pill message from orders.dlq, what happens if you do NOT clear the poison flag (and the bug isn't fixed)?",
    options: [
      "It succeeds immediately on replay.",
      "It exhausts maxRetries again and boomerangs right back into orders.dlq.",
      "It gets converted into a fanout message.",
      "It bypasses Postgres completely.",
    ],
    correctIndex: 1,
    explanation:
      "DLQ replay should only happen after fixing the root cause (or fixing the payload); otherwise the message deterministically fails and re-enters the DLQ.",
  },
  {
    id: "q9",
    question:
      "How does pausing consumers demonstrate backpressure?",
    options: [
      "Producers receive HTTP 503 immediately for every request.",
      "Messages buffer durably inside RabbitMQ queues instead of saturating downstream workers and Postgres connections.",
      "RabbitMQ deletes excess messages once the queue passes 5 items.",
      "The frontend stops polling health endpoints.",
    ],
    correctIndex: 1,
    explanation:
      "Durable queues absorb traffic spikes and decouple producer rate from consumer capacity, letting workers drain backlog at a controlled pace on resume.",
  },
  {
    id: "q10",
    question:
      "In the competing consumers vs pub/sub fanout comparison, sending 10 orders produces how many total consumer deliveries?",
    options: [
      "10 in competing consumers, 10 in fanout.",
      "20 in competing consumers, 10 in fanout.",
      "10 in competing consumers (split across workers), 20 in fanout (10 to audit + 10 to analytics).",
      "0 in both until manually replayed.",
    ],
    correctIndex: 2,
    explanation:
      "Work queues distribute each message to one competing consumer (10 total), whereas fanout delivers a copy to every bound subscriber queue (10 audit + 10 analytics = 20).",
  },
];
