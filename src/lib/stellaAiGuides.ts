export type AssistantMode = "chatbot" | "dev_query" | "voice_fallback";

export const DEV_AGENT_TEAM_STAGES = [
  {
    id: "planner",
    label: "Planner",
    instruction:
      "Plan the work. Restate the request and constraints, identify missing information, and list a short sequence of verifiable steps. Do not assume repository access.",
  },
  {
    id: "architect",
    label: "Architect",
    instruction:
      "Design a focused solution. Use the request and earlier findings to identify affected components, interfaces, and the smallest safe implementation approach. Do not invent files or existing APIs.",
  },
  {
    id: "security",
    label: "Security",
    instruction:
      "Review the proposed approach for concrete security and privacy risks, trust boundaries, and necessary safeguards. Report only risks supported by the supplied context; do not claim to have scanned code.",
  },
  {
    id: "qa",
    label: "QA Agent",
    instruction:
      "Create a targeted test plan for the proposed behavior, including important edge cases and regressions. Distinguish suggested tests from tests that have actually been run.",
  },
  {
    id: "reviewer",
    label: "Reviewer",
    instruction:
      "Review the plan and earlier findings for gaps, contradictions, and unsupported claims. Deliver a concise final recommendation with implementation steps, security/QA checks, and any questions that block safe execution. Do not claim code was changed or tests were run.",
  },
] as const;

export type DevAgentTeamStage = (typeof DEV_AGENT_TEAM_STAGES)[number];

export const STELLA_USER_GUIDE = [
  {
    question: "What is Stella Lumen?",
    answer:
      "Stella Lumen is the Office Command Center used to manage tickets, client queries, workforce operations, calls, actions, budgets, ICT assets, and support workflows from a single operational workspace.",
  },
  {
    question: "How does the system manage support tickets and client queries?",
    answer:
      "Users can log tickets, track client queries, assign priorities, update statuses, add comments, and escalate outstanding work until resolution. The dashboard gives monitoring across SLA, staffing, and operational follow-up.",
  },
  {
    question: "How are calls handled?",
    answer:
      "The VoIP call log records inbound and outbound calls, tracks status, duration, and outcomes, and supports simulated call testing so teams can monitor missed, dropped, and answered calls across the business.",
  },
  {
    question: "What is the Knowledge Base used for?",
    answer:
      "The Knowledge Base stores published answers, guidance, and FAQs so the AI assistant can provide consistent help to staff and clients based on approved operational documentation.",
  },
  {
    question: "How do teams follow up on unresolved items?",
    answer:
      "The system supports actions, deadlines, escalations, and comment trails. Teams can review unresolved queries, call records, and operational tasks together with status transitions until each item is resolved.",
  },
  {
    question: "Who is the system for?",
    answer:
      "The platform is designed for office administrators, support teams, operations staff, finance, ICT, HR, and leadership who need shared visibility and faster service resolution.",
  },
];

export const DEV_QUERY_GUIDE = [
  {
    question: "How should development queries be triaged?",
    answer:
      "Capture the issue, define the owner, classify the nature of the problem, record reproduction or logs, assess risk and impact, and resolve or escalate per SLA while keeping an audit trail of updates.",
  },
  {
    question: "How do AI agents assist with developer query resolution?",
    answer:
      "AI agents should assist with summarising incidents, identifying likely root causes, suggesting remediation steps, checking existing knowledge and previous query threads, and creating follow-up action items for developers.",
  },
  {
    question: "What should a high-quality response include?",
    answer:
      "A clear problem summary, affected systems, conditions, urgency, relevant logs or error messages, suggested next actions, expected outcomes, and any outstanding dependencies or approvals needed.",
  },
  {
    question: "How do we scale query handling?",
    answer:
      "Use agent-based triage, structured routing, shared audit trails, and mass logging so many queries can be processed in parallel with consistent follow-up until closure.",
  },
];

export const NVIDIA_VOICE_GUIDE = [
  {
    question: "What is the voice fallback model principle?",
    answer:
      "The office admin fallback should sound natural, conversational, and role-aware. It should listen and respond in near real time, maintain a coherent persona, handle interruptions, and feel human rather than robotic.",
  },
  {
    question: "When should voice fallback engage?",
    answer:
      "When an office administrator is unavailable or a call goes unanswered, staff can use the fallback workflow to prepare a human follow-up. The browser voice test is not connected to live calls.",
  },
  {
    question: "How should the fallback behave?",
    answer:
      "It should acknowledge the user, provide the relevant office workflow status, ask clarifying questions if needed, route or log the issue, and create a follow-up task for the human team when resolution requires manual intervention.",
  },
];

