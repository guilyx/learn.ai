/**
 * Visuals for the "attention" chapter.
 * Every component exported here is usable by name inside this chapter's MDX.
 */
import { BankContext } from "./BankContext";
import { QKVStepper } from "./QKVStepper";
import { AttentionSoftmax } from "./AttentionSoftmax";
import { TransformerBlockDiagram } from "./TransformerBlockDiagram";
import { AttentionHeads } from "./AttentionHeads";

export const viz = { BankContext, QKVStepper, AttentionSoftmax, TransformerBlockDiagram, AttentionHeads };
