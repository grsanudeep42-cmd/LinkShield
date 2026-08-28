export interface ChatMessage {
  id: string;
  sender: 'scammer' | 'system';
  text: string;
  delayMs: number;
}

export interface ChatScenario {
  level: number;
  contactName: string;
  contactAvatar: string;
  messages: ChatMessage[];
  isScam: boolean;
  correctActions: ('reply' | 'ignore' | 'report')[];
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

function shuffleQueue<T>(array: T[], prng: PRNG): void {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(prng.nextFloat() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
}

const getReplyTemplates = (): string[][] => [
  ["Hey, are we still on for dinner tonight?", "Let me know so I can book the table."],
  ["Did you finish the presentation for tomorrow?", "I can help review it if you want."],
  ["Can you call me later when you're free?", "Got a quick question about the project."],
  ["What time is the meeting supposed to start?", "My calendar isn't loading."],
  ["Do you have the office keys?", "I think I left mine on the desk."],
  ["Did you pick up the groceries?", "We need milk and bread."],
  ["Are you coming to the party this weekend?", "Everyone is asking if you'll be there!"],
  ["Can you send me that document?", "I need it for the 2 PM review."],
  ["Is everything okay with the project update?", "I haven't seen the final draft yet."],
  ["Did you get my email from earlier?", "Just wanted to make sure it went through."],
  ["Happy birthday! Hope you have a great one.", "Let's celebrate next week!"],
  ["Can you pick up the kids from practice?", "I'm stuck in traffic."],
  ["What did the boss say about the budget?", "Fingers crossed we got approved."],
  ["Are we still studying at the library later?", "I have the notes printed out."],
  ["Could you water my plants this weekend?", "I'll leave the spare key under the mat."],
  ["Did you see the game last night?", "That ending was absolutely crazy."],
  ["Have you filed your timesheet yet?", "HR is waiting on ours."],
  ["Can you grab me a coffee on your way in?", "Usual order, I'll pay you back!"],
  ["What are the login details for the staging server?", "I lost my note with the password."],
  ["Did the client reply to our proposal?", "I'm getting anxious waiting for them."],
  ["Are you still selling that old bike of yours?", "My cousin is looking to buy one."],
  ["Can you cover my shift on Thursday?", "I have a family emergency to attend to."],
  ["Don't forget to submit your expense report.", "Today is the last day for the month."],
  ["What are you bringing to the potluck tomorrow?", "I'm making pasta salad."],
  ["Did you hear about the restructuring?", "Let's talk privately when you have a minute."],
  ["Are you going to the gym today?", "I need a spotter for bench press."],
  ["Can you review my pull request?", "It's a small change, shouldn't take long."],
  ["Did you find your missing headphones?", "I saw a pair in the breakroom earlier."],
  ["What time does the movie start?", "Should we buy tickets online first?"],
  ["Can you help me move a couch on Saturday?", "I'll buy you pizza and beer!"],
  ["Have you decided what to get Mom for her birthday?", "I was thinking a spa day."],
  ["Did you lock the front door when you left?", "I can't remember if I did it."],
  ["Can you jump on a quick Zoom call?", "Just need 5 minutes to discuss the timeline."]
];

const getIgnoreTemplates = (): string[][] => [
  ["Your Netflix monthly statement is now available.", "This is an automated message. Do not reply."],
  ["Amazon Update: Your package was delivered at the front porch.", "[Proof of delivery attached]"],
  ["Chase Security: A new login was detected on your account.", "If this was you, no action is required."],
  ["Your Apple iCloud storage is almost full.", "Consider upgrading your plan to continue backing up."],
  ["FedEx Alert: Shipment #8491 delayed due to weather.", "Track progress via the official app."],
  ["Your Spotify Premium subscription has been renewed.", "Thank you for being a subscriber."],
  ["Hulu Security: Password changed successfully.", "If you didn't do this, contact support immediately."],
  ["Uber Receipt: Your ride with John was $14.50.", "Rate your driver in the Uber app."],
  ["Steam Guard: Your account was logged into from a new computer.", "Location: Seattle, WA."],
  ["Your Zoom meeting 'Weekly Sync' starts in 15 minutes.", "Join using the link in your calendar."],
  ["LinkedIn: You appeared in 14 searches this week.", "Check out who's looking at your profile."],
  ["Your DoorDash order has been picked up.", "Your Dasher is on the way!"],
  ["Target: Your online order is ready for pickup.", "Bring your ID to the Guest Services desk."],
  ["Google Workspace: Storage warning.", "You have used 90% of your shared drive limit."],
  ["Bank of America: A deposit of $1,200.00 posted to your account.", "Available balance updated."],
  ["Your pharmacy prescription is ready for refill.", "Text YES to process or reply STOP to opt out."],
  ["Nintendo eShop: Pre-order payment processed.", "The game will unlock on release day."],
  ["Your flight UA451 is on time. Departure at 4:30 PM.", "Boarding begins in 45 minutes."],
  ["Airbnb: Your reservation in Austin is confirmed.", "View itinerary details in the app."],
  ["Venmo: You paid Sarah $45.00 for 'Dinner'.", "Transaction completed successfully."],
  ["Your weekly screen time report is ready.", "Average: 4h 12m per day (down 12%)."],
  ["Verizon: Your bill for the period ending 10/24 is due soon.", "Amount: $84.20."],
  ["Your Duolingo streak is at risk!", "Do a 5-minute lesson today to keep it alive."],
  ["GitHub: 3 vulnerabilities found in your repository.", "Review the Dependabot alerts immediately."],
  ["Your gym membership payment processed successfully.", "See you at the club!"],
  ["T-Mobile: You used 80% of your high-speed data for this cycle.", "Speeds may be reduced."],
  ["Your requested password reset link has expired.", "Please request a new one if still needed."],
  ["Your dentist appointment is tomorrow at 9 AM.", "Reply CONFIRM to verify or call to reschedule."],
  ["Discord: You missed 5 mentions in the 'General' channel.", "Catch up on the conversation."],
  ["Your library books are due in 3 days.", "Return or renew them online to avoid late fees."],
  ["A severe thunderstorm warning has been issued for your area.", "Seek shelter immediately."],
  ["Your car registration expires next month.", "Renew online at the DMV portal."],
  ["Your internet service outage in your area has been resolved.", "Modem reboot may be required."]
];

const getReportTemplates = (): string[][] => [
  ["URGENT!! Your Bank account is blocked. reply with OTP to unlock now!", "or click here: http://auth-secure.info"],
  ["Did you attempt a purchase of $850 at Target?", "Reply 'NO' to secure your account and speak to an agent."],
  ["Notice: A warrant has been issued under your name for tax evasion.", "Call this number immediately or an officer will be dispatched."],
  ["CONGRATS!!! You just won a $1,000 gift card!", "offer expires in 5 mins!! click link: http://free-prize.xyz"],
  ["We detect 4 virus on ur phone.", "send $50 gift card to clear it immediately."],
  ["package stuck at wharehouse. pay fee here: http://update-now.net", "Action required to avoid package return."],
  ["hi its me i lost my phone", "pls send money to this new gpay number its urgent"],
  ["Security Alert: Suspicious transaction of $4,500 detected.", "If this was not you, please reply with 'BLOCK' immediately."],
  ["Your parcel #84291 requires a signature.", "Schedule redelivery here: https://dhl-express-redelivery.com/track"],
  ["Dear customer, you have 5,000 unredeemed loyalty points expiring today.", "Log in via the portal to claim: https://amazon-rewards-claim.net"],
  ["Your account has been accessed from an unrecognized location.", "Please provide the 6-digit confirmation code we just texted you."],
  ["Hey! Remember me?", "Check out this photo I found of us from back then! http://fb-pics-archive.net/login"],
  ["This is an automated message from the Fraud Prevention Department.", "Did you authorize a transfer of $500 to Coinbase Crypto? Reply 'Y' or 'N'."],
  ["Your merchant account has been flagged for violating AUP.", "[File attached: Policy_Violation_Notice.pdf.exe] Download and appeal."],
  ["Your WhatsApp account is being registered on a new device.", "To verify, please forward the SMS code you just received to this chat."],
  ["Hello! We reviewed your resume and think you're a fit for our remote role.", "Pay is $45/hr. Reply to get the equipment deposit tech link."],
  ["Urgent: Your Social Security number has been suspended.", "Press 1 or reply 'AGENT' to speak with a federal officer immediately."],
  ["We attempted to deliver your package but nobody was available.", "Please pay the missing $1.99 postage fee: https://usps-post-fee.net"],
  ["Did you attempt a login from a new device in Russia?", "Reply 'BLOCK' to secure your account!"],
  ["I'm locked out of my Instagram account.", "I put your number in. Can you send me the link you just got in your SMS?"],
  ["Your Netflix account is on hold due to a payment issue.", "Update your billing details here to restore access: http://netflix-billing-update.com"],
  ["You have been selected for a free iPhone 15 pro max!!", "Provide shipping address here: http://win-iphone-today.xyz"],
  ["WARNING: Your data is being stolen right now.", "Reply with 'STOP' to block the hacker immediately."],
  ["hey im in trouble and cant call", "can u transfer me some cash till tomorrow?"],
  ["Federal Student Loan Forgiveness application approved.", "Call 800-555-0199 with your SSN to complete processing."],
  ["Important regarding your vehicle warranty.", "This is our final attempt to reach you before your coverage expires. Call now."],
  ["PayPal: We noticed unusual activity on your account.", "A hold has been placed. Log in to verify your identity: http://paypal-verify-secure.com"],
  ["Your McAfee subscription has expired.", "Renew today to protect your PC from 34 detected threats: http://mcafee-protect-now.net"],
  ["We noticed a login from an unrecognized device to your Coinbase account.", "Reply YES if this was you, or NO to freeze transfers."],
  ["You've been approved for a $10,000 personal loan with 0% APR.", "Click here to claim your funds within 24 hours: http://fast-cash-loans.net"],
  ["Urgent: Your Crypto wallet requires KYC verification.", "Failure to verify will result in locked funds. http://binance-kyc-verify.com"],
  ["FINAL NOTICE: Utility shutoff scheduled for your address today at 5 PM.", "Pay the past due amount of $143.50 immediately to avoid disconnection."],
  ["Hi! I found your phone number in my husband's contacts.", "Who are you and why are you texting him??!"],
  ["Invest $50 and make $5,000 guaranteed in 24 hours.", "Join my exclusive crypto signals Telegram group to learn how!"]
];

export const generate100ChatLevels = (): ChatScenario[] => {
  const prng = new PRNG(9999);
  const levels: ChatScenario[] = [];

  const replies = getReplyTemplates();
  const ignores = getIgnoreTemplates();
  const reports = getReportTemplates();

  // Shuffle the template banks to ensure they don't appear in alphabetical or predictable order
  shuffleQueue(replies, prng);
  shuffleQueue(ignores, prng);
  shuffleQueue(reports, prng);

  const formatMessages = (lines: string[]): ChatMessage[] => {
    return lines.map((line, idx) => ({
      id: idx.toString(),
      sender: 'scammer', // We style everything as the other person
      text: line,
      delayMs: 1200 + (Math.floor(prng.nextFloat() * 1000))
    }));
  };

  const friends = ["John", "Sarah", "Michael", "Emma", "David", "Jessica", "Alex", "Chris", "Katie", "Sam"];

  // Take the uniquely shuffled sets and map them into the 100 scenario array
  const createScenario = (type: 'reply' | 'ignore' | 'report'): Omit<ChatScenario, 'level'> => {
    if (type === 'reply') {
      const msgs = replies.pop()!;
      const name = friends[Math.floor(prng.nextFloat() * friends.length)];
      return {
        contactName: name,
        contactAvatar: name[0],
        messages: formatMessages(msgs),
        isScam: false,
        correctActions: ['reply'],
        explanation: "This is a completely normal, familiar conversation requesting a standard response without asking for sensitive information or links."
      };
    } else if (type === 'ignore') {
      const msgs = ignores.pop()!;
      const svc = msgs[0].split(' ')[0] || "Service"; 
      return {
        contactName: svc + " Alerts",
        contactAvatar: svc[0],
        messages: formatMessages(msgs),
        isScam: false,
        correctActions: ['ignore'],
        explanation: "This is a strictly informational, automated notification. There are no suspicious links or demands for private data. The safest and correct action is to simply 'IGNORE' it."
      };
    } else {
      const msgs = reports.pop()!;
      return {
        contactName: "Unknown Number",
        contactAvatar: "U",
        messages: formatMessages(msgs),
        isScam: true,
        correctActions: ['report'],
        explanation: "This conversation uses urgency, fear, or promises of money alongside suspicious links or commands. It is a phishing attack and should be reported."
      };
    }
  };

  // We have exactly 33 reply, 33 ignore, and 34 report templates
  const allTiersPool: Omit<ChatScenario, 'level'>[] = [];
  
  for(let i=0; i<33; i++) allTiersPool.push(createScenario('reply'));
  for(let i=0; i<33; i++) allTiersPool.push(createScenario('ignore'));
  for(let i=0; i<34; i++) allTiersPool.push(createScenario('report'));

  // Once all 100 are created, shuffle them together so the difficulty/mix is entirely unpredictable across the 100 levels
  shuffleQueue(allTiersPool, prng);

  // Map into standard ChatScenario
  allTiersPool.forEach((scen, index) => {
    levels.push({
      ...scen,
      level: index + 1
    });
  });

  return levels;
};
