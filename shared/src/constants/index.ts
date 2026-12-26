/** Semua angka balancing ada di sini. Nilai bertanda [GDD §23/§24] berasal dari dokumen desain. */
export const ROOM_NAME = "elaria";
export const SERVER_PORT = 2567;

export const TILE_W = 64; // [GDD §20]
export const TILE_H = 32;
export const MAP_SIZE = 40;

export const TICK_MS = 50; // 20 Hz [GDD §24]
/** Gerakan disimulasikan dengan langkah tetap 60 Hz agar prediksi klien identik dengan server. */
export const STEP_MS = 1000 / 60;
export const STEPS_PER_TICK = Math.round(TICK_MS / STEP_MS);
/** Batas input yang boleh "ditabung" saat koneksi tersendat, sekaligus pencegah speed hack. */
export const MAX_STEP_BUDGET = 15;
export const MAX_INPUT_QUEUE = 45;

export const PLAYER = {
  radius: 0.26,
  speed: 4.3, // tile per detik
  maxHp: 100, // [GDD §23]
  maxEnergy: 100,
  energyRegen: 7, // per detik
  villageHpRegen: 8, // per detik, hanya di dalam desa
  hpPerLevel: 12,
  damagePerLevel: 2,
  hurtInvulnMs: 400,
  downedMs: 8000,
  reviveHpRatio: 0.4,
};

export const DODGE = {
  steps: 15, // 250 ms [GDD §23]
  cooldownSteps: 90, // 1.5 detik [GDD §23]
  speed: 11,
};

export const ATTACK = {
  damage: 10, // [GDD §23]
  cooldownMs: 500, // [GDD §23]
  /** Toleransi jitter jaringan; laju rata-rata tetap dibatasi cooldownMs. */
  toleranceMs: 80,
  range: 1.75,
  halfAngle: (65 * Math.PI) / 180,
  knockback: 0.55,
  animMs: 300,
};

export const SKILLS = {
  burst: { key: "Q", name: "Semburan Lumen", energy: 30, cooldownMs: 5000, radius: 2.7, damage: 20, knockback: 1.1 },
  mend: { key: "E", name: "Embun Pemulih", energy: 35, cooldownMs: 8000, radius: 4.5, heal: 35 },
} as const;
export type SkillId = keyof typeof SKILLS;

export const ENEMY = {
  slime: {
    maxHp: 50, // [GDD §23]
    damage: 8, // [GDD §23]
    speed: 2.1,
    radius: 0.34,
    detect: 5.2,
    attackRange: 1.35,
    alertMs: 350,
    windupMs: 550,
    lungeMs: 220,
    lungeSpeed: 7,
    cooldownMs: 1000,
    leash: 8.5,
    xp: 18,
    gold: 3,
  },
  guardian: {
    maxHp: 220,
    damage: 15,
    speed: 1.7,
    radius: 0.62,
    detect: 7,
    attackRange: 2.1,
    alertMs: 600,
    windupMs: 850,
    lungeMs: 280,
    lungeSpeed: 8.5,
    cooldownMs: 1300,
    leash: 9,
    xp: 70,
    gold: 20,
  },
} as const;
export type EnemyKind = keyof typeof ENEMY;
export const ENEMY_RESPAWN_MS = 10_000; // [GDD §23]
export const ENEMY_CORPSE_MS = 900;

export const INTERACT_RANGE = 1.7;
export const HERB_RESPAWN_MS = 30_000;
export const HERB_HEAL = 25;

/** Jarak maksimal party [GDD §22]; hanya mencegah menjauh, tidak pernah menarik pemain. */
export const PARTY_LEASH = 17;
export const RECONNECT_SECONDS = 60;
/** Sendirian di dunia: ditahan lebih lama, karena di HP pembuat dunia pindah ke app lain untuk mengirim undangan. */
export const RECONNECT_ALONE_SECONDS = 300;

export const xpToNext = (level: number) => 60 + (level - 1) * 45;
export const maxHpFor = (level: number) => PLAYER.maxHp + (level - 1) * PLAYER.hpPerLevel;
export const damageFor = (level: number) => ATTACK.damage + (level - 1) * PLAYER.damagePerLevel;

/** Pilihan tampilan; indeksnya yang dikirim lewat jaringan. */
export const LOOKS = {
  outfit: ["#c8694c", "#6f8f5e", "#8d7bb5", "#4f86a0", "#d3a13f", "#b9617c"],
  outfitName: ["Terakota", "Lumut", "Lavender", "Telaga", "Madu", "Mawar"],
  hair: ["#4a3328", "#8a5a34", "#d9b36a", "#2f2d3a", "#b5573a"],
  hairName: ["Cokelat tua", "Kastanye", "Jerami", "Arang", "Tembaga"],
  hairStyleName: ["Pendek", "Panjang", "Cepol"],
  skin: ["#f3d3b5", "#dcab82", "#b67c55", "#80523a"],
  skinName: ["Terang", "Sawo muda", "Sawo matang", "Gelap"],
} as const;
