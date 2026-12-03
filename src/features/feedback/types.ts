export type FormState = {
  error?: string;
  success?: boolean;
  // Dikembalikan saat error, supaya isi form tidak hilang
  // (React mereset form setelah action selesai)
  values?: { title: string; body: string };
};

export type VoteResult = {
  error?: string;
  voted?: boolean;
  voteCount?: number;
};