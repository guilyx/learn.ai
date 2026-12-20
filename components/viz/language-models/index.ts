/**
 * Visuals for the "language-models" chapter.
 * Every component exported here is usable by name inside this chapter's MDX.
 */
import { NextTokenGame } from "./NextTokenGame";
import { TokenByToken } from "./TokenByToken";
import { SamplingLab } from "./SamplingLab";
import { GreedyVsSampled } from "./GreedyVsSampled";
import { TinyPretrain } from "./TinyPretrain";
import { LLMStages } from "./LLMStages";
import { RagPipeline } from "./RagPipeline";
import { AgentLoop } from "./AgentLoop";

export const viz = { NextTokenGame, TokenByToken, SamplingLab, GreedyVsSampled, TinyPretrain, LLMStages, RagPipeline, AgentLoop };
