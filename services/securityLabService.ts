
/**
 * Security Lab Service
 * Handles level generation for all 10 cybersecurity games.
 * Ensures 100+ levels per game with progressive difficulty.
 */

export interface GameLevel {
  level: number;
  difficulty: 'easy' | 'medium' | 'hard' | 'expert';
  title: string;
  description: string;
  scenario: any; // Interface specific to the game
  explanation: string;
}

// Helper for randomization
class LabPRNG {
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
  pickOne<T>(arr: T[]): T {
    return arr[Math.floor(this.nextFloat() * arr.length)];
  }
}

const prng = new LabPRNG(12345);

// --- 5. Malicious URL Analyzer Generator ---
export interface UrlAnalyzerScenario {
  url: string;
  isMalicious: boolean;
  tricks: string[];
}

const DOMAINS = ['google', 'amazon', 'paypal', 'facebook', 'microsoft', 'apple', 'netflix', 'bankofamerica', 'chase', 'wellsfargo', 'instagram', 'twitter', 'linkedin'];
const TLDS = ['.com', '.org', '.net', '.edu', '.gov', '.io', '.co'];
const RISKY_TLDS = ['.xyz', '.tk', '.top', '.icu', '.work', '.click', '.zip', '.mov', '.cc', '.info', '.life'];

export const generateUrlAnalyzerLevels = (count: number = 100, seed: number = 555): GameLevel[] => {
  const levels: GameLevel[] = [];
  const localPrng = new LabPRNG(seed);
  
  for (let i = 1; i <= count; i++) {
    const difficulty = i <= 25 ? 'easy' : i <= 50 ? 'medium' : i <= 75 ? 'hard' : 'expert';
    let url = "";
    let isMalicious = false;
    let tricks: string[] = [];
    let explanation = "";

    // Mix logic: 50/50 chance for malicious vs safe, but slightly more malicious as difficulty increases
    const maliciousChance = difficulty === 'easy' ? 0.3 : difficulty === 'medium' ? 0.5 : 0.65;
    isMalicious = localPrng.nextFloat() < maliciousChance;

    if (!isMalicious) {
      // Safe URL
      const brand = localPrng.pickOne(DOMAINS);
      const sub = localPrng.nextFloat() > 0.7 ? "accounts." : localPrng.nextFloat() > 0.7 ? "support." : "";
      url = `https://${sub}${brand}${localPrng.pickOne(TLDS)}/${difficulty === 'easy' ? 'home' : 'settings/security'}`;
      explanation = "This is an official domain with a standard structure and secure protocol.";
    } else {
      // Malicious URL
      const brand = localPrng.pickOne(DOMAINS);
      
      if (difficulty === 'easy') {
          // Obvious malicious
          url = `http://${brand}-login-now-secure-101${localPrng.pickOne(RISKY_TLDS)}/auth`;
          tricks = ['Suspicious Name', 'Insecure HTTP'];
          explanation = "Early warning: Legitimate companies never use long, dash-separated domain names with urgent words like 'now'.";
      } else if (difficulty === 'medium') {
        url = `https://${brand}.security-alert.net/login?id=8429`;
        tricks = ['Look-alike Domain'];
        explanation = "Attackers use look-alike domains. The base domain here is 'security-alert.net', not '${brand}.com'.";
      } else if (difficulty === 'hard') {
        url = `https://${brand}.com.verify-access.io/session/renew`;
        tricks = ['Subdomain Phishing'];
        explanation = "This URL uses multiple subdomains to hide the real destination: 'verify-access.io'. Always check the part just before the TLD.";
      } else {
        // Expert: Homographs or encoded
        const homographMap: any = { 'a': 'а', 'e': 'е', 'i': 'і', 'o': 'о', 'p': 'р', 'y': 'у' };
        const chars = brand.split('');
        const charToChangeIndex = chars.findIndex(c => homographMap[c]);
        if (charToChangeIndex !== -1) {
            chars[charToChangeIndex] = homographMap[chars[charToChangeIndex]];
        } else {
            chars.push('-security');
        }
        const fakeBrand = chars.join('');
        url = `https://${fakeBrand}.com/login`;
        tricks = ['Homograph Attack'];
        explanation = "EXPERT: This uses a homograph attack. Some characters look identical to English ones but are from different alphabets (e.g., Cyrillic 'а' vs Latin 'a').";
      }
    }

    levels.push({
      level: i,
      difficulty,
      title: "URL Inspection",
      description: "Analyze the address bar. Is this destination safe?",
      scenario: { url, isMalicious, tricks } as UrlAnalyzerScenario,
      explanation
    });
  }
  return levels;
};

