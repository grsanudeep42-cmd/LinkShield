export interface GameProgress {
  level: number;
  score?: number;
  streak?: number;
}

/**
 * Lightweight AsyncStorage wrapper using local browser storage
 * Ensures offline capability and persistence across app restarts.
 */
export const saveGameProgress = async (gameKey: string, progress: GameProgress): Promise<void> => {
  try {
    localStorage.setItem(gameKey, JSON.stringify(progress));
  } catch (err) {
    console.error(`Failed to save progress for ${gameKey}`, err);
  }
};

export const loadGameProgress = async (gameKey: string): Promise<GameProgress | null> => {
  try {
    const data = localStorage.getItem(gameKey);
    if (!data) return null;
    return JSON.parse(data) as GameProgress;
  } catch (err) {
    console.error(`Failed to load progress for ${gameKey}`, err);
    return null; // Default to null (level 1) on error
  }
};

/**
 * Resets all progress for all Security Lab games.
 */
export const clearAllGameProgress = async (): Promise<void> => {
  try {
    const keys = Object.keys(localStorage);
    keys.forEach(key => {
      if (key.startsWith('progress_')) {
        localStorage.removeItem(key);
      }
    });
  } catch (err) {
    console.error("Failed to clear game progress", err);
  }
};
