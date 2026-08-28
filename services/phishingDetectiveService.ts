export interface PhishingDetectiveLevel {
  level: number;
  scenarioTitle: string;
  type: 'url' | 'message_link';
  content: string;
  isPhishing: boolean;
  explanation: string;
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

const BRANDS = [
  { name: 'Google', domain: 'google.com' },
  { name: 'Amazon', domain: 'amazon.in' },
  { name: 'SBI Bank', domain: 'sbi.co.in' },
  { name: 'PayPal', domain: 'paypal.com' },
  { name: 'Netflix', domain: 'netflix.com' },
  { name: 'Apple', domain: 'apple.com' }
];

const generateLevel = (level: number): PhishingDetectiveLevel => {
  const prng = new PRNG(level * 1024 + 42);
  const brand = BRANDS[Math.floor(prng.nextFloat() * BRANDS.length)];
  const isPhishing = prng.nextFloat() > 0.5;
  const isMessage = prng.nextFloat() > 0.6;

  let content = '';
  let explanation = '';
  
  if (!isPhishing) {
    content = "https://www." + brand.domain + "/login";
    explanation = "This is a legitimate URL. It uses the correct " + brand.domain + " main domain with a secure HTTPS connection.";
    if (isMessage) {
      const msgs = [
        "Here is the link to your " + brand.name + " dashboard: ",
        "Please sign in to your " + brand.name + " account securely: "
      ];
      content = msgs[Math.floor(prng.nextFloat() * msgs.length)] + content;
    }
  } else {
    let fakeUrl = '';
    
    if (level <= 30) {
      const tricks = [
        brand.name.toLowerCase() + "-login.net",
        "secure-" + brand.name.toLowerCase() + ".com",
        "update-" + brand.name.toLowerCase() + "-account.info"
      ];
      fakeUrl = "http://" + tricks[Math.floor(prng.nextFloat() * tricks.length)] + "/verify";
      explanation = "The domain is completely different from the official " + brand.domain + ". It uses generic keywords like 'login' or 'secure' to appear legitimate and lacks HTTPS.";
    } else if (level <= 70) {
      if (prng.nextFloat() > 0.5) {
        const shorteners = ['bit.ly/3x8Q9', 'tinyurl.com/secure99', 't.co/login9'];
        fakeUrl = "https://" + shorteners[Math.floor(prng.nextFloat() * shorteners.length)];
        explanation = "This URL uses a link shortener to hide the true destination. Legitimate brands like " + brand.name + " rarely use generic shorteners for official login pages.";
      } else {
        fakeUrl = "https://login." + brand.domain + ".secure-auth24.net/";
        explanation = "This is a subdomain trick. The actual root domain is 'secure-auth24.net', not '" + brand.domain + "'. Attackers place the brand name in the subdomain to fool users.";
      }
    } else {
      let typo = brand.domain;
      if (typo.includes('l')) typo = typo.replace('l', 'I');
      else if (typo.includes('o')) typo = typo.replace('o', '0');
      else if (typo.includes('m')) typo = typo.replace('m', 'rn');
      else if (typo.includes('i')) typo = typo.replace('i', '1');
      else typo = typo.replace('.', '-');
      
      fakeUrl = "https://www." + typo + "/login";
      explanation = "This is a highly advanced typo/homoglyph attack. It uses '" + typo + "' instead of '" + brand.domain + "', and correctly implements HTTPS to look entirely authentic.";
    }

    content = fakeUrl;
    if (isMessage) {
      const urgencies = [
        "URGENT: Your " + brand.name + " account is restricted. Verify here: ",
        "Security Alert: New login detected. Secure your " + brand.name + " account immediately: "
      ];
      content = urgencies[Math.floor(prng.nextFloat() * urgencies.length)] + content;
    }
  }

  return {
    level,
    scenarioTitle: brand.name + " " + (isMessage ? 'SMS Message' : 'Login URL'),
    type: isMessage ? 'message_link' : 'url',
    content,
    isPhishing,
    explanation
  };
}

export const generate100DetectiveLevels = (): PhishingDetectiveLevel[] => {
  const levels: PhishingDetectiveLevel[] = [];
  for (let i = 1; i <= 100; i++) {
    levels.push(generateLevel(i));
  }
  return levels;
};