// --- 6. Redirect Chain Tracker Generator ---
export interface RedirectScenario {
  hops: { url: string; delay: number; status: 'safe' | 'suspicious' | 'hidden' }[];
  finalTarget: string;
  isDangerous: boolean;
}

export const generateRedirectLevels = (count: number = 100): GameLevel[] => {
  const levels: GameLevel[] = [];
  const localPrng = new LabPRNG(666);
  for (let i = 1; i <= count; i++) {
    const difficulty = i <= 25 ? 'easy' : i <= 50 ? 'medium' : i <= 75 ? 'hard' : 'expert';
    const hopCount = difficulty === 'easy' ? 2 : difficulty === 'medium' ? 3 : 5;
    const isDangerous = localPrng.nextFloat() > 0.4;
    
    const hops: any[] = [];
    hops.push({ url: "bit.ly/" + Math.random().toString(36).substring(7), delay: 800, status: 'safe' });
    
    if (hopCount > 2) {
      hops.push({ url: "t.co/" + Math.random().toString(36).substring(7), delay: 600, status: 'safe' });
    }
    
    if (isDangerous) {
      hops.push({ url: "tracking-pixel-analytics.info/redirect?target=...", delay: 400, status: 'suspicious' });
      hops.push({ url: "malicious-payload-server.xyz/v2", delay: 300, status: 'hidden' });
    }

    const finalTarget = isDangerous ? "https://fake-login-bank.com" : "https://official-store-check.com";
    
    levels.push({
      level: i,
      difficulty,
      title: "Redirect Hunter",
      description: "Track the sequence of redirects. Did an attacker hijack the path?",
      scenario: { hops, finalTarget, isDangerous } as RedirectScenario,
      explanation: isDangerous 
        ? "Multiple hidden hops and suspicious tracking domains often hide a malicious destination."
        : "Standard shorteners sometimes chain, but keep an eye on the intermediate domains."
    });
  }
  return levels;
};

// --- 7. App Permission Risk Analyzer Generator ---
export interface PermissionScenario {
  appName: string;
  appType: string;
  icon: string;
  requestedPermissions: { name: string; dangerous: boolean; reason: string }[];
}

const APPS = [
  { name: "Super Flashlight", type: "Utility" },
  { name: "Quick Calc", type: "Math" },
  { name: "Photo Editor Pro", type: "Photography" },
  { name: "Free Sudoku", type: "Game" },
  { name: "Weather Today", type: "Weather" },
  { name: "QR Scanner Pro", type: "Utility" },
  { name: "Unit Converter", type: "Tool" },
  { name: "Night Mode Lite", type: "Display" },
  { name: "Battery Saver+", type: "System" },
  { name: "Music Sync", type: "Audio" },
  { name: "File Explorer", type: "File Manager" },
  { name: "Note Master", type: "Productivity" },
  { name: "Task Runner", type: "Utility" },
  { name: "Zen Meditation", type: "Health" },
  { name: "Step Counter", type: "Fitness" },
  { name: "Smart Remote", type: "Utility" }
];

const PERMISSIONS_BANK = [
  { name: "Camera", dangerous: false, safeReason: "Required to take photos.", riskyReason: "This app should not be taking photos in the background." },
  { name: "Microphone", dangerous: false, safeReason: "Needed for voice recording.", riskyReason: "Unauthorized audio recording could leak private talks." },
  { name: "Read SMS", dangerous: true, safeReason: "Required for auto-detecting OTPs.", riskyReason: "This app should not be reading your private text messages." },
  { name: "Contacts", dangerous: true, safeReason: "Needed to invite friends.", riskyReason: "Collecting your contact list is a privacy violation for this app." },
  { name: "Exact Location", dangerous: true, safeReason: "Required for map navigation.", riskyReason: "There is no reason for this app to track your live movements." },
  { name: "Read Storage", dangerous: false, safeReason: "Required to save files.", riskyReason: "Unauthorized file access could expose personal documents." },
  { name: "Call Logs", dangerous: true, safeReason: "Required for dialer features.", riskyReason: "This app has no legitimate need to see who you are calling." },
  { name: "Admin Stats", dangerous: true, safeReason: "Required for system monitoring.", riskyReason: "Granting administrative control is extremely dangerous." }
];

