import type { QuestStatus } from "../types/index.ts";

export enum QuestStage { NotStarted, Tracks, Guardian, Bell, Return, Done }

export const QUEST_ID = "missing-bell";
export const QUEST_TITLE = "Lonceng yang Hilang";
export const NPC_NAME = "Nenek Maren";

export const QUEST_STAGES: Record<QuestStage, { status: QuestStatus; description: string; target: number }> = {
  [QuestStage.NotStarted]: { status: "inactive", description: "Sapa Nenek Maren di dekat sumur desa.", target: 1 },
  [QuestStage.Tracks]: { status: "active", description: "Seberangi jembatan dan periksa jejak di Whispering Forest.", target: 3 },
  [QuestStage.Guardian]: { status: "active", description: "Kalahkan Penjaga Lumut di reruntuhan.", target: 1 },
  [QuestStage.Bell]: { status: "active", description: "Ambil lonceng tua di altar reruntuhan.", target: 1 },
  [QuestStage.Return]: { status: "active", description: "Bawa lonceng kembali ke Nenek Maren.", target: 1 },
  [QuestStage.Done]: { status: "completed", description: "Lonceng musim berdentang lagi. Elaria bebas dijelajahi.", target: 1 },
};

export const QUEST_REWARD = { xp: 120, gold: 50, item: "Miniatur Lonceng" };
export const CHEST_REWARD = { xp: 40, gold: 30, item: "Kerang Lumen" };

export const NPC_LINES: Record<QuestStage, string[]> = {
  [QuestStage.NotStarted]: [
    "Oh, petualang! Kalian datang di musim yang aneh.",
    "Lonceng tua desa kami hilang semalam. Tanpa dentangnya, tak ada yang tahu kapan musim berganti.",
    "Aku melihat jejak berlendir menuju Whispering Forest, di seberang jembatan. Maukah kalian mencarinya?",
  ],
  [QuestStage.Tracks]: ["Jejaknya menyeberangi jembatan, ke timur. Periksa tanah di sepanjang jalan setapak."],
  [QuestStage.Guardian]: ["Penjaga Lumut? Dulu ia makhluk yang ramah, sebelum The Great Silence. Hadapi ia bersama-sama."],
  [QuestStage.Bell]: ["Kalian mengalahkannya? Kalau begitu loncengnya pasti ada di altar."],
  [QuestStage.Return]: [
    "Itu... itu suaranya! Lonceng musim kami!",
    "Terima kasih. Kalian mengembalikan lebih dari sekadar lonceng hari ini.",
    "Ambillah ini. Dan kalau hutan memanggil lagi, pergilah. Masih banyak yang tersembunyi di sana.",
  ],
  [QuestStage.Done]: ["Dengar, angin membawa dentangnya sampai ke hutan. Konon ada telaga bercahaya di selatan sana."],
};

export const CLUE_LINES = [
  "Lendir hijau, masih basah. Ada goresan logam di sampingnya.",
  "Rumput di sini rebah seperti dilewati sesuatu yang berat.",
  "Serpihan perunggu tua. Jejaknya mengarah ke reruntuhan.",
];
