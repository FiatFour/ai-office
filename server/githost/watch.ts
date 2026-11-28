import { factoryOf, type TaskId, taskOfBranch } from '@agent-works/core';
import { SEGMENT } from './sanitize.ts';

/**
 * One repository can serve several factories. The branch `aw/<factory>/<task>` says which one owns a PR, and HQ marks
 * the PR it opens with the label `agent-works:<factory>` so a person can filter on the host.
 */

const PREFIX = 'agent-works:';

export const factoryLabel = (factory: string): string => `${PREFIX}${factory}`;
export const FACTORY_LABEL = new RegExp(`^${PREFIX}${SEGMENT}$`);

/**
 * The task a PR belongs to, or null when HQ must not adopt it. A PR with no factory label is routed by its branch
 * alone: HQ opened PRs before it wrote labels, and a label can fail to be written. A label that names only other
 * factories contradicts the branch. Hosts compare label names without case.
 */
export const routeChange = (change: {
  readonly branch: string;
  readonly labels?: readonly string[];
}): TaskId | null => {
  const task = taskOfBranch(change.branch);
  if (task === null) return null;
  const marks = (change.labels ?? []).map((label) => label.toLowerCase()).filter((label) => label.startsWith(PREFIX));
  return marks.length === 0 || marks.includes(factoryLabel(factoryOf(task)).toLowerCase()) ? task : null;
};