export const generatePermissionLevels = (count: number = 100): GameLevel[] => {
  const levels: GameLevel[] = [];
  const localPrng = new LabPRNG(777);

  for (let i = 1; i <= count; i++) {
    const difficulty = i <= 25 ? 'easy' : i <= 50 ? 'medium' : i <= 75 ? 'hard' : 'expert';
    const app = APPS[Math.floor(localPrng.nextFloat() * APPS.length)];
    
    // 50/50 split between levels that have at least one risky request and those that don't
    const hasRiskyRequest = localPrng.nextFloat() > (difficulty === 'easy' ? 0.7 : 0.5);
    
    const requested = [];
    const pool = [...PERMISSIONS_BANK].sort(() => localPrng.nextFloat() - 0.5);
    const numPerms = difficulty === 'easy' ? 1 : difficulty === 'medium' ? 2 : 3;

    let levelHasDangerous = false;
    for(let j=0; j<numPerms; j++) {
       const p = pool.pop();
       if(!p) break;
       
       // If level needs a risky request, make the first one risky, or pick randomly
       const makeRisky = (hasRiskyRequest && !levelHasDangerous && j === numPerms - 1) || (hasRiskyRequest && localPrng.nextFloat() > 0.6);
       
       if (makeRisky) levelHasDangerous = true;

       requested.push({
         name: p.name,
         dangerous: makeRisky,
         reason: makeRisky ? p.riskyReason : p.safeReason
       });
    }

    levels.push({
      level: i,
      difficulty,
      title: "Permission Guard",
      description: `Review ${app.name}'s requests. Analyze if its category '${app.type}' justifies these permissions.`,
      scenario: { appName: app.name, appType: app.type, icon: app.name[0], requestedPermissions: requested } as PermissionScenario,
      explanation: levelHasDangerous 
        ? "Caution: Suspicious activity detected. This app requested permissions that don't match its functional category." 
        : "System Audit Clear: These permission requests are typical for this type of application."
    });
  }
  return levels;
};

// --- 8. Public WiFi Attack Simulator Generator ---
export interface WifiScenario {
  availableNetworks: { ssid: string; security: 'Open' | 'WPA2' | 'WPA3'; signal: number; isEvilTwin: boolean }[];
}

const WIFI_NAMES = [
  "Starbucks_Free", "Airport_Guest", "Hilton_WiFi", "Netgear_Secure", 
  "Xfinity_Open", "Public_Library", "Coffee_House", "Metro_Guest",
  "Campus_WiFi", "Corporate_Guest", "McDonalds_WiFi", "Free_City_WiFi",
  "Home_WiFi_2.4G", "TP-Link_Secure", "Sky_Connect", "Virgin_Media_WiFi",
  "Google_Guest", "Apple_Store_WiFi", "Mall_Public_WiFi", "Hotel_Express",
  "Delta_FlyWiFi", "Panera_Bread", "Whole_Foods", "BestBuy_Guest",
  "Verizon_5G_Home", "Private_Loft", "Backyard_WiFi", "Office_Net_5G"
];

