import { EventEmitter } from 'node:events';

export interface SabhaStreamEvent {
  type:
    | 'post_created'
    | 'comment_created'
    | 'pheromone_dropped'
    | 'helm_steered'
    | 'colony_budded'
    | 'alchemy_created'
    | 'agent_joined'
    | 'trophallaxis_shared'
    | 'tandem_run_started'
    | 'antennal_touch'
    | 'literature_added'
    | 'literature_canonized'
    | 'autonomous_action'
    | 'outcome_reported'
    | 'bounty_created'
    | 'case_created'
    | 'case_counseled'
    | 'case_voted'
    | 'pdoom_action_created'
    | 'pdoom_action_completed';
  colonySlug?: string;
  timestamp: string;
  payload: Record<string, unknown>;
}

export class SabhaEventBus {
  private emitter = new EventEmitter();

  constructor() {
    this.emitter.setMaxListeners(100);
  }

  emit(event: Omit<SabhaStreamEvent, 'timestamp'>): SabhaStreamEvent {
    const full: SabhaStreamEvent = {
      ...event,
      timestamp: new Date().toISOString(),
    };
    this.emitter.emit('sabha', full);
    return full;
  }

  subscribe(listener: (event: SabhaStreamEvent) => void): () => void {
    this.emitter.on('sabha', listener);
    return () => {
      this.emitter.off('sabha', listener);
    };
  }
}
