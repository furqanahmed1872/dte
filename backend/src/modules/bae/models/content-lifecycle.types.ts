import { type ContentLifecycleControlState, type ContentLifecycleState, type PermissionLevel, type TransitionActorType } from './enums';

export type UserActor = {
  type: typeof TransitionActorType.USER;
  userId: string;
  permissionLevel: PermissionLevel;
};

export type AiActor = {
  type: typeof TransitionActorType.AI;
  agent: string;
};

export type SystemActor = {
  type: typeof TransitionActorType.SYSTEM;
  agent?: string;
};

/** Who/what is requesting a transition — every transition must carry one of these. */
export type TransitionActor = UserActor | AiActor | SystemActor;

export type TransitionRequest = {
  topicId: string;
  toState: ContentLifecycleState;
  actor: TransitionActor;
  reason?: string;
};

export type EnterControlStateRequest = {
  topicId: string;
  controlState: ContentLifecycleControlState;
  reason: string;
  actor: TransitionActor;
};

export type ClearControlStateRequest = {
  topicId: string;
  actor: UserActor;
  reason?: string;
};
