/**
 * Visuals for the "classification" chapter.
 * Every component exported here is usable by name inside this chapter's MDX.
 */
import { SigmoidSquash } from "./SigmoidSquash";
import { SigmoidFit } from "./SigmoidFit";
import { LogLoss } from "./LogLoss";
import { BoundaryPlayground } from "./BoundaryPlayground";
import { ThresholdLab } from "./ThresholdLab";

export const viz = { SigmoidSquash, SigmoidFit, LogLoss, BoundaryPlayground, ThresholdLab };
