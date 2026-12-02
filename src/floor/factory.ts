import { factoryOf, type State, taskOfBranch } from '@agent-works/core';
import type { SnapshotActionLike, SnapshotLike } from './model.ts';

/**
 * `/f/<factory>/` shows one factory: its boxes, PRs, shipments and action items. The crew, paused workers and blocked
 * websites belong to the machine, so every factory shows them. This is a view, not an access rule.
 */

const FACTORY_PATH = /^\/f\/([a-z0-9][a-z0-9-]*)(?:\/|$)/;

export const factoryOfPath = (pathname: string): string | null => FACTORY_PATH.exec(pathname)?.[1] ?? null;

export const inFactory = (factory: string | null, task: string): boolean =>
  factory === null || factoryOf(task) === factory;

const only = <T>(record: Readonly<Record<string, T>>, keep: (value: T, key: string) => boolean): Record<string, T> =>
  Object.fromEntries(Object.entries(record).filter(([key, value]) => keep(value, key)));

/** The tasks an alert is about: a shipment's members, the task of a PR key `repo#n@aw/f/t`, or the task itself. */
const tasksOf = (state: State, subject: string): readonly string[] => {
  const shipment = Object.hasOwn(state.shipments, subject) ? state.shipments[subject] : undefined;
  if (shipment !== undefined) return shipment.members;
  const at = subject.indexOf('@');
  const task = at < 0 ? subject : taskOfBranch(subject.slice(at + 1));
  return task?.includes('/') ? [task] : [];
};

export const scopeSnapshot = (snapshot: SnapshotLike, factory: string): SnapshotLike => {
  const { state } = snapshot;
  const mine = (task: string) => inFactory(factory, task);
  // An item that names no task is the machine's, so no factory hides it.
  const shown = (action: SnapshotActionLike): boolean => {
    if (action.task !== undefined) return mine(action.task);
    const tasks = action.subject === undefined ? [] : tasksOf(state, action.subject);
    return tasks.length === 0 || tasks.some(mine);
  };
  return {
    ...snapshot,
    state: {
      ...state,
      boxes: only(state.boxes, (box) => mine(box.id)),
      changes: only(state.changes, (change) => {
        const task = taskOfBranch(change.branch);
        return task !== null && mine(task);
      }),
      shipments: only(state.shipments, (shipment) => shipment.members.some(mine)),
    },
    ...(snapshot.actions === undefined ? {} : { actions: snapshot.actions.filter(shown) }),
  };
};
