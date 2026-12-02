import Phaser from 'phaser';
import type { AcertijoInstanciado, MinijuegoInstanciado } from '@juego/shared';
import { calcularProgresoCodices, type EfectoPartida } from '@juego/domain';
import { gameRuntime } from '../runtime/gameRuntime';
import { sfx } from './audio';
import { generateGameTextures } from './textures';
import {
  bakePixelFxAnimations,
  playPixelFx,
  spawnLoopPixelFx
} from './pixelfxBridge';
import {
  FLOOR_Y,
  ROOM_H,
  ROOM_W,
  WORLD_ROOMS,
  type RoomDef,
  type RoomId
} from './worldLayout';
import { parseTiledRoomJson, type TiledMapJson } from './mapLoader';
import { createEnemyBrain, stepEnemyAI, type EnemyBrain, type EnemyKind } from './enemyAI';
import type { BossMinigameModule } from './minigames/types';
import { SafePlatformsMinigame } from './minigames/SafePlatformsMinigame';
import { SingleChoiceOrbsMinigame } from './minigames/SingleChoiceOrbsMinigame';

interface ActiveEnemy {
  id: string;
  kind: EnemyKind;
  brain: EnemyBrain;
  sprite: Phaser.Physics.Arcade.Sprite;
  shadow: Phaser.GameObjects.Image;
  hp: number;
  maxHp: number;
  gold: number;
  burnTimer: number;
  hpBar: Phaser.GameObjects.Rectangle;
  alertText: Phaser.GameObjects.Text;
}

interface ActiveVase {
  id: string;
  sprite: Phaser.GameObjects.Image;
  drop: 'GOLD' | 'HEAL';
}

interface InteractableItem {
  x: number;
  y: number;
  radius: number;
  prompt: string;
  onInteract: () => void;
}

const ALL_ROOM_IDS: RoomId[] = [
  'hub_hoguera',
  'ruta_norte',
  'sala_a',
  'ruta_este',
  'sala_b',
  'sala_c',
  'zona_final',
  'arena_jefe'
];

