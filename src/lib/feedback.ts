export type Correction = { original: string; corrected: string; topic: string; explanation: string };
export type Feedback = { score: number; criteria: { key: string; label: string; points: number }[]; corrections: Correction[]; summary: string; text: string; improved?: string; notes?: string[] };
