/**
 * Visuals for the "backpropagation" chapter.
 * Every component exported here is usable by name inside this chapter's MDX.
 */
import { ForwardPassGraph } from "./ForwardPassGraph";
import { SlopeZoom } from "./SlopeZoom";
import { NudgeChain } from "./NudgeChain";
import { BackwardPassGraph } from "./BackwardPassGraph";

export const viz = { ForwardPassGraph, SlopeZoom, NudgeChain, BackwardPassGraph };