export class MainScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private floorGroup!: Phaser.Physics.Arcade.StaticGroup;
  private elevatedGroup!: Phaser.Physics.Arcade.StaticGroup;
  private projectilesGroup!: Phaser.Physics.Arcade.Group;
  private roomLayer!: Phaser.GameObjects.Container;
  private bgImage?: Phaser.GameObjects.Image;

  private keys!: {
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    a: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key;
    w: Phaser.Input.Keyboard.Key;
    s: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key;
    j: Phaser.Input.Keyboard.Key;
    z: Phaser.Input.Keyboard.Key;
    k: Phaser.Input.Keyboard.Key;
    x: Phaser.Input.Keyboard.Key;
    l: Phaser.Input.Keyboard.Key;
    shift: Phaser.Input.Keyboard.Key;
    e: Phaser.Input.Keyboard.Key;
  };

  private currentRoomId: RoomId = 'hub_hoguera';
  private loadedVariantKey = '';
  private isTransitioning = false;
  private facing = 1;
  private attackCooldown = 0;
  private spinCooldown = 0;
  private invulnTimer = 0;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private dropThroughTimer = 0;
  private attackAnimTimer = 0;
  private hitstopTimer = 0;
  private trauma = 0;
  private shakePhase = 0;
  private wasInAir = false;
  private playerShadow?: Phaser.GameObjects.Image;
  private swordStacks = 0;
  private shieldGraphic?: Phaser.GameObjects.Arc;
  private mouseAttackQueued = false;

  private enemies: ActiveEnemy[] = [];
  private defeatedEnemies = new Set<string>();
  private vases: ActiveVase[] = [];
  private brokenVases = new Set<string>();
  private heartPickups: Phaser.GameObjects.Image[] = [];
  private interactables: InteractableItem[] = [];

  // Estado local físico de acertijos de sala
  private torchStates = new Map<string, boolean>();
  private sequenceOrder: string[] = [];
  private selectedPairOrigin: string | null = null;
  private pairLinks = new Map<string, string>();
  private puzzleGraphics?: Phaser.GameObjects.Graphics;
  private carryOrb?: Phaser.GameObjects.Image;
  private chestSprite?: Phaser.GameObjects.Image;
  private barrierRect?: Phaser.GameObjects.Rectangle;
  private leverSprite?: Phaser.GameObjects.Image;

  // Jefe y minijuegos
  private bossSprite?: Phaser.Physics.Arcade.Sprite;
  private bossShieldFx?: Phaser.GameObjects.Sprite | null;
  private bossStunnedFx?: Phaser.GameObjects.Sprite | null;
  private bossShootTimer = 0;
  private bossMovePhase = 0;
  private activeMinigame: BossMinigameModule | null = null;
  private relicSprite?: Phaser.Physics.Arcade.Sprite;
  private thrownRelic?: Phaser.Physics.Arcade.Sprite;

  private unsubEffect?: () => void;
  private tickAccumulator = 0;

  constructor() {
    super('MainScene');
  }

  preload(): void {
    this.load.image('bg_hub', '/assets/bg_hub.jpg');
    this.load.image('bg_dungeon', '/assets/bg_dungeon.jpg');
    this.load.image('bg_boss', '/assets/bg_boss.jpg');

    this.load.spritesheet('knight_png', '/assets/sprites/knight_sheet.png', {
      frameWidth: 64,
      frameHeight: 64
    });
    this.load.spritesheet('melee_png', '/assets/sprites/sentinel_melee_sheet.png', {
      frameWidth: 56,
      frameHeight: 56
    });
    this.load.spritesheet('ranged_png', '/assets/sprites/sentinel_ranged_sheet.png', {
      frameWidth: 56,
      frameHeight: 56
    });
    this.load.spritesheet('boss_png', '/assets/sprites/boss_huascar_sheet.png', {
      frameWidth: 112,
      frameHeight: 112
    });

    for (const roomId of ALL_ROOM_IDS) {
      this.load.json(`map_${roomId}`, `/maps/${roomId}.json`);
    }
  }

  create(): void {
    generateGameTextures(this);
    bakePixelFxAnimations(this);
    this.physics.world.setBounds(0, 0, ROOM_W, ROOM_H);
    this.input.mouse?.disableContextMenu();

    this.floorGroup = this.physics.add.staticGroup();
    this.elevatedGroup = this.physics.add.staticGroup();
    // Pool reutilizable de proyectiles (phaser-arcade-physics SKILL)
    this.projectilesGroup = this.physics.add.group({
      defaultKey: 'proj_enemy',
      maxSize: 36
    });
    this.roomLayer = this.add.container(0, 0);

    const hasPngKnight = this.textures.exists('knight_png');
    this.playerShadow = this.add.image(500, FLOOR_Y, 'shadow_ellipse').setDepth(18).setAlpha(0.75);
    this.player = this.physics.add
      .sprite(500, 460, hasPngKnight ? 'knight_png' : 'knight_sheet', 0)
      .setCollideWorldBounds(true)
      .setDepth(20);
    const pBody = this.player.body as Phaser.Physics.Arcade.Body;
    pBody.setGravityY(1180);
    if (hasPngKnight) {
      pBody.setSize(28, 46).setOffset(18, 16);
    } else {
      pBody.setSize(24, 44).setOffset(12, 8);
    }
    this.player.play(hasPngKnight ? 'knight_png_idle' : 'knight_idle');

    this.physics.add.collider(this.player, this.floorGroup);
    this.physics.add.collider(
      this.player,
      this.elevatedGroup,
      undefined,
      () => this.dropThroughTimer <= 0,
      this
    );

    const kb = this.input.keyboard!;
    this.keys = {
      left: kb.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT),
      right: kb.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
      a: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      d: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      up: kb.addKey(Phaser.Input.Keyboard.KeyCodes.UP),
      w: kb.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      s: kb.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      down: kb.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN),
      space: kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
      j: kb.addKey(Phaser.Input.Keyboard.KeyCodes.J),
      z: kb.addKey(Phaser.Input.Keyboard.KeyCodes.Z),
      k: kb.addKey(Phaser.Input.Keyboard.KeyCodes.K),
      x: kb.addKey(Phaser.Input.Keyboard.KeyCodes.X),
      l: kb.addKey(Phaser.Input.Keyboard.KeyCodes.L),
      shift: kb.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT),
      e: kb.addKey(Phaser.Input.Keyboard.KeyCodes.E)
    };

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      sfx.unlock();
      if (pointer.leftButtonDown()) {
        this.mouseAttackQueued = true;
      }
    });

    this.unsubEffect = gameRuntime.onEffect((ef) => this.handleDomainEffect(ef));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubEffect?.();
      this.cleanupMinigame();
    });

    const snap = gameRuntime.getSnapshot();
    const initialRoom = (snap.estado?.salaActual as RoomId) || 'hub_hoguera';
    this.loadRoom(initialRoom, 500, 460);
  }

  private getRoomDef(roomId: RoomId): RoomDef {
    const raw = this.cache.json.get(`map_${roomId}`) as TiledMapJson | undefined;
    if (raw) return parseTiledRoomJson(roomId, raw);
    return WORLD_ROOMS[roomId];
  }

  private transitionToRoom(targetRoom: RoomId, spawnX: number, spawnY: number): void {
    if (this.isTransitioning) return;
    this.isTransitioning = true;
    this.cameras.main.fadeOut(110, 12, 9, 12);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      gameRuntime.dispatch({ type: 'CAMBIAR_SALA', salaId: targetRoom });
      this.loadRoom(targetRoom, spawnX, spawnY);
      this.cameras.main.fadeIn(140, 12, 9, 12);
      this.isTransitioning = false;
    });
  }

  private handleDomainEffect(ef: EfectoPartida): void {
    if (ef.type === 'COFRE_ABIERTO' || ef.type === 'COFRE_DEGRADADO' || ef.type === 'COFRE_RESTAURADO') {
      const snap = gameRuntime.getSnapshot();
      if (snap.estado && WORLD_ROOMS[this.currentRoomId].puzzleType === ef.salaId) {
        if (ef.type === 'COFRE_RESTAURADO') {
          this.torchStates.clear();
          this.sequenceOrder = [];
          this.pairLinks.clear();
          this.selectedPairOrigin = null;
        }
        this.loadRoom(this.currentRoomId, this.player.x, this.player.y);
      }
      if (ef.type === 'COFRE_ABIERTO' || ef.type === 'COFRE_RESTAURADO') {
        this.addTrauma(0.3);
        playPixelFx(
          this,
          'vfx_chest_open',
          this.chestSprite?.x ?? this.player.x,
          this.chestSprite?.y ?? this.player.y,
          { scale: 0.9, depth: 26 }
        );
      }
    }
    if (ef.type === 'OBJETO_FORJADO') {
      this.addTrauma(0.35);
      playPixelFx(this, 'vfx_chest_open', this.player.x, this.player.y - 10, {
        scale: 0.9,
        depth: 26
      });
    }
    if (ef.type === 'DESCARGA_BARRERA' || ef.type === 'COFRE_DEGRADADO') {
      this.addTrauma(0.55);
      if (ef.type === 'DESCARGA_BARRERA') {
        playPixelFx(
          this,
          'vfx_barrier_shock',
          this.barrierRect?.x ?? this.player.x,
          this.barrierRect?.y ?? this.player.y,
          { scale: 1.0, depth: 26 }
        );
      }
    }

    if (ef.type === 'EFECTO_JEFE') {
      const jef = ef.efecto;
      if (jef.type === 'INICIAR_MINIJUEGO') {
        this.startBossMinigame(jef.minijuego);
      } else if (jef.type === 'ENTRAR_VULNERABLE' || jef.type === 'ATAQUE_CASTIGO' || jef.type === 'JEFE_CURADO') {
        this.cleanupMinigame();
        if (jef.type === 'ATAQUE_CASTIGO') {
          this.cameras.main.flash(220, 220, 38, 38);
          this.addTrauma(0.7);
          sfx.playerHurt();
          playPixelFx(this, 'vfx_barrier_shock', this.player.x, this.player.y, {
            scale: 1.1,
            depth: 26
          });
        }
      } else if (jef.type === 'APARECER_RELIQUIA_FINAL') {
        this.spawnFinalRelic();
      } else if (jef.type === 'JEFE_DERROTADO') {
        this.cleanupMinigame();
        this.addTrauma(0.9);
        if (this.bossSprite) {
          playPixelFx(this, 'vfx_relic_explode', this.bossSprite.x, this.bossSprite.y, {
            scale: 1.35,
            depth: 28
          });
          this.bossSprite.setTint(0x64748b);
        }
      }
    }
  }

  private cleanupMinigame(): void {
    if (this.activeMinigame) {
      this.activeMinigame.destruir();
      this.activeMinigame = null;
    }
  }

  private startBossMinigame(reto: MinijuegoInstanciado): void {
    this.cleanupMinigame();
    const snap = gameRuntime.getSnapshot();
    if (!snap.sesion) return;

    const module: BossMinigameModule =
      reto.mecanica === 'ORBES_OPCION_UNICA'
        ? new SingleChoiceOrbsMinigame()
        : new SafePlatformsMinigame();

    module.iniciar(reto, {
      scene: this,
      player: this.player,
      asignacionGlifos: snap.sesion.asignacion_glifos,
      onFinish: (exito) => {
        gameRuntime.dispatch({ type: 'JEFE_EVENTO', evento: { type: 'MINIJUEGO_RESULTADO', exito } });
      }
    });
    this.activeMinigame = module;
  }

  private spawnFinalRelic(): void {
    this.relicSprite?.destroy();
    this.relicSprite = this.physics.add
      .sprite(500, 488, 'relic_stone')
      .setDepth(25);
    (this.relicSprite.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);

    this.tweens.add({
      targets: this.relicSprite,
      y: 476,
      duration: 600,
      yoyo: true,
      repeat: -1
    });
  }

  private loadRoom(roomId: RoomId, spawnX: number, spawnY: number): void {
    this.currentRoomId = roomId;
    const def = this.getRoomDef(roomId);
    const snap = gameRuntime.getSnapshot();

    this.cleanupMinigame();
    this.roomLayer.removeAll(true);
    this.floorGroup.clear(true, true);
    this.elevatedGroup.clear(true, true);
    for (const child of this.projectilesGroup.getChildren()) {
      (child as Phaser.Physics.Arcade.Sprite).disableBody(true, true);
    }
    this.enemies.forEach((e) => {
      e.sprite.destroy();
      e.shadow.destroy();
      e.hpBar.destroy();
      e.alertText.destroy();
    });
    this.enemies = [];
    this.vases.forEach((v) => v.sprite.destroy());
    this.vases = [];
    this.heartPickups.forEach((h) => h.destroy());
    this.heartPickups = [];
    this.interactables = [];
    this.carryOrb?.destroy();
    this.carryOrb = undefined;
    this.bossSprite?.destroy();
    this.bossSprite = undefined;
    this.bossShieldFx?.destroy();
    this.bossShieldFx = undefined;
    this.bossStunnedFx?.destroy();
    this.bossStunnedFx = undefined;
    this.relicSprite?.destroy();
    this.relicSprite = undefined;
    this.thrownRelic?.destroy();
    this.thrownRelic = undefined;

    this.player.setPosition(spawnX, spawnY);
    (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);

    // Fondo pixel-art con escala extra para parallax suave
    const bgKey =
      roomId === 'arena_jefe'
        ? 'bg_boss'
        : roomId === 'hub_hoguera' || roomId === 'zona_final'
          ? 'bg_hub'
          : 'bg_dungeon';
    if (this.textures.exists(bgKey)) {
      this.bgImage = this.add
        .image(ROOM_W / 2, ROOM_H / 2, bgKey)
        .setDisplaySize(ROOM_W * 1.08, ROOM_H * 1.04)
        .setDepth(0);
      const shade = this.add
        .rectangle(ROOM_W / 2, ROOM_H / 2, ROOM_W * 1.1, ROOM_H * 1.1, 0x09070a, 0.34)
        .setDepth(1);
      this.roomLayer.add([this.bgImage, shade]);
    } else {
      this.bgImage = undefined;
      const bg = this.add.rectangle(ROOM_W / 2, ROOM_H / 2, ROOM_W, ROOM_H, def.bgTint);
      this.roomLayer.add(bg);
    }

    const vignette = this.add.image(ROOM_W / 2, ROOM_H / 2, 'room_vignette').setDepth(19);
    this.roomLayer.add(vignette);

    const ambientKey =
      roomId === 'arena_jefe' || roomId === 'zona_final'
        ? 'vfx_fog'
        : def.puzzleType
          ? 'vfx_god_rays'
          : 'vfx_fireflies';
    const ambientFx = spawnLoopPixelFx(this, ambientKey, ROOM_W / 2, ROOM_H - 20, {
      scale: 3.15,
      depth: 3,
      alpha: ambientKey === 'vfx_god_rays' ? 0.36 : 0.48
    });
    if (ambientFx) this.roomLayer.add(ambientFx);

    // Suelo principal
    const floorVisual = this.add
      .tileSprite(ROOM_W / 2, FLOOR_Y + 20, ROOM_W, 40, 'floor_tile')
      .setDepth(5);
    this.roomLayer.add(floorVisual);
    const floorCollider = this.add.rectangle(ROOM_W / 2, FLOOR_Y + 20, ROOM_W, 40);
    this.physics.add.existing(floorCollider, true);
    this.floorGroup.add(floorCollider);

    // Plataformas elevadas con tileset de 3 piezas (one-way + S+Espacio para bajar)
    for (const plat of def.platforms) {
      const leftX = plat.x - plat.w / 2 + 12;
      const rightX = plat.x + plat.w / 2 - 12;
      const midW = Math.max(24, plat.w - 48);
      const dropShadow = this.add
        .rectangle(plat.x, plat.y + 15, plat.w - 8, 8, 0x000000, 0.35)
        .setDepth(4);
      const pLeft = this.add.image(leftX, plat.y + 2, 'plat_left').setDepth(5);
      const pMid = this.add.tileSprite(plat.x, plat.y + 2, midW, 24, 'plat_mid').setDepth(5);
      const pRight = this.add.image(rightX, plat.y + 2, 'plat_right').setDepth(5);
      this.roomLayer.add([dropShadow, pLeft, pMid, pRight]);

      const col = this.add.rectangle(plat.x, plat.y, plat.w, 20);
      this.physics.add.existing(col, true);
      const pBody = col.body as Phaser.Physics.Arcade.StaticBody;
      pBody.checkCollision.down = false;
      pBody.checkCollision.left = false;
      pBody.checkCollision.right = false;
      this.elevatedGroup.add(col);
    }

    // Puertas con transición fade
    for (const door of def.doors) {
      const img = this.add
        .image(door.x, door.y, door.isBossGate ? 'door_boss' : 'door')
        .setDepth(8);
      const lbl = this.add
        .text(door.x, door.y - 46, door.label, {
          fontSize: '12px',
          color: '#fef3c7',
          backgroundColor: '#110d10b0',
          padding: { x: 5, y: 2 }
        })
        .setOrigin(0.5)
        .setDepth(10);
      this.roomLayer.add([img, lbl]);

      this.interactables.push({
        x: door.x,
        y: door.y,
        radius: 56,
        prompt: `[E] Ir a ${door.label}`,
        onInteract: () => {
          sfx.torchToggle();
          if (door.isBossGate) {
            gameRuntime.dispatch({ type: 'ENTRAR_ZONA_JEFE' });
          } else {
            this.transitionToRoom(door.targetRoom, door.spawnX, door.spawnY);
          }
        }
      });
    }

    // Hoguera / Forja
    if (def.hasCampfire) {
      this.addLightGlow(500, FLOOR_Y - 24, 1.8, 0xfb923c, 0.72);
      const fire = spawnLoopPixelFx(this, 'vfx_campfire', 500, FLOOR_Y - 4, {
        scale: 0.9,
        depth: 9
      });
      const lbl = this.add
        .text(500, FLOOR_Y - 62, 'Hoguera / Forja [E]', {
          fontSize: '13px',
          color: '#fdba74',
          backgroundColor: '#110d10cc',
          padding: { x: 6, y: 2 }
        })
        .setOrigin(0.5)
        .setDepth(10);
      if (fire) this.roomLayer.add(fire);
      this.roomLayer.add(lbl);
      this.interactables.push({
        x: 500,
        y: FLOOR_Y - 24,
        radius: 64,
        prompt: '[E] Abrir Forja y Restauración de Cofres',
        onInteract: () => gameRuntime.openModal('forge')
      });
    }

    // NPC Cronista en el Campamento de la Hoguera
    if (def.hasChronicler) {
      const npc = this.add.image(375, FLOOR_Y - 25, 'npc_cronista').setDepth(9);
      const npcShadow = this.add.image(375, FLOOR_Y, 'shadow_ellipse').setDepth(8).setAlpha(0.6);
      const npcLbl = this.add
        .text(375, FLOOR_Y - 58, '💬 Cronista [E]', {
          fontSize: '12px',
          color: '#c7d2fe',
          backgroundColor: '#110d10cc',
          padding: { x: 5, y: 2 }
        })
        .setOrigin(0.5)
        .setDepth(10);
      this.roomLayer.add([npcShadow, npc, npcLbl]);
      this.interactables.push({
        x: 375,
        y: FLOOR_Y - 25,
        radius: 58,
        prompt: '[E] Hablar con el Cronista del Bastión',
        onInteract: () => this.talkToChronicler()
      });
    }

    // Pedestal de códice
    if (def.codiceSlot && snap.sector) {
      const sectorCodices = snap.sector.codices.filter((c) => c.tipo === 'SECTOR');
      const codice =
        def.codiceSlot === 'JEFE'
          ? snap.sector.codices.find((c) => c.id === snap.sector.jefe.codice_jefe_id)
          : def.codiceSlot === 'SECTOR_0'
            ? sectorCodices[0]
            : sectorCodices[1] ?? sectorCodices[0];

      if (codice) {
        const px = def.id === 'ruta_norte' ? 830 : def.id === 'ruta_este' ? 180 : 650;
        const py = def.id === 'ruta_norte' ? 228 : def.id === 'ruta_este' ? 233 : 313;
        const recogido = snap.estado?.codices.recogidos.includes(codice.id) ?? false;
        const ped = this.add.image(px, py, 'codex_pedestal').setDepth(9);
        if (recogido) {
          ped.setAlpha(0.45);
        } else {
          this.addLightGlow(px, py - 10, 1.1, 0x38bdf8, 0.55);
        }
        const lbl = this.add
          .text(px, py - 34, recogido ? `✓ ${codice.titulo}` : `📜 ${codice.titulo} [E]`, {
            fontSize: '12px',
            color: recogido ? '#86efac' : '#fde047',
            backgroundColor: '#110d10cc',
            padding: { x: 5, y: 2 }
          })
          .setOrigin(0.5)
          .setDepth(10);
        this.roomLayer.add([ped, lbl]);
        this.interactables.push({
          x: px,
          y: py,
          radius: 56,
          prompt: recogido ? `[E] Leer "${codice.titulo}" en Diario` : `[E] Recoger Códice: ${codice.titulo}`,
          onInteract: () => {
            if (!recogido) {
              sfx.codexPickup();
              playPixelFx(this, 'vfx_chest_open', px, py, { scale: 0.85, depth: 26 });
              gameRuntime.dispatch({ type: 'CODICE_RECOGIDO', codiceId: codice.id });
              gameRuntime.showToast(`Códice obtenido: ${codice.titulo}. Pulsa TAB para leerlo.`, 'cyan');
              ped.setAlpha(0.45);
              lbl.setText(`✓ ${codice.titulo}`);
              lbl.setColor('#86efac');
            } else {
              gameRuntime.toggleDiary();
            }
          }
        });
      }
    }

    // Vasijas destructibles en rutas
    for (const v of def.destructibles) {
      if (this.brokenVases.has(v.id)) continue;
      const vaseSprite = this.add.image(v.x, v.y, 'vase_intact').setDepth(9);
      this.roomLayer.add(vaseSprite);
      this.vases.push({ id: v.id, sprite: vaseSprite, drop: v.drop });
    }

    // Enemigos con FSM (Melee / Ranged)
    for (const esp of def.enemies) {
      if (this.defeatedEnemies.has(esp.id)) continue;
      const isRanged = esp.kind === 'RANGED';
      const pngKey = isRanged ? 'ranged_png' : 'melee_png';
      const hasPng = this.textures.exists(pngKey);
      const texKey = hasPng ? pngKey : 'enemy_sheet';
      const animKey = hasPng ? (isRanged ? 'ranged_png_walk' : 'melee_png_walk') : 'enemy_walk';

      const shadow = this.add.image(esp.x, esp.y + 22, 'shadow_ellipse').setDepth(14).setAlpha(0.65);
      const sprite = this.physics.add
        .sprite(esp.x, esp.y, texKey, 0)
        .setCollideWorldBounds(true)
        .setDepth(15);
      const eBody = sprite.body as Phaser.Physics.Arcade.Body;
      eBody.setGravityY(1180);
      if (hasPng) {
        eBody.setSize(28, 42).setOffset(14, 12);
      } else {
        eBody.setSize(26, 38).setOffset(9, 8);
      }
      sprite.play(animKey);
      this.physics.add.collider(sprite, this.floorGroup);
      this.physics.add.collider(sprite, this.elevatedGroup);

      const hpBar = this.add.rectangle(esp.x, esp.y - 32, 36, 5, 0xef4444).setDepth(16);
      const alertText = this.add
        .text(esp.x, esp.y - 46, '!', {
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#fbbf24',
          stroke: '#110d10',
          strokeThickness: 3
        })
        .setOrigin(0.5)
        .setDepth(17)
        .setVisible(false);

      this.roomLayer.add([shadow, hpBar, alertText]);
      this.enemies.push({
        id: esp.id,
        kind: esp.kind,
        brain: createEnemyBrain(esp.kind, esp.patrolMinX, esp.patrolMaxX),
        sprite,
        shadow,
        hp: esp.hp,
        maxHp: esp.hp,
        gold: esp.gold,
        burnTimer: 0,
        hpBar,
        alertText
      });
    }

    // Acertijo físico de Sala A, B o C
    if (def.puzzleType && snap.estado && snap.sesion) {
      this.buildPuzzleRoom(def.puzzleType);
    }

    // Arena del Jefe
    if (def.isBossArena) {
      this.buildBossArena();
    }
  }

  private talkToChronicler(): void {
    const snap = gameRuntime.getSnapshot();
    const estado = snap.estado;
    if (!estado) return;

    sfx.npcTalk();
    const prog = calcularProgresoCodices(snap.sector.codices, estado.codices);
    const totalFrag =
      estado.fragmentos.EPICO + estado.fragmentos.RARO + estado.fragmentos.COMUN;
    const sellados = Object.values(estado.cofres).filter((c) => c.estado === 'SELLADO');

    let consejo: string;
    if (prog.recogidos === 0) {
      consejo = 'Cronista: "Explora la Ruta Norte y Ruta Oeste para recoger los Códices antes de abrir salas."';
    } else if (prog.leidos < prog.total) {
      consejo = `Cronista: "Tienes ${prog.recogidos} códice(s). Léelos en tu Diario [TAB] para subir tu Giro a Tier ${prog.leidos + 1 > 2 ? 'III' : 'II'}."`;
    } else if (totalFrag > 0) {
      consejo = `Cronista: "Tienes ${totalFrag} fragmento(s) listos. ¡Acércate a la Hoguera para forjar mejor equipo!"`;
    } else if (sellados.length > 0) {
      consejo = 'Cronista: "Hay cofres sellados. Reúne 120 de oro en combate y restáuralos en la Hoguera."';
    } else {
      consejo = 'Cronista: "Dominas los códices del sector. Sube a la Zona Final y enfrenta al Guardián."';
    }

    gameRuntime.showToast(consejo, 'cyan');
  }

  private buildPuzzleRoom(salaId: 'sala_a' | 'sala_b' | 'sala_c'): void {
    const snap = gameRuntime.getSnapshot();
    if (!snap.estado || !snap.sesion) return;

    const cofre = snap.estado.cofres[salaId];
    const sala = snap.estado.salasSesion.find((s) => s.sala_id === salaId)!;
    const reto: AcertijoInstanciado = sala.variantes[cofre.varianteIndex % sala.variantes.length];
    const glyphMap = snap.sesion.asignacion_glifos;

    const variantKey = `${salaId}_${reto.id}`;
    if (this.loadedVariantKey !== variantKey) {
      this.loadedVariantKey = variantKey;
      this.torchStates.clear();
      this.sequenceOrder = [];
      this.pairLinks.clear();
      this.selectedPairOrigin = null;
    }

    // Pedestal central con Pista (Canal B)
    const pistaBox = this.add
      .text(500, 152, `PEDESTAL DE PISTA:\n"${reto.pista}"`, {
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#fef3c7',
        align: 'center',
        backgroundColor: '#261e1de8',
        padding: { x: 14, y: 8 }
      })
      .setOrigin(0.5)
      .setDepth(12);
    this.roomLayer.add(pistaBox);

    // Cofre + Barrera
    const chestX = 870;
    const chestY = FLOOR_Y - 18;
    const chestTex = cofre.abierto ? 'chest_ABIERTO' : `chest_${cofre.estado}`;
    this.chestSprite = this.add.image(chestX, chestY, chestTex).setDepth(9);
    if (!cofre.abierto && cofre.estado === 'INTACTO') {
      this.addLightGlow(chestX, chestY - 8, 1.0, 0xfbbf24, 0.48);
    }
    const chestLbl = this.add
      .text(
        chestX,
        chestY - 34,
        cofre.abierto ? 'COFRE ABIERTO' : `COFRE ${cofre.estado}`,
        { fontSize: '11px', color: '#fde68a', backgroundColor: '#110d10c0', padding: { x: 4, y: 2 } }
      )
      .setOrigin(0.5)
      .setDepth(10);
    this.roomLayer.add([this.chestSprite, chestLbl]);

    if (!cofre.abierto) {
      this.barrierRect = this.add
        .rectangle(chestX - 38, chestY - 12, 10, 72, 0x38bdf8, 0.7)
        .setDepth(11);
      this.roomLayer.add(this.barrierRect);
    }

    // Palanca de validación [E]
    const leverX = 500;
    const leverY = FLOOR_Y - 18;
    this.leverSprite = this.add.image(leverX, leverY, 'lever').setDepth(9);
    const leverLbl = this.add
      .text(leverX, leverY - 32, 'PALANCA [E]', {
        fontSize: '12px',
        color: '#fca5a5',
        backgroundColor: '#110d10cc',
        padding: { x: 5, y: 2 }
      })
      .setOrigin(0.5)
      .setDepth(10);
    this.roomLayer.add([this.leverSprite, leverLbl]);

    if (reto.tipo === 'SELECCION_BOOLEANA') {
      const positions = [
        { x: 240, y: 365 },
        { x: 760, y: 365 },
        { x: 290, y: FLOOR_Y - 26 },
        { x: 700, y: FLOOR_Y - 26 }
      ];
      reto.opciones.forEach((op, idx) => {
        const pos = positions[idx % positions.length];
        const isOn = this.torchStates.get(op.concepto) ?? false;
        const torch = this.add.image(pos.x, pos.y, isOn ? 'torch_on' : 'torch_off').setDepth(9);
        if (isOn) {
          this.addLightGlow(pos.x, pos.y - 18, 1.15, 0xfb923c, 0.65);
          const flame = spawnLoopPixelFx(this, 'vfx_torch_fire', pos.x, pos.y - 12, {
            scale: 0.72,
            depth: 10
          });
          if (flame) this.roomLayer.add(flame);
        }
        const gId = glyphMap[op.concepto] || 'glifo_rombo_partido';
        const glyph = this.add.image(pos.x, pos.y - 44, `glyph_${gId}`).setDepth(10);
        const stateLbl = this.add
          .text(pos.x, pos.y + 32, isOn ? 'ON' : 'OFF', {
            fontSize: '11px',
            color: isOn ? '#fbbf24' : '#94a3b8'
          })
          .setOrigin(0.5)
          .setDepth(10);
        this.roomLayer.add([torch, glyph, stateLbl]);

        this.interactables.push({
          x: pos.x,
          y: pos.y,
          radius: 52,
          prompt: `[E] Alternar antorcha (${isOn ? 'ON → OFF' : 'OFF → ON'})`,
          onInteract: () => {
            if (cofre.abierto) return;
            sfx.torchToggle();
            playPixelFx(this, 'vfx_hit_spark', pos.x, pos.y - 12, { scale: 0.6, depth: 25 });
            const nextVal = !(this.torchStates.get(op.concepto) ?? false);
            this.torchStates.set(op.concepto, nextVal);
            this.loadRoom(this.currentRoomId, this.player.x, this.player.y);
          }
        });
      });

      this.interactables.push({
        x: leverX,
        y: leverY,
        radius: 54,
        prompt: '[E] Accionar Palanca de Validación',
        onInteract: () => {
          if (cofre.abierto) return;
          this.leverSprite?.setFlipX(true);
          const selectedConceptIds = [...this.torchStates.entries()]
            .filter(([, v]) => v)
            .map(([k]) => k);
          gameRuntime.dispatch({
            type: 'ACCIONAR_PALANCA',
            salaId,
            respuesta: { tipo: 'SELECCION_BOOLEANA', selectedConceptIds }
          });
        }
      });
    } else if (reto.tipo === 'SECUENCIA') {
      this.puzzleGraphics = this.add.graphics().setDepth(8);
      this.roomLayer.add(this.puzzleGraphics);

      const positions = [
        { x: 200, y: 386 },
        { x: 400, y: 321 },
        { x: 600, y: 321 },
        { x: 800, y: 386 }
      ];
      const coordsMap = new Map<string, { x: number; y: number }>();

      reto.opciones.forEach((op, idx) => {
        const pos = positions[idx % positions.length];
        coordsMap.set(op.concepto, pos);
        const stepIdx = this.sequenceOrder.indexOf(op.concepto);
        const isActive = stepIdx >= 0;
        const statue = this.add
          .image(pos.x, pos.y, isActive ? 'statue_on' : 'statue_off')
          .setDepth(9);
        if (isActive) {
          this.addLightGlow(pos.x, pos.y - 10, 0.9, 0x38bdf8, 0.5);
        }
        const gId = glyphMap[op.concepto] || 'glifo_rombo_partido';
        const glyph = this.add.image(pos.x, pos.y - 48, `glyph_${gId}`).setDepth(10);
        const badge = this.add
          .text(pos.x, pos.y + 34, isActive ? `#${stepIdx + 1}` : '[ ? ]', {
            fontSize: '12px',
            fontStyle: 'bold',
            color: isActive ? '#38bdf8' : '#94a3b8'
          })
          .setOrigin(0.5)
          .setDepth(10);
        this.roomLayer.add([statue, glyph, badge]);

        this.interactables.push({
          x: pos.x,
          y: pos.y,
          radius: 52,
          prompt: isActive
            ? `[E] Desactivar paso de secuencia`
            : `[E] Activar estatua como paso #${this.sequenceOrder.length + 1}`,
          onInteract: () => {
            if (cofre.abierto) return;
            sfx.torchToggle();
            if (isActive) {
              this.sequenceOrder = this.sequenceOrder.filter((id) => id !== op.concepto);
            } else {
              this.sequenceOrder = [...this.sequenceOrder, op.concepto];
            }
            this.loadRoom(this.currentRoomId, this.player.x, this.player.y);
          }
        });
      });

      // Haces de luz conectando estatuas en orden 1 -> 2 -> 3 -> 4 + sellos sobre barrera
      if (this.sequenceOrder.length >= 2) {
        this.puzzleGraphics.lineStyle(3, 0x38bdf8, 0.8);
        for (let i = 0; i < this.sequenceOrder.length - 1; i++) {
          const p1 = coordsMap.get(this.sequenceOrder[i]);
          const p2 = coordsMap.get(this.sequenceOrder[i + 1]);
          if (p1 && p2) this.puzzleGraphics.lineBetween(p1.x, p1.y - 16, p2.x, p2.y - 16);
        }
      }

      const sealsStr = Array.from({ length: reto.opciones.length })
        .map((_, idx) => (idx < this.sequenceOrder.length ? '●' : '○'))
        .join(' ');
      const sealsText = this.add
        .text(chestX - 38, chestY - 58, `Sellos: ${sealsStr}`, {
          fontSize: '12px',
          color: '#38bdf8',
          backgroundColor: '#110d10c0',
          padding: { x: 5, y: 2 }
        })
        .setOrigin(0.5)
        .setDepth(11);
      this.roomLayer.add(sealsText);

      this.interactables.push({
        x: leverX,
        y: leverY,
        radius: 54,
        prompt: '[E] Validar Secuencia Cronológica',
        onInteract: () => {
          if (cofre.abierto) return;
          this.leverSprite?.setFlipX(true);
          gameRuntime.dispatch({
            type: 'ACCIONAR_PALANCA',
            salaId,
            respuesta: { tipo: 'SECUENCIA', orderedConceptIds: [...this.sequenceOrder] }
          });
        }
      });
    } else if (reto.tipo === 'UNION_PARES') {
      this.puzzleGraphics = this.add.graphics().setDepth(8);
      this.roomLayer.add(this.puzzleGraphics);

      if (this.selectedPairOrigin) {
        this.carryOrb = this.add
          .image(this.player.x, this.player.y - 44, 'minigame_orb')
          .setScale(0.45)
          .setDepth(24);
      }

      const originPositions = [
        { x: 220, y: 280 },
        { x: 220, y: 385 },
        { x: 220, y: FLOOR_Y - 30 }
      ];
      const destPositions = [
        { x: 780, y: 280 },
        { x: 780, y: 385 },
        { x: 780, y: FLOOR_Y - 30 }
      ];

      const originCoords = new Map<string, { x: number; y: number }>();
      const destCoords = new Map<string, { x: number; y: number }>();

      reto.origenes.forEach((origId, idx) => {
        const pos = originPositions[idx % originPositions.length];
        originCoords.set(origId, pos);
        const selected = this.selectedPairOrigin === origId;
        const totem = this.add
          .image(pos.x, pos.y, selected ? 'statue_on' : 'statue_off')
          .setScale(0.85)
          .setDepth(9);
        const gId = glyphMap[origId] || 'glifo_rombo_partido';
        const glyph = this.add.image(pos.x, pos.y - 38, `glyph_${gId}`).setDepth(10);
        this.roomLayer.add([totem, glyph]);

        this.interactables.push({
          x: pos.x,
          y: pos.y,
          radius: 52,
          prompt: '[E] Tomar energía de Tótem Origen',
          onInteract: () => {
            if (cofre.abierto) return;
            sfx.torchToggle();
            this.selectedPairOrigin = origId;
            this.loadRoom(this.currentRoomId, this.player.x, this.player.y);
          }
        });
      });

      reto.destinos.forEach((destId, idx) => {
        const pos = destPositions[idx % destPositions.length];
        destCoords.set(destId, pos);
        const linked = [...this.pairLinks.values()].includes(destId);
        const altar = this.add
          .image(pos.x, pos.y, linked ? 'torch_on' : 'torch_off')
          .setDepth(9);
        const gId = glyphMap[destId] || 'glifo_rombo_partido';
        const glyph = this.add.image(pos.x, pos.y - 42, `glyph_${gId}`).setDepth(10);
        this.roomLayer.add([altar, glyph]);

        this.interactables.push({
          x: pos.x,
          y: pos.y,
          radius: 52,
          prompt: this.selectedPairOrigin
            ? '[E] Conectar Tótem seleccionado a este Altar'
            : '[E] Selecciona primero un Tótem izquierdo',
          onInteract: () => {
            if (cofre.abierto || !this.selectedPairOrigin) return;
            sfx.torchToggle();
            this.pairLinks.set(this.selectedPairOrigin, destId);
            this.selectedPairOrigin = null;
            this.loadRoom(this.currentRoomId, this.player.x, this.player.y);
          }
        });
      });

      this.puzzleGraphics.lineStyle(3, 0x38bdf8, 0.85);
      for (const [oId, dId] of this.pairLinks.entries()) {
        const p1 = originCoords.get(oId);
        const p2 = destCoords.get(dId);
        if (p1 && p2) {
          this.puzzleGraphics.lineBetween(p1.x, p1.y - 12, p2.x, p2.y - 12);
        }
      }

      this.interactables.push({
        x: leverX,
        y: leverY,
        radius: 54,
        prompt: '[E] Validar Conexión de Pares',
        onInteract: () => {
          if (cofre.abierto) return;
          this.leverSprite?.setFlipX(true);
          const pairs = [...this.pairLinks.entries()].map(([origen, destino]) => ({
            origen,
            destino
          }));
          gameRuntime.dispatch({
            type: 'ACCIONAR_PALANCA',
            salaId,
            respuesta: { tipo: 'UNION_PARES', pairs }
          });
        }
      });
    }
  }

  private buildBossArena(): void {
    const hasBossPng = this.textures.exists('boss_png');
    this.bossSprite = this.physics.add
      .sprite(760, FLOOR_Y - 56, hasBossPng ? 'boss_png' : 'boss_sheet', 0)
      .setCollideWorldBounds(true)
      .setDepth(15);
    (this.bossSprite.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
    this.bossSprite.play(hasBossPng ? 'boss_png_hover' : 'boss_hover');

    this.bossShieldFx = spawnLoopPixelFx(this, 'vfx_boss_shield', 760, FLOOR_Y - 12, {
      scale: 1.3,
      depth: 16,
      alpha: 0.9
    });
    this.bossShieldFx?.setVisible(false);

    this.bossStunnedFx = spawnLoopPixelFx(this, 'vfx_boss_stunned', 760, FLOOR_Y - 64, {
      scale: 1.2,
      depth: 17
    });
    this.bossStunnedFx?.setVisible(false);

    this.bossShootTimer = 1.4;
  }

  update(_time: number, deltaMs: number): void {
    const dt = Math.min(0.05, deltaMs / 1000);
    this.updateCameraTrauma(dt);

    const snap = gameRuntime.getSnapshot();
    const estado = snap.estado;
    if (!estado) return;

    if (estado.salaActual !== this.currentRoomId && !this.isTransitioning) {
      this.loadRoom(estado.salaActual as RoomId, 160, 460);
      return;
    }

    const bloqueadoPorUI =
      estado.diarioAbierto || snap.modal !== 'none' || estado.terminado !== null;
    if (bloqueadoPorUI) {
      (this.player.body as Phaser.Physics.Arcade.Body).setVelocityX(0);
      this.mouseAttackQueued = false;
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    this.tickAccumulator += dt;
    if (this.tickAccumulator >= 0.25) {
      gameRuntime.dispatch({ type: 'TICK', deltaSeg: this.tickAccumulator });
      this.tickAccumulator = 0;
    }

    this.updatePlayerMovement(dt);
    this.updateCombatActions(dt);
    this.updateInteractables();
    this.updateHeartPickups();
    this.updateEnemies(dt);
    this.updateBoss(dt);
    this.updateProjectilesPool();

    if (this.bgImage) {
      this.bgImage.x = ROOM_W / 2 - (this.player.x - ROOM_W / 2) * 0.035;
    }
    if (this.carryOrb && this.carryOrb.active) {
      this.carryOrb.x = Phaser.Math.Linear(this.carryOrb.x, this.player.x, 0.18);
      this.carryOrb.y = Phaser.Math.Linear(this.carryOrb.y, this.player.y - 44, 0.18);
    }

    if (this.activeMinigame) {
      this.activeMinigame.update(dt);
    }
  }

  private updateCameraTrauma(dt: number): void {
    if (this.trauma <= 0) {
      this.cameras.main.setScroll(0, 0);
      return;
    }
    this.trauma = Math.max(0, this.trauma - 1.45 * dt);
    const shake = this.trauma * this.trauma;
    this.shakePhase += dt * 32;
    this.cameras.main.setScroll(
      12 * shake * Math.sin(this.shakePhase * 1.7),
      8 * shake * Math.sin(this.shakePhase * 2.3)
    );
  }

  private addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  private isBlockingInput(): boolean {
    const rightMouse = this.input.activePointer.rightButtonDown();
    return this.keys.k.isDown || this.keys.x.isDown || rightMouse;
  }

  private updatePlayerMovement(dt: number): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const blocking = this.isBlockingInput();
    const moveSpeed = blocking ? 135 : 265;
    if (this.dropThroughTimer > 0) this.dropThroughTimer -= dt;

    let vx = 0;
    if (this.keys.left.isDown || this.keys.a.isDown) {
      vx = -moveSpeed;
      this.facing = -1;
      this.player.setFlipX(true);
    } else if (this.keys.right.isDown || this.keys.d.isDown) {
      vx = moveSpeed;
      this.facing = 1;
      this.player.setFlipX(false);
    }
    body.setVelocityX(vx);

    if (body.blocked.down) {
      this.coyoteTimer = 0.12;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    const jumpPressed =
      Phaser.Input.Keyboard.JustDown(this.keys.w) ||
      Phaser.Input.Keyboard.JustDown(this.keys.up) ||
      Phaser.Input.Keyboard.JustDown(this.keys.space);

    const downHeld = this.keys.s.isDown || this.keys.down.isDown;
    if (jumpPressed && downHeld && body.blocked.down && body.bottom < FLOOR_Y - 12) {
      this.dropThroughTimer = 0.22;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      sfx.dropThrough();
    } else if (jumpPressed) {
      this.jumpBufferTimer = 0.12;
    } else {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      body.setVelocityY(-630);
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.spawnDustPuff(this.player.x, body.bottom);
    }

    const inAir = !body.blocked.down;
    if (this.wasInAir && !inAir) {
      this.spawnDustPuff(this.player.x, body.bottom);
      this.tweens.killTweensOf(this.player);
      this.player.setScale(1.16, 0.86);
      this.tweens.add({
        targets: this.player,
        scaleX: 1,
        scaleY: 1,
        duration: 130,
        ease: 'Quad.Out'
      });
    }
    this.wasInAir = inAir;

    // Animaciones (PNG o procedural)
    const prefix = this.textures.exists('knight_png') ? 'knight_png_' : 'knight_';
    if (this.attackAnimTimer > 0) {
      this.attackAnimTimer -= dt;
      if (this.player.anims.currentAnim?.key !== `${prefix}attack`) {
        this.player.play(`${prefix}attack`, true);
      }
    } else if (blocking) {
      if (this.player.anims.currentAnim?.key !== `${prefix}block`) {
        this.player.play(`${prefix}block`, true);
      }
    } else if (inAir) {
      if (this.player.anims.currentAnim?.key !== `${prefix}jump`) {
        this.player.play(`${prefix}jump`, true);
      }
    } else if (vx !== 0) {
      if (this.player.anims.currentAnim?.key !== `${prefix}run`) {
        this.player.play(`${prefix}run`, true);
      }
    } else {
      if (this.player.anims.currentAnim?.key !== `${prefix}idle`) {
        this.player.play(`${prefix}idle`, true);
      }
    }

    if (this.playerShadow) {
      this.playerShadow.setPosition(this.player.x, Math.min(FLOOR_Y, body.bottom + 1));
      this.playerShadow.setAlpha(inAir ? 0.35 : 0.72);
    }

    if (this.invulnTimer > 0) {
      this.invulnTimer -= dt;
      this.player.setAlpha(Math.sin(this.time.now * 0.03) > 0 ? 0.5 : 1);
    } else {
      this.player.setAlpha(1);
    }

    const snap = gameRuntime.getSnapshot();
    const shieldRareza = snap.estado?.equipoEquipado.ESCUDO.rareza ?? 'COMUN';
    const shieldColor =
      shieldRareza === 'EPICO' ? 0xc084fc : shieldRareza === 'RARO' ? 0x38bdf8 : 0x93c5fd;

    this.shieldGraphic?.destroy();
    if (blocking) {
      this.shieldGraphic = this.add
        .arc(this.player.x + this.facing * 20, this.player.y, 24, -75, 75, false, shieldColor, 0.45)
        .setStrokeStyle(3, shieldColor)
        .setDepth(22);
      if (this.facing < 0) this.shieldGraphic.setScale(-1, 1);
    }
  }

  private updateCombatActions(dt: number): void {
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.spinCooldown > 0) this.spinCooldown -= dt;

    const snap = gameRuntime.getSnapshot();
    const estado = snap.estado;
    if (!estado) return;

    const attackTrigger =
      Phaser.Input.Keyboard.JustDown(this.keys.j) ||
      Phaser.Input.Keyboard.JustDown(this.keys.z) ||
      this.mouseAttackQueued;
    this.mouseAttackQueued = false;

    if (attackTrigger && this.attackCooldown <= 0) {
      this.attackCooldown = 0.28;
      this.attackAnimTimer = 0.16;
      sfx.swordSwing();

      const slashSprite = playPixelFx(
        this,
        'vfx_sword_slash',
        this.player.x + this.facing * 12,
        this.player.y + 22,
        { flipX: this.facing < 0, scale: 0.9, depth: 24 }
      );
      if (slashSprite && estado.equipoEquipado.ESPADA.rareza === 'EPICO') {
        slashSprite.setTint(0xd8b4fe);
      } else if (slashSprite && estado.equipoEquipado.ESPADA.rareza === 'RARO') {
        slashSprite.setTint(0x7dd3fc);
      }

      const hitX = this.player.x + this.facing * 38;
      const hitY = this.player.y;
      const hasBurn = estado.stats.pasivas.includes('QUEMADURA_ESCALABLE');
      const bonusMult = hasBurn ? 1 + Math.min(5, this.swordStacks) * 0.1 : 1;
      const dmg = Math.round(estado.stats.ataque * bonusMult);

      let hitAny = false;
      for (const e of [...this.enemies]) {
        if (Phaser.Math.Distance.Between(hitX, hitY, e.sprite.x, e.sprite.y) < 58) {
          this.damageEnemy(e, dmg, hasBurn);
          hitAny = true;
        }
      }

      for (const v of [...this.vases]) {
        if (Phaser.Math.Distance.Between(hitX, hitY, v.sprite.x, v.sprite.y) < 54) {
          this.shatterVase(v);
        }
      }

      if (
        this.bossSprite &&
        Phaser.Math.Distance.Between(hitX, hitY, this.bossSprite.x, this.bossSprite.y) < 88
      ) {
        this.hitBoss(dmg);
        hitAny = true;
      }

      if (hitAny && hasBurn) {
        this.swordStacks = Math.min(5, this.swordStacks + 1);
      }
    }

    if (
      (Phaser.Input.Keyboard.JustDown(this.keys.l) ||
        Phaser.Input.Keyboard.JustDown(this.keys.shift)) &&
      this.spinCooldown <= 0
    ) {
      const hab = estado.habilidadGiro;
      this.spinCooldown = hab.cooldownSeg;
      sfx.spinWhirl(hab.tier);
      this.addTrauma(0.25);

      playPixelFx(this, 'vfx_spin_tier1', this.player.x, this.player.y + 20, {
        scale: hab.tier >= 2 ? 1.35 : 1.1,
        depth: 23
      });
      if (hab.atraeEnemigos) {
        playPixelFx(this, 'vfx_spin_vortex', this.player.x, this.player.y + 20, {
          scale: 1.35,
          depth: 21
        });
      }

      const spinDmg = Math.round(estado.stats.ataque * hab.danoMult);
      for (const e of [...this.enemies]) {
        const dist = Phaser.Math.Distance.Between(
          this.player.x,
          this.player.y,
          e.sprite.x,
          e.sprite.y
        );
        if (dist <= hab.radio + 24) {
          if (hab.atraeEnemigos) {
            e.sprite.setPosition(
              Phaser.Math.Linear(e.sprite.x, this.player.x + this.facing * 32, 0.72),
              Phaser.Math.Linear(e.sprite.y, this.player.y, 0.65)
            );
          }
          this.damageEnemy(e, spinDmg, estado.stats.pasivas.includes('QUEMADURA_ESCALABLE'));
        }
      }

      for (const v of [...this.vases]) {
        if (Phaser.Math.Distance.Between(this.player.x, this.player.y, v.sprite.x, v.sprite.y) <= hab.radio + 16) {
          this.shatterVase(v);
        }
      }

      if (
        this.bossSprite &&
        Phaser.Math.Distance.Between(
          this.player.x,
          this.player.y,
          this.bossSprite.x,
          this.bossSprite.y
        ) <=
          hab.radio + 48
      ) {
        this.hitBoss(spinDmg);
      }
    }
  }

  private shatterVase(vase: ActiveVase): void {
    this.brokenVases.add(vase.id);
    const vx = vase.sprite.x;
    const vy = vase.sprite.y;
    vase.sprite.destroy();
    this.vases = this.vases.filter((x) => x !== vase);

    sfx.vaseBreak();
    this.addTrauma(0.15);
    this.spawnDustPuff(vx, vy + 10);
    playPixelFx(this, 'vfx_hit_spark', vx, vy, { scale: 0.7, depth: 24 });

    if (vase.drop === 'HEAL') {
      const heart = this.add.image(vx, vy + 2, 'heart_pickup').setDepth(22);
      this.roomLayer.add(heart);
      this.tweens.add({
        targets: heart,
        y: vy - 6,
        duration: 550,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.InOut'
      });
      this.heartPickups.push(heart);
    } else {
      gameRuntime.dispatch({ type: 'GANAR_ORO', cantidad: 15 });
      this.spawnFloatingText(vx, vy - 18, '+15 ORO', '#fbbf24');
    }
  }

  private updateHeartPickups(): void {
    const snap = gameRuntime.getSnapshot();
    const estado = snap.estado;
    if (!estado || estado.hp >= estado.maxHp) return;

    for (const heart of [...this.heartPickups]) {
      if (!heart.active) continue;
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y, heart.x, heart.y) < 42) {
        sfx.codexPickup();
        gameRuntime.dispatch({ type: 'CURAR_JUGADOR', cantidad: 2 });
        this.spawnFloatingText(heart.x, heart.y - 16, '+1 ❤️', '#4ade80');
        this.heartPickups = this.heartPickups.filter((h) => h !== heart);
        heart.destroy();
      }
    }
  }

  private damageEnemy(enemy: ActiveEnemy, dmg: number, applyBurn: boolean): void {
    enemy.hp -= dmg;
    enemy.brain.knockbackTimer = 0.16;
    if (applyBurn) {
      enemy.burnTimer = 2.0;
      playPixelFx(this, 'vfx_burning', enemy.sprite.x, enemy.sprite.y + 18, {
        scale: 0.9,
        depth: 25
      });
    }
    enemy.sprite.setTint(0xffffff);
    this.time.delayedCall(90, () => enemy.sprite.active && enemy.sprite.clearTint());
    sfx.enemyHit();
    this.addTrauma(0.28);
    this.spawnFloatingText(enemy.sprite.x, enemy.sprite.y - 32, `-${dmg}`, '#fde047');
    playPixelFx(this, 'vfx_hit_spark', enemy.sprite.x, enemy.sprite.y, {
      scale: 0.85,
      depth: 25
    });

    if (enemy.hp <= 0) {
      sfx.enemyDie();
      this.addTrauma(0.4);
      playPixelFx(this, 'vfx_enemy_death', enemy.sprite.x, enemy.sprite.y + 20, {
        scale: 0.95,
        depth: 25
      });
      this.spawnFloatingText(enemy.sprite.x, enemy.sprite.y - 48, `+${enemy.gold} ORO`, '#fbbf24');
      this.defeatedEnemies.add(enemy.id);
      gameRuntime.dispatch({ type: 'GANAR_ORO', cantidad: enemy.gold });
      gameRuntime.showToast(`+${enemy.gold} oro obtenido en combate`, 'amber');
      enemy.sprite.destroy();
      enemy.shadow.destroy();
      enemy.hpBar.destroy();
      enemy.alertText.destroy();
      this.enemies = this.enemies.filter((e) => e !== enemy);
    }
  }

  private hitBoss(dmg: number): void {
    const snap = gameRuntime.getSnapshot();
    const fase = snap.estado?.jefe.fase;
    if (fase !== 'PLATAFORMAS' && fase !== 'VULNERABLE') return;
    sfx.enemyHit();
    if (this.bossSprite) {
      const esCrit = fase === 'VULNERABLE';
      if (esCrit) {
        this.hitstopTimer = 0.04;
        this.addTrauma(0.45);
      } else {
        this.addTrauma(0.2);
      }
      const dmgShown = esCrit
        ? Math.round(dmg * snap.balance.jefe.multiplicador_vulnerable)
        : dmg;
      this.spawnFloatingText(
        this.bossSprite.x,
        this.bossSprite.y - 44,
        esCrit ? `¡CRÍTICO -${dmgShown}!` : `-${dmgShown}`,
        esCrit ? '#fef08a' : '#fca5a5'
      );
      playPixelFx(
        this,
        esCrit ? 'vfx_crit_hit' : 'vfx_hit_spark',
        this.bossSprite.x,
        this.bossSprite.y,
        { scale: esCrit ? 1.0 : 0.9, depth: 26 }
      );
    }
    this.bossSprite?.setTint(0xfef08a);
    this.time.delayedCall(90, () => this.bossSprite?.clearTint());
    gameRuntime.dispatch({ type: 'JEFE_EVENTO', evento: { type: 'DANO_AL_JEFE', cantidad: dmg } });
  }

  private updateInteractables(): void {
    let closest: InteractableItem | null = null;
    let bestDist = Infinity;

    for (const item of this.interactables) {
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, item.x, item.y);
      if (d <= item.radius && d < bestDist) {
        bestDist = d;
        closest = item;
      }
    }

    if (this.relicSprite) {
      const dRelic = Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y,
        this.relicSprite.x,
        this.relicSprite.y
      );
      if (dRelic < 64) {
        closest = {
          x: this.relicSprite.x,
          y: this.relicSprite.y,
          radius: 64,
          prompt: '[E] ¡AGARRAR Y LANZAR PIEDRA RELIQUIA ⊖ AL JEFE!',
          onInteract: () => this.throwFinalRelic()
        };
      }
    }

    gameRuntime.setRoomPrompt(closest ? closest.prompt : null);

    if (closest && Phaser.Input.Keyboard.JustDown(this.keys.e)) {
      closest.onInteract();
    }
  }

  private throwFinalRelic(): void {
    if (!this.relicSprite || !this.bossSprite) return;
    this.relicSprite.destroy();
    this.relicSprite = undefined;
    sfx.relicThrow();

    const proj = this.physics.add
      .sprite(this.player.x, this.player.y - 12, 'relic_stone')
      .setDepth(26);
    (proj.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
    this.thrownRelic = proj;

    this.tweens.add({
      targets: proj,
      x: this.bossSprite.x,
      y: this.bossSprite.y,
      duration: 280,
      onComplete: () => {
        proj.destroy();
        this.thrownRelic = undefined;
        sfx.bossShieldBreak();
        this.addTrauma(0.75);
        if (this.bossSprite) {
          playPixelFx(this, 'vfx_relic_explode', this.bossSprite.x, this.bossSprite.y, {
            scale: 1.25,
            depth: 28
          });
        }
        gameRuntime.dispatch({
          type: 'JEFE_EVENTO',
          evento: { type: 'OBJETO_LANZADO_IMPACTO' }
        });
      }
    });
  }

  private updateEnemies(dt: number): void {
    for (const e of [...this.enemies]) {
      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.hp -= 12 * dt;
        if (e.hp <= 0) {
          this.damageEnemy(e, 1, false);
          continue;
        }
      }

      const decision = stepEnemyAI(
        e.brain,
        e.sprite.x,
        e.sprite.y,
        this.player.x,
        this.player.y,
        dt
      );

      const body = e.sprite.body as Phaser.Physics.Arcade.Body;
      body.setVelocityX(decision.vx);
      e.sprite.setFlipX(decision.dir < 0);

      if (decision.showTelegraphTint) {
        e.sprite.setTint(0xfbbf24);
      } else if (e.brain.knockbackTimer <= 0) {
        e.sprite.clearTint();
      }

      if (decision.triggerShoot) {
        const angle = Phaser.Math.Angle.Between(
          e.sprite.x,
          e.sprite.y,
          this.player.x,
          this.player.y
        );
        this.spawnProjectile(
          e.sprite.x + decision.dir * 18,
          e.sprite.y - 4,
          Math.cos(angle) * 245,
          Math.sin(angle) * 245,
          0x38bdf8
        );
      }

      e.shadow.setPosition(e.sprite.x, body.bottom + 1);
      e.hpBar.setPosition(e.sprite.x, e.sprite.y - 32);
      e.hpBar.width = Math.max(2, (e.hp / e.maxHp) * 36);
      e.alertText.setPosition(e.sprite.x, e.sprite.y - 46);
      e.alertText.setVisible(decision.showAlertBadge);

      if (
        this.invulnTimer <= 0 &&
        Phaser.Math.Distance.Between(this.player.x, this.player.y, e.sprite.x, e.sprite.y) < 34
      ) {
        this.hurtPlayer(1, e.sprite.x);
      }
    }
  }

  private updateBoss(dt: number): void {
    if (!this.bossSprite) return;
    const snap = gameRuntime.getSnapshot();
    const jefe = snap.estado?.jefe;
    if (!jefe || jefe.fase === 'DERROTADO') return;

    this.bossMovePhase += dt;
    const targetX = 500 + Math.sin(this.bossMovePhase * 0.9) * 310;
    const targetY =
      jefe.fase === 'VULNERABLE'
        ? FLOOR_Y - 56
        : 220 + Math.cos(this.bossMovePhase * 1.4) * 90;

    this.bossSprite.x = Phaser.Math.Linear(this.bossSprite.x, targetX, 0.04);
    this.bossSprite.y = Phaser.Math.Linear(this.bossSprite.y, targetY, 0.04);
    // boss_huascar_sheet mira a la izquierda por defecto
    if (this.textures.exists('boss_png')) {
      this.bossSprite.setFlipX(this.player.x > this.bossSprite.x);
    }

    const hasShield =
      jefe.fase === 'MINIJUEGO' ||
      jefe.fase === 'RONDA_FINAL_SUPERVIVENCIA' ||
      jefe.fase === 'RONDA_FINAL_LANZAMIENTO';
    if (this.bossShieldFx) {
      this.bossShieldFx.setPosition(this.bossSprite.x, this.bossSprite.y + 24);
      this.bossShieldFx.setVisible(hasShield);
    }
    if (this.bossStunnedFx) {
      this.bossStunnedFx.setPosition(this.bossSprite.x, this.bossSprite.y - 26);
      this.bossStunnedFx.setVisible(jefe.fase === 'VULNERABLE');
    }

    if (jefe.fase === 'PLATAFORMAS' || jefe.fase === 'RONDA_FINAL_SUPERVIVENCIA') {
      this.bossShootTimer -= dt;
      const hpRatio = jefe.hp / Math.max(1, jefe.maxHp);
      const intervalo =
        jefe.fase === 'RONDA_FINAL_SUPERVIVENCIA'
          ? 0.6
          : hpRatio <= 0.5
            ? 1.05
            : 1.4;
      if (this.bossShootTimer <= 0) {
        this.bossShootTimer = intervalo;
        this.spawnBossPattern(jefe.fase === 'RONDA_FINAL_SUPERVIVENCIA', hpRatio);
      }
    }
  }

  private spawnBossPattern(isFinalStorm: boolean, hpRatio: number): void {
    if (!this.bossSprite) return;
    const baseAngle = Phaser.Math.Angle.Between(
      this.bossSprite.x,
      this.bossSprite.y,
      this.player.x,
      this.player.y
    );
    const speed = isFinalStorm ? 275 : 250;
    const offsets = isFinalStorm
      ? [-0.45, -0.22, 0, 0.22, 0.45]
      : hpRatio <= 0.75
        ? [-0.22, 0, 0.22]
        : [0];

    for (const off of offsets) {
      const a = baseAngle + off;
      this.spawnProjectile(
        this.bossSprite.x,
        this.bossSprite.y,
        Math.cos(a) * speed,
        Math.sin(a) * speed
      );
    }
  }

  private spawnProjectile(x: number, y: number, vx: number, vy: number, tint?: number): void {
    const proj = this.projectilesGroup.get(x, y) as Phaser.Physics.Arcade.Sprite | null;
    if (!proj) return;
    proj.enableBody(true, x, y, true, true);
    proj.setDepth(18);
    if (tint) proj.setTint(tint);
    else proj.clearTint();
    const body = proj.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setVelocity(vx, vy);
  }

  private updateProjectilesPool(): void {
    const snap = gameRuntime.getSnapshot();
    for (const child of this.projectilesGroup.getChildren()) {
      const proj = child as Phaser.Physics.Arcade.Sprite;
      if (!proj.active) continue;
      if (proj.x < -24 || proj.x > ROOM_W + 24 || proj.y < -24 || proj.y > ROOM_H + 24) {
        proj.disableBody(true, true);
        continue;
      }
      if (
        this.invulnTimer <= 0 &&
        Phaser.Math.Distance.Between(this.player.x, this.player.y, proj.x, proj.y) < 28
      ) {
        const wasBlocked = this.hurtPlayer(1, proj.x);
        if (wasBlocked && snap.estado?.stats.pasivas.includes('CONTRAATAQUE_BLOQUEO')) {
          playPixelFx(this, 'vfx_shield_parry', this.player.x, this.player.y + 18, {
            flipX: this.facing < 0,
            scale: 1.0,
            depth: 26
          });
          this.hitBoss(35);
        }
        proj.disableBody(true, true);
      }
    }
  }

  private hurtPlayer(amount: number, sourceX: number): boolean {
    const blocking = this.isBlockingInput();
    const frontal =
      (this.facing === 1 && sourceX >= this.player.x) ||
      (this.facing === -1 && sourceX <= this.player.x);
    const bloqueadoConEscudo = blocking && frontal;

    this.invulnTimer = 0.75;
    if (bloqueadoConEscudo) {
      sfx.shieldBlock();
      this.addTrauma(0.18);
      playPixelFx(this, 'vfx_shield_block', this.player.x + this.facing * 12, this.player.y + 18, {
        flipX: this.facing < 0,
        scale: 0.9,
        depth: 25
      });
    } else {
      sfx.playerHurt();
      this.addTrauma(0.55);
    }

    // Knockback horizontal
    const pBody = this.player.body as Phaser.Physics.Arcade.Body;
    const pushDir = this.player.x >= sourceX ? 1 : -1;
    pBody.setVelocityX(pushDir * (bloqueadoConEscudo ? 110 : 190));

    gameRuntime.dispatch({
      type: 'RECIBIR_DANO_JUGADOR',
      cantidad: amount,
      bloqueadoConEscudo
    });
    return bloqueadoConEscudo;
  }

  private addLightGlow(
    x: number,
    y: number,
    scale: number,
    tint: number,
    alpha: number
  ): void {
    const glow = this.add
      .image(x, y, 'light_glow')
      .setScale(scale)
      .setTint(tint)
      .setAlpha(alpha)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(17);
    this.roomLayer.add(glow);
    this.tweens.add({
      targets: glow,
      scale: scale * 1.12,
      alpha: alpha * 0.72,
      duration: 1100,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.InOut'
    });
  }

  private spawnDustPuff(x: number, y: number): void {
    for (let i = -1; i <= 1; i += 2) {
      const p = this.add.image(x + i * 6, y - 4, 'dust_puff').setDepth(21).setAlpha(0.85);
      this.tweens.add({
        targets: p,
        x: x + i * 20,
        y: y - 14,
        alpha: 0,
        scale: 0.4,
        duration: 240,
        onComplete: () => p.destroy()
      });
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string): void {
    const txt = this.add
      .text(x, y, text, {
        fontSize: '15px',
        fontStyle: 'bold',
        color,
        stroke: '#110d10',
        strokeThickness: 4
      })
      .setOrigin(0.5)
      .setDepth(30);
    this.tweens.add({
      targets: txt,
      y: y - 34,
      alpha: 0,
      duration: 720,
      ease: 'Cubic.Out',
      onComplete: () => txt.destroy()
    });
  }
}
