import { ReviewContext, ReviewIssue } from "../core/types.js";
import { runPerformanceRules } from "./perfRules.js";
import { runSecurityRules } from "./securityRules.js";
import { runQualityRules } from "./qualityRules.js";

export function runRuleEngine(ctx: ReviewContext): ReviewIssue[] {
  return [
    ...runPerformanceRules(ctx),
    ...runSecurityRules(ctx),
    ...runQualityRules(ctx),
  ];
}