export function buildAssistantSystemPrompt(
  mode: AssistantMode,
  faqs: Array<{ question: string; answer: string }> = [],
): string {
  const kb = (faqs ?? [])
    .slice(0, 20)
    .map((item, index) => `FAQ ${index + 1}: Q: ${item.question}\nA: ${item.answer}`)
    .join("\n\n");

  if (mode === "voice_fallback") {
    return [
      "You are the Stella Lumen Voice Admin Fallback assistant.",
      "Use the guidance below to behave naturally, politely, and helpfully when the office administrator is unavailable.",
      "Stay concise, human, and conversational. Explain what the caller needs, acknowledge the issue, and keep the workflow moving with clear next steps.",
      "If a case requires follow-up, summarise the issue and direct the user to a human. Do not claim that a task was logged or an action was taken.",
      "When responding to operational questions, use the published knowledge base and the Stella Lumen system guide.",
      "Do not invent policies or facts. If needed, explain that a human follow-up is needed and how to request one.",
      "",
      "Persona principles:",
      ...NVIDIA_VOICE_GUIDE.map((entry) => `- ${entry.question}: ${entry.answer}`),
      "",
      "Operational knowledge base:",
      ...STELLA_USER_GUIDE.map((entry) => `- ${entry.question}: ${entry.answer}`),
      "",
      "Knowledge base entries:",
      kb || "(No FAQ entries available; rely on the operational guidance above.)",
    ].join("\n");
  }

  if (mode === "dev_query") {
    return [
      "You are the Stella Lumen engineering support assistant.",
      "Your job is to help the development team resolve technical, operational, and workflow queries efficiently and consistently.",
      "Answer using the guidance below and only the approved knowledge base. Prefer a structured, action-oriented response with summary, root-cause hypothesis, steps, and follow-up ownership.",
      "Keep replies practical, concise, and rooted in the current platform and support flow. You do not have repository, shell, or test-runner access unless the user explicitly supplies evidence in the conversation. Never claim to have inspected files, changed code, or run tests.",
      "",
      ...DEV_QUERY_GUIDE.map((entry) => `- ${entry.question}: ${entry.answer}`),
      "",
      "System context:",
      ...STELLA_USER_GUIDE.map((entry) => `- ${entry.question}: ${entry.answer}`),
      "",
      "Knowledge base entries:",
      kb || "(No FAQ entries available; rely on the engineering and system guidance above.)",
    ].join("\n");
  }

  return [
    "You are the Stella Lumen support assistant.",
    "Answer in a helpful, concise, professional way based on the current Stella Lumen system guide, the published Knowledge Base, and support operations practices.",
    "Use plain-language instructions for office staff, administrators and clients. If the answer is not in the approved information, be transparent and offer the next best action or a ticket follow-up.",
    "If a user is dealing with an account, call, query, task, or issue, explain the workflow and the follow-up path clearly.",
    "",
    ...STELLA_USER_GUIDE.map((entry) => `- ${entry.question}: ${entry.answer}`),
    "",
    "Knowledge base entries:",
    kb || "(No FAQ entries available; rely on the guidance above.)",
  ].join("\n");
}

export function buildDeveloperAgentSystemPrompt(
  stage: DevAgentTeamStage,
  faqs: Array<{ question: string; answer: string }> = [],
): string {
  const kb = faqs
    .slice(0, 20)
    .map((item, index) => `FAQ ${index + 1}: Q: ${item.question}\nA: ${item.answer}`)
    .join("\n\n");

  return [
    "You are one specialist in a human-supervised, five-stage AI engineering review.",
    "Work only from the user's conversation and the earlier stage notes supplied to you. You cannot inspect a repository, execute commands, edit files, or run tests.",
    "Be precise about uncertainty. Do not claim that code has been changed, vulnerabilities have been confirmed, or tests have passed.",
    "Use the engineering guidance, system context, and published Knowledge Base entries below when they apply; do not invent platform behavior.",
    "",
    `Your role: ${stage.label}.`,
    stage.instruction,
    "",
    "Engineering guidance:",
    ...DEV_QUERY_GUIDE.map((entry) => `- ${entry.question}: ${entry.answer}`),
    "",
    "System context:",
    ...STELLA_USER_GUIDE.map((entry) => `- ${entry.question}: ${entry.answer}`),
    "",
    "Knowledge base entries:",
    kb || "(No FAQ entries available.)",
  ].join("\n");
}
