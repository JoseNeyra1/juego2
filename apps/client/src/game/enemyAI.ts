export type EnemyKind = 'MELEE' | 'RANGED';

export type EnemyState =
  | 'PATROL'
  | 'ALERT'
  | 'CHASE'
  | 'TELEGRAPH'
  | 'ATTACK'
  | 'RECOVER';

export interface EnemyBlackboard {
  distX: number;
  distY: number;
  dist: number;
  facingToPlayer: number;
  canSeePlayer: boolean;
  lastKnownPlayerX: number | null;
}

export interface EnemyBrain {
  kind: EnemyKind;
  state: EnemyState;
  stateTimer: number;
  knockbackTimer: number;
  dir: number;
  patrolMinX: number;
  patrolMaxX: number;
  blackboard: EnemyBlackboard;
}

export interface EnemyStepDecision {
  vx: number;
  dir: number;
  state: EnemyState;
  showAlertBadge: boolean;
  showTelegraphTint: boolean;
  triggerShoot: boolean;
  triggerLunge: boolean;
}

export function createEnemyBrain(
  kind: EnemyKind,
  patrolMinX: number,
  patrolMaxX: number
): EnemyBrain {
  return {
    kind,
    state: 'PATROL',
    stateTimer: 0,
    knockbackTimer: 0,
    dir: 1,
    patrolMinX,
    patrolMaxX,
    blackboard: {
      distX: 999,
      distY: 999,
      dist: 999,
      facingToPlayer: 1,
      canSeePlayer: false,
      lastKnownPlayerX: null
    }
  };
}

function transitionTo(brain: EnemyBrain, next: EnemyState): void {
  if (brain.state === next) return;
  brain.state = next;
  brain.stateTimer = 0;
}

/**
 * FSM desacoplada por capas (Perceive -> Decide -> Steer) basada en game-ai SKILL.
 */
export function stepEnemyAI(
  brain: EnemyBrain,
  enemyX: number,
  enemyY: number,
  playerX: number,
  playerY: number,
  dt: number
): EnemyStepDecision {
  brain.stateTimer += dt;

  // 1. Perceive
  const dx = playerX - enemyX;
  const dy = playerY - enemyY;
  const dist = Math.hypot(dx, dy);
  const sightEnter = brain.kind === 'RANGED' ? 360 : 270;
  const sightExit = brain.kind === 'RANGED' ? 440 : 340;
  const maxVert = 115;

  const alreadyAware = brain.state !== 'PATROL';
  const rangeLimit = alreadyAware ? sightExit : sightEnter;
  const canSee = dist <= rangeLimit && Math.abs(dy) <= maxVert;

  brain.blackboard = {
    distX: dx,
    distY: dy,
    dist,
    facingToPlayer: dx >= 0 ? 1 : -1,
    canSeePlayer: canSee,
    lastKnownPlayerX: canSee ? playerX : brain.blackboard.lastKnownPlayerX
  };

  // Knockback tiene prioridad sobre el steering
  if (brain.knockbackTimer > 0) {
    brain.knockbackTimer = Math.max(0, brain.knockbackTimer - dt);
    return {
      vx: -brain.blackboard.facingToPlayer * 165,
      dir: brain.dir,
      state: brain.state,
      showAlertBadge: false,
      showTelegraphTint: false,
      triggerShoot: false,
      triggerLunge: false
    };
  }

  let vx = 0;
  let triggerShoot = false;
  let triggerLunge = false;

  // 2. Decide + 3. Steer
  switch (brain.state) {
    case 'PATROL': {
      vx = brain.dir * 82;
      if (enemyX <= brain.patrolMinX) brain.dir = 1;
      if (enemyX >= brain.patrolMaxX) brain.dir = -1;
      if (canSee && brain.stateTimer >= 0.25) {
        brain.dir = brain.blackboard.facingToPlayer;
        transitionTo(brain, 'ALERT');
      }
      break;
    }

    case 'ALERT': {
      vx = 0;
      brain.dir = brain.blackboard.facingToPlayer;
      if (brain.stateTimer >= 0.26) {
        transitionTo(brain, 'CHASE');
      }
      break;
    }

    case 'CHASE': {
      if (!canSee && brain.stateTimer >= 0.35) {
        transitionTo(brain, 'PATROL');
        break;
      }
      brain.dir = brain.blackboard.facingToPlayer;

      if (brain.kind === 'MELEE') {
        if (Math.abs(dx) <= 78 && Math.abs(dy) < 64 && brain.stateTimer >= 0.25) {
          transitionTo(brain, 'TELEGRAPH');
        } else {
          vx = brain.dir * 132;
        }
      } else {
        // RANGED: mantiene distancia óptima (140..300)
        if (Math.abs(dx) < 115) {
          vx = -brain.dir * 105;
        } else if (Math.abs(dx) > 290) {
          vx = brain.dir * 105;
        } else if (brain.stateTimer >= 0.35) {
          transitionTo(brain, 'TELEGRAPH');
        }
      }
      break;
    }

    case 'TELEGRAPH': {
      vx = 0;
      brain.dir = brain.blackboard.facingToPlayer;
      const windup = brain.kind === 'RANGED' ? 0.45 : 0.35;
      if (brain.stateTimer >= windup) {
        if (brain.kind === 'RANGED') triggerShoot = true;
        else triggerLunge = true;
        transitionTo(brain, 'ATTACK');
      }
      break;
    }

    case 'ATTACK': {
      if (brain.kind === 'MELEE') {
        vx = brain.dir * 250;
        if (brain.stateTimer >= 0.22) {
          transitionTo(brain, 'RECOVER');
        }
      } else {
        vx = 0;
        if (brain.stateTimer >= 0.14) {
          transitionTo(brain, 'RECOVER');
        }
      }
      break;
    }

    case 'RECOVER': {
      vx = 0;
      const recovery = brain.kind === 'RANGED' ? 0.95 : 0.65;
      if (brain.stateTimer >= recovery) {
        transitionTo(brain, canSee ? 'CHASE' : 'PATROL');
      }
      break;
    }
  }

  return {
    vx,
    dir: brain.dir,
    state: brain.state,
    showAlertBadge: brain.state === 'ALERT',
    showTelegraphTint: brain.state === 'TELEGRAPH',
    triggerShoot,
    triggerLunge
  };
}
