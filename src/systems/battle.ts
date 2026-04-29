export type Vec2 = {
  x: number;
  y: number;
};

export type WarriorKind = 'spear' | 'shield' | 'archer';

export type WarriorState = {
  id: number;
  kind: WarriorKind;
  pos: Vec2;
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  attackCooldown: number;
};

export type SlashState = {
  id: number;
  pos: Vec2;
  vel: Vec2;
  ttl: number;
  radius: number;
  damage: number;
};

export type BattleState = {
  player: {
    pos: Vec2;
    hp: number;
    maxHp: number;
    speed: number;
    radius: number;
    invulnerable: number;
  };
  warriors: WarriorState[];
  slashes: SlashState[];
  wave: number;
  score: number;
  edict: number;
  edictMax: number;
  slashCooldown: number;
  message: string;
  gameOver: boolean;
  victory: boolean;
};

export type InputState = {
  move: Vec2;
  fire: boolean;
  pointer?: Vec2;
};

const ARENA = { width: 1800, height: 1100 };

export function createBattleState(): BattleState {
  const state: BattleState = {
    player: {
      pos: { x: ARENA.width / 2, y: ARENA.height / 2 },
      hp: 100,
      maxHp: 100,
      speed: 315,
      radius: 22,
      invulnerable: 0,
    },
    warriors: [],
    slashes: [],
    wave: 1,
    score: 0,
    edict: 40,
    edictMax: 100,
    slashCooldown: 0,
    message: '龙脉未绝，诏令可破万俑',
    gameOver: false,
    victory: false,
  };

  spawnWave(state);
  return state;
}

let nextId = 1;

export function updateBattle(state: BattleState, input: InputState, dt: number): void {
  if (state.gameOver || state.victory) {
    return;
  }

  state.player.invulnerable = Math.max(0, state.player.invulnerable - dt);
  state.slashCooldown = Math.max(0, state.slashCooldown - dt);
  state.edict = Math.min(state.edictMax, state.edict + dt * 13);

  const moveLength = Math.hypot(input.move.x, input.move.y) || 1;
  state.player.pos.x += (input.move.x / moveLength) * state.player.speed * dt;
  state.player.pos.y += (input.move.y / moveLength) * state.player.speed * dt;
  clampToArena(state.player.pos, state.player.radius);

  if (input.fire && state.slashCooldown === 0 && state.edict >= 22) {
    fireSlash(state, input.pointer);
  }

  for (const slash of state.slashes) {
    slash.ttl -= dt;
    slash.pos.x += slash.vel.x * dt;
    slash.pos.y += slash.vel.y * dt;
  }

  for (const warrior of state.warriors) {
    warrior.attackCooldown = Math.max(0, warrior.attackCooldown - dt);
    const toPlayer = {
      x: state.player.pos.x - warrior.pos.x,
      y: state.player.pos.y - warrior.pos.y,
    };
    const distance = Math.hypot(toPlayer.x, toPlayer.y) || 1;
    const preferred = warrior.kind === 'archer' ? 250 : 0;
    const step = Math.sign(distance - preferred);

    warrior.pos.x += (toPlayer.x / distance) * warrior.speed * step * dt;
    warrior.pos.y += (toPlayer.y / distance) * warrior.speed * step * dt;
    clampToArena(warrior.pos, warrior.radius);

    if (distance < warrior.radius + state.player.radius + 10 && warrior.attackCooldown === 0) {
      damagePlayer(state, warrior.kind === 'shield' ? 13 : 10);
      warrior.attackCooldown = 0.8;
    }

    if (warrior.kind === 'archer' && distance < 280 && warrior.attackCooldown === 0) {
      damagePlayer(state, 7);
      warrior.attackCooldown = 1.45;
    }
  }

  for (const slash of state.slashes) {
    for (const warrior of state.warriors) {
      if (distance(slash.pos, warrior.pos) < slash.radius + warrior.radius) {
        warrior.hp -= slash.damage;
        slash.ttl = Math.min(slash.ttl, 0.05);
      }
    }
  }

  const before = state.warriors.length;
  state.warriors = state.warriors.filter((warrior) => warrior.hp > 0);
  state.score += before - state.warriors.length;
  state.slashes = state.slashes.filter((slash) => slash.ttl > 0);

  if (state.player.hp <= 0) {
    state.gameOver = true;
    state.message = '龙脉断绝，按 R 重整大秦军阵';
  } else if (state.score >= 36) {
    state.victory = true;
    state.message = '万俑伏首，地宫重归寂静';
  } else if (state.warriors.length === 0) {
    state.wave += 1;
    state.edict = Math.min(state.edictMax, state.edict + 38);
    state.message = `第 ${state.wave} 阵兵马俑破土而出`;
    spawnWave(state);
  }
}

export function arenaSize(): Vec2 {
  return { x: ARENA.width, y: ARENA.height };
}

function spawnWave(state: BattleState): void {
  const count = 5 + state.wave * 2;
  const kinds: WarriorKind[] = ['spear', 'spear', 'shield', 'archer'];

  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + state.wave * 0.35;
    const edgeX = ARENA.width / 2 + Math.cos(angle) * 720;
    const edgeY = ARENA.height / 2 + Math.sin(angle) * 430;
    const kind = kinds[(i + state.wave) % kinds.length];
    const maxHp = kind === 'shield' ? 58 : kind === 'archer' ? 32 : 40;

    state.warriors.push({
      id: nextId++,
      kind,
      pos: { x: edgeX, y: edgeY },
      hp: maxHp,
      maxHp,
      speed: kind === 'shield' ? 92 : kind === 'archer' ? 118 : 145,
      radius: kind === 'shield' ? 24 : 19,
      attackCooldown: 0.6 + i * 0.05,
    });
  }
}

function fireSlash(state: BattleState, pointer?: Vec2): void {
  const target = pointer ?? { x: state.player.pos.x + 1, y: state.player.pos.y };
  const aim = { x: target.x - state.player.pos.x, y: target.y - state.player.pos.y };
  const length = Math.hypot(aim.x, aim.y) || 1;

  state.slashes.push({
    id: nextId++,
    pos: { ...state.player.pos },
    vel: { x: (aim.x / length) * 720, y: (aim.y / length) * 720 },
    ttl: 0.52,
    radius: 35,
    damage: 34,
  });
  state.edict -= 22;
  state.slashCooldown = 0.22;
  state.message = '始皇诏曰：破！';
}

function damagePlayer(state: BattleState, amount: number): void {
  if (state.player.invulnerable > 0) {
    return;
  }

  state.player.hp -= amount;
  state.player.invulnerable = 0.42;
  state.message = '兵俑逼近，龙脉震荡';
}

function clampToArena(pos: Vec2, radius: number): void {
  pos.x = Math.max(radius, Math.min(ARENA.width - radius, pos.x));
  pos.y = Math.max(radius, Math.min(ARENA.height - radius, pos.y));
}

function distance(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
