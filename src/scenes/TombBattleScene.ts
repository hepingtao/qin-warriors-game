import Phaser from 'phaser';
import {
  BattleState,
  WarriorState,
  arenaSize,
  createBattleState,
  updateBattle,
} from '../systems/battle';

type WarriorView = {
  body: Phaser.GameObjects.Container;
  hp: Phaser.GameObjects.Rectangle;
};

export class TombBattleScene extends Phaser.Scene {
  private state!: BattleState;
  private player!: Phaser.GameObjects.Container;
  private playerCore!: Phaser.GameObjects.Ellipse;
  private warriorViews = new Map<number, WarriorView>();
  private slashViews = new Map<number, Phaser.GameObjects.Arc>();
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private healthBar = document.querySelector<HTMLElement>('#health-bar')!;
  private edictBar = document.querySelector<HTMLElement>('#edict-bar')!;
  private healthText = document.querySelector<HTMLElement>('#health-text')!;
  private edictText = document.querySelector<HTMLElement>('#edict-text')!;
  private waveText = document.querySelector<HTMLElement>('#wave-text')!;
  private scoreText = document.querySelector<HTMLElement>('#score-text')!;
  private enemyText = document.querySelector<HTMLElement>('#enemy-text')!;
  private banner = document.querySelector<HTMLElement>('#banner')!;
  private bannerTitle = document.querySelector<HTMLElement>('#banner-title')!;
  private bannerCopy = document.querySelector<HTMLElement>('#banner-copy')!;

  constructor() {
    super('tomb-battle');
  }

  create(): void {
    this.state = createBattleState();
    this.createWorld();
    this.createPlayer();

    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,SPACE,R') as Record<string, Phaser.Input.Keyboard.Key>;
    this.cameras.main.setBounds(0, 0, arenaSize().x, arenaSize().y);
    this.cameras.main.startFollow(this.player, true, 0.08, 0.08);
    this.cameras.main.setZoom(1);

    this.scale.on('resize', this.onResize, this);
    this.onResize();
  }

  update(_time: number, deltaMs: number): void {
    if (Phaser.Input.Keyboard.JustDown(this.keys.R)) {
      this.restart();
      return;
    }

    const pointer = this.input.activePointer;
    const worldPointer = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    const move = {
      x: Number(this.cursors.right.isDown || this.keys.D.isDown) - Number(this.cursors.left.isDown || this.keys.A.isDown),
      y: Number(this.cursors.down.isDown || this.keys.S.isDown) - Number(this.cursors.up.isDown || this.keys.W.isDown),
    };

    updateBattle(
      this.state,
      {
        move,
        fire: this.keys.SPACE.isDown || pointer.isDown,
        pointer: worldPointer,
      },
      Math.min(deltaMs / 1000, 0.033),
    );

    this.syncViews();
    this.syncHud();
  }

  private createWorld(): void {
    const arena = arenaSize();
    this.add.rectangle(arena.x / 2, arena.y / 2, arena.x, arena.y, 0x201813);

    for (let x = 80; x < arena.x; x += 160) {
      for (let y = 70; y < arena.y; y += 140) {
        const shade = (x + y) % 3 === 0 ? 0x2b211a : 0x241b15;
        this.add.rectangle(x, y, 112, 82, shade, 0.42).setStrokeStyle(1, 0x5b4737, 0.16);
      }
    }

    for (let i = 0; i < 44; i += 1) {
      const x = 50 + ((i * 137) % (arena.x - 100));
      const y = 45 + ((i * 89) % (arena.y - 90));
      this.add.rectangle(x, y, 24, 38, 0x6f5943, 0.28).setAngle((i % 5) * 8 - 16);
    }

    this.add.rectangle(arena.x / 2, arena.y / 2, arena.x - 28, arena.y - 28).setStrokeStyle(8, 0x8c6b42, 0.85);
    this.add.rectangle(arena.x / 2, arena.y / 2, arena.x - 74, arena.y - 74).setStrokeStyle(2, 0x35271d, 0.8);
  }

  private createPlayer(): void {
    this.player = this.add.container(this.state.player.pos.x, this.state.player.pos.y);
    const aura = this.add.circle(0, 0, 35, 0xd5a647, 0.2).setStrokeStyle(2, 0xf2c75b, 0.4);
    const robe = this.add.rectangle(0, 7, 34, 42, 0x151515).setStrokeStyle(2, 0xd4aa47);
    const crown = this.add.rectangle(0, -19, 42, 8, 0xd4aa47);
    this.playerCore = this.add.ellipse(0, -5, 28, 31, 0xf0c56a).setStrokeStyle(2, 0x0f0d0c);
    const sword = this.add.rectangle(25, -8, 42, 5, 0xf8e8a8).setOrigin(0, 0.5);
    this.player.add([aura, robe, crown, this.playerCore, sword]);
  }

