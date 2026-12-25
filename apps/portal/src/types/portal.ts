export type TopicId =
  | "01-caching"
  | "02-rate-limiting"
  | "03-load-balancing"
  | "04-consistent-hashing"
  | "05-message-queues"
  | "06-distributed-locking"
  | "07-sharding";

export type AccentColor =
  | "emerald"
  | "amber"
  | "sky"
  | "violet"
  | "rose"
  | "cyan"
  | "indigo";

export type ViewId = "overview" | "matrix" | "library" | "quiz" | TopicId;

export type TextScale = "md" | "lg" | "xl";

export type ResourceType = "VIDEO" | "PAPER" | "BLOG" | "DOCS" | "BOOK";

export type ResourceDifficulty = "CORE" | "DEEP_DIVE";

export type ScenarioId =
  | "stampede"
  | "penetration"
  | "boundary-spike"
  | "failover"
  | "join-shard4"
  | "poison-pill"
  | "gc-split-brain"
  | "replication-lag";

export interface TopicMeta {
  id: TopicId;
  num: string;
  title: string;
  shortTitle: string;
  tagline: string;
  accent: AccentColor;
  apiPort: number;
  uiPort: number;
  infraPorts: string;
  bottleneckSolved: string;
  coreAlgorithms: string[];
  consistencyModel: string;
  consistencyRank: number;
  backingInfra: string;
  springTech: string;
  failureModes: string[];
  keyTakeaway: string;
  complexityScore: number;
  defaultScenario?: {
    id: ScenarioId;
    label: string;
  };
}

export interface QuizQuestion {
  id: string;
  topicId: TopicId;
  difficulty: "Intermediate" | "Advanced" | "Principal";
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export interface LearningResource {
  id: string;
  topicId: TopicId;
  title: string;
  author: string;
  type: ResourceType;
  difficulty: ResourceDifficulty;
  duration: string;
  url?: string;
  summary: string;
  keyTakeaway: string;
  featured?: boolean;
}

export interface TopicGuide {
  topicId: TopicId;
  overview: string[];
  requestFlow: string[];
  rulesOfThumb: { metric: string; value: string; note: string }[];
  caseStudy: { company: string; title: string; summary: string };
  whenToUse: string[];
  whenNotToUse: string[];
  interviewQA: { question: string; answer: string }[];
}

export interface MasteryProgress {
  version: 1;
  completedTopics: TopicId[];
  quizAnswers: Record<string, number>;
  completedResources: string[];
  bookmarkedResources: string[];
  updatedAt: string;
}

export interface PendingScenario {
  topicId: TopicId;
  scenario: ScenarioId;
  nonce: number;
}