export const generateWifiLevels = (count: number = 100): GameLevel[] => {
  const levels: GameLevel[] = [];
  const localPrng = new LabPRNG(888);
  for (let i = 1; i <= count; i++) {
    const difficulty = i <= 25 ? 'easy' : i <= 50 ? 'medium' : i <= 75 ? 'hard' : 'expert';
    const isAttackActive = localPrng.nextFloat() > (difficulty === 'easy' ? 0.6 : 0.4);
    
    const count = difficulty === 'easy' ? 2 : difficulty === 'medium' ? 3 : 4;
    const networks: any[] = [];
    
    // Base pool for this level
    const pool = [...WIFI_NAMES].sort(() => localPrng.nextFloat() - 0.5);
    
    for(let j=0; j<count; j++) {
       const ssid = pool.pop() || "Guest_WiFi";
       const security = (localPrng.nextFloat() > 0.4 || j === 0) ? (localPrng.nextFloat() > 0.5 ? 'WPA2' : 'WPA3') : 'Open';
       networks.push({
         ssid,
         security,
         signal: Math.floor(localPrng.nextFloat() * 3) + 2,
         isEvilTwin: false
       });
    }

    if (isAttackActive) {
      // Pick a random target from existing to clone
      const target = networks[Math.floor(localPrng.nextFloat() * networks.length)];
      networks.push({
        ssid: target.ssid,
        security: 'Open', // Evil Twin usually tries to lure with no password
        signal: 5, // Usually stronger to attract devices
        isEvilTwin: true
      });
    }

    // Shuffle final list
    networks.sort(() => localPrng.nextFloat() - 0.5);

    levels.push({
      level: i,
      difficulty,
      title: "WiFi Shield",
      description: "Select a network. Avoid 'Evil Twin' or unencrypted hotspots.",
      scenario: { availableNetworks: networks } as WifiScenario,
      explanation: isAttackActive 
        ? "Attacker detected! Notice the duplicate SSID with no security (Open). This is a classic Evil Twin attack." 
        : "Always prioritize WPA2/WPA3 networks and avoid 'Open' networks whenever possible."
    });
  }
  return levels;
};

// --- 9. QR Code Scam Detector Generator ---
export interface QrScenario {
  locationName: string;
  qrContent: string;
  isMalicious: boolean;
  physicalContext: "Parking Meter" | "Restaurant Table" | "Email Attachment" | "Public Poster";
}

export const generateQrLevels = (count: number = 100): GameLevel[] => {
  const levels: GameLevel[] = [];
  const localPrng = new LabPRNG(999);
  for (let i = 1; i <= count; i++) {
    const difficulty = i <= 25 ? 'easy' : i <= 50 ? 'medium' : i <= 75 ? 'hard' : 'expert';
    const isMalicious = localPrng.nextFloat() > 0.5;
    const contexts: any[] = ["Parking Meter", "Restaurant Table", "Email Attachment", "Public Poster"];
    const context = localPrng.pickOne(contexts);
    
    let qrContent = "https://pay.official-city.gov/park";
    if (isMalicious) {
      qrContent = "https://city-parking-pay.icu/pay?id=" + Math.random().toString(36).substring(5);
    }

    levels.push({
      level: i,
      difficulty,
      title: "QR Code Scan",
      description: "You scanned a code in public. Look at the decoded link.",
      scenario: { locationName: "Downtown Square", qrContent, isMalicious, physicalContext: context } as QrScenario,
      explanation: isMalicious ? "QR codes in public can be easily overlaid with stickers leading to malicious sites." : "This link matches the official provider for this service."
    });
  }
  return levels;
};

// --- 10. Fake APK / App Detector Generator ---
export interface ApkScenario {
  appTitle: string;
  developer: string;
  downloads: string;
  rating: number;
  description: string;
  isFake: boolean;
  warnings: string[];
}

export const generateApkLevels = (count: number = 100): GameLevel[] => {
  const levels: GameLevel[] = [];
  const localPrng = new LabPRNG(111);
  for (let i = 1; i <= count; i++) {
    const difficulty = i <= 25 ? 'easy' : i <= 50 ? 'medium' : i <= 75 ? 'hard' : 'expert';
    const isFake = localPrng.nextFloat() > 0.5;
    
    const apps = [
      { official: "WhatsApp Messenger", dev: "WhatsApp LLC", meta: "5B+" },
      { official: "Instagram", dev: "Instagram", meta: "1B+" },
      { official: "PayPal", dev: "PayPal, Inc.", meta: "100M+" }
    ];
    
    const base = localPrng.pickOne(apps);
    let title = base.official;
    let dev = base.dev;
    let downloads = base.meta;
    let warnings: string[] = [];

    if (isFake) {
      title = base.official + " Plus";
      dev = "Third-Party Dev Group";
      downloads = "50K+";
      warnings = ["Unknown Source", "High Permission Requests"];
    }

    levels.push({
      level: i,
      difficulty,
      title: "App Install Guard",
      description: "Review the app details. Is this the official version?",
      scenario: { appTitle: title, developer: dev, downloads, rating: isFake ? 3.2 : 4.8, description: "Enhanced features for your favorite app!", isFake, warnings } as ApkScenario,
      explanation: isFake ? "Modified APKs are often used to distribute spyware. Stick to official stores and verified developers." : "This is the official app from a verified developer."
    });
  }
  return levels;
};
