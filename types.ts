export enum Language {
  English = 'English',
  Spanish = 'Spanish',
  Chinese = 'Chinese',
  French = 'French',
  German = 'German',
  Japanese = 'Japanese',
  Korean = 'Korean',
  Portuguese = 'Portuguese',
  Russian = 'Russian',
  Italian = 'Italian'
}

export interface Example {
  target: string;
  native: string;
  audioBase64?: string; // Cache audio for examples
}

export interface DictionaryEntry {
  id: string; // unique ID for keying
  word: string;
  definition: string;
  examples: Example[];
  usageNote: string;
  imageUrl?: string;
  audioBase64?: string; // Main word audio
  timestamp: number;
}

export type ViewState = 'SETUP' | 'SEARCH' | 'NOTEBOOK' | 'FLASHCARDS';

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}
