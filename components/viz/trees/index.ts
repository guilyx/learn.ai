/**
 * Visuals for the "trees" chapter (decision trees and random forests).
 * Every component exported here is usable by name inside the chapter's MDX.
 */
import { PenguinTree } from "./PenguinTree";
import { GiniMeter } from "./GiniMeter";
import { SplitScanner } from "./SplitScanner";
import { DepthExplorer } from "./DepthExplorer";
import { BootstrapBag } from "./BootstrapBag";
import { ForestVote } from "./ForestVote";

export const viz = { PenguinTree, GiniMeter, SplitScanner, DepthExplorer, BootstrapBag, ForestVote };
