export interface DefenseLevel {
  level: number;
  hackerSpeedMs: number; 
  requiredLength: number;
  requireUppercase: boolean;
  requireNumbers: boolean;
  requireSymbols: boolean;
  noRepeatingChars: boolean;
  noCommonWords: boolean;
}

class PRNG {
  private seed: number;
  constructor(seed: number) {
    this.seed = seed % 2147483647;
    if (this.seed <= 0) this.seed += 2147483646;
  }
  next() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed;
  }
  nextFloat() {
    return (this.next() - 1) / 2147483646;
  }
}

export const generateDefenseLevel = (level: number): DefenseLevel => {
  const prng = new PRNG(level * 4096 + 101);
  
  let hackerSpeedMs = 150; 
  let requiredLength = 6;
  let requireUppercase = false; 
  let requireNumbers = false;
  let requireSymbols = false;
  let noRepeatingChars = false;
  let noCommonWords = false;

  if (level <= 30) {
    hackerSpeedMs = 150; 
    requiredLength = 6 + Math.floor(prng.nextFloat() * 3); // 6 to 8 chars
    requireNumbers = prng.nextFloat() > 0.4;
    requireUppercase = prng.nextFloat() > 0.6;
    requireSymbols = prng.nextFloat() > 0.8;
  } else if (level <= 70) {
    hackerSpeedMs = 110 + Math.floor(prng.nextFloat() * 30);
    requiredLength = 8 + Math.floor(prng.nextFloat() * 3); // 8 to 10 chars
    requireNumbers = true;
    requireUppercase = true;
    requireSymbols = prng.nextFloat() > 0.4;
    noRepeatingChars = prng.nextFloat() > 0.7;
    noCommonWords = prng.nextFloat() > 0.8;
  } else {
    hackerSpeedMs = 70 + Math.floor(prng.nextFloat() * 30);
    requiredLength = 10 + Math.floor(prng.nextFloat() * 4); // 10 to 13 chars
    requireNumbers = true;
    requireUppercase = true;
    requireSymbols = true;
    noRepeatingChars = prng.nextFloat() > 0.3;
    noCommonWords = prng.nextFloat() > 0.4;
  }

  // Inject a small amount of wildcard randomness to ensure high variety at any level
  if (prng.nextFloat() > 0.9) requireSymbols = true;
  if (prng.nextFloat() > 0.95) noRepeatingChars = true;

  return {
    level,
    hackerSpeedMs,
    requiredLength,
    requireUppercase,
    requireNumbers,
    requireSymbols,
    noRepeatingChars,
    noCommonWords
  };
};

export const generate100DefenseLevels = (): DefenseLevel[] => {
  const levels: DefenseLevel[] = [];
  for(let i=1; i<=100; i++) levels.push(generateDefenseLevel(i));
  return levels;
};

export const calculatePasswordStrength = (pwd: string, level: DefenseLevel): { strength: number, feedback: string[] } => {
  let score = 0;
  let feedback: string[] = [];

  let criteriaCount = (level.requireUppercase ? 1 : 0) + (level.requireNumbers ? 1 : 0) + (level.requireSymbols ? 1 : 0) + (level.noRepeatingChars ? 1 : 0) + (level.noCommonWords ? 1 : 0);
  
  if (criteriaCount === 0) {
    // If length is the ONLY requirement, it dictates 100% of the score
    score = Math.min(100, (pwd.length / level.requiredLength) * 100);
  } else {
    // 1. Length Factor (Capped at 40%)
    const lenScore = Math.min(40, (pwd.length / level.requiredLength) * 40);
    score += lenScore;

    // 2. Additional Criteria (Remaining 60%)
    const chunk = 60 / criteriaCount;

    if (level.requireUppercase) {
      if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += chunk;
    }

    if (level.requireNumbers) {
      if (/[0-9]/.test(pwd)) score += chunk;
    }

    if (level.requireSymbols) {
      if (/[!@#$%^&*(),.?":{}|<>]/.test(pwd)) score += chunk;
    }

    if (level.noRepeatingChars) {
      if (/(.)\1{2,}/.test(pwd) && pwd.length > 2) feedback.push("> REPETITIVE SEQUENCE DETECTED");
      else score += chunk;
    }

    if (level.noCommonWords) {
      const common = ['password', '123456', 'qwerty', 'admin', 'welcome', 'letmein', 'test'];
      const hasCommon = common.some(c => pwd.toLowerCase().includes(c));
      if (hasCommon) feedback.push("> DICTIONARY WORD DETECTED");
      else score += chunk;
    }
  }

  return { strength: Math.min(100, Math.floor(score)), feedback: feedback };
};
