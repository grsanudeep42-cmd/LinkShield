export type ElementType = 'sender' | 'subject' | 'body' | 'cta_button' | 'footer';

export interface EmailToken {
  id: string;
  text: string;
  isSuspicious: boolean;
  explanation: string;
}

export interface EmailElement {
  id: string;
  type: ElementType;
  tokens: EmailToken[];
}

export interface CTFLevel {
  level: number;
  scenarioName: string;
  brand: string;
  elements: EmailElement[];
}

const BRANDS = ['PayPal', 'Amazon', 'Netflix', 'Microsoft', 'Apple', 'Bank of America', 'FedEx', 'WhatsApp'];

let idCounter = 0;
const getId = () => "token_" + (++idCounter);

const safeT = (text: string): EmailToken[] => {
  const parts = text.match(/\S+|\s+/g) || [];
  return parts.map(s => ({
    id: getId(),
    text: s,
    isSuspicious: false,
    explanation: ''
  }));
};

const susT = (text: string, explanation: string): EmailToken => ({
  id: getId(),
  text: text,
  isSuspicious: true,
  explanation
});

const generateFakeDomain = (brand: string, difficulty: number): string => {
  const b = brand.toLowerCase().replace(/\s+/g, '');
  if (difficulty < 30) {
    return b + "-security-alert-center.com";
  } else if (difficulty < 70) {
    return b + "-support.co";
  } else {
    if (b === 'paypal') return 'paypaI.com';
    if (b === 'amazon') return 'arnazon.com';
    if (b === 'netflix') return 'netfiix.com';
    if (b === 'microsoft') return 'rnicrosoft.com';
    return b + ".service-auth.com";
  }
};

export const generateCTFLevel = (levelNumber: number): CTFLevel => {
  const brand = BRANDS[Math.floor(Math.random() * BRANDS.length)];
  const isSecurityAlert = Math.random() > 0.5;
  
  const ALL_FLAGS = ['sender', 'greeting', 'urgency', 'typo', 'link', 'button', 'footer'];
  const shuffled = [...ALL_FLAGS].sort(() => 0.5 - Math.random());
  const flags = new Set(shuffled.slice(0, 3));

  const elements: EmailElement[] = [];

  // 1. Sender
  let senderTokens: EmailToken[] = [];
  senderTokens.push(...safeT(brand + " Support "));
  senderTokens.push(...safeT("<"));
  if (flags.has('sender')) {
    senderTokens.push(susT("security@" + generateFakeDomain(brand, levelNumber), "The domain is not the official " + brand + " domain. Always check the exact sender address."));
  } else {
    senderTokens.push({ id: getId(), text: "support@" + brand.toLowerCase().replace(/\s+/g, '') + ".com", isSuspicious: false, explanation: '' });
  }
  senderTokens.push(...safeT(">"));
  elements.push({ id: 'el_sender', type: 'sender', tokens: senderTokens });

  // 2. Body
  let bodyTokens: EmailToken[] = [];
  
  if (flags.has('greeting')) {
    bodyTokens.push(susT("Dear Valued Customer,", "Generic greetings like 'Valued Customer' are a major red flag for phishing. Legitimate emails usually use your real name."));
  } else {
    bodyTokens.push(...safeT("Hi John,"));
  }
  bodyTokens.push(...safeT("\n\n"));

  if (flags.has('urgency')) {
    bodyTokens.push(...safeT("We noticed some "));
    bodyTokens.push(susT("highly unusual activity from an unknown device", "Phishing emails create a false sense of urgency or fear to trick you into acting before thinking."));
    bodyTokens.push(...safeT(" on your account."));
  } else {
    bodyTokens.push(...safeT("We are writing to inform you about recent changes to your account settings and privacy policy."));
  }
  bodyTokens.push(...safeT("\n\n"));

  if (flags.has('typo')) {
    bodyTokens.push(...safeT("Please ensure your "));
    bodyTokens.push(susT("securtiy", "Spelling errors and poor grammar are extremely common in phishing emails written by attackers."));
    bodyTokens.push(...safeT(" details are up to date."));
  } else {
    bodyTokens.push(...safeT("Please ensure your security details are up to date."));
  }
  bodyTokens.push(...safeT("\n\n"));

  if (flags.has('link')) {
    bodyTokens.push(...safeT("You can review your recent activity "));
    bodyTokens.push(susT("here (http://bit.ly/secure-auth-2)", "URL shorteners (like bit.ly) are often used by attackers to hide the real, malicious destination of the link."));
    bodyTokens.push(...safeT("."));
  } else {
    bodyTokens.push(...safeT("You can review the activity on your official dashboard."));
  }
  elements.push({ id: 'el_body', type: 'body', tokens: bodyTokens });

  // 3. Button
  let btnTokens: EmailToken[] = [];
  if (flags.has('button')) {
    btnTokens.push(susT("Verify Now to Prevent Suspension", "Buttons that threaten suspension if you don't verify often lead directly to fake credential-harvesting pages."));
  } else {
    btnTokens.push({ id: getId(), text: 'View Account Details', isSuspicious: false, explanation: '' });
  }
  elements.push({ id: 'el_btn', type: 'cta_button', tokens: btnTokens });

  // 4. Footer
  let footerTokens: EmailToken[] = [];
  if (flags.has('footer')) {
    footerTokens.push(...safeT("To stop receiving messages, "));
    footerTokens.push(susT("click to unsubscribe (unsub-tracker-77.com)", "Suspicious unsubscribe links can be used to confirm your email is active or even install malware."));
  } else {
    footerTokens.push(...safeT(`© ${new Date().getFullYear()} ${brand}. All rights reserved.`));
  }
  elements.push({ id: 'el_footer', type: 'footer', tokens: footerTokens });

  return {
    level: levelNumber,
    scenarioName: brand + " " + (isSecurityAlert ? "Security Alert" : "Account Notice"),
    brand,
    elements
  };
};

export const generate100Levels = (): CTFLevel[] => {
  const levels: CTFLevel[] = [];
  for (let i = 1; i <= 100; i++) {
    levels.push(generateCTFLevel(i));
  }
  return levels;
};
