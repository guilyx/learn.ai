import type { Outcome } from "@/components/showcase/types";

export const OUTCOME: Outcome = {
  build: "A self-attention layer",
  result: "Shows where each word looks. Even before any learning, the first “the” in “the cat sat on the mat” attends more to the other “the” (37%) than to itself (31%).",
  uses: ["Machine translation", "Chatbots and text generation", "Vision transformers for images"],
};