  private syncViews(): void {
    this.player.setPosition(this.state.player.pos.x, this.state.player.pos.y);
    this.playerCore.setAlpha(this.state.player.invulnerable > 0 ? 0.55 : 1);

    const liveWarriors = new Set<number>();
    for (const warrior of this.state.warriors) {
      liveWarriors.add(warrior.id);
      const view = this.warriorViews.get(warrior.id) ?? this.createWarriorView(warrior);
      view.body.setPosition(warrior.pos.x, warrior.pos.y);
      view.hp.width = 34 * (warrior.hp / warrior.maxHp);
      view.body.rotation = Phaser.Math.Angle.Between(warrior.pos.x, warrior.pos.y, this.state.player.pos.x, this.state.player.pos.y);
    }

    for (const [id, view] of this.warriorViews) {
      if (!liveWarriors.has(id)) {
        this.spawnDust(view.body.x, view.body.y);
        view.body.destroy();
        this.warriorViews.delete(id);
      }
    }

    const liveSlashes = new Set<number>();
    for (const slash of this.state.slashes) {
      liveSlashes.add(slash.id);
      const view = this.slashViews.get(slash.id) ?? this.createSlashView(slash.id);
      view.setPosition(slash.pos.x, slash.pos.y);
      view.setScale(0.8 + slash.ttl * 1.5);
      view.setAlpha(Math.min(1, slash.ttl * 2.6));
    }

    for (const [id, view] of this.slashViews) {
      if (!liveSlashes.has(id)) {
        view.destroy();
        this.slashViews.delete(id);
      }
    }
  }

  private createWarriorView(warrior: WarriorState): WarriorView {
    const body = this.add.container(warrior.pos.x, warrior.pos.y);
    const color = warrior.kind === 'shield' ? 0x9d7452 : warrior.kind === 'archer' ? 0x7c8d75 : 0x9b8a64;
    const shadow = this.add.ellipse(0, 12, 45, 19, 0x000000, 0.24);
    const torso = this.add.rectangle(0, 0, warrior.radius * 1.4, warrior.radius * 1.8, color).setStrokeStyle(2, 0x3a2a20);
    const head = this.add.circle(0, -22, warrior.radius * 0.58, 0xb39a78).setStrokeStyle(2, 0x3a2a20);
    const weapon = this.add.rectangle(24, 0, warrior.kind === 'archer' ? 6 : 42, 5, 0x2c2119).setOrigin(0, 0.5);
    const hpBack = this.add.rectangle(-17, -39, 34, 4, 0x2a1412).setOrigin(0, 0.5);
    const hp = this.add.rectangle(-17, -39, 34, 4, 0xd6a84a).setOrigin(0, 0.5);
    body.add([shadow, torso, head, weapon, hpBack, hp]);
    this.warriorViews.set(warrior.id, { body, hp });
    return { body, hp };
  }

  private createSlashView(id: number): Phaser.GameObjects.Arc {
    const slash = this.add.circle(0, 0, 30, 0xffe28a, 0.5).setStrokeStyle(3, 0xffffff, 0.85);
    this.slashViews.set(id, slash);
    this.cameras.main.shake(45, 0.0018);
    return slash;
  }

  private spawnDust(x: number, y: number): void {
    for (let i = 0; i < 8; i += 1) {
      const dust = this.add.circle(x, y, 4, 0xb99a75, 0.45);
      this.tweens.add({
        targets: dust,
        x: x + Phaser.Math.Between(-36, 36),
        y: y + Phaser.Math.Between(-30, 30),
        alpha: 0,
        scale: 1.8,
        duration: 360,
        onComplete: () => dust.destroy(),
      });
    }
  }

  private syncHud(): void {
    const hpRatio = Math.max(0, this.state.player.hp / this.state.player.maxHp);
    const edictRatio = this.state.edict / this.state.edictMax;
    this.healthBar.style.width = `${hpRatio * 100}%`;
    this.edictBar.style.width = `${edictRatio * 100}%`;
    this.healthText.textContent = `${Math.ceil(Math.max(0, this.state.player.hp))}`;
    this.edictText.textContent = `${Math.floor(this.state.edict)}`;
    this.waveText.textContent = `${this.state.wave}`;
    this.scoreText.textContent = `${this.state.score}`;
    this.enemyText.textContent = `${this.state.warriors.length}`;

    if (this.state.gameOver || this.state.victory) {
      this.banner.hidden = false;
      this.bannerTitle.textContent = this.state.victory ? '地宫肃清' : '大秦倾覆';
      this.bannerCopy.textContent = `${this.state.message} · 按 R 再战`;
    } else {
      this.banner.hidden = true;
    }
  }

  private restart(): void {
    for (const view of this.warriorViews.values()) {
      view.body.destroy();
    }
    for (const view of this.slashViews.values()) {
      view.destroy();
    }
    this.warriorViews.clear();
    this.slashViews.clear();
    this.state = createBattleState();
    this.banner.hidden = true;
  }

  private onResize(): void {
    const width = this.scale.width;
    const targetZoom = Phaser.Math.Clamp(width / 1250, 0.62, 1);
    this.cameras.main.setZoom(targetZoom);
  }
}
