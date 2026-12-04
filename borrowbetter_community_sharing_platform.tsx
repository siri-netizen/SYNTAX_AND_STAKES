import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  Search,
  PlusCircle,
  Calendar as CalendarIcon,
  ShieldCheck,
  MapPin,
  Star,
  CheckCircle2,
  Package,
  ArrowRight,
  SlidersHorizontal,
  Sparkles,
  Leaf,
  Hammer,
  Utensils,
  Scissors,
  Tent,
  Camera,
  Paintbrush,
  Info,
  X,
  Trash2,
  PauseCircle,
  PlayCircle,
  Database,
  Server,
  Code2,
  Check,
  AlertCircle,
  Users,
  HeartHandshake,
  Menu,
  Copy,
  Swords,
  Lock,
  Unlock,
  KeyRound,
  Trophy,
  Zap,
  Clock,
  RefreshCw,
  Crown,
  AlertTriangle
} from 'lucide-react';

// ============================================================================
// TYPESCRIPT INTERFACES & DOMAIN MODELS
// ============================================================================

export type CategoryType =
  | 'All'
  | 'Power Tools'
  | 'Kitchen Appliances'
  | 'Lawn & Garden'
  | 'Cleaning & Steam'
  | 'Camping & Outdoor'
  | 'Electronics & AV'
  | 'DIY & Painting';

export type ItemCondition = 'Like New' | 'Good' | 'Well-Loved';

export type RequestStatus =
  | 'pending'
  | 'approved'
  | 'declined'
  | 'active'
  | 'returned'
  | 'cancelled';

export type MascotMood =
  | 'HAPPY'
  | 'BORED'
  | 'MISSED YOU'
  | 'ANNOYED'
  | 'SCARED'
  | 'SMUG'
  | 'CONFIDENT'
  | 'NERVOUS'
  | 'PANICKING';

export type EraMode = 'now' | '1999' | '2010' | '2077';

export type SabotageState = 'idle' | 'active' | 'rescuing';

export interface UserProfile {
  id: string;
  name: string;
  handle: string;
  email: string;
  neighborhood: string;
  distanceMiles: number;
  avatarInitials: string;
  avatarBg: string;
  verified: boolean;
  rating: number;
  reviewsCount: number;
  itemsSharedCount: number;
  joinedDate: string;
  bio: string;
}

export interface DateRange {
  startDate: string;
  endDate: string;
  requestId?: string;
  borrowerName?: string;
}

export interface ToolItem {
  id: string;
  ownerId: string;
  title: string;
  brandModel: string;
  category: Exclude<CategoryType, 'All'>;
  condition: ItemCondition;
  dailyFee: number;
  refundableDeposit: number;
  neighborhood: string;
  pickupNotes: string;
  description: string;
  careInstructions: string;
  imageUrl: string;
  rating: number;
  borrowCount: number;
  isPaused: boolean;
  bookedRanges: DateRange[];
  createdAt: string;
}

export interface BorrowRequest {
  id: string;
  itemId: string;
  borrowerId: string;
  ownerId: string;
  borrowerEmail?: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  totalDeposit: number;
  totalFee: number;
  message: string;
  status: RequestStatus;
  createdAt: string;
  reviewLeft?: boolean;
  ratingGiven?: number;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  type: 'success' | 'error' | 'info';
}

export interface DecodedReview {
  id: string;
  stars: number;
  roman: string;
  timestamp: number;
  istDate: string;
  photoUrl: string;
  comment: string;
  wasReversed: boolean;
  mascotReaction: string;
}

interface InterviewReply {
  text: string;
  damage: number; // positive damages interviewer patience; negative damages candidate confidence
  type: 'witty' | 'safe' | 'cringe';
  interviewerReaction: string;
}

interface InterviewQuestion {
  id: string;
  question: string;
  replies: InterviewReply[];
}

// ============================================================================
// UTILITY FUNCTIONS (DATES, ROMAN NUMERALS, BASE64, VALIDATION)
// ============================================================================

function getRelativeDateStr(offsetDays: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString().split('T')[0];
}

function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function calculateDaysInclusive(startStr: string, endStr: string): number {
  if (!startStr || !endStr) return 0;
  const start = new Date(startStr + 'T00:00:00');
  const end = new Date(endStr + 'T00:00:00');
  const diffTime = end.getTime() - start.getTime();
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1;
  return diffDays > 0 ? diffDays : 0;
}

function doRangesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  return startA <= endB && endA >= startB;
}

function isDateBlocked(dateStr: string, bookedRanges: DateRange[]): boolean {
  return bookedRanges.some((range) => dateStr >= range.startDate && dateStr <= range.endDate);
}

function romanToInt(roman: string): number {
  const map: Record<string, number> = { I: 1, V: 5, X: 10 };
  let total = 0;
  const clean = roman.trim().toUpperCase();
  for (let i = 0; i < clean.length; i++) {
    const curr = map[clean[i]] || 0;
    const next = map[clean[i + 1]] || 0;
    if (curr < next) {
      total -= curr;
    } else {
      total += curr;
    }
  }
  return Math.max(1, Math.min(5, total));
}

function formatUnixToIST(unixSeconds: number): string {
  const date = new Date(unixSeconds * 1000);
  return (
    date.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }) + ' IST'
  );
}

// ============================================================================
// DROP 5: RAW LEGACY FEEDBACK LINES & DECODER
// ============================================================================

const RAW_LEGACY_FEEDBACK = [
  'III;1796235900;aHR0cHM6Ly9waWNzdW0ucGhvdG9zL3NlZWQvc25zLW93bC8xMjA=;Used it at 2 AM. It judged me silently. Still useful.',
  'IV;1795870800;aHR0cHM6Ly9waWNzdW0ucGhvdG9zL3NlZWQvc25zLW1vbS8xMjA=;My mom found this site. Now she uses it more than me.',
  'V;1796262600;aHR0cHM6Ly9waWNzdW0ucGhvdG9zL3NlZWQvc25zLWJvc3MvMTIw;Found what I needed faster than my excuses.',
  'II;1795967100;aHR0cHM6Ly9waWNzdW0ucGhvdG9zL3NlZWQvc25zLXNwaW4vMTIw;.won sdneirf tseb era I dna rennips gnidaol ehT',
  'V;1796112600;aHR0cHM6Ly9waWNzdW0ucGhvdG9zL3NlZWQvc25zLWVuZW15LzEyMA==;Recommended it to my enemies. Now they\'re productive.',
];

function decodeLegacyFeedback(): DecodedReview[] {
  const reactionsByStars: Record<number, string[]> = {
    5: [
      'Barnaby: "Five stars! Torqued to factory perfection!"',
      'Barnaby: "Even your rivals are DIY-ing now. My work here is done."',
    ],
    4: [
      'Barnaby: "Tell your mom I said hi and to wipe the mixer beaters!"',
    ],
    3: [
      'Barnaby: "I only judge people who use pliers as a hammer at 2 AM."',
    ],
    2: [
      'Barnaby: "Hey! That review was backwards—and our dial-up spinner is retired!"',
    ],
    1: [
      'Barnaby: "Ouch. Right in the chrome plating."',
    ],
  };

  return RAW_LEGACY_FEEDBACK.map((line, idx) => {
    const [roman, tsStr, b64Photo, rawComment] = line.split(';');
    const stars = romanToInt(roman);
    const timestamp = Number(tsStr);
    let photoUrl = '';
    try {
      photoUrl = atob(b64Photo);
    } catch {
      photoUrl = 'https://picsum.photos/seed/bolt/120';
    }

    // Detect backwards sentence (starts with '.' and ends with capital letter)
    const isBackwards = rawComment.startsWith('.') && /[A-Z]$/.test(rawComment);
    const comment = isBackwards ? rawComment.split('').reverse().join('') : rawComment;

    const pool = reactionsByStars[stars] || reactionsByStars[4];
    const mascotReaction = pool[idx % pool.length];

    return {
      id: `legacy-rev-${idx}`,
      stars,
      roman,
      timestamp,
      istDate: formatUnixToIST(timestamp),
      photoUrl,
      comment,
      wasReversed: isBackwards,
      mascotReaction,
    };
  }).sort((a, b) => b.timestamp - a.timestamp); // Newest first
}

// ============================================================================
// DROP 1, 2, 4: BARNABY BOLT COMMENTARY ENGINE (ACTION x MOOD x ERA)
// ============================================================================

const BARNABY_LINES = {
  click: {
    HAPPY: [
      'Crisp click! Smooth as a freshly oiled ratchet!',
      'Ooh, decisive! I love a neighbor who knows what they want.',
      'Clickity-clack! Let’s get something built today!',
    ],
    BORED: [
      'Oh, you’re alive! I was about to count my own teeth.',
      'Finally, a click. I nearly rusted into a paperweight.',
      'Look who decided to use their mouse again.',
    ],
    'MISSED YOU': [
      'You’re back! Did the other tab even have cordless drills?!',
      'I knew you’d come back to me! Nobody shares stand mixers like we do.',
    ],
    ANNOYED: [
      'Stop poking things and either borrow a saw or leave me be!',
      'Yes, yes, buttons work when you don’t chase them aggressively.',
    ],
    SMUG: [
      'Clicking around won’t fix those form errors, friend.',
      'Bold click for someone who hasn’t fixed the red boxes yet.',
    ],
    SCARED: [
      'DON’T JUST CLICK RANDOMLY! TYPE "BOLT" OR GRAB THE GOLDEN KEY!',
      'HELP! CHAD LEDGER IS TRYING TO MONETIZE MY SOCKETS!',
    ],
  },
  scrollBottom: {
    HAPPY: [
      'You reached the bottom! Inspecting our PostgreSQL schema down here?',
      'All the way to the footer! Thorough—just like a good torque check.',
    ],
    BORED: [
      'Scrolling to the basement won’t entertain me. Pick a tool!',
      'Yep, that’s the footer. Riveting stuff.',
    ],
    'MISSED YOU': [
      'Checking if everything’s still here after your tab adventure? It is!',
      'Welcome back! Even our footer missed your scrollbar.',
    ],
    ANNOYED: [
      'Great, now you’ve cornered me at the bottom of the page too.',
      'Nothing down here except SQL tables and my shattered patience.',
    ],
    SMUG: [
      'Scrolling away from your validation errors? Classic.',
      'The submit button is still waiting for valid data upstairs.',
    ],
    SCARED: [
      'THE FLOOR IS COLLAPSING! TYPE "BOLT" TO REVERSE THE SABOTAGE!',
      'SAVE ME BEFORE WE HIT ROCK BOTTOM!',
    ],
  },
  input: {
    HAPPY: [
      'Typing away! Searching for your next weekend project—or your dignity?',
      'Ooh, keystrokes! Let’s find the exact millimeter tool you need.',
      'Nice typing cadence! Almost as steady as an 18V brushless motor.',
    ],
    BORED: [
      'Finally, some keyboard action! Tell me a story, or at least search "drill".',
      'I was one second away from napping on the search bar.',
    ],
    'MISSED YOU': [
      'Ooh, typing right after coming back! Did you miss our pressure washers?',
      'That’s right, type it in—we’re way better than whatever tab you just left.',
    ],
    ANNOYED: [
      'Oh, NOW you use the keyboard! Remember Tab + Enter works on runaway buttons.',
      'Type gently, my circuits are still recovering from that button chase.',
    ],
    SMUG: [
      'Let’s see if this input actually passes inspection this time...',
      'Careful now—I’m watching every character like a building inspector.',
    ],
    SCARED: [
      'IF YOU’RE TYPING, SPELL B-O-L-T RIGHT NOW!',
      'HURRY! TYPE THE SECRET WORD "BOLT" TO BUST ME OUT!',
    ],
  },
  hoverImage: {
    HAPPY: [
      'Admiring the craftsmanship? That beauty is ready for pickup!',
      'Look at those clean lines—and zero retail markup!',
      'Go on, click it! Your garage doesn’t need another lonely box.',
    ],
    BORED: [
      'Staring at tool photos won’t build that bookshelf by itself.',
      'Window shopping again? At least this window is free.',
    ],
    'MISSED YOU': [
      'Admiring our gear now that you’re back? I don’t blame you.',
      'See? Your other tabs didn’t have a 2030 PSI pressure washer.',
    ],
    ANNOYED: [
      'Look with your eyes, don’t chase my buttons with your cursor.',
      'Yes, it’s a very nice tool. No, I’m still grumpy.',
    ],
    SMUG: [
      'Pretty picture, isn’t it? Almost as pretty as a valid form submission.',
      'Focus on fixing your form fields first, window shopper!',
    ],
    SCARED: [
      'BUY-MORE MEGACORP IS GOING TO SCRAP ALL THESE TOOLS! HELP!',
      'DON’T LET CHAD LEDGER TURN THAT DRILL INTO A SUBSCRIPTION!',
    ],
  },
  copy: {
    HAPPY: [
      'Copied to clipboard! Sharing BorrowBetter links with the neighbors?',
      'Ctrl+C detected! Take whatever specs you need, friend.',
    ],
    BORED: [
      'Copying text? Well, at least my clipboard got some exercise.',
      'Stealing my best lines for your group chat? Carry on.',
    ],
    'MISSED YOU': [
      'Came back just to copy something? Glad I could be of service!',
      'Taking a piece of BorrowBetter with you to another tab?',
    ],
    ANNOYED: [
      'First you chase my button, now you’re taking my text too?!',
      'Fine, copy it. Put it on your clipboard’s tab.',
    ],
    SMUG: [
      'Copying the instructions so you can finally fill the form right?',
      'Smart move—copying avoids typos!',
    ],
    SCARED: [
      'DON’T COPY TEXT—TYPE "BOLT" TO RESCUE ME!',
      'MY SPECS ARE BEING STOLEN BY BUYMORE MEGACORP!',
    ],
  },
  era: {
    '1999': [
      'Hold on, this is loading on 56k dial-up... *BEEEEP-BOOP-KSSSSHHHH*',
      'Welcome to the Information Superhighway! Don’t pick up the landline!',
      'You are visitor #000042! Sign my guestbook before Netscape crashes!',
    ],
    '2010': [
      'Whoa, look at those glossy Web 2.0 gradients! Needs more lens flare!',
      'Check out my drop shadows! We’re practically ready for TechCrunch Disrupt!',
      'Web 2.0 Beta vibes! Sharing tools in the cloud before clouds were cool.',
    ],
    '2077': [
      'CYBER-TORQUE ONLINE. Neural-link tool sharing initiated, choom.',
      'Neon diagnostics nominal. Zero carbon emissions detected in Sector 7.',
      'Holographic wrench calibrated. Why own matter when you can stream it?',
    ],
  },
};

// ============================================================================
// DROP 3: RIVAL INTERVIEW QUESTIONS ("BUYMORE MEGACORP" vs BARNABY BOLT)
// ============================================================================

const INTERVIEW_QUESTIONS: InterviewQuestion[] = [
  {
    id: 'q1',
    question: 'Why should BuyMore MegaCorp hire a free-tool-sharing wrench over a smart toaster?',
    replies: [
      {
        text: 'Because a toaster burns bread once a day, while I save neighbors $420 a year without creating e-waste.',
        damage: 25,
        type: 'witty',
        interviewerReaction: 'Grr! Stop quoting sustainability metrics at me, chrome-head!',
      },
      {
        text: 'I have a 4.98-star community rating and verify every neighbor before pickup.',
        damage: 10,
        type: 'safe',
        interviewerReaction: 'Adequate, though "trust" doesn’t show up on my Q4 spreadsheet.',
      },
      {
        text: 'Honestly, toasters are pretty intimidating. Have you seen their crumb trays?',
        damage: -20,
        type: 'cringe',
        interviewerReaction: 'Pathetic! Even our toaster has better executive presence!',
      },
    ],
  },
  {
    id: 'q2',
    question: 'At BuyMore, we sell people a $199 drill they use for 13 minutes. How do you top that?',
    replies: [
      {
        text: 'Easy: we let 15 neighbors share ONE drill, keep $2,800 in their pockets, and still sleep at night.',
        damage: 25,
        type: 'witty',
        interviewerReaction: 'MY PROFIT MARGINS! You’re giving me heartburn in my cash drawer!',
      },
      {
        text: 'We charge a small refundable security deposit so tools always come back clean.',
        damage: 10,
        type: 'safe',
        interviewerReaction: 'Refundable?! Where’s the hidden convenience fee?! Boring!',
      },
      {
        text: 'Maybe we could glue the drill bit in so they have to buy a new drill for every hole?',
        damage: -20,
        type: 'cringe',
        interviewerReaction: 'Wait—that’s OUR patent! Stop stealing my bad ideas!',
      },
    ],
  },
  {
    id: 'q3',
    question: 'Where do you see BorrowBetter in 5 minutes if I buy your domain?',
    replies: [
      {
        text: 'Right here—turning your dusty warehouse into a neighborhood tool library with zero shelf rot.',
        damage: 25,
        type: 'witty',
        interviewerReaction: 'Tch! Don’t threaten my warehouse with actual community utility!',
      },
      {
        text: 'Expanding into more local neighborhoods with conflict-free calendar bookings.',
        damage: 10,
        type: 'safe',
        interviewerReaction: 'Scalable, I suppose. Still lacks predatory surge pricing.',
      },
      {
        text: 'Probably hiding in a toolbox hoping you forget my name.',
        damage: -20,
        type: 'cringe',
        interviewerReaction: 'Already forgotten! Next question, noodle-bolt!',
      },
    ],
  },
  {
    id: 'q4',
    question: 'What is your biggest weakness as a community platform mascot?',
    replies: [
      {
        text: 'I’m overly obsessed with metric sockets—and allergic to people buying single-use plastic junk.',
        damage: 25,
        type: 'witty',
        interviewerReaction: 'Ouch! That jab hit me right in my disposable packaging division!',
      },
      {
        text: 'Sometimes I get a little bored if nobody browses our 7 tool categories for 15 seconds.',
        damage: 10,
        type: 'safe',
        interviewerReaction: 'Low attention span? Hmm, you might fit into upper management after all.',
      },
      {
        text: 'I once stripped a 10mm bolt and cried for forty-five minutes.',
        damage: -20,
        type: 'cringe',
        interviewerReaction: 'Disgraceful! Security, bring a tissue for this rusty wrench!',
      },
    ],
  },
  {
    id: 'q5',
    question: 'Our users love 48-page terms of service. How does BorrowBetter handle disputes?',
    replies: [
      {
        text: 'Verified neighbor profiles, transparent care notes, and mutual respect—no magnifying glass required.',
        damage: 25,
        type: 'witty',
        interviewerReaction: 'No fine print?! My legal department is fainting as we speak!',
      },
      {
        text: 'Owners approve every request manually and inspect the item upon return.',
        damage: 10,
        type: 'safe',
        interviewerReaction: 'Manual approval? Quaint, if painfully human.',
      },
      {
        text: 'We flip a coin and whoever drops it has to buy everyone pizza.',
        damage: -20,
        type: 'cringe',
        interviewerReaction: 'Are you a platform or a middle-school sleepover?!',
      },
    ],
  },
  {
    id: 'q6',
    question: 'If a neighbor wants a KitchenAid mixer for weekend ravioli, why not make them buy one?',
    replies: [
      {
        text: 'Because nobody needs 12 stand mixers sitting idle on one block when Maya’s makes legendary pasta!',
        damage: 25,
        type: 'witty',
        interviewerReaction: 'Curse your delicious neighborhood synergy!!',
      },
      {
        text: 'They can borrow it for $0 a day and return it hand-washed by Sunday evening.',
        damage: 10,
        type: 'safe',
        interviewerReaction: 'Zero dollars?! You’re making my register keys jam!',
      },
      {
        text: 'I don’t even know what ravioli is. Is it a type of drywall anchor?',
        damage: -20,
        type: 'cringe',
        interviewerReaction: 'Unbelievable. Zero cultural literacy AND zero profit!',
      },
    ],
  },
  {
    id: 'q7',
    question: 'Last chance, wrench: sum up your value proposition in one sentence!',
    replies: [
      {
        text: 'Own less, build more, meet your neighbors, and keep good tools spinning instead of gathering dust.',
        damage: 25,
        type: 'witty',
        interviewerReaction: 'NOOO! That slogan is actually catchy! My board is applauding!!',
      },
      {
        text: 'BorrowBetter connects verified neighbors to share tools and appliances safely.',
        damage: 10,
        type: 'safe',
        interviewerReaction: 'Clean, accurate, and annoyingly wholesome.',
      },
      {
        text: 'Uh... tools go brrrr and neighbors go yay?',
        damage: -20,
        type: 'cringe',
        interviewerReaction: 'Get out of my golden office before I smelt you!',
      },
    ],
  },
];

// ============================================================================
// DROP 7: SECURITY GATEKEEPER RIDDLES
// ============================================================================

const SECURITY_RIDDLES = [
  {
    prompt:
      'I have sharp teeth that spin in a circle, I cut straight through oak without ever eating lunch, and neighbors borrow me on BorrowBetter for weekend decks. What am I?',
    answers: ['circular saw', 'saw', 'miter saw', 'power saw'],
    hint: '2 words: starts with "circular" and ends with "saw" (or just "saw").',
  },
  {
    prompt:
      'I spray water at 2,030 PSI to blast moss off driveways, yet I never take a shower myself. What appliance am I?',
    answers: ['pressure washer', 'washer', 'power washer'],
    hint: '2 words: "pressure washer".',
  },
  {
    prompt:
      'I have a 5-quart bowl, a dough hook, and a pasta roller, and Maya lends me out for $0/day on BorrowBetter. What am I?',
    answers: ['stand mixer', 'mixer', 'kitchenaid'],
    hint: '2 words: "stand mixer" (or "mixer").',
  },
];

const GATE_REJECTION_LINES = [
  'ACCESS DENIED! That answer has fewer teeth than a stripped Phillips screw!',
  'HALT, INTRUDER! Are you a BuyMore MegaCorp spy?! Try again!',
  'WRONG! My torque sensor says you haven’t browsed our shed enough. Guess again!',
  'BUZZER! Even a cordless drill without a battery knows this one!',
];

// ============================================================================
// INITIAL REALISTIC COMMUNITY DATA
// ============================================================================

const INITIAL_USERS: UserProfile[] = [
  {
    id: 'user-maya',
    name: 'Maya Lin',
    handle: '@mayalin',
    email: 'maya.lin@cedarpark.org',
    neighborhood: 'Cedar Park North',
    distanceMiles: 0.3,
    avatarInitials: 'ML',
    avatarBg: '#1B4332',
    verified: true,
    rating: 4.98,
    reviewsCount: 24,
    itemsSharedCount: 3,
    joinedDate: 'March 2024',
    bio: 'Weekend woodworker & sourdough baker happy to share my stand mixer and cordless tools with neighbors!',
  },
  {
    id: 'user-david',
    name: 'David Kowalski',
    handle: '@davidk_builds',
    email: 'david.k@maplegrove.net',
    neighborhood: 'Maple Grove',
    distanceMiles: 0.6,
    avatarInitials: 'DK',
    avatarBg: '#2D6A4F',
    verified: true,
    rating: 4.95,
    reviewsCount: 39,
    itemsSharedCount: 4,
    joinedDate: 'January 2024',
    bio: 'Retired civil engineer with a well-stocked garage. Happy to give a quick 2-minute safety demo on pickup.',
  },
  {
    id: 'user-elena',
    name: 'Elena Rostova',
    handle: '@elena_green',
    email: 'elena@oakridgecommons.com',
    neighborhood: 'Oakridge Commons',
    distanceMiles: 0.9,
    avatarInitials: 'ER',
    avatarBg: '#40916C',
    verified: true,
    rating: 5.0,
    reviewsCount: 18,
    itemsSharedCount: 3,
    joinedDate: 'June 2024',
    bio: 'Urban gardener & host. Lending out my pressure washer, dehydrator, and camping gear.',
  },
];

const PRESET_IMAGES: { label: string; url: string; category: Exclude<CategoryType, 'All'> }[] = [
  {
    label: 'Cordless Drill & Driver Kit',
    url: 'https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=900&q=80',
    category: 'Power Tools',
  },
  {
    label: 'Artisan Stand Mixer',
    url: 'https://images.unsplash.com/photo-1594385208974-2e75f8d7bb48?auto=format&fit=crop&w=900&q=80',
    category: 'Kitchen Appliances',
  },
  {
    label: 'Electric Pressure Washer',
    url: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=900&q=80',
    category: 'Cleaning & Steam',
  },
  {
    label: '4-Person Dome Camping Tent',
    url: 'https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?auto=format&fit=crop&w=900&q=80',
    category: 'Camping & Outdoor',
  },
  {
    label: 'Hedge Trimmer & Garden Kit',
    url: 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=900&q=80',
    category: 'Lawn & Garden',
  },
  {
    label: 'Portable 4K Movie Projector',
    url: 'https://images.unsplash.com/photo-1478720568477-152d9b164e26?auto=format&fit=crop&w=900&q=80',
    category: 'Electronics & AV',
  },
];

const INITIAL_ITEMS: ToolItem[] = [
  {
    id: 'item-1',
    ownerId: 'user-david',
    title: 'DeWalt 20V MAX Brushless Hammer Drill & Bit Set',
    brandModel: 'DeWalt DCD796D2',
    category: 'Power Tools',
    condition: 'Like New',
    dailyFee: 0,
    refundableDeposit: 25,
    neighborhood: 'Maple Grove',
    pickupNotes: 'Porch lockbox pickup anytime between 8 AM – 8 PM. Code sent upon approval.',
    description:
      'Includes two 20V lithium-ion batteries, rapid charger, carrying case, and a 35-piece masonry/wood drill bit set. Ideal for mounting TVs, shelves, or building deck furniture.',
    careInstructions: 'Please recharge both batteries before returning and wipe off drywall or wood dust.',
    imageUrl: 'https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=900&q=80',
    rating: 4.97,
    borrowCount: 19,
    isPaused: false,
    bookedRanges: [
      {
        startDate: getRelativeDateStr(4),
        endDate: getRelativeDateStr(6),
        requestId: 'req-seed-1',
        borrowerName: 'Elena Rostova',
      },
    ],
    createdAt: '2026-10-12',
  },
  {
    id: 'item-2',
    ownerId: 'user-elena',
    title: 'Sun Joe 2030 PSI Electric Pressure Washer',
    brandModel: 'Sun Joe SPX3000',
    category: 'Cleaning & Steam',
    condition: 'Good',
    dailyFee: 5,
    refundableDeposit: 30,
    neighborhood: 'Oakridge Commons',
    pickupNotes: 'Side driveway gate near the oak tree. Fits easily in any hatchback or SUV trunk.',
    description:
      'High-powered electric pressure washer with 35-ft GFCI cord, 20-ft high-pressure hose, and 5 quick-connect spray tips (0° to 40°). Makes patio pavers, siding, and driveways look brand new.',
    careInstructions: 'Relieve water pressure by squeezing trigger after turning off faucet before disconnecting hose.',
    imageUrl: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=900&q=80',
    rating: 5.0,
    borrowCount: 14,
    isPaused: false,
    bookedRanges: [
      {
        startDate: getRelativeDateStr(8),
        endDate: getRelativeDateStr(9),
        requestId: 'req-seed-2',
        borrowerName: 'David Kowalski',
      },
    ],
    createdAt: '2026-10-18',
  },
  {
    id: 'item-3',
    ownerId: 'user-maya',
    title: 'KitchenAid Artisan 5-Quart Stand Mixer + Pasta Roller',
    brandModel: 'KitchenAid KSM150PS',
    category: 'Kitchen Appliances',
    condition: 'Like New',
    dailyFee: 0,
    refundableDeposit: 35,
    neighborhood: 'Cedar Park North',
    pickupNotes: 'Available weekdays after 5:30 PM or anytime on weekends.',
    description:
      'Iconic 5-quart tilt-head stand mixer in Pistachio/Cream. Comes with flat beater, dough hook, wire whip, pouring shield, plus the 3-piece stainless pasta roller & cutter attachment!',
    careInstructions: 'Hand-wash attachments only (do not put aluminum burnished beaters in dishwasher).',
    imageUrl: 'https://images.unsplash.com/photo-1594385208974-2e75f8d7bb48?auto=format&fit=crop&w=900&q=80',
    rating: 4.99,
    borrowCount: 11,
    isPaused: false,
    bookedRanges: [],
    createdAt: '2026-11-01',
  },
  {
    id: 'item-4',
    ownerId: 'user-elena',
    title: 'REI Co-op Half Dome SL 3+ Backpacking & Camping Tent',
    brandModel: 'REI Half Dome SL 3+',
    category: 'Camping & Outdoor',
    condition: 'Like New',
    dailyFee: 0,
    refundableDeposit: 40,
    neighborhood: 'Oakridge Commons',
    pickupNotes: 'Flexible porch pickup; includes footprint tarp and 10 aluminum stakes.',
    description:
      'Spacious, lightweight 3-person tent with dual doors, two large vestibules for packs, and full rainfly. Sets up in under 4 minutes with color-coded hubbed poles.',
    careInstructions: 'If tent gets damp from morning dew or rain, please air dry before packing into stuff sack.',
    imageUrl: 'https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?auto=format&fit=crop&w=900&q=80',
    rating: 4.95,
    borrowCount: 8,
    isPaused: false,
    bookedRanges: [],
    createdAt: '2026-11-05',
  },
  {
    id: 'item-5',
    ownerId: 'user-david',
    title: 'Bosch 12-Inch Dual-Bevel Sliding Compound Miter Saw',
    brandModel: 'Bosch GCM12SD',
    category: 'Power Tools',
    condition: 'Good',
    dailyFee: 8,
    refundableDeposit: 50,
    neighborhood: 'Maple Grove',
    pickupNotes: 'Includes folding wheeled gravity-rise stand. Happy to help load into your vehicle.',
    description:
      'Axial-glide 12-inch sliding miter saw equipped with an 80-tooth ultra-fine crosscut blade. Perfect for crown molding, baseboards, picture frames, and raised garden beds.',
    careInstructions: 'Always wear safety glasses (included in bag) and engage blade guard lock before transport.',
    imageUrl: 'https://images.unsplash.com/photo-1572981779307-38b8cabb2407?auto=format&fit=crop&w=900&q=80',
    rating: 4.96,
    borrowCount: 16,
    isPaused: false,
    bookedRanges: [],
    createdAt: '2026-11-10',
  },
  {
    id: 'item-6',
    ownerId: 'user-maya',
    title: 'Bissell Little Green ProHeat Portable Carpet & Upholstery Cleaner',
    brandModel: 'Bissell 2513G',
    category: 'Cleaning & Steam',
    condition: 'Like New',
    dailyFee: 0,
    refundableDeposit: 20,
    neighborhood: 'Cedar Park North',
    pickupNotes: 'Comes with 2 sample bottles of eco-friendly oxy spot formula.',
    description:
      'Compact deep cleaner that lifts stubborn spills, pet stains, and dirt from couches, area rugs, stairs, and car interiors using HeatWave technology.',
    careInstructions: 'Empty and rinse both clean and dirty water tanks thoroughly before returning.',
    imageUrl: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=900&q=80',
    rating: 4.92,
    borrowCount: 13,
    isPaused: false,
    bookedRanges: [],
    createdAt: '2026-11-14',
  },
  {
    id: 'item-7',
    ownerId: 'user-david',
    title: 'EGO Power+ 56V Cordless 24" Hedge Trimmer & Leaf Blower Combo',
    brandModel: 'EGO HT2411 / LB5302',
    category: 'Lawn & Garden',
    condition: 'Like New',
    dailyFee: 0,
    refundableDeposit: 25,
    neighborhood: 'Maple Grove',
    pickupNotes: 'Quiet, zero-emission battery tools—no gas/oil mixing required!',
    description:
      'Dual-action hardened steel blades cut branches up to 3/4-inch thick effortlessly, paired with a 530 CFM turbine blower for instant walkway cleanup.',
    careInstructions: 'Wipe sap off trimmer blades with a damp cloth and place 56V battery on charger.',
    imageUrl: 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=900&q=80',
    rating: 5.0,
    borrowCount: 10,
    isPaused: false,
    bookedRanges: [],
    createdAt: '2026-11-18',
  },
  {
    id: 'item-8',
    ownerId: 'user-elena',
    title: 'Nebula Capsule 3 Laser Portable Projector + 100" Outdoor Screen',
    brandModel: 'Anker Nebula Capsule 3',
    category: 'Electronics & AV',
    condition: 'Like New',
    dailyFee: 5,
    refundableDeposit: 30,
    neighborhood: 'Oakridge Commons',
    pickupNotes: 'Great for backyard movie nights! Includes tripod and foldable screen.',
    description:
      '1080p laser mini-projector with built-in Dolby Digital speakers, autofocus, keystone correction, and 2.5-hour battery life. Plug in any HDMI stick or stream over Wi-Fi.',
    careInstructions: 'Keep lens cap on during transport and store cables in the zippered pouch.',
    imageUrl: 'https://images.unsplash.com/photo-1478720568477-152d9b164e26?auto=format&fit=crop&w=900&q=80',
    rating: 4.94,
    borrowCount: 7,
    isPaused: false,
    bookedRanges: [],
    createdAt: '2026-11-22',
  },
  {
    id: 'item-9',
    ownerId: 'user-maya',
    title: 'Graco Magnum X5 Airless Paint Sprayer',
    brandModel: 'Graco 262800',
    category: 'DIY & Painting',
    condition: 'Good',
    dailyFee: 10,
    refundableDeposit: 45,
    neighborhood: 'Cedar Park North',
    pickupNotes: 'Includes 25-ft hose, SG2 metal spray gun, and RAC IV SwitchTip.',
    description:
      'Paint fences, sheds, interior walls, or kitchen cabinets in a fraction of the time of rolling. Draws directly from 1-gallon or 5-gallon paint buckets.',
    careInstructions: 'CRITICAL: Flush pump and hose thoroughly with water (for latex) immediately after finishing.',
    imageUrl: 'https://images.unsplash.com/photo-1562259949-e8e7689d7828?auto=format&fit=crop&w=900&q=80',
    rating: 4.89,
    borrowCount: 9,
    isPaused: false,
    bookedRanges: [],
    createdAt: '2026-11-26',
  },
];

const INITIAL_REQUESTS: BorrowRequest[] = [
  {
    id: 'req-101',
    itemId: 'item-3',
    borrowerId: 'user-david',
    ownerId: 'user-maya',
    borrowerEmail: 'david.k@maplegrove.net',
    startDate: getRelativeDateStr(2),
    endDate: getRelativeDateStr(3),
    totalDays: 2,
    totalDeposit: 35,
    totalFee: 0,
    message: 'Hi Maya! Making homemade ravioli for my daughter’s birthday dinner this weekend. Promise to return it spotless!',
    status: 'pending',
    createdAt: getRelativeDateStr(-1),
  },
  {
    id: 'req-102',
    itemId: 'item-2',
    borrowerId: 'user-maya',
    ownerId: 'user-elena',
    borrowerEmail: 'maya.lin@cedarpark.org',
    startDate: getRelativeDateStr(1),
    endDate: getRelativeDateStr(2),
    totalDays: 2,
    totalDeposit: 30,
    totalFee: 10,
    message: 'Hey Elena! Hoping to wash off moss from our back patio stones before family visits.',
    status: 'approved',
    createdAt: getRelativeDateStr(-2),
  },
  {
    id: 'req-103',
    itemId: 'item-1',
    borrowerId: 'user-elena',
    ownerId: 'user-david',
    borrowerEmail: 'elena@oakridgecommons.com',
    startDate: getRelativeDateStr(4),
    endDate: getRelativeDateStr(6),
    totalDays: 3,
    totalDeposit: 25,
    totalFee: 0,
    message: 'Building three cedar herb planters on Saturday—would love to borrow the DeWalt drill!',
    status: 'approved',
    createdAt: getRelativeDateStr(-3),
  },
];

const CATEGORIES: { name: CategoryType; icon: React.ReactNode }[] = [
  { name: 'All', icon: <Sparkles className="w-4 h-4" /> },
  { name: 'Power Tools', icon: <Hammer className="w-4 h-4" /> },
  { name: 'Kitchen Appliances', icon: <Utensils className="w-4 h-4" /> },
  { name: 'Lawn & Garden', icon: <Scissors className="w-4 h-4" /> },
  { name: 'Cleaning & Steam', icon: <Sparkles className="w-4 h-4" /> },
  { name: 'Camping & Outdoor', icon: <Tent className="w-4 h-4" /> },
  { name: 'Electronics & AV', icon: <Camera className="w-4 h-4" /> },
  { name: 'DIY & Painting', icon: <Paintbrush className="w-4 h-4" /> },
];

// ============================================================================
// DROP 1 & 2: 3D CSS PERSPECTIVE BARNABY BOLT COMPONENT + SPEECH BUBBLE
// ============================================================================

interface BarnabyWidgetProps {
  mood: MascotMood;
  era: EraMode;
  bubbleText: string;
  bubbleVisible: boolean;
  ceoUnlocked: boolean;
  sabotageState: SabotageState;
  onRescueClick: () => void;
  onPetMascot: () => void;
}

function BarnabyMascotWidget({
  mood,
  era,
  bubbleText,
  bubbleVisible,
  ceoUnlocked,
  sabotageState,
  onRescueClick,
  onPetMascot,
}: BarnabyWidgetProps) {
  const [animKey, setAnimKey] = useState(0);

  useEffect(() => {
    setAnimKey((k) => k + 1);
  }, [mood, era]);

  const isTrapped = sabotageState === 'active';

  // Mood-specific 3D face styling
  const moodBadgeColors: Record<MascotMood, string> = {
    HAPPY: 'bg-[#D8F3DC] text-[#1B4332] border-[#74C69D]',
    BORED: 'bg-slate-200 text-slate-700 border-slate-300',
    'MISSED YOU': 'bg-pink-100 text-pink-800 border-pink-300',
    ANNOYED: 'bg-orange-100 text-orange-900 border-orange-300',
    SCARED: 'bg-red-100 text-red-900 border-red-400 animate-pulse',
    SMUG: 'bg-purple-100 text-purple-900 border-purple-300',
    CONFIDENT: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    NERVOUS: 'bg-amber-100 text-amber-900 border-amber-300',
    PANICKING: 'bg-red-200 text-red-950 border-red-500',
  };

  return (
    <div
      className={`fixed bottom-4 right-4 z-50 flex items-end gap-3 max-w-[92vw] sm:max-w-md pointer-events-none select-none ${
        era === '1999' ? 'font-mono' : ''
      }`}
    >
      {/* SPEECH BUBBLE (Fades out after 3s unless trapped) */}
      <div
        className={`pointer-events-auto transition-all duration-300 transform origin-bottom-right ${
          bubbleVisible || isTrapped
            ? 'opacity-100 scale-100 translate-y-0'
            : 'opacity-0 scale-95 translate-y-2 pointer-events-none'
        }`}
      >
        <div
          className={`relative rounded-2xl px-4 py-3 text-xs leading-relaxed shadow-xl border-2 ${
            isTrapped
              ? 'bg-red-950 text-amber-200 border-red-500'
              : era === '1999'
              ? 'bg-[#FFFFCC] text-black border-black rounded-none shadow-[4px_4px_0px_#000]'
              : era === '2010'
              ? 'bg-gradient-to-b from-white to-sky-100 text-slate-900 border-sky-400 shadow-lg'
              : era === '2077'
              ? 'bg-[#090D24]/95 text-cyan-200 border-fuchsia-500 shadow-[0_0_20px_rgba(217,70,239,0.5)]'
              : 'bg-white text-[#14281D] border-[#2D6A4F]'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="font-extrabold uppercase tracking-wider text-[10px] opacity-80">
              Barnaby Bolt {ceoUnlocked ? '• CEO 🏆' : ''}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[9px] font-black border ${moodBadgeColors[mood]}`}
            >
              {mood}
            </span>
          </div>
          <p className="font-medium">{bubbleText}</p>
          {isTrapped && (
            <div className="mt-2 pt-1.5 border-t border-red-800 flex items-center justify-between gap-2 text-[10px] text-amber-300 font-bold">
              <span>Hint: Type "BOLT" or click the golden key!</span>
              <button
                type="button"
                onClick={onRescueClick}
                className="px-2 py-0.5 rounded bg-amber-400 text-black font-black hover:bg-amber-300 transition-colors"
              >
                Use Key 🔑
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 3D CSS PERSPECTIVE BARNABY BOLT AVATAR */}
      <div
        key={animKey}
        onClick={onPetMascot}
        title="Click Barnaby Bolt!"
        className={`pointer-events-auto relative shrink-0 cursor-pointer group ${
          mood === 'HAPPY' || mood === 'MISSED YOU'
            ? 'animate-[barnabyBounce_0.65s_ease-out]'
            : mood === 'ANNOYED' || mood === 'SCARED' || mood === 'PANICKING'
            ? 'animate-[barnabyShake_0.45s_ease-in-out_infinite]'
            : 'animate-[barnabyFloat_3s_ease-in-out_infinite]'
        }`}
        style={{ perspective: '600px' }}
      >
        {/* CEO Top Hat Unlockable from Drop 3 */}
        {ceoUnlocked && !isTrapped && (
          <div
            className="absolute -top-6 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center pointer-events-none"
            style={{ transform: 'translateZ(26px) rotate(-6deg)' }}
          >
            <div className="w-7 h-5 bg-zinc-900 border border-amber-400 rounded-t-sm" />
            <div className="w-11 h-1.5 bg-amber-400 rounded-full shadow-xs" />
          </div>
        )}

        {/* 3D Torque Wrench Head Container */}
        <div
          className={`w-20 h-24 rounded-3xl flex flex-col items-center justify-center relative transition-transform duration-300 group-hover:scale-105 ${
            era === '1999'
              ? 'rounded-none border-4 border-black bg-slate-300 shadow-[4px_4px_0px_#000]'
              : era === '2010'
              ? 'bg-gradient-to-b from-slate-100 via-slate-300 to-slate-400 border-2 border-white shadow-[0_8px_20px_rgba(0,0,0,0.35)]'
              : era === '2077'
              ? 'bg-gradient-to-br from-[#0F172A] via-[#1E1B4B] to-[#311042] border-2 border-cyan-400 shadow-[0_0_24px_rgba(34,211,238,0.65)]'
              : 'bg-gradient-to-br from-[#E8ECEA] via-[#CBD5D0] to-[#94A39B] border-2 border-[#1B4332] shadow-xl'
          }`}
          style={{
            transformStyle: 'preserve-3d',
            transform:
              mood === 'SMUG'
                ? 'rotateY(-16deg) rotateX(6deg)'
                : mood === 'BORED'
                ? 'rotateY(14deg) rotateX(-8deg)'
                : mood === 'ANNOYED'
                ? 'rotateY(-12deg) rotateZ(-4deg)'
                : 'rotateY(8deg) rotateX(4deg)',
          }}
        >
          {/* Wrench Open-Jaw Top */}
          <div
            className={`w-12 h-3.5 rounded-t-xl mb-1 flex justify-center ${
              era === '2077' ? 'bg-cyan-500/30 border-t border-cyan-300' : 'bg-[#1B4332]/20'
            }`}
            style={{ transform: 'translateZ(10px)' }}
          >
            <div
              className={`w-5 h-2.5 rounded-b-md ${
                era === '2077' ? 'bg-[#090D24]' : 'bg-[#F8F7F2]'
              }`}
            />
          </div>

          {/* 3D Face Visor */}
          <div
            className={`w-15 h-11 rounded-2xl flex flex-col items-center justify-center px-1.5 relative ${
              era === '2077'
                ? 'bg-[#050816] border border-fuchsia-500'
                : 'bg-[#14281D] border border-[#2D6A4F]'
            }`}
            style={{ transform: 'translateZ(18px)' }}
          >
            {/* Eyebrows */}
            <div className="w-full flex justify-around px-1 mb-0.5">
              <span
                className={`w-3 h-0.5 rounded-full transition-transform ${
                  era === '2077' ? 'bg-cyan-400' : 'bg-[#95D5B2]'
                } ${
                  mood === 'ANNOYED'
                    ? 'rotate-25 translate-y-0.5'
                    : mood === 'SMUG'
                    ? '-rotate-12'
                    : mood === 'SCARED' || mood === 'PANICKING'
                    ? '-rotate-20 -translate-y-0.5'
                    : mood === 'BORED'
                    ? 'translate-y-0.5'
                    : ''
                }`}
              />
              <span
                className={`w-3 h-0.5 rounded-full transition-transform ${
                  era === '2077' ? 'bg-cyan-400' : 'bg-[#95D5B2]'
                } ${
                  mood === 'ANNOYED'
                    ? '-rotate-25 translate-y-0.5'
                    : mood === 'SMUG'
                    ? 'rotate-20 -translate-y-0.5'
                    : mood === 'SCARED' || mood === 'PANICKING'
                    ? 'rotate-20 -translate-y-0.5'
                    : mood === 'BORED'
                    ? 'translate-y-0.5'
                    : ''
                }`}
              />
            </div>

            {/* 3D Eyes */}
            <div className="flex items-center justify-center gap-2.5">
              {mood === 'MISSED YOU' ? (
                <>
                  <span className="text-[11px] leading-none text-pink-400 font-black">♥</span>
                  <span className="text-[11px] leading-none text-pink-400 font-black">♥</span>
                </>
              ) : mood === 'BORED' ? (
                <>
                  <span className="w-2.5 h-1 bg-amber-300 rounded-full" />
                  <span className="w-2.5 h-1 bg-amber-300 rounded-full" />
                </>
              ) : (
                <>
                  <span
                    className={`w-2.5 h-2.5 rounded-full flex items-center justify-center ${
                      era === '2077' ? 'bg-cyan-300 shadow-[0_0_6px_#22d3ee]' : 'bg-white'
                    }`}
                  >
                    <span className="w-1 h-1 rounded-full bg-black" />
                  </span>
                  <span
                    className={`w-2.5 h-2.5 rounded-full flex items-center justify-center ${
                      era === '2077' ? 'bg-fuchsia-400 shadow-[0_0_6px_#e879f9]' : 'bg-white'
                    }`}
                  >
                    <span className="w-1 h-1 rounded-full bg-black" />
                  </span>
                </>
              )}
            </div>

            {/* 3D Mouth */}
            <div className="mt-1">
              {mood === 'HAPPY' || mood === 'CONFIDENT' || mood === 'MISSED YOU' ? (
                <div className="w-5 h-2 border-b-2 border-[#74C69D] rounded-b-full" />
              ) : mood === 'SMUG' ? (
                <div className="w-5 h-1.5 border-b-2 border-purple-300 rounded-br-full -rotate-6" />
              ) : mood === 'SCARED' || mood === 'PANICKING' ? (
                <div className="w-3 h-3 rounded-full border-2 border-red-400 bg-red-950" />
              ) : mood === 'ANNOYED' ? (
                <div className="w-4 h-0.5 bg-orange-400 rotate-6" />
              ) : (
                <div className="w-4 h-0.5 bg-slate-400" />
              )}
            </div>
          </div>

          {/* Handle Grip & Name Plate */}
          <div
            className="mt-1.5 px-2 py-0.5 rounded-md bg-[#1B4332] text-white text-[9px] font-black tracking-tight"
            style={{ transform: 'translateZ(12px)' }}
          >
            BARNABY
          </div>
        </div>

        {/* DROP 6: STEEL CAGE OVERLAY WHEN KIDNAPPED BY BUYMORE MEGACORP */}
        {isTrapped && (
          <div className="absolute inset-0 z-30 rounded-2xl border-4 border-zinc-700 bg-zinc-900/35 flex items-center justify-between px-2 overflow-hidden">
            <span className="w-1 h-full bg-zinc-700" />
            <span className="w-1 h-full bg-zinc-700" />
            <span className="w-1 h-full bg-zinc-700" />
            <span className="w-1 h-full bg-zinc-700" />
            {/* Hidden Golden Spare Hex Key inside the cage */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRescueClick();
              }}
              title="Secret Golden Hex Key! Click to rescue Barnaby!"
              className="absolute bottom-1 right-1 p-1 rounded-full bg-amber-400 text-black shadow-md animate-bounce hover:scale-125 transition-transform"
            >
              <KeyRound className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// DROP 1: THE RUNAWAY SUBMIT BUTTON (DODGES 3 TIMES, SURRENDERS ON 4TH)
// ============================================================================

interface RunawaySubmitButtonProps {
  label: string;
  onSuccessClick: () => void;
  onDodge: (attemptNumber: number) => void;
  disabled?: boolean;
  className?: string;
}

function RunawaySubmitButton({
  label,
  onSuccessClick,
  onDodge,
  disabled = false,
  className = '',
}: RunawaySubmitButtonProps) {
  const [dodgeCount, setDodgeCount] = useState(0);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const handleMouseEnter = () => {
    if (disabled) return;
    if (dodgeCount < 3) {
      const nextCount = dodgeCount + 1;
      const offsets = [
        { x: 56, y: -14 },
        { x: -64, y: 12 },
        { x: 44, y: -18 },
      ];
      setOffset(offsets[nextCount - 1] || { x: 40, y: -10 });
      setDodgeCount(nextCount);
      onDodge(nextCount);
    } else if (offset.x !== 0 || offset.y !== 0) {
      setOffset({ x: 0, y: 0 });
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (disabled) return;
    // If keyboard user triggers click (detail === 0), never block!
    if (e.detail === 0 || dodgeCount >= 3) {
      setOffset({ x: 0, y: 0 });
      onSuccessClick();
    } else {
      handleMouseEnter();
    }
  };

  const displayLabel =
    dodgeCount >= 3 ? `Fine. You win. (${label})` : label;

  return (
    <div className="relative inline-block">
      <button
        type="button"
        disabled={disabled}
        onMouseEnter={handleMouseEnter}
        onClick={handleClick}
        style={{
          transform: `translate(${offset.x}px, ${offset.y}px)`,
        }}
        className={`transition-transform duration-200 ease-out ${className}`}
      >
        {displayLabel}
      </button>
    </div>
  );
}

// ============================================================================
// MAIN APPLICATION COMPONENT
// ============================================================================

export default function App() {
  // Navigation & Modal States
  const [activePage, setActivePage] = useState<
    'explore' | 'how-it-works' | 'list-item' | 'dashboard' | 'reviews' | 'interview'
  >('explore');
  const [dashboardTab, setDashboardTab] = useState<'incoming' | 'borrowing' | 'my-items'>('incoming');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showBlueprintModal, setShowBlueprintModal] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Domain Data States
  const [users, setUsers] = useState<UserProfile[]>(INITIAL_USERS);
  const [currentUserId, setCurrentUserId] = useState<string>('user-maya');
  const [items, setItems] = useState<ToolItem[]>(INITIAL_ITEMS);
  const [requests, setRequests] = useState<BorrowRequest[]>(INITIAL_REQUESTS);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Explore Filter & Search States
  const [selectedCategory, setSelectedCategory] = useState<CategoryType>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyFreeToBorrow, setOnlyFreeToBorrow] = useState(false);
  const [onlyAvailableNow, setOnlyAvailableNow] = useState(false);
  const [sortBy, setSortBy] = useState<'recommended' | 'rating' | 'distance' | 'deposit-low'>('recommended');

  // DROP 1 & 2: Barnaby Bolt Mascot, Mood & Speech Bubble States
  const [mascotMood, setMascotMood] = useState<MascotMood>('HAPPY');
  const [bubbleText, setBubbleText] = useState<string>(
    'Welcome to BorrowBetter! Let’s share tools instead of buying dusty duplicates!'
  );
  const [bubbleVisible, setBubbleVisible] = useState<boolean>(true);
  const lastCommentTimeRef = useRef<number>(0);
  const lastCommentTextRef = useRef<string>('');
  const bubbleHideTimerRef = useRef<number | null>(null);

  // DROP 3: Interview Record & CEO Unlockable Reward
  const [ceoUnlocked, setCeoUnlocked] = useState<boolean>(() => {
    try {
      return localStorage.getItem('bb_ceo_unlocked') === 'true';
    } catch {
      return false;
    }
  });
  const [interviewRecord, setInterviewRecord] = useState<{ wins: number; losses: number }>(() => {
    try {
      const saved = localStorage.getItem('bb_interview_record');
      return saved ? JSON.parse(saved) : { wins: 0, losses: 0 };
    } catch {
      return { wins: 0, losses: 0 };
    }
  });

  // DROP 4: Time-Machine Era State
  const [era, setEra] = useState<EraMode>('now');

  // DROP 5: Decoded Legacy Reviews
  const decodedReviews = useMemo(() => decodeLegacyFeedback(), []);
  const averageLegacyRating = useMemo(() => {
    const sum = decodedReviews.reduce((acc, r) => acc + r.stars, 0);
    return Number((sum / decodedReviews.length).toFixed(2));
  }, [decodedReviews]);

  // DROP 6: Rival Sabotage State
  const [sabotageState, setSabotageState] = useState<SabotageState>('idle');
  const secretKeyBufferRef = useRef<string>('');

  // DROP 7: Security Gatekeeper State (Open at launch!)
  const [gateUnlocked, setGateUnlocked] = useState<boolean>(false);

  // Derived Current User
  const currentUser = useMemo(
    () => users.find((u) => u.id === currentUserId) || users[0],
    [users, currentUserId]
  );

  const pendingIncomingCount = useMemo(
    () => requests.filter((r) => r.ownerId === currentUser.id && r.status === 'pending').length,
    [requests, currentUser.id]
  );

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedItemId) || null,
    [items, selectedItemId]
  );

  // Toast Helper
  const addToast = useCallback(
    (title: string, description?: string, type: ToastMessage['type'] = 'success') => {
      const id = 'toast-' + Date.now() + Math.random().toString(36).slice(2, 6);
      setToasts((prev) => [...prev, { id, title, description, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  // Helper to show a Barnaby speech bubble (rate-limited 1 per 2s unless urgent, fades after 3s)
  const speakBarnaby = useCallback(
    (text: string, options?: { bypassRateLimit?: boolean; newMood?: MascotMood }) => {
      const now = Date.now();
      if (!options?.bypassRateLimit && now - lastCommentTimeRef.current < 2000) {
        return;
      }
      if (options?.newMood) {
        setMascotMood(options.newMood);
      }
      lastCommentTimeRef.current = now;
      lastCommentTextRef.current = text;
      setBubbleText(text);
      setBubbleVisible(true);

      if (bubbleHideTimerRef.current) {
        window.clearTimeout(bubbleHideTimerRef.current);
      }
      bubbleHideTimerRef.current = window.setTimeout(() => {
        setBubbleVisible(false);
      }, 3000);
    },
    []
  );

  // Pick a non-repeating comment matching action + current mood + era
  const triggerActionComment = useCallback(
    (action: keyof typeof BARNABY_LINES) => {
      if (sabotageState === 'active') {
        speakBarnaby(
          'HELP! CHAD LEDGER LOCKED ME IN A CAGE! TYPE "BOLT" OR CLICK THE GOLDEN KEY!',
          { bypassRateLimit: true, newMood: 'SCARED' }
        );
        return;
      }

      let pool: string[] = [];
      if (era !== 'now' && BARNABY_LINES.era[era]) {
        pool = BARNABY_LINES.era[era];
      } else {
        const moodKey =
          mascotMood === 'CONFIDENT' || mascotMood === 'NERVOUS' || mascotMood === 'PANICKING'
            ? 'HAPPY'
            : mascotMood;
        pool = BARNABY_LINES[action][moodKey] || BARNABY_LINES[action].HAPPY;
      }

      const candidates = pool.filter((line) => line !== lastCommentTextRef.current);
      const chosen =
        candidates[Math.floor(Math.random() * candidates.length)] || pool[0];
      speakBarnaby(chosen);
    },
    [era, mascotMood, sabotageState, speakBarnaby]
  );

  // Apply Era class to document.body (Drop 4)
  useEffect(() => {
    document.body.classList.remove('era-1999', 'era-2010', 'era-2077', 'era-now');
    document.body.classList.add(`era-${era}`);
    if (era !== 'now') {
      const eraLine = BARNABY_LINES.era[era][0];
      speakBarnaby(eraLine, { bypassRateLimit: true });
    } else {
      speakBarnaby('Back to the present! Forest green and fresh sawdust as nature intended.', {
        bypassRateLimit: true,
        newMood: 'HAPPY',
      });
    }
  }, [era, speakBarnaby]);

  // DROP 1 & 2: Global Event Listeners (Click, Scroll to Bottom, Input, Hover Image, Copy, Idle 15s, Tab Visibility)
  useEffect(() => {
    if (!gateUnlocked) return;

    let idleTimer: number;

    const resetIdleTimer = () => {
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        if (sabotageState !== 'active') {
          speakBarnaby(
            'Hello? Anyone there? I’ve been organizing metric wrenches in my head for 15 seconds...',
            { bypassRateLimit: true, newMood: 'BORED' }
          );
        }
      }, 15000);
    };

    const handleGlobalClick = (e: MouseEvent) => {
      resetIdleTimer();
      const target = e.target as HTMLElement;
      if (target.closest('button') || target.closest('a')) {
        triggerActionComment('click');
      }
    };

    const handleGlobalScroll = () => {
      resetIdleTimer();
      const nearBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40;
      if (nearBottom) {
        triggerActionComment('scrollBottom');
      }
    };

    const handleGlobalInput = (e: Event) => {
      resetIdleTimer();
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
        triggerActionComment('input');
      }
    };

    const handleGlobalMouseOver = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'IMG') {
        triggerActionComment('hoverImage');
      }
    };

    const handleGlobalCopy = () => {
      resetIdleTimer();
      triggerActionComment('copy');
    };

    const handleVisibilityChange = () => {
      if (!document.hidden && sabotageState !== 'active') {
        speakBarnaby(
          'You came back! I missed you so much I almost polished my own chrome!',
          { bypassRateLimit: true, newMood: 'MISSED YOU' }
        );
      }
    };

    const handleMouseMove = () => resetIdleTimer();
    const handleKeyDown = () => resetIdleTimer();

    resetIdleTimer();
    window.addEventListener('click', handleGlobalClick);
    window.addEventListener('scroll', handleGlobalScroll, { passive: true });
    window.addEventListener('input', handleGlobalInput);
    window.addEventListener('mouseover', handleGlobalMouseOver);
    window.addEventListener('copy', handleGlobalCopy);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(idleTimer);
      window.removeEventListener('click', handleGlobalClick);
      window.removeEventListener('scroll', handleGlobalScroll);
      window.removeEventListener('input', handleGlobalInput);
      window.removeEventListener('mouseover', handleGlobalMouseOver);
      window.removeEventListener('copy', handleGlobalCopy);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [gateUnlocked, sabotageState, speakBarnaby, triggerActionComment]);

  // DROP 6: Rival Sabotage Timer (Triggers automatically at 38s after unlocking gate) + Secret Rescue ("BOLT")
  useEffect(() => {
    if (!gateUnlocked) return;
    const sabotageTimer = window.setTimeout(() => {
      setSabotageState((prev) => {
        if (prev === 'idle') {
          speakBarnaby(
            'MAYDAY! BuyMore MegaCorp is smashing the site and locked me in a cage! Type "BOLT" or click the golden key!',
            { bypassRateLimit: true, newMood: 'SCARED' }
          );
          return 'active';
        }
        return prev;
      });
    }, 38000);

    return () => window.clearTimeout(sabotageTimer);
  }, [gateUnlocked, speakBarnaby]);

  const handleRescueSabotage = useCallback(() => {
    if (sabotageState !== 'active') return;
    setSabotageState('rescuing');
    speakBarnaby(
      'WHOOSH! Reverse-torque engaged! Every card is snapping right back into place—thank you, hero!',
      { bypassRateLimit: true, newMood: 'HAPPY' }
    );
    addToast('Barnaby Rescued!', 'BuyMore MegaCorp sabotage reversed and all layouts restored.', 'success');
    window.setTimeout(() => {
      setSabotageState('idle');
    }, 1800);
  }, [sabotageState, speakBarnaby, addToast]);

  useEffect(() => {
    if (sabotageState !== 'active') return;
    const handleSecretKeyPress = (e: KeyboardEvent) => {
      if (e.key.length === 1) {
        secretKeyBufferRef.current = (secretKeyBufferRef.current + e.key.toUpperCase()).slice(-8);
        if (secretKeyBufferRef.current.includes('BOLT')) {
          secretKeyBufferRef.current = '';
          handleRescueSabotage();
        }
      }
    };
    window.addEventListener('keydown', handleSecretKeyPress);
    return () => window.removeEventListener('keydown', handleSecretKeyPress);
  }, [sabotageState, handleRescueSabotage]);

  // Sync Barnaby's mood when viewing the Reviews tab based on decoded average rating (Drop 5)
  useEffect(() => {
    if (activePage === 'reviews' && sabotageState !== 'active') {
      const targetMood: MascotMood =
        averageLegacyRating >= 4 ? 'HAPPY' : averageLegacyRating >= 3 ? 'BORED' : 'ANNOYED';
      speakBarnaby(
        `Decoded all 5 legacy reviews! Our average is ${averageLegacyRating}/5 stars—looking sharp!`,
        { bypassRateLimit: true, newMood: targetMood }
      );
    }
  }, [activePage, averageLegacyRating, sabotageState, speakBarnaby]);

  // Filtered & Sorted Items for Explore Marketplace
  const filteredItems = useMemo(() => {
    const todayStr = getRelativeDateStr(0);
    return items
      .filter((item) => {
        if (item.isPaused && item.ownerId !== currentUser.id) return false;
        if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
        if (onlyFreeToBorrow && item.dailyFee > 0) return false;
        if (onlyAvailableNow && isDateBlocked(todayStr, item.bookedRanges)) return false;

        if (searchQuery.trim() !== '') {
          const q = searchQuery.toLowerCase();
          const owner = users.find((u) => u.id === item.ownerId);
          const matchTitle = item.title.toLowerCase().includes(q);
          const matchBrand = item.brandModel.toLowerCase().includes(q);
          const matchDesc = item.description.toLowerCase().includes(q);
          const matchHood = item.neighborhood.toLowerCase().includes(q);
          const matchCat = item.category.toLowerCase().includes(q);
          const matchOwner = owner ? owner.name.toLowerCase().includes(q) : false;
          if (!matchTitle && !matchBrand && !matchDesc && !matchHood && !matchCat && !matchOwner) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'rating') return b.rating - a.rating;
        if (sortBy === 'deposit-low') return a.refundableDeposit - b.refundableDeposit;
        if (sortBy === 'distance') {
          const distA = users.find((u) => u.id === a.ownerId)?.distanceMiles ?? 1;
          const distB = users.find((u) => u.id === b.ownerId)?.distanceMiles ?? 1;
          return distA - distB;
        }
        return b.borrowCount - a.borrowCount;
      });
  }, [items, selectedCategory, searchQuery, onlyFreeToBorrow, onlyAvailableNow, sortBy, users, currentUser.id]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: items.filter((i) => !i.isPaused).length };
    for (const cat of CATEGORIES) {
      if (cat.name !== 'All') {
        counts[cat.name] = items.filter((i) => !i.isPaused && i.category === cat.name).length;
      }
    }
    return counts;
  }, [items]);

  // ============================================================================
  // CORE WORKFLOW HANDLERS (WITH DROP 8 SMUG VALIDATION ROASTS)
  // ============================================================================

  const handleCreateBorrowRequest = (
    item: ToolItem,
    startDate: string,
    endDate: string,
    borrowerEmail: string,
    message: string
  ): string | null => {
    const todayStr = getRelativeDateStr(0);

    // Drop 8 Validation Checks
    if (!startDate || !endDate) {
      const roast = 'Empty dates? Time travel isn’t supported yet. Pick both a pickup and return date!';
      speakBarnaby(roast, { bypassRateLimit: true, newMood: 'SMUG' });
      return roast;
    }
    if (startDate < todayStr) {
      const roast = 'Trying to borrow a drill yesterday? Unless you own a DeLorean, pick today or a future date!';
      speakBarnaby(roast, { bypassRateLimit: true, newMood: 'SMUG' });
      return roast;
    }
    if (endDate < startDate) {
      const roast = 'Returning it BEFORE you pick it up? Quantum mechanics says no. Make Return Date >= Pickup Date.';
      speakBarnaby(roast, { bypassRateLimit: true, newMood: 'SMUG' });
      return roast;
    }
    if (!borrowerEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(borrowerEmail.trim())) {
      const roast = 'That’s not an email, that’s a cry for help. Try neighbor@example.com so we can send your lockbox code!';
      speakBarnaby(roast, { bypassRateLimit: true, newMood: 'SMUG' });
      return roast;
    }

    const totalDays = calculateDaysInclusive(startDate, endDate);
    const hasConflict = item.bookedRanges.some((r) =>
      doRangesOverlap(startDate, endDate, r.startDate, r.endDate)
    );
    if (hasConflict) {
      const roast = 'Those dates are already spoken for! Pick unblocked green/white days on the calendar.';
      speakBarnaby(roast, { bypassRateLimit: true, newMood: 'SMUG' });
      return roast;
    }

    const newReq: BorrowRequest = {
      id: 'req-' + Date.now(),
      itemId: item.id,
      borrowerId: currentUser.id,
      ownerId: item.ownerId,
      borrowerEmail: borrowerEmail.trim(),
      startDate,
      endDate,
      totalDays,
      totalDeposit: item.refundableDeposit,
      totalFee: item.dailyFee * totalDays,
      message: message.trim() || `Hi! I'd love to borrow your ${item.title} for ${totalDays} day(s).`,
      status: 'pending',
      createdAt: getRelativeDateStr(0),
    };

    setRequests((prev) => [newReq, ...prev]);
    setSelectedItemId(null);
    setActivePage('dashboard');
    setDashboardTab('borrowing');

    const owner = users.find((u) => u.id === item.ownerId);
    speakBarnaby(
      `Clean submission! Request dispatched to ${owner?.name || 'the owner'}. Now that’s textbook torque!`,
      { bypassRateLimit: true, newMood: 'HAPPY' }
    );
    addToast(
      'Borrow Request Sent!',
      `Sent to ${owner?.name || 'owner'} for ${formatDisplayDate(startDate)} – ${formatDisplayDate(endDate)}.`,
      'success'
    );
    return null;
  };

  const handleRequestDecision = (requestId: string, decision: 'approved' | 'declined') => {
    const req = requests.find((r) => r.id === requestId);
    if (!req) return;
    const item = items.find((i) => i.id === req.itemId);
    const borrower = users.find((u) => u.id === req.borrowerId);

    if (decision === 'approved' && item) {
      const conflict = item.bookedRanges.some((r) =>
        doRangesOverlap(req.startDate, req.endDate, r.startDate, r.endDate)
      );
      if (conflict) {
        addToast('Schedule Conflict', 'Another approved booking overlaps with these dates.', 'error');
        return;
      }
      setItems((prev) =>
        prev.map((it) =>
          it.id === item.id
            ? {
                ...it,
                bookedRanges: [
                  ...it.bookedRanges,
                  {
                    startDate: req.startDate,
                    endDate: req.endDate,
                    requestId: req.id,
                    borrowerName: borrower?.name || 'Neighbor',
                  },
                ],
              }
            : it
        )
      );
    }

    setRequests((prev) =>
      prev.map((r) => (r.id === requestId ? { ...r, status: decision } : r))
    );
    addToast(
      decision === 'approved' ? 'Request Approved!' : 'Request Declined',
      decision === 'approved'
        ? `Dates (${formatDisplayDate(req.startDate)} – ${formatDisplayDate(req.endDate)}) reserved on your item's calendar.`
        : `You declined the request from ${borrower?.name || 'the borrower'}.`,
      decision === 'approved' ? 'success' : 'info'
    );
  };

  const handleUpdateLifecycle = (
    requestId: string,
    nextStatus: 'cancelled' | 'active' | 'returned',
    ratingGiven?: number
  ) => {
    const req = requests.find((r) => r.id === requestId);
    if (!req) return;

    if (nextStatus === 'cancelled' || nextStatus === 'returned') {
      setItems((prev) =>
        prev.map((it) =>
          it.id === req.itemId
            ? {
                ...it,
                borrowCount: nextStatus === 'returned' ? it.borrowCount + 1 : it.borrowCount,
                bookedRanges: it.bookedRanges.filter((br) => br.requestId !== req.id),
              }
            : it
        )
      );
    }

    setRequests((prev) =>
      prev.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: nextStatus,
              reviewLeft: nextStatus === 'returned' ? true : r.reviewLeft,
              ratingGiven: ratingGiven ?? r.ratingGiven,
            }
          : r
      )
    );

    if (nextStatus === 'active') {
      addToast('Marked as Picked Up', 'Enjoy your project! Remember to return on time.', 'success');
    } else if (nextStatus === 'returned') {
      addToast(
        'Item Returned & Deposit Released!',
        `Refundable deposit of $${req.totalDeposit} released back to you.`,
        'success'
      );
    } else if (nextStatus === 'cancelled') {
      addToast('Request Cancelled', 'Your borrow request has been cancelled.', 'info');
    }
  };

  const handleAddNewItem = (
    newItemData: Omit<
      ToolItem,
      'id' | 'ownerId' | 'rating' | 'borrowCount' | 'isPaused' | 'bookedRanges' | 'createdAt'
    >
  ) => {
    const created: ToolItem = {
      ...newItemData,
      id: 'item-' + Date.now(),
      ownerId: currentUser.id,
      rating: 5.0,
      borrowCount: 0,
      isPaused: false,
      bookedRanges: [],
      createdAt: getRelativeDateStr(0),
    };

    setItems((prev) => [created, ...prev]);
    setUsers((prev) =>
      prev.map((u) =>
        u.id === currentUser.id ? { ...u, itemsSharedCount: u.itemsSharedCount + 1 } : u
      )
    );
    setActivePage('explore');
    setSelectedCategory('All');
    speakBarnaby(
      `Magnificent! "${created.title}" is officially listed! Your neighbors are going to love you.`,
      { bypassRateLimit: true, newMood: 'HAPPY' }
    );
    addToast(
      'Listed on BorrowBetter!',
      `"${created.title}" is now live for neighbors in ${created.neighborhood}.`,
      'success'
    );
  };

  const handleToggleItemPause = (itemId: string) => {
    setItems((prev) =>
      prev.map((it) => (it.id === itemId ? { ...it, isPaused: !it.isPaused } : it))
    );
    addToast('Listing Visibility Updated', 'Your item availability status was updated.', 'info');
  };

  const handleDeleteItem = (itemId: string) => {
    const hasActiveBookings = requests.some(
      (r) => r.itemId === itemId && (r.status === 'approved' || r.status === 'active')
    );
    if (hasActiveBookings) {
      addToast(
        'Cannot Delete Active Item',
        'Please wait until current approved/active borrows are returned.',
        'error'
      );
      return;
    }
    setItems((prev) => prev.filter((it) => it.id !== itemId));
    addToast('Listing Removed', 'The item has been removed from your shed.', 'info');
  };

  const handleRegisterUser = (name: string, email: string, neighborhood: string, bio: string) => {
    const cleanName = name.trim();
    if (!cleanName) return;
    const initials = cleanName
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);

    const newUser: UserProfile = {
      id: 'user-' + Date.now(),
      name: cleanName,
      handle: '@' + cleanName.toLowerCase().replace(/[^a-z0-9]/g, ''),
      email: email.trim() || 'neighbor@borrowbetter.org',
      neighborhood: neighborhood.trim() || 'Cedar Park North',
      distanceMiles: 0.2,
      avatarInitials: initials || 'NB',
      avatarBg: '#1B4332',
      verified: true,
      rating: 5.0,
      reviewsCount: 1,
      itemsSharedCount: 0,
      joinedDate: 'December 2026',
      bio: bio.trim() || 'Excited to borrow and share tools with the neighborhood!',
    };

    setUsers((prev) => [...prev, newUser]);
    setCurrentUserId(newUser.id);
    setShowAuthModal(false);
    speakBarnaby(`Welcome aboard, ${newUser.name}! Verified and ready to borrow!`, {
      bypassRateLimit: true,
      newMood: 'HAPPY',
    });
    addToast(`Welcome, ${newUser.name}!`, 'Your verified neighbor profile is ready.', 'success');
  };

  const handleInterviewComplete = (won: boolean) => {
    setInterviewRecord((prev) => {
      const updated = {
        wins: prev.wins + (won ? 1 : 0),
        losses: prev.losses + (won ? 0 : 1),
      };
      try {
        localStorage.setItem('bb_interview_record', JSON.stringify(updated));
      } catch {}
      return updated;
    });

    if (won) {
      setCeoUnlocked(true);
      try {
        localStorage.setItem('bb_ceo_unlocked', 'true');
      } catch {}
      speakBarnaby(
        'I DID IT! Chad Ledger offered me the corner office, and I unlocked my CEO Top Hat!',
        { bypassRateLimit: true, newMood: 'HAPPY' }
      );
    } else {
      speakBarnaby(
        'Phew, glad I didn’t take that soul-crushing corporate gig anyway. Community sharing forever!',
        { bypassRateLimit: true, newMood: 'ANNOYED' }
      );
    }
  };

  // ============================================================================
  // RENDER
  // ============================================================================

  return (
    <div
      className={`min-h-screen flex flex-col transition-colors duration-300 ${
        era === '1999'
          ? 'bg-[#C0C0C0] text-black font-["Comic_Sans_MS",_"Times_New_Roman",_serif]'
          : era === '2010'
          ? 'bg-gradient-to-b from-[#DCEEFB] via-[#F0F7FF] to-[#D9E2EC] text-slate-900 font-sans'
          : era === '2077'
          ? 'bg-[#050816] text-cyan-100 font-mono'
          : 'bg-[#F8F7F2] text-[#14281D] font-sans'
      } ${sabotageState === 'active' ? 'sabotage-active' : sabotageState === 'rescuing' ? 'sabotage-rescuing' : ''}`}
    >
      {/* GLOBAL CSS FOR 3D MASCOT, ERAS, AND SABOTAGE ANIMATIONS */}
      <style>{`
        @keyframes barnabyBounce {
          0%, 100% { transform: translateY(0); }
          40% { transform: translateY(-14px) scale(1.06); }
          70% { transform: translateY(-4px); }
        }
        @keyframes barnabyFloat {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-5px); }
        }
        @keyframes barnabyShake {
          0%, 100% { transform: translateX(0) rotate(0deg); }
          25% { transform: translateX(-4px) rotate(-4deg); }
          75% { transform: translateX(4px) rotate(4deg); }
        }
        @keyframes marqueeScroll {
          0% { transform: translateX(100%); }
          100% { transform: translateX(-100%); }
        }
        @keyframes sabotageCrack1 {
          0% { transform: none; }
          100% { transform: rotate(-3.5deg) translateY(14px); filter: contrast(1.1); }
        }
        @keyframes sabotageCrack2 {
          0% { transform: none; }
          100% { transform: rotate(4deg) translateY(22px) translateX(-8px); }
        }
        @keyframes sabotageDrop {
          0% { transform: none; }
          100% { transform: rotate(-6deg) translateY(36px); opacity: 0.88; }
        }
        .sabotage-active .sabotage-target-1 {
          animation: sabotageCrack1 1.4s cubic-bezier(.36,.07,.19,.97) forwards;
          outline: 3px dashed #ef4444;
        }
        .sabotage-active .sabotage-target-2 {
          animation: sabotageCrack2 1.8s cubic-bezier(.36,.07,.19,.97) forwards;
          outline: 3px dashed #f59e0b;
        }
        .sabotage-active .sabotage-target-3 {
          animation: sabotageDrop 2.2s cubic-bezier(.36,.07,.19,.97) forwards;
        }
        .sabotage-rescuing .sabotage-target-1 {
          animation: sabotageCrack1 1.1s ease-out reverse forwards;
        }
        .sabotage-rescuing .sabotage-target-2 {
          animation: sabotageCrack2 1.1s ease-out reverse forwards;
        }
        .sabotage-rescuing .sabotage-target-3 {
          animation: sabotageDrop 1.1s ease-out reverse forwards;
        }
        /* Era 1999 retro overrides */
        body.era-1999 {
          background-image: radial-gradient(#808080 1px, transparent 1px);
          background-size: 16px 16px;
        }
      `}</style>

      {/* DROP 7: SECURITY GATEKEEPER RIDDLE OVERLAY */}
      {!gateUnlocked && (
        <SecurityGateModal
          onUnlock={() => {
            setGateUnlocked(true);
            speakBarnaby(
              'Access granted! Welcome to BorrowBetter—your neighbor’s shed is officially open!',
              { bypassRateLimit: true, newMood: 'HAPPY' }
            );
          }}
        />
      )}

      {/* DROP 6: BUYMORE MEGACORP RIVAL TAKEOVER BANNER */}
      {sabotageState === 'active' && (
        <div className="bg-gradient-to-r from-red-900 via-red-700 to-amber-700 text-white px-4 py-3.5 border-b-4 border-amber-400 shadow-2xl z-40">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-400 text-red-950 flex items-center justify-center font-black text-lg shrink-0">
                💰
              </div>
              <div>
                <div className="text-xs sm:text-sm font-black uppercase tracking-wider text-amber-300">
                  ⚠️ BUYMORE MEGACORP HOSTILE TAKEOVER — "Don't worry, we fixed it!"
                </div>
                <p className="text-xs text-white/95">
                  Chad Ledger says: “Why borrow a drill for free when you can finance 4 of them at 29.9% APR? Your rusty wrench is caged!”
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRescueSabotage}
              className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-red-950 text-xs font-black shrink-0 shadow-md"
            >
              Type "BOLT" or Click to Rescue Barnaby 🔑
            </button>
          </div>
        </div>
      )}

      {/* DROP 4: 1999 RETRO MARQUEE & HIT COUNTER */}
      {era === '1999' && (
        <div className="bg-[#000080] text-[#FFFF00] border-b-2 border-black py-1.5 px-3 overflow-hidden">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 text-xs font-bold">
            <div className="overflow-hidden flex-1">
              <div className="whitespace-nowrap animate-[marqueeScroll_16s_linear_infinite]">
                *** WELCOME TO BORROWBETTER 1999!!! BEST VIEWED IN NETSCAPE NAVIGATOR 4.0 AT 800x600 *** SHARE POWER TOOLS ON THE INFORMATION SUPERHIGHWAY ***
              </div>
            </div>
            <span className="bg-black text-[#00FF00] px-2.5 py-0.5 border border-white shrink-0 font-mono">
              You are visitor #000042
            </span>
          </div>
        </div>
      )}

      {/* TOP NAVIGATION BAR */}
      <header
        className={`sticky top-0 z-30 border-b transition-all sabotage-target-1 ${
          era === '1999'
            ? 'bg-[#C0C0C0] border-b-4 border-black'
            : era === '2010'
            ? 'bg-gradient-to-b from-white via-[#F0F7FF] to-[#D9E8F5] border-sky-300 shadow-md'
            : era === '2077'
            ? 'bg-[#090D24]/95 backdrop-blur-md border-cyan-500/40 shadow-[0_4px_20px_rgba(34,211,238,0.15)]'
            : 'bg-white/95 backdrop-blur-md border-[#E5E2D9] shadow-2xs'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 sm:h-20 gap-2">
            {/* Brand Logo */}
            <button
              onClick={() => {
                setActivePage('explore');
                setSelectedItemId(null);
              }}
              className="flex items-center gap-2.5 text-left group focus:outline-none shrink-0"
            >
              <div
                className={`w-10 h-10 flex items-center justify-center text-white shadow-sm transition-colors ${
                  era === '1999'
                    ? 'bg-[#008000] rounded-none border-2 border-black'
                    : era === '2010'
                    ? 'rounded-2xl bg-gradient-to-b from-[#40916C] to-[#1B4332] border border-white shadow-md'
                    : era === '2077'
                    ? 'rounded-xl bg-cyan-500/20 border border-cyan-400 text-cyan-300 shadow-[0_0_12px_#22d3ee]'
                    : 'rounded-xl bg-[#1B4332] group-hover:bg-[#2D6A4F]'
                }`}
              >
                <HeartHandshake className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`text-lg sm:text-xl font-bold tracking-tight block leading-none ${
                      era === '2077' ? 'text-cyan-300' : 'text-[#1B4332]'
                    }`}
                  >
                    Borrow<span className={era === '2077' ? 'text-fuchsia-400' : 'text-[#40916C]'}>Better</span>
                  </span>
                  {era === '2010' && (
                    <span className="px-1.5 py-0.5 text-[9px] font-black uppercase rounded-full bg-gradient-to-b from-amber-300 to-orange-500 text-white shadow-xs">
                      Web 2.0 Beta
                    </span>
                  )}
                  {ceoUnlocked && (
                    <span className="hidden xl:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold">
                      <Crown className="w-3 h-3 text-amber-600" /> Employee of the Month
                    </span>
                  )}
                </div>
                <span
                  className={`text-[10px] font-medium tracking-wide ${
                    era === '2077' ? 'text-cyan-400/70' : 'text-[#52665A]'
                  }`}
                >
                  NEIGHBORHOOD TOOL LIBRARY
                </span>
              </div>
            </button>

            {/* Desktop Navigation Links */}
            <nav
              className={`hidden lg:flex items-center gap-1 p-1.5 border ${
                era === '1999'
                  ? 'bg-[#DFDFDF] border-2 border-black rounded-none'
                  : era === '2010'
                  ? 'bg-gradient-to-b from-slate-100 to-slate-200 rounded-2xl border-slate-300 shadow-inner'
                  : era === '2077'
                  ? 'bg-[#0F172A] rounded-2xl border-cyan-500/40'
                  : 'bg-[#F8F7F2] rounded-2xl border-[#E6E3DA]'
              }`}
            >
              {[
                { id: 'explore', label: 'Explore Tools' },
                { id: 'list-item', label: '+ List an Item' },
                { id: 'dashboard', label: 'Dashboard', badge: pendingIncomingCount },
                { id: 'reviews', label: 'Reviews' },
                { id: 'interview', label: 'Rival Interview', highlight: true },
                { id: 'how-it-works', label: 'How It Works' },
              ].map((nav) => {
                const isActive = activePage === nav.id;
                return (
                  <button
                    key={nav.id}
                    onClick={() => setActivePage(nav.id as any)}
                    className={`px-3 py-2 text-xs font-bold transition-all flex items-center gap-1.5 ${
                      era === '1999' ? 'rounded-none' : 'rounded-xl'
                    } ${
                      isActive
                        ? era === '2077'
                          ? 'bg-cyan-500 text-slate-950 shadow-[0_0_12px_#22d3ee]'
                          : 'bg-[#1B4332] text-white shadow-xs'
                        : nav.highlight
                        ? era === '2077'
                          ? 'text-fuchsia-300 hover:bg-fuchsia-950/50'
                          : 'text-amber-900 bg-amber-100/70 hover:bg-amber-200/70'
                        : era === '2077'
                        ? 'text-cyan-200 hover:bg-white/10'
                        : 'text-[#3A4F43] hover:text-[#1B4332] hover:bg-white/70'
                    }`}
                  >
                    {nav.id === 'interview' && <Swords className="w-3.5 h-3.5" />}
                    <span>{nav.label}</span>
                    {nav.badge ? (
                      <span className="px-1.5 py-0.2 text-[10px] font-bold rounded-full bg-[#D97706] text-white">
                        {nav.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>

            {/* Right User Account Switcher */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowAuthModal(true)}
                className={`flex items-center gap-2 pl-2 pr-3 py-1.5 border transition-all ${
                  era === '1999'
                    ? 'bg-white border-2 border-black rounded-none'
                    : era === '2077'
                    ? 'bg-[#0F172A] border-cyan-500/50 rounded-2xl text-cyan-200'
                    : 'bg-[#F8F7F2] hover:bg-[#EFECE3] border-[#DFDCD2] rounded-2xl'
                }`}
                title="Switch Neighbor Account or Sign Up"
              >
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center text-white text-xs font-bold shadow-xs"
                  style={{ backgroundColor: currentUser.avatarBg }}
                >
                  {currentUser.avatarInitials}
                </div>
                <div className="hidden sm:block text-left">
                  <div
                    className={`text-xs font-bold flex items-center gap-1 ${
                      era === '2077' ? 'text-cyan-200' : 'text-[#1B4332]'
                    }`}
                  >
                    {currentUser.name}
                    <ShieldCheck className="w-3.5 h-3.5 text-[#2D6A4F]" />
                  </div>
                  <div className="text-[10px] font-medium opacity-70">Switch Neighbor</div>
                </div>
                <Users className="w-4 h-4 text-[#2D6A4F]" />
              </button>

              {/* Mobile Hamburger */}
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="lg:hidden p-2.5 rounded-xl bg-[#F8F7F2] border border-[#E5E2D9] text-[#1B4332]"
                aria-label="Toggle Menu"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Mobile Dropdown Nav */}
          {mobileMenuOpen && (
            <div className="lg:hidden pb-4 pt-2 border-t border-[#E5E2D9] grid grid-cols-2 gap-1.5">
              {[
                { id: 'explore', label: 'Explore Tools' },
                { id: 'list-item', label: '+ List an Item' },
                { id: 'dashboard', label: `Dashboard (${pendingIncomingCount})` },
                { id: 'reviews', label: 'Decoded Reviews' },
                { id: 'interview', label: '⚔️ Rival Interview' },
                { id: 'how-it-works', label: 'How It Works' },
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    setActivePage(item.id as any);
                    setMobileMenuOpen(false);
                  }}
                  className={`text-left px-3.5 py-2.5 rounded-xl text-xs font-bold ${
                    activePage === item.id
                      ? 'bg-[#1B4332] text-white'
                      : 'bg-[#F8F7F2] text-[#1B4332]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {/* ACTIVE DEMO & DROP 4 TIME-MACHINE SWITCHER BAR */}
      <div
        className={`text-xs py-2 px-4 border-b ${
          era === '1999'
            ? 'bg-black text-[#00FF00] border-white'
            : era === '2010'
            ? 'bg-gradient-to-r from-[#1E3A8A] via-[#2563EB] to-[#1D4ED8] text-white border-sky-300'
            : era === '2077'
            ? 'bg-[#090D24] text-cyan-300 border-fuchsia-500/40'
            : 'bg-[#1B4332] text-white/95 border-[#2D6A4F]'
        }`}
      >
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          {/* Quick Neighbor Role Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-[#74C69D] animate-pulse" />
            <span>
              Signed in as <strong>{currentUser.name}</strong>
            </span>
            <div className="flex items-center gap-1 ml-1">
              {users.map((u) => (
                <button
                  key={u.id}
                  onClick={() => {
                    setCurrentUserId(u.id);
                    addToast(`Switched to ${u.name}`, `Viewing as ${u.neighborhood}`, 'info');
                  }}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition-colors ${
                    u.id === currentUser.id
                      ? 'bg-white text-[#1B4332]'
                      : 'bg-white/15 text-white hover:bg-white/25'
                  }`}
                >
                  {u.name.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>

          {/* DROP 4: TIME-MACHINE ERA SWITCHER + DROP 7 GATE LOCK */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold opacity-85 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> Time Machine:
            </span>
            {(['1999', '2010', '2077', 'now'] as EraMode[]).map((eraOption) => (
              <button
                key={eraOption}
                onClick={() => setEra(eraOption)}
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase transition-all ${
                  era === eraOption
                    ? eraOption === '2077'
                      ? 'bg-fuchsia-500 text-white shadow-[0_0_10px_#d946ef]'
                      : 'bg-amber-300 text-black'
                    : 'bg-white/15 text-white hover:bg-white/25'
                }`}
              >
                {eraOption === 'now' ? 'Now' : eraOption}
              </button>
            ))}

            <button
              onClick={() => setGateUnlocked(false)}
              title="Test Drop 7 Security Gatekeeper Riddle"
              className="ml-1 px-2.5 py-0.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-[10px] font-bold flex items-center gap-1"
            >
              <Lock className="w-3 h-3" /> Gate
            </button>
          </div>
        </div>
      </div>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1">
        {activePage === 'explore' && (
          <ExplorePage
            items={filteredItems}
            users={users}
            currentUser={currentUser}
            era={era}
            selectedCategory={selectedCategory}
            setSelectedCategory={setSelectedCategory}
            categoryCounts={categoryCounts}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            onlyFreeToBorrow={onlyFreeToBorrow}
            setOnlyFreeToBorrow={setOnlyFreeToBorrow}
            onlyAvailableNow={onlyAvailableNow}
            setOnlyAvailableNow={setOnlyAvailableNow}
            sortBy={sortBy}
            setSortBy={setSortBy}
            decodedReviews={decodedReviews}
            averageLegacyRating={averageLegacyRating}
            onSelectItem={(item) => setSelectedItemId(item.id)}
            onNavigateList={() => setActivePage('list-item')}
            onNavigateInterview={() => setActivePage('interview')}
            onNavigateReviews={() => setActivePage('reviews')}
          />
        )}

        {activePage === 'how-it-works' && (
          <HowItWorksPage
            era={era}
            onStartExploring={() => setActivePage('explore')}
            onStartListing={() => setActivePage('list-item')}
          />
        )}

        {activePage === 'list-item' && (
          <ListItemPage
            currentUser={currentUser}
            era={era}
            onSubmitItem={handleAddNewItem}
            onValidationRoast={(roast) =>
              speakBarnaby(roast, { bypassRateLimit: true, newMood: 'SMUG' })
            }
            onRunawayDodge={(attempt) => {
              const lines = [
                'Whoa! Too slow! Catch me if you can!',
                'Nope! Over here now! My reflexes are calibrated in millimeters!',
                'Strike three! One more try and I’ll stop dodging... maybe.',
              ];
              speakBarnaby(lines[attempt - 1] || lines[0], {
                bypassRateLimit: true,
                newMood: 'ANNOYED',
              });
            }}
            onCancel={() => setActivePage('explore')}
          />
        )}

        {activePage === 'dashboard' && (
          <DashboardPage
            currentUser={currentUser}
            users={users}
            items={items}
            requests={requests}
            activeTab={dashboardTab}
            setActiveTab={setDashboardTab}
            onDecision={handleRequestDecision}
            onUpdateLifecycle={handleUpdateLifecycle}
            onTogglePause={handleToggleItemPause}
            onDeleteItem={handleDeleteItem}
            onInspectItem={(id) => setSelectedItemId(id)}
            onNavigateList={() => setActivePage('list-item')}
            onNavigateExplore={() => setActivePage('explore')}
          />
        )}

        {activePage === 'reviews' && (
          <LegacyReviewsPage
            reviews={decodedReviews}
            averageRating={averageLegacyRating}
            era={era}
          />
        )}

        {activePage === 'interview' && (
          <RivalInterviewPage
            era={era}
            record={interviewRecord}
            ceoUnlocked={ceoUnlocked}
            onMoodChange={(m) => setMascotMood(m)}
            onSpeak={(txt) => speakBarnaby(txt, { bypassRateLimit: true })}
            onComplete={handleInterviewComplete}
          />
        )}
      </main>

      {/* FOOTER WITH POSTGRESQL SCHEMA & SABOTAGE TRIGGER */}
      <footer
        className={`mt-16 border-t sabotage-target-3 ${
          era === '2077'
            ? 'bg-[#090D24] border-cyan-500/30 text-cyan-200'
            : era === '1999'
            ? 'bg-[#C0C0C0] border-t-4 border-black text-black'
            : 'bg-white border-[#E5E2D9]'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-center">
            <div>
              <div className="flex items-center gap-2 font-bold text-lg">
                <HeartHandshake className="w-5 h-5 text-[#2D6A4F]" />
                <span>BorrowBetter</span>
              </div>
              <p className="text-sm opacity-75 mt-2 max-w-sm">
                Building greener, more connected neighborhoods by sharing the tools and appliances we only use a few times a year.
              </p>
            </div>

            <div className="flex flex-wrap gap-5 text-sm font-medium md:justify-center">
              <button onClick={() => setActivePage('explore')} className="hover:underline">
                Browse Catalog
              </button>
              <button onClick={() => setActivePage('reviews')} className="hover:underline">
                Decoded Reviews
              </button>
              <button onClick={() => setActivePage('interview')} className="hover:underline">
                Rival Interview
              </button>
              <button onClick={() => setActivePage('dashboard')} className="hover:underline">
                Dashboard
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 md:justify-end">
              <button
                onClick={() => {
                  if (sabotageState === 'idle') {
                    setSabotageState('active');
                    speakBarnaby(
                      'MAYDAY! BuyMore MegaCorp is smashing the site and locked me in a cage! Type "BOLT" or click the golden key!',
                      { bypassRateLimit: true, newMood: 'SCARED' }
                    );
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-800 border border-red-200 text-xs font-bold transition-colors"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Test Sabotage</span>
              </button>

              <button
                onClick={() => setShowBlueprintModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F8F7F2] hover:bg-[#EAE7DC] text-[#1B4332] border border-[#DCD8CC] text-xs font-semibold transition-colors"
              >
                <Database className="w-4 h-4 text-[#2D6A4F]" />
                <span>PostgreSQL Schema</span>
              </button>
            </div>
          </div>

          <div className="border-t border-current/10 mt-8 pt-6 flex flex-col sm:flex-row items-center justify-between text-xs opacity-75 gap-2">
            <span>© 2026 BorrowBetter Community Sharing Platform. Verified Neighborhood Network.</span>
            <span>Estimated 1,420 kg CO₂ saved locally this season</span>
          </div>
        </div>
      </footer>

      {/* ITEM DETAIL & DATE AVAILABILITY BOOKING MODAL */}
      {selectedItem && (
        <ItemDetailModal
          item={selectedItem}
          owner={users.find((u) => u.id === selectedItem.ownerId) || users[0]}
          currentUser={currentUser}
          onClose={() => setSelectedItemId(null)}
          onSubmitRequest={handleCreateBorrowRequest}
          onRunawayDodge={(attempt) => {
            const lines = [
              'Hey! That borrow button has commitment issues—chase it again!',
              'Missed again! Are you sure you’re going to return that tool on time?',
              'One more hop! Almost got it...',
            ];
            speakBarnaby(lines[attempt - 1] || lines[0], {
              bypassRateLimit: true,
              newMood: 'ANNOYED',
            });
          }}
          onSwitchAccount={() => {
            setSelectedItemId(null);
            setShowAuthModal(true);
          }}
        />
      )}

      {/* ACCOUNT SWITCHER & NEW MEMBER SIGNUP MODAL */}
      {showAuthModal && (
        <AuthSwitcherModal
          users={users}
          currentUser={currentUser}
          onSelectUser={(id) => {
            setCurrentUserId(id);
            setShowAuthModal(false);
            const u = users.find((user) => user.id === id);
            if (u) addToast(`Signed in as ${u.name}`, `Neighborhood: ${u.neighborhood}`, 'success');
          }}
          onRegisterUser={handleRegisterUser}
          onValidationRoast={(roast) =>
            speakBarnaby(roast, { bypassRateLimit: true, newMood: 'SMUG' })
          }
          onClose={() => setShowAuthModal(false)}
        />
      )}

      {/* FULL-STACK POSTGRESQL SCHEMA & NODE.JS EXPRESS API BLUEPRINT MODAL */}
      {showBlueprintModal && (
        <BackendBlueprintModal onClose={() => setShowBlueprintModal(false)} />
      )}

      {/* PERSISTENT BARNABY BOLT 3D MASCOT & SPEECH BUBBLE */}
      {gateUnlocked && (
        <BarnabyMascotWidget
          mood={mascotMood}
          era={era}
          bubbleText={bubbleText}
          bubbleVisible={bubbleVisible}
          ceoUnlocked={ceoUnlocked}
          sabotageState={sabotageState}
          onRescueClick={handleRescueSabotage}
          onPetMascot={() => {
            if (sabotageState === 'active') {
              handleRescueSabotage();
            } else {
              speakBarnaby(
                'Careful, I’m calibrated to 45 Newton-meters! Ready whenever you are!',
                { bypassRateLimit: true, newMood: 'HAPPY' }
              );
            }
          }}
        />
      )}

      {/* TOAST NOTIFICATION STACK */}
      <div className="fixed bottom-4 left-4 z-40 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto rounded-2xl p-4 shadow-lg border bg-white flex items-start gap-3 transition-all ${
              toast.type === 'error'
                ? 'border-red-200'
                : toast.type === 'info'
                ? 'border-[#D5D1C5]'
                : 'border-[#B7E4C7]'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            ) : toast.type === 'info' ? (
              <Info className="w-5 h-5 text-[#2D6A4F] shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-[#2D6A4F] shrink-0 mt-0.5" />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-[#14281D]">{toast.title}</p>
              {toast.description && (
                <p className="text-xs text-[#52665A] mt-0.5 leading-relaxed">{toast.description}</p>
              )}
            </div>
            <button
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              className="text-[#7B8E83] hover:text-[#14281D]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// DROP 7: SECURITY GATEKEEPER RIDDLE MODAL
// ============================================================================

function SecurityGateModal({ onUnlock }: { onUnlock: () => void }) {
  const [riddleIdx, setRiddleIdx] = useState(0);
  const [answer, setAnswer] = useState('');
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);
  const [feedbackMsg, setFeedbackMsg] = useState(
    'HALT! Barnaby Bolt on Security Duty! Prove you’re a true neighbor and not a BuyMore MegaCorp bot.'
  );

  const currentRiddle = SECURITY_RIDDLES[riddleIdx];

  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setLockoutSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setWrongAttempts(0);
          setFeedbackMsg('Lockout expired! Let’s try that again—think sharp!');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutSeconds]);

  const handleCheck = (e: React.FormEvent) => {
    e.preventDefault();
    if (lockoutSeconds > 0) return;

    const clean = answer.trim().toLowerCase();
    const isCorrect = currentRiddle.answers.some((valid) => clean.includes(valid));

    if (isCorrect) {
      onUnlock();
      return;
    }

    const nextWrong = wrongAttempts + 1;
    setWrongAttempts(nextWrong);
    const rejectionLine =
      GATE_REJECTION_LINES[(nextWrong - 1) % GATE_REJECTION_LINES.length];

    if (nextWrong >= 3) {
      setLockoutSeconds(15);
      setFeedbackMsg(
        '3 STRIKES! Security lockdown engaged for 15 seconds while I cool my sockets!'
      );
    } else {
      setFeedbackMsg(`${rejectionLine} (${3 - nextWrong} attempt(s) left before lockout)`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0E2118]/90 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border-2 border-[#2D6A4F]">
        <div className="bg-[#1B4332] text-white px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-400 text-[#1B4332] flex items-center justify-center font-black shadow-sm">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-[#95D5B2]">
                BorrowBetter Neighborhood Security
              </span>
              <h2 className="text-lg font-extrabold">Officer Barnaby Bolt’s Gate</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setRiddleIdx((prev) => (prev + 1) % SECURITY_RIDDLES.length);
              setAnswer('');
            }}
            className="text-xs px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white font-semibold"
          >
            New Riddle
          </button>
        </div>

        <form onSubmit={handleCheck} className="p-6 space-y-5">
          <div className="p-4 rounded-2xl bg-[#F8F7F2] border border-[#DCD8CC] space-y-2">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#2D6A4F]">
              Security Riddle #{riddleIdx + 1}
            </div>
            <p className="text-sm font-bold text-[#14281D] leading-relaxed">
              “{currentRiddle.prompt}”
            </p>
            <p className="text-[11px] text-[#5C7065]">Hint: {currentRiddle.hint}</p>
          </div>

          <div
            className={`p-3.5 rounded-2xl text-xs font-semibold border ${
              lockoutSeconds > 0
                ? 'bg-red-50 border-red-300 text-red-900'
                : wrongAttempts > 0
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : 'bg-[#D8F3DC]/60 border-[#95D5B2] text-[#1B4332]'
            }`}
          >
            {feedbackMsg}
            {lockoutSeconds > 0 && (
              <div className="mt-2 text-base font-black text-red-700">
                ⏳ Locked out: {lockoutSeconds}s remaining
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-[#14281D] mb-1.5">
              Your Answer
            </label>
            <input
              type="text"
              autoFocus
              disabled={lockoutSeconds > 0}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Type your guess here..."
              className="w-full px-4 py-3 rounded-xl bg-[#F8F7F2] border border-[#DCD8CC] text-sm font-semibold text-[#14281D] focus:outline-none focus:border-[#1B4332] disabled:opacity-50"
            />
          </div>

          <button
            type="submit"
            disabled={lockoutSeconds > 0}
            className="w-full py-3.5 rounded-2xl bg-[#1B4332] hover:bg-[#2D6A4F] disabled:bg-gray-400 text-white font-bold text-sm shadow-md transition-colors flex items-center justify-center gap-2"
          >
            <Unlock className="w-4 h-4" />
            <span>{lockoutSeconds > 0 ? `Wait ${lockoutSeconds}s...` : 'Unlock Neighborhood Shed'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}

// ============================================================================
// PAGE 1: EXPLORE MARKETPLACE & HERO + EMBEDDED LEGACY REVIEWS PREVIEW
// ============================================================================

interface ExplorePageProps {
  items: ToolItem[];
  users: UserProfile[];
  currentUser: UserProfile;
  era: EraMode;
  selectedCategory: CategoryType;
  setSelectedCategory: (cat: CategoryType) => void;
  categoryCounts: Record<string, number>;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  onlyFreeToBorrow: boolean;
  setOnlyFreeToBorrow: (val: boolean) => void;
  onlyAvailableNow: boolean;
  setOnlyAvailableNow: (val: boolean) => void;
  sortBy: 'recommended' | 'rating' | 'distance' | 'deposit-low';
  setSortBy: (val: 'recommended' | 'rating' | 'distance' | 'deposit-low') => void;
  decodedReviews: DecodedReview[];
  averageLegacyRating: number;
  onSelectItem: (item: ToolItem) => void;
  onNavigateList: () => void;
  onNavigateInterview: () => void;
  onNavigateReviews: () => void;
}

function ExplorePage({
  items,
  users,
  currentUser,
  era,
  selectedCategory,
  setSelectedCategory,
  categoryCounts,
  searchQuery,
  setSearchQuery,
  onlyFreeToBorrow,
  setOnlyFreeToBorrow,
  onlyAvailableNow,
  setOnlyAvailableNow,
  sortBy,
  setSortBy,
  decodedReviews,
  averageLegacyRating,
  onSelectItem,
  onNavigateList,
  onNavigateInterview,
  onNavigateReviews,
}: ExplorePageProps) {
  const todayStr = getRelativeDateStr(0);

  return (
    <div>
      {/* HERO BANNER */}
      <section
        className={`relative overflow-hidden sabotage-target-2 ${
          era === '1999'
            ? 'bg-[#008080] text-white border-b-4 border-black'
            : era === '2010'
            ? 'bg-gradient-to-b from-[#2D6A4F] via-[#1B4332] to-[#081C15] text-white shadow-xl'
            : era === '2077'
            ? 'bg-gradient-to-br from-[#090D24] via-[#1B1035] to-[#071D2E] text-cyan-100 border-b border-cyan-500/40'
            : 'bg-gradient-to-br from-[#1B4332] via-[#23533E] to-[#2D6A4F] text-white'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/15 backdrop-blur-xs text-xs font-semibold text-[#D8F3DC] border border-white/15">
                <Leaf className="w-3.5 h-3.5 text-[#95D5B2]" />
                <span>Borrow from verified neighbors within 1 mile</span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.12]">
                Why buy a drill for one afternoon when your neighbor has two?
              </h1>
              <p className="text-base sm:text-lg text-[#D8F3DC]/90 max-w-2xl leading-relaxed">
                BorrowBetter connects you with trusted neighbors sharing power tools, kitchen appliances, pressure washers, and outdoor gear—saving money, closet space, and the planet.
              </p>

              {/* Hero Quick Search Bar */}
              <div
                className={`p-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 max-w-2xl ${
                  era === '1999'
                    ? 'bg-white border-4 border-black rounded-none'
                    : era === '2077'
                    ? 'bg-[#0F172A] border border-cyan-400 rounded-2xl shadow-[0_0_20px_rgba(34,211,238,0.25)]'
                    : 'bg-white rounded-2xl shadow-xl'
                }`}
              >
                <div className="flex items-center gap-2.5 px-3 py-2 flex-1">
                  <Search className="w-5 h-5 text-[#2D6A4F] shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search pressure washer, stand mixer, drill, tent..."
                    className={`w-full text-sm focus:outline-none bg-transparent ${
                      era === '2077' ? 'text-cyan-100 placeholder-cyan-500/60' : 'text-[#14281D] placeholder-[#7B8E83]'
                    }`}
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="text-xs text-[#6B7F73] hover:text-[#14281D] font-medium"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <button
                  onClick={() => {
                    const el = document.getElementById('marketplace-grid');
                    el?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={`px-6 py-3 text-sm font-bold transition-colors shrink-0 ${
                    era === '1999'
                      ? 'bg-[#000080] text-yellow-300 border-2 border-black rounded-none'
                      : era === '2077'
                      ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 rounded-xl'
                      : 'rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white'
                  }`}
                >
                  Find Tools
                </button>
              </div>
            </div>

            {/* Trust & Rival Showdown Card */}
            <div className="lg:col-span-5">
              <div
                className={`p-6 sm:p-7 space-y-5 border ${
                  era === '1999'
                    ? 'bg-[#C0C0C0] text-black border-4 border-black rounded-none'
                    : era === '2077'
                    ? 'bg-[#0F172A]/85 border-fuchsia-500/50 rounded-3xl shadow-[0_0_25px_rgba(217,70,239,0.2)]'
                    : 'bg-white/10 backdrop-blur-md border-white/15 rounded-3xl'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider opacity-90">
                    Cedar Park & Maple Grove Hub
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[#74C69D]/20 text-xs font-semibold">
                    100% ID Verified
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-black/15 rounded-2xl p-3.5">
                    <div className="text-2xl sm:text-3xl font-extrabold">$420</div>
                    <div className="text-xs opacity-85 mt-1">Avg. yearly savings</div>
                  </div>
                  <div className="bg-black/15 rounded-2xl p-3.5">
                    <div className="text-2xl sm:text-3xl font-extrabold">{averageLegacyRating}★</div>
                    <div className="text-xs opacity-85 mt-1">Decoded rating</div>
                  </div>
                  <div className="bg-black/15 rounded-2xl p-3.5">
                    <div className="text-2xl sm:text-3xl font-extrabold">0.6mi</div>
                    <div className="text-xs opacity-85 mt-1">Avg. distance</div>
                  </div>
                </div>

                <div className="pt-2 border-t border-white/15 flex flex-wrap items-center justify-between gap-2">
                  <button
                    onClick={onNavigateInterview}
                    className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-red-950 text-xs font-black flex items-center gap-1.5 transition-colors"
                  >
                    <Swords className="w-3.5 h-3.5" />
                    <span>Defend Barnaby in Rival Interview</span>
                  </button>
                  <button
                    onClick={onNavigateList}
                    className="px-3.5 py-2 rounded-xl bg-[#F8F7F2] hover:bg-white text-[#1B4332] text-xs font-bold shrink-0 transition-colors"
                  >
                    + Share Yours
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CATEGORY PILLS & FILTER CONTROLS */}
      <section id="marketplace-grid" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        <div className="flex items-center gap-2 overflow-x-auto pb-3 no-scrollbar">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.name;
            return (
              <button
                key={cat.name}
                onClick={() => setSelectedCategory(cat.name)}
                className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap border transition-all ${
                  era === '1999' ? 'rounded-none border-2 border-black' : 'rounded-2xl'
                } ${
                  active
                    ? era === '2077'
                      ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                      : 'bg-[#1B4332] text-white border-[#1B4332] shadow-sm'
                    : era === '2077'
                    ? 'bg-[#0F172A] text-cyan-200 border-cyan-500/30 hover:border-cyan-400'
                    : 'bg-white text-[#33483D] border-[#E5E2D9] hover:border-[#2D6A4F] hover:text-[#1B4332]'
                }`}
              >
                {cat.icon}
                <span>{cat.name}</span>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full ${
                    active ? 'bg-white/20' : 'bg-black/10'
                  }`}
                >
                  {categoryCounts[cat.name] ?? 0}
                </span>
              </button>
            );
          })}
        </div>

        {/* Filter & Sort Toolbar */}
        <div
          className={`mt-4 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 border sabotage-target-1 ${
            era === '1999'
              ? 'bg-white border-4 border-black rounded-none'
              : era === '2077'
              ? 'bg-[#0F172A] border-cyan-500/30 rounded-2xl'
              : 'bg-white rounded-2xl border-[#E5E2D9] shadow-2xs'
          }`}
        >
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-bold uppercase tracking-wider opacity-75 flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Filters:
            </span>

            <button
              onClick={() => setOnlyFreeToBorrow(!onlyFreeToBorrow)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                onlyFreeToBorrow
                  ? 'bg-[#D8F3DC] text-[#1B4332] border-[#40916C]'
                  : 'bg-[#F8F7F2] text-[#42574C] border-[#E2DFD5] hover:bg-[#EFECE3]'
              }`}
            >
              {onlyFreeToBorrow ? '✓ Free to Borrow ($0/day)' : 'Free to Borrow ($0/day)'}
            </button>

            <button
              onClick={() => setOnlyAvailableNow(!onlyAvailableNow)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                onlyAvailableNow
                  ? 'bg-[#D8F3DC] text-[#1B4332] border-[#40916C]'
                  : 'bg-[#F8F7F2] text-[#42574C] border-[#E2DFD5] hover:bg-[#EFECE3]'
              }`}
            >
              {onlyAvailableNow ? '✓ Available Today' : 'Available Today'}
            </button>
          </div>

          <div className="flex items-center justify-between md:justify-end gap-3">
            <span className="text-xs opacity-80">
              Showing <strong>{items.length}</strong> items
            </span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="text-xs font-semibold bg-[#F8F7F2] border border-[#E2DFD5] text-[#14281D] rounded-xl px-3 py-2 focus:outline-none"
            >
              <option value="recommended">Sort: Most Borrowed</option>
              <option value="distance">Sort: Nearest First</option>
              <option value="rating">Sort: Highest Rated</option>
              <option value="deposit-low">Sort: Lowest Deposit</option>
            </select>
          </div>
        </div>

        {/* ITEMS GRID */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item, idx) => {
            const owner = users.find((u) => u.id === item.ownerId) || users[0];
            const isOwnedByMe = item.ownerId === currentUser.id;
            const busyToday = isDateBlocked(todayStr, item.bookedRanges);
            const sabotageClass =
              idx % 3 === 0
                ? 'sabotage-target-1'
                : idx % 3 === 1
                ? 'sabotage-target-2'
                : 'sabotage-target-3';

            return (
              <article
                key={item.id}
                onClick={() => onSelectItem(item)}
                className={`group overflow-hidden border transition-all duration-200 flex flex-col cursor-pointer ${sabotageClass} ${
                  era === '1999'
                    ? 'bg-white text-black border-4 border-black rounded-none shadow-[6px_6px_0px_#000]'
                    : era === '2010'
                    ? 'bg-gradient-to-b from-white to-slate-100 rounded-2xl border-slate-300 shadow-lg hover:shadow-xl'
                    : era === '2077'
                    ? 'bg-[#0F172A] text-cyan-100 rounded-2xl border-cyan-500/40 hover:border-fuchsia-400 shadow-[0_0_15px_rgba(34,211,238,0.12)]'
                    : 'bg-white rounded-2xl border-[#E5E2D9] shadow-xs hover:shadow-lg hover:border-[#95D5B2]'
                }`}
              >
                <div className="relative h-52 bg-[#F1EFE7] overflow-hidden">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                    <span className="px-2.5 py-1 rounded-lg bg-white/95 text-[#1B4332] text-xs font-bold shadow-xs">
                      {item.category}
                    </span>
                    {isOwnedByMe && (
                      <span className="px-2.5 py-1 rounded-lg bg-[#1B4332] text-white text-xs font-bold">
                        Your Listing
                      </span>
                    )}
                  </div>

                  <div className="absolute top-3 right-3">
                    {busyToday ? (
                      <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold">
                        Booked Today
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-lg bg-[#D8F3DC] text-[#1B4332] border border-[#95D5B2] text-xs font-bold">
                        Available Now
                      </span>
                    )}
                  </div>

                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
                    <span className="px-2.5 py-1 rounded-lg bg-black/65 text-white text-xs font-medium">
                      Condition: {item.condition}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-white/95 text-[#14281D] text-xs font-bold flex items-center gap-1">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      {item.rating.toFixed(2)} ({item.borrowCount})
                    </span>
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col">
                  <div className="text-xs font-semibold text-[#40916C] mb-1">{item.brandModel}</div>
                  <h3 className="text-base font-bold line-clamp-2 leading-snug">{item.title}</h3>
                  <p className="text-xs opacity-75 mt-2 line-clamp-2 leading-relaxed">
                    {item.description}
                  </p>

                  <div className="mt-4 pt-3.5 border-t border-current/10 flex items-center gap-2">
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-white text-[11px] font-bold"
                      style={{ backgroundColor: owner.avatarBg }}
                    >
                      {owner.avatarInitials}
                    </div>
                    <div>
                      <div className="text-xs font-bold flex items-center gap-1">
                        {owner.name}
                        <ShieldCheck className="w-3.5 h-3.5 text-[#2D6A4F]" />
                      </div>
                      <div className="text-[11px] opacity-70 flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {item.neighborhood} ({owner.distanceMiles} mi)
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-current/10 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-extrabold text-[#2D6A4F]">
                        {item.dailyFee === 0 ? 'FREE to borrow' : `$${item.dailyFee} / day`}
                      </div>
                      <div className="text-[11px] opacity-70">
                        ${item.refundableDeposit} refundable deposit
                      </div>
                    </div>

                    <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1B4332] text-white text-xs font-bold">
                      <span>Check Dates</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* EMBEDDED DROP 5: DECODED LEGACY NEIGHBOR FEEDBACK PREVIEW */}
        <div className="mt-14 bg-white text-[#14281D] rounded-3xl border border-[#E5E2D9] p-6 sm:p-8 shadow-xs sabotage-target-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#F0EDE4]">
            <div>
              <span className="text-xs font-black uppercase tracking-wider text-[#2D6A4F]">
                Decoded Community Archive (IST Timestamps)
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold mt-0.5">
                What Neighbors Say About BorrowBetter ({averageLegacyRating}★ Avg)
              </h2>
            </div>
            <button
              onClick={onNavigateReviews}
              className="px-4 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-xs font-bold self-start sm:self-auto"
            >
              View All {decodedReviews.length} Decoded Reviews →
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
            {decodedReviews.slice(0, 3).map((rev) => (
              <div
                key={rev.id}
                className="p-4 rounded-2xl bg-[#F8F7F2] border border-[#E6E3DA] flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={rev.photoUrl}
                        alt="Reviewer"
                        className="w-10 h-10 rounded-full object-cover border border-[#2D6A4F]"
                      />
                      <div>
                        <div className="text-amber-500 text-xs font-bold">
                          {'★'.repeat(rev.stars)}
                          <span className="text-gray-300">{'★'.repeat(5 - rev.stars)}</span>
                        </div>
                        <div className="text-[10px] text-[#5C7065]">{rev.istDate}</div>
                      </div>
                    </div>
                  </div>
                  <p className="text-xs font-semibold text-[#14281D] mt-3 leading-relaxed">
                    “{rev.comment}”
                  </p>
                </div>
                <div className="text-[11px] font-bold text-[#1B4332] bg-[#D8F3DC]/70 px-3 py-1.5 rounded-xl">
                  {rev.mascotReaction}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

// ============================================================================
// DROP 5 FULL PAGE: DECODED LEGACY FEEDBACK & AVERAGE RATING BAR
// ============================================================================

function LegacyReviewsPage({
  reviews,
  averageRating,
  era,
}: {
  reviews: DecodedReview[];
  averageRating: number;
  era: EraMode;
}) {
  const percentage = Math.round((averageRating / 5) * 100);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div
        className={`rounded-3xl p-6 sm:p-8 border shadow-xs ${
          era === '2077'
            ? 'bg-[#0F172A] border-cyan-500/40 text-cyan-100'
            : 'bg-white border-[#E5E2D9] text-[#14281D]'
        }`}
      >
        <span className="px-3 py-1 rounded-full bg-[#D8F3DC] text-[#1B4332] text-xs font-extrabold uppercase">
          Archive Decoded: Roman Numerals • Unix IST • Base64 • Mirror-Text Fixed
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold mt-3">
          Decoded Neighbor Feedback Archive
        </h1>

        {/* Custom Built Rating Bar (No Chart Libraries) */}
        <div className="mt-5 p-5 rounded-2xl bg-[#F8F7F2] text-[#14281D] border border-[#E2DFD5]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <span className="text-3xl font-black text-[#1B4332]">{averageRating}</span>
              <div>
                <div className="text-amber-500 text-base leading-none">
                  {'★'.repeat(Math.round(averageRating))}
                  <span className="text-gray-300">{'★'.repeat(5 - Math.round(averageRating))}</span>
                </div>
                <span className="text-xs text-[#5C7065]">
                  Based on {reviews.length} decoded community entries
                </span>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#1B4332] text-white text-xs font-bold">
              Barnaby Mood: {averageRating >= 4 ? 'HAPPY 😊' : averageRating >= 3 ? 'NEUTRAL 😐' : 'SAD 😢'}
            </span>
          </div>

          <div className="w-full h-4 bg-[#E5E2D9] rounded-full overflow-hidden p-0.5">
            <div
              className="h-full bg-gradient-to-r from-[#2D6A4F] to-[#52B788] rounded-full transition-all duration-500"
              style={{ width: `${percentage}%` }}
            />
          </div>
        </div>
      </div>

      {/* Feedback Cards (Newest First) */}
      <div className="space-y-4">
        {reviews.map((rev) => (
          <div
            key={rev.id}
            className="bg-white text-[#14281D] rounded-2xl border border-[#E5E2D9] p-5 sm:p-6 flex flex-col sm:flex-row items-start gap-4 shadow-2xs"
          >
            <img
              src={rev.photoUrl}
              alt="Neighbor avatar"
              className="w-16 h-16 rounded-2xl object-cover border-2 border-[#2D6A4F] shrink-0"
            />
            <div className="flex-1 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-amber-500 text-base font-bold">
                    {'★'.repeat(rev.stars)}
                    <span className="text-gray-300">{'★'.repeat(5 - rev.stars)}</span>
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#F1EFE7] text-[#3A4F43] text-[10px] font-bold">
                    Decoded from Roman "{rev.roman}"
                  </span>
                  {rev.wasReversed && (
                    <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-900 text-[10px] font-bold">
                      Un-reversed text
                    </span>
                  )}
                </div>
                <span className="text-xs font-semibold text-[#5C7065]">{rev.istDate}</span>
              </div>

              <p className="text-sm sm:text-base font-bold text-[#14281D]">“{rev.comment}”</p>

              <div className="p-3 rounded-xl bg-[#D8F3DC]/60 border border-[#95D5B2] text-xs font-bold text-[#1B4332]">
                {rev.mascotReaction}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// DROP 3: RIVAL JOB INTERVIEW VERBAL BATTLE ("BUYMORE MEGACORP" vs BARNABY BOLT)
// ============================================================================

function RivalInterviewPage({
  era,
  record,
  ceoUnlocked,
  onMoodChange,
  onSpeak,
  onComplete,
}: {
  era: EraMode;
  record: { wins: number; losses: number };
  ceoUnlocked: boolean;
  onMoodChange: (mood: MascotMood) => void;
  onSpeak: (text: string) => void;
  onComplete: (won: boolean) => void;
}) {
  const [difficulty, setDifficulty] = useState<'easy' | 'normal' | 'hard'>('normal');
  const [gameState, setGameState] = useState<'intro' | 'playing' | 'won' | 'lost'>('intro');
  const [questions, setQuestions] = useState<InterviewQuestion[]>([]);
  const [roundIdx, setRoundIdx] = useState(0);
  const [confidence, setConfidence] = useState(100);
  const [patience, setPatience] = useState(100);
  const [wittyStreak, setWittyStreak] = useState(0);
  const [superUnlocked, setSuperUnlocked] = useState(false);
  const [timeLeft, setTimeLeft] = useState(10);
  const [typedText, setTypedText] = useState('');
  const [reactionBanner, setReactionBanner] = useState<string>('');
  const [shakeTarget, setShakeTarget] = useState<'confidence' | 'patience' | null>(null);

  const roundSeconds = difficulty === 'easy' ? 14 : difficulty === 'hard' ? 7 : 10;

  const startMatch = () => {
    const shuffled = [...INTERVIEW_QUESTIONS]
      .sort(() => Math.random() - 0.5)
      .map((q) => ({
        ...q,
        replies: [...q.replies].sort(() => Math.random() - 0.5),
      }));
    setQuestions(shuffled);
    setRoundIdx(0);
    setConfidence(100);
    setPatience(100);
    setWittyStreak(0);
    setSuperUnlocked(false);
    setTimeLeft(roundSeconds);
    setReactionBanner('Chad Ledger adjusts his golden tie: "Let’s see what a free-tool wrench has got."');
    setGameState('playing');
    onMoodChange('CONFIDENT');
    onSpeak('Put me in, coach! Time to school BuyMore MegaCorp!');
  };

  // Sync Barnaby's 3D mood with Confidence meter
  useEffect(() => {
    if (gameState !== 'playing') return;
    if (confidence > 60) onMoodChange('CONFIDENT');
    else if (confidence > 30) onMoodChange('NERVOUS');
    else onMoodChange('PANICKING');
  }, [confidence, gameState, onMoodChange]);

  // Typewriter effect for current question
  const currentQuestion = questions[roundIdx];
  useEffect(() => {
    if (gameState !== 'playing' || !currentQuestion) return;
    setTypedText('');
    let idx = 0;
    const full = currentQuestion.question;
    const interval = window.setInterval(() => {
      idx += 1;
      setTypedText(full.slice(0, idx));
      if (idx >= full.length) {
        window.clearInterval(interval);
      }
    }, 22);
    return () => window.clearInterval(interval);
  }, [gameState, currentQuestion]);

  // 10-Second Round Countdown Timer
  useEffect(() => {
    if (gameState !== 'playing') return;
    setTimeLeft(roundSeconds);
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          // Timeout penalty
          setWittyStreak(0);
          setShakeTarget('confidence');
          window.setTimeout(() => setShakeTarget(null), 500);
          setReactionBanner(
            '⏰ TIME UP! Chad Ledger smirks: "Froze under pressure! -20 Confidence!"'
          );
          setConfidence((c) => {
            const nextC = Math.max(0, c - 20);
            if (nextC <= 0) {
              setGameState('lost');
              onComplete(false);
            } else {
              setRoundIdx((r) => (r + 1) % questions.length);
            }
            return nextC;
          });
          return roundSeconds;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [gameState, roundIdx, roundSeconds, questions.length, onComplete]);

  const handleSelectReply = (reply: InterviewReply) => {
    if (gameState !== 'playing') return;

    if (reply.type === 'witty') {
      const nextStreak = wittyStreak + 1;
      setWittyStreak(nextStreak);
      if (nextStreak >= 2) setSuperUnlocked(true);

      const isTripleCombo = nextStreak >= 3;
      const dmg = isTripleCombo ? reply.damage * 2 : reply.damage;
      const nextPatience = Math.max(0, patience - dmg);
      setPatience(nextPatience);
      setShakeTarget('patience');
      window.setTimeout(() => setShakeTarget(null), 500);
      setReactionBanner(
        `${isTripleCombo ? '🔥 3x WITTY COMBO (DOUBLE DAMAGE -50)! ' : ''}${reply.interviewerReaction}`
      );

      if (nextPatience <= 0) {
        setGameState('won');
        onComplete(true);
        return;
      }
    } else if (reply.type === 'safe') {
      setWittyStreak(0);
      const nextPatience = Math.max(0, patience - reply.damage);
      setPatience(nextPatience);
      setShakeTarget('patience');
      window.setTimeout(() => setShakeTarget(null), 500);
      setReactionBanner(reply.interviewerReaction);

      if (nextPatience <= 0) {
        setGameState('won');
        onComplete(true);
        return;
      }
    } else {
      // Cringe answer backfires
      setWittyStreak(0);
      const penalty = difficulty === 'hard' ? 25 : 20;
      const nextConfidence = Math.max(0, confidence - penalty);
      setConfidence(nextConfidence);
      setShakeTarget('confidence');
      window.setTimeout(() => setShakeTarget(null), 500);
      setReactionBanner(`💥 CRINGE BACKFIRE (-${penalty} Confidence)! ${reply.interviewerReaction}`);

      if (nextConfidence <= 0) {
        setGameState('lost');
        onComplete(false);
        return;
      }
    }

    setRoundIdx((r) => (r + 1) % questions.length);
  };

  const handleSuperCounterQuestion = () => {
    if (!superUnlocked || gameState !== 'playing') return;
    setSuperUnlocked(false);
    setWittyStreak(0);
    const nextPatience = Math.max(0, patience - 40);
    setPatience(nextPatience);
    setShakeTarget('patience');
    window.setTimeout(() => setShakeTarget(null), 500);
    setReactionBanner(
      '⚡ SUPER COUNTER-QUESTION: "Chad, why does BuyMore sell 10mm sockets in packs of 1 so people lose them?!" (-40 Patience!)'
    );
    if (nextPatience <= 0) {
      setGameState('won');
      onComplete(true);
    } else {
      setRoundIdx((r) => (r + 1) % questions.length);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
      <div
        className={`overflow-hidden border-2 shadow-2xl ${
          era === '1999'
            ? 'bg-[#C0C0C0] border-4 border-black rounded-none font-mono text-black'
            : era === '2077'
            ? 'bg-[#090D24] border-fuchsia-500 rounded-3xl text-cyan-100 shadow-[0_0_30px_rgba(217,70,239,0.3)]'
            : 'bg-gradient-to-br from-[#2B0909] via-[#3F0D12] to-[#1F0709] border-amber-400 rounded-3xl text-white'
        }`}
      >
        {/* Rival Office Header */}
        <div className="px-6 py-5 bg-black/35 border-b border-amber-400/30 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-400 text-red-950 flex items-center justify-center text-2xl shadow-md">
              🧾
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-amber-300">
                Rival HQ • BuyMore MegaCorp
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold">
                Verbal Showdown: Barnaby Bolt vs. Chad Ledger
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs font-bold">
            <span className="px-3 py-1.5 rounded-xl bg-white/10 border border-white/15">
              Record: {record.wins}W – {record.losses}L
            </span>
            {ceoUnlocked && (
              <span className="px-3 py-1.5 rounded-xl bg-amber-400 text-red-950 font-black">
                👑 CEO Hat Unlocked
              </span>
            )}
          </div>
        </div>

        {/* INTRO SCREEN */}
        {gameState === 'intro' && (
          <div className="p-8 text-center space-y-6">
            <p className="text-sm sm:text-base max-w-2xl mx-auto opacity-90 leading-relaxed">
              Rival retail giant <strong>BuyMore MegaCorp</strong> invited BorrowBetter’s mascot <strong>Barnaby Bolt</strong> for a live stress-interview. Outwit their smug cash-register interviewer <strong>Chad Ledger</strong> before time runs out!
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {(['easy', 'normal', 'hard'] as const).map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => setDifficulty(lvl)}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold uppercase border transition-all ${
                    difficulty === lvl
                      ? 'bg-amber-400 text-red-950 border-amber-300'
                      : 'bg-white/10 border-white/20 hover:bg-white/20'
                  }`}
                >
                  {lvl} ({lvl === 'easy' ? '14s' : lvl === 'hard' ? '7s' : '10s'})
                </button>
              ))}
            </div>

            <button
              onClick={startMatch}
              className="px-8 py-4 rounded-2xl bg-amber-400 hover:bg-amber-300 text-red-950 font-black text-base shadow-xl transition-transform hover:scale-105"
            >
              ⚔️ Enter Chad Ledger’s Office
            </button>
          </div>
        )}

        {/* ACTIVE BATTLE SCREEN */}
        {gameState === 'playing' && currentQuestion && (
          <div className="p-6 sm:p-8 space-y-6">
            {/* Top Meters: Confidence & Patience */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div
                className={`p-4 rounded-2xl bg-black/30 border border-emerald-400/40 ${
                  shakeTarget === 'confidence' ? 'animate-[barnabyShake_0.35s_ease-in-out]' : ''
                }`}
              >
                <div className="flex justify-between text-xs font-extrabold mb-1.5">
                  <span className="text-emerald-300">🔧 BARNABY CONFIDENCE</span>
                  <span>{confidence} / 100</span>
                </div>
                <div className="w-full h-3.5 bg-black/50 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-300"
                    style={{ width: `${confidence}%` }}
                  />
                </div>
              </div>

              <div
                className={`p-4 rounded-2xl bg-black/30 border border-amber-400/40 ${
                  shakeTarget === 'patience' ? 'animate-[barnabyShake_0.35s_ease-in-out]' : ''
                }`}
              >
                <div className="flex justify-between text-xs font-extrabold mb-1.5">
                  <span className="text-amber-300">🧾 CHAD LEDGER PATIENCE</span>
                  <span>{patience} / 100</span>
                </div>
                <div className="w-full h-3.5 bg-black/50 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-all duration-300"
                    style={{ width: `${patience}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Timer & Streak Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
              <span
                className={`px-3 py-1 rounded-full ${
                  timeLeft <= 3 ? 'bg-red-600 text-white animate-pulse' : 'bg-white/15'
                }`}
              >
                ⏱️ Answer Timer: {timeLeft}s
              </span>
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-white/15">
                  Witty Streak: {wittyStreak} {wittyStreak >= 2 ? '🔥' : ''}
                </span>
                {superUnlocked && (
                  <button
                    onClick={handleSuperCounterQuestion}
                    className="px-3.5 py-1 rounded-full bg-fuchsia-500 hover:bg-fuchsia-400 text-white font-black animate-bounce"
                  >
                    ⚡ SUPER: Counter-Question (-40)
                  </button>
                )}
              </div>
            </div>

            {/* Interviewer Question Box (Typewriter) */}
            <div className="p-5 rounded-2xl bg-black/40 border border-amber-400/40 space-y-2">
              <div className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                Chad Ledger asks (Round {roundIdx + 1}):
              </div>
              <p className="text-base sm:text-lg font-extrabold min-h-[3.5rem]">
                “{typedText}”
              </p>
            </div>

            {/* Reaction One-Liner */}
            {reactionBanner && (
              <div className="p-3.5 rounded-xl bg-amber-400/15 border border-amber-300/40 text-xs font-semibold text-amber-100">
                {reactionBanner}
              </div>
            )}

            {/* 3 Reply Choices */}
            <div className="space-y-2.5">
              {currentQuestion.replies.map((rep, rIdx) => (
                <button
                  key={rIdx}
                  onClick={() => handleSelectReply(rep)}
                  className="w-full text-left p-4 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 hover:border-amber-300 transition-all text-xs sm:text-sm font-semibold flex items-center justify-between gap-3"
                >
                  <span>{rep.text}</span>
                  <ArrowRight className="w-4 h-4 shrink-0 text-amber-300" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* END SCREENS */}
        {(gameState === 'won' || gameState === 'lost') && (
          <div className="p-8 sm:p-10 text-center space-y-5">
            <div className="text-5xl">{gameState === 'won' ? '🏆' : '📉'}</div>
            <h2 className="text-3xl font-black text-amber-300">
              {gameState === 'won' ? "YOU'RE HIRED!" : "We'll get back to you…"}
            </h2>
            <p className="text-sm max-w-lg mx-auto opacity-90">
              {gameState === 'won'
                ? 'Chad Ledger’s cash drawer popped open in defeat! Barnaby earned the CEO Top Hat & Employee of the Month badge across BorrowBetter!'
                : 'Chad Ledger handed you a coupon for an overpriced toaster. Regroup and hit Rematch to defend community sharing!'}
            </p>
            <button
              onClick={startMatch}
              className="px-7 py-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-red-950 font-black text-sm shadow-lg inline-flex items-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Rematch</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// ITEM DETAIL & AVAILABILITY CALENDAR MODAL (WITH RUNAWAY BUTTON & ROASTS)
// ============================================================================

interface ItemDetailModalProps {
  item: ToolItem;
  owner: UserProfile;
  currentUser: UserProfile;
  onClose: () => void;
  onSubmitRequest: (
    item: ToolItem,
    startDate: string,
    endDate: string,
    borrowerEmail: string,
    message: string
  ) => string | null;
  onRunawayDodge: (attempt: number) => void;
  onSwitchAccount: () => void;
}

function ItemDetailModal({
  item,
  owner,
  currentUser,
  onClose,
  onSubmitRequest,
  onRunawayDodge,
  onSwitchAccount,
}: ItemDetailModalProps) {
  const [startDate, setStartDate] = useState<string>(getRelativeDateStr(1));
  const [endDate, setEndDate] = useState<string>(getRelativeDateStr(2));
  const [borrowerEmail, setBorrowerEmail] = useState<string>(currentUser.email);
  const [message, setMessage] = useState<string>('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const isOwner = item.ownerId === currentUser.id;
  const totalDays = calculateDaysInclusive(startDate, endDate);
  const hasConflict =
    totalDays > 0 &&
    item.bookedRanges.some((r) => doRangesOverlap(startDate, endDate, r.startDate, r.endDate));

  const upcomingDays = useMemo(() => {
    return Array.from({ length: 21 }, (_, idx) => {
      const dateStr = getRelativeDateStr(idx);
      const d = new Date(dateStr + 'T00:00:00');
      const blocked = isDateBlocked(dateStr, item.bookedRanges);
      const inSelection =
        startDate && endDate && dateStr >= startDate && dateStr <= endDate;
      return {
        dateStr,
        dayName: d.toLocaleDateString('en-US', { weekday: 'short' }),
        dayNum: d.getDate(),
        blocked,
        inSelection,
      };
    });
  }, [item.bookedRanges, startDate, endDate]);

  const handleDayTileClick = (dateStr: string, blocked: boolean) => {
    if (blocked) return;
    if (!startDate || (startDate && endDate && startDate !== endDate)) {
      setStartDate(dateStr);
      setEndDate(dateStr);
    } else if (dateStr < startDate) {
      setStartDate(dateStr);
    } else {
      setEndDate(dateStr);
    }
  };

  const handleAttemptSubmit = () => {
    const err = onSubmitRequest(item, startDate, endDate, borrowerEmail, message);
    setValidationError(err);
  };

  return (
    <div className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white text-[#14281D] rounded-3xl max-w-4xl w-full overflow-hidden shadow-2xl border border-[#E5E2D9] my-auto max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 bg-[#F8F7F2] border-b border-[#E5E2D9] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-xl bg-[#D8F3DC] text-[#1B4332] text-xs font-bold">
              {item.category}
            </span>
            <span className="text-xs font-medium text-[#5C7065]">{item.brandModel}</span>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-[#EAE7DC] text-[#14281D] transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 space-y-5">
              <div className="rounded-2xl overflow-hidden h-56 sm:h-64 bg-[#F1EFE7] border border-[#E5E2D9]">
                <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
              </div>

              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold leading-tight">{item.title}</h2>
                <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-[#52665A]">
                  <span className="inline-flex items-center gap-1 font-bold text-[#14281D]">
                    <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                    {item.rating.toFixed(2)} ({item.borrowCount} borrows)
                  </span>
                  <span>•</span>
                  <span>Condition: <strong>{item.condition}</strong></span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#2D6A4F]" />
                    {item.neighborhood}
                  </span>
                </div>
              </div>

              <p className="text-sm text-[#33483D] leading-relaxed">{item.description}</p>

              <div className="bg-[#F8F7F2] rounded-2xl p-4 border border-[#E6E3DA] space-y-1.5">
                <div className="text-xs font-bold uppercase tracking-wider text-[#1B4332]">
                  Care & Pickup Logistics
                </div>
                <p className="text-xs text-[#42574C]">{item.careInstructions}</p>
                <p className="text-xs text-[#42574C] font-semibold">{item.pickupNotes}</p>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="bg-[#F8F7F2] rounded-3xl p-5 sm:p-6 border border-[#E2DFD5] space-y-4">
                <div className="flex items-baseline justify-between border-b border-[#E2DFD5] pb-3">
                  <div>
                    <span className="text-2xl font-extrabold text-[#1B4332]">
                      {item.dailyFee === 0 ? '$0 / day' : `$${item.dailyFee} / day`}
                    </span>
                    <span className="block text-xs text-[#52665A]">
                      {item.dailyFee === 0 ? 'Community free share' : 'Tool upkeep contribution'}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-bold">${item.refundableDeposit} Deposit</span>
                    <span className="block text-[11px] text-[#52665A]">100% refunded on return</span>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-[#1B4332] flex items-center gap-1.5 mb-2">
                    <CalendarIcon className="w-3.5 h-3.5" />
                    Tap Open Dates (Next 3 Weeks)
                  </label>
                  <div className="grid grid-cols-7 gap-1.5">
                    {upcomingDays.map((day) => (
                      <button
                        key={day.dateStr}
                        type="button"
                        disabled={day.blocked}
                        onClick={() => handleDayTileClick(day.dateStr, day.blocked)}
                        className={`p-1.5 rounded-xl text-center border transition-all ${
                          day.blocked
                            ? 'bg-red-50 border-red-200 text-red-400 cursor-not-allowed line-through'
                            : day.inSelection
                            ? 'bg-[#1B4332] border-[#1B4332] text-white font-bold'
                            : 'bg-white border-[#E2DFD5] hover:border-[#2D6A4F]'
                        }`}
                      >
                        <div className="text-[9px] uppercase opacity-75">{day.dayName}</div>
                        <div className="text-xs font-bold">{day.dayNum}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">Pickup Date</label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#DCD8CC] text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Return Date</label>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#DCD8CC] text-xs font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">
                    Contact Email for Lockbox Code
                  </label>
                  <input
                    type="text"
                    value={borrowerEmail}
                    onChange={(e) => setBorrowerEmail(e.target.value)}
                    placeholder="neighbor@example.com"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#DCD8CC] text-xs"
                  />
                </div>

                {validationError && (
                  <div className="p-3 rounded-2xl bg-purple-50 border border-purple-300 text-purple-950 text-xs font-semibold">
                    😏 <strong>Barnaby’s Roast:</strong> {validationError}
                  </div>
                )}

                {hasConflict && (
                  <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs">
                    <strong>Date Conflict:</strong> Selected range overlaps with an existing reservation.
                  </div>
                )}

                {isOwner ? (
                  <div className="p-4 rounded-2xl bg-[#D8F3DC]/60 border border-[#95D5B2] text-xs text-[#1B4332] space-y-2">
                    <p className="font-bold">You own this listing!</p>
                    <button
                      type="button"
                      onClick={onSwitchAccount}
                      className="px-4 py-2 rounded-xl bg-[#1B4332] text-white font-bold"
                    >
                      Switch Neighbor Account
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <textarea
                      rows={2}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder={`Hi ${owner.name.split(' ')[0]}! Quick note about your project...`}
                      className="w-full p-3 rounded-xl bg-white border border-[#DCD8CC] text-xs"
                    />

                    <RunawaySubmitButton
                      label={`Send Borrow Request to ${owner.name.split(' ')[0]}`}
                      onDodge={onRunawayDodge}
                      onSuccessClick={handleAttemptSubmit}
                      className="w-full py-3.5 px-5 rounded-2xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white font-bold text-sm shadow-md"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// PAGE 3: LIST AN ITEM ("SHARE A TOOL") WITH RUNAWAY BUTTON & SMUG ROASTS
// ============================================================================

interface ListItemPageProps {
  currentUser: UserProfile;
  era: EraMode;
  onSubmitItem: (
    data: Omit<
      ToolItem,
      'id' | 'ownerId' | 'rating' | 'borrowCount' | 'isPaused' | 'bookedRanges' | 'createdAt'
    >
  ) => void;
  onValidationRoast: (roast: string) => void;
  onRunawayDodge: (attempt: number) => void;
  onCancel: () => void;
}

function ListItemPage({
  currentUser,
  era,
  onSubmitItem,
  onValidationRoast,
  onRunawayDodge,
  onCancel,
}: ListItemPageProps) {
  const [title, setTitle] = useState('');
  const [brandModel, setBrandModel] = useState('');
  const [category, setCategory] = useState<Exclude<CategoryType, 'All'>>('Power Tools');
  const [condition, setCondition] = useState<ItemCondition>('Like New');
  const [dailyFee, setDailyFee] = useState<number>(0);
  const [refundableDeposit, setRefundableDeposit] = useState<number>(25);
  const [neighborhood, setNeighborhood] = useState<string>(currentUser.neighborhood);
  const [pickupNotes, setPickupNotes] = useState<string>(
    'Flexible porch or driveway pickup. Message me 30 mins ahead!'
  );
  const [description, setDescription] = useState<string>('');
  const [careInstructions, setCareInstructions] = useState<string>(
    'Please wipe clean and recharge battery (if applicable) before returning.'
  );
  const [imageUrl, setImageUrl] = useState<string>(PRESET_IMAGES[0].url);
  const [errorRoast, setErrorRoast] = useState<string>('');

  const validateAndSubmit = () => {
    // Drop 8: 5+ friendly roasts + concrete fixes
    if (!title.trim()) {
      const roast =
        'Listing an invisible air guitar? Empty title won’t cut oak—enter a real tool name like "Makita 18V Circular Saw"!';
      setErrorRoast(roast);
      onValidationRoast(roast);
      return;
    }
    if (title.trim().length < 5) {
      const roast =
        `"${title.trim()}" is shorter than a stubby screwdriver! Give neighbors at least 5 characters so they know what it is.`;
      setErrorRoast(roast);
      onValidationRoast(roast);
      return;
    }
    if (!description.trim() || description.trim().length < 15) {
      const roast =
        'That description is thinner than 1-ply sandpaper! Write at least 15 characters listing included batteries, blades, or bowls.';
      setErrorRoast(roast);
      onValidationRoast(roast);
      return;
    }
    if (dailyFee < 0 || dailyFee > 100) {
      const roast =
        `$${dailyFee}/day?! This is a neighborhood library, not a yacht charter! Keep the daily fee between $0 and $100.`;
      setErrorRoast(roast);
      onValidationRoast(roast);
      return;
    }
    if (refundableDeposit < 0 || refundableDeposit > 250) {
      const roast =
        `A $${refundableDeposit} deposit? Are you lending out the space shuttle?! Keep deposits between $0 and $250.`;
      setErrorRoast(roast);
      onValidationRoast(roast);
      return;
    }

    setErrorRoast('');
    onSubmitItem({
      title: title.trim(),
      brandModel: brandModel.trim() || 'Community Standard',
      category,
      condition,
      dailyFee: Number(dailyFee) || 0,
      refundableDeposit: Number(refundableDeposit) || 0,
      neighborhood: neighborhood.trim() || currentUser.neighborhood,
      pickupNotes: pickupNotes.trim(),
      description: description.trim(),
      careInstructions: careInstructions.trim(),
      imageUrl: imageUrl.trim() || PRESET_IMAGES[0].url,
    });
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <div
        className={`rounded-3xl border shadow-sm overflow-hidden ${
          era === '2077'
            ? 'bg-[#0F172A] border-cyan-500/40 text-cyan-100'
            : 'bg-white border-[#E5E2D9] text-[#14281D]'
        }`}
      >
        <div className="bg-[#1B4332] text-white px-6 sm:px-8 py-7">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold text-[#D8F3DC] mb-2">
            <HeartHandshake className="w-3.5 h-3.5" />
            Lend Safely to Verified Neighbors
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold">List a Tool or Appliance</h1>
          <p className="text-sm text-[#D8F3DC]/90 mt-1">
            Set your refundable deposit, share for free or a small upkeep fee, and approve every request manually.
          </p>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {errorRoast && (
            <div className="p-4 rounded-2xl bg-purple-50 border-2 border-purple-300 text-purple-950 text-xs font-semibold flex items-start gap-2.5">
              <span className="text-lg leading-none">😏</span>
              <div>
                <div className="font-black uppercase tracking-wider text-[10px] text-purple-700">
                  Barnaby Bolt Validation Roast
                </div>
                <p className="mt-0.5">{errorRoast}</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#2D6A4F] mb-1.5">
                Item Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Makita 18V Circular Saw or Breville Espresso Machine"
                className="w-full px-4 py-3 rounded-xl bg-[#F8F7F2] border border-[#DCD8CC] text-sm text-[#14281D]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#2D6A4F] mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Exclude<CategoryType, 'All'>)}
                className="w-full px-4 py-3 rounded-xl bg-[#F8F7F2] border border-[#DCD8CC] text-sm text-[#14281D]"
              >
                {CATEGORIES.filter((c) => c.name !== 'All').map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#2D6A4F] mb-1.5">
                Brand & Model
              </label>
              <input
                type="text"
                value={brandModel}
                onChange={(e) => setBrandModel(e.target.value)}
                placeholder="e.g., Bosch GKS 18V-57"
                className="w-full px-4 py-3 rounded-xl bg-[#F8F7F2] border border-[#DCD8CC] text-sm text-[#14281D]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#2D6A4F] mb-1.5">
                Condition
              </label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as ItemCondition)}
                className="w-full px-4 py-3 rounded-xl bg-[#F8F7F2] border border-[#DCD8CC] text-sm text-[#14281D]"
              >
                <option value="Like New">Like New</option>
                <option value="Good">Good (Works Great)</option>
                <option value="Well-Loved">Well-Loved (Cosmetic Wear)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#2D6A4F] mb-1.5">
                Pickup Neighborhood
              </label>
              <input
                type="text"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-[#F8F7F2] border border-[#DCD8CC] text-sm text-[#14281D]"
              />
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-[#F8F7F2] text-[#14281D] border border-[#E2DFD5] grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#1B4332] mb-1">
                Daily Borrowing Fee ($0 – $100)
              </label>
              <input
                type="number"
                value={dailyFee}
                onChange={(e) => setDailyFee(Number(e.target.value))}
                className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#DCD8CC] text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#1B4332] mb-1">
                Refundable Deposit ($0 – $250)
              </label>
              <input
                type="number"
                value={refundableDeposit}
                onChange={(e) => setRefundableDeposit(Number(e.target.value))}
                className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#DCD8CC] text-sm font-bold"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#2D6A4F] mb-2">
              Quick Photo Preset or Custom Image URL
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-3">
              {PRESET_IMAGES.map((preset) => (
                <button
                  key={preset.url}
                  type="button"
                  onClick={() => setImageUrl(preset.url)}
                  className={`relative rounded-xl overflow-hidden h-16 border-2 transition-all ${
                    imageUrl === preset.url
                      ? 'border-[#1B4332] ring-2 ring-[#95D5B2]'
                      : 'border-transparent opacity-75 hover:opacity-100'
                  }`}
                >
                  <img src={preset.url} alt={preset.label} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#2D6A4F] mb-1.5">
              Description & Included Accessories * (min 15 chars)
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what attachments, batteries, or cases come with the item..."
              className="w-full p-3.5 rounded-xl bg-[#F8F7F2] border border-[#DCD8CC] text-sm text-[#14281D]"
            />
          </div>

          <div className="pt-4 border-t border-current/10 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="px-5 py-3 rounded-xl border border-[#DCD8CC] text-sm font-semibold hover:bg-black/5"
            >
              Cancel
            </button>

            <RunawaySubmitButton
              label="Publish Tool Listing"
              onDodge={onRunawayDodge}
              onSuccessClick={validateAndSubmit}
              className="px-7 py-3 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-sm font-bold shadow-md"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// PAGE 4: MY DASHBOARD
// ============================================================================

interface DashboardPageProps {
  currentUser: UserProfile;
  users: UserProfile[];
  items: ToolItem[];
  requests: BorrowRequest[];
  activeTab: 'incoming' | 'borrowing' | 'my-items';
  setActiveTab: (tab: 'incoming' | 'borrowing' | 'my-items') => void;
  onDecision: (requestId: string, decision: 'approved' | 'declined') => void;
  onUpdateLifecycle: (
    requestId: string,
    nextStatus: 'cancelled' | 'active' | 'returned',
    ratingGiven?: number
  ) => void;
  onTogglePause: (itemId: string) => void;
  onDeleteItem: (itemId: string) => void;
  onInspectItem: (itemId: string) => void;
  onNavigateList: () => void;
  onNavigateExplore: () => void;
}

function DashboardPage({
  currentUser,
  users,
  items,
  requests,
  activeTab,
  setActiveTab,
  onDecision,
  onUpdateLifecycle,
  onTogglePause,
  onDeleteItem,
  onInspectItem,
  onNavigateList,
  onNavigateExplore,
}: DashboardPageProps) {
  const incomingRequests = requests.filter((r) => r.ownerId === currentUser.id);
  const myBorrowRequests = requests.filter((r) => r.borrowerId === currentUser.id);
  const myOwnedItems = items.filter((i) => i.ownerId === currentUser.id);

  const pendingIncomingCount = incomingRequests.filter((r) => r.status === 'pending').length;

  const statusBadge = (status: RequestStatus) => {
    switch (status) {
      case 'pending':
        return (
          <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold">
            ⏳ Pending Approval
          </span>
        );
      case 'approved':
        return (
          <span className="px-2.5 py-1 rounded-full bg-[#D8F3DC] text-[#1B4332] border border-[#95D5B2] text-xs font-bold">
            ✓ Approved — Ready for Pickup
          </span>
        );
      case 'active':
        return (
          <span className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-900 border border-blue-200 text-xs font-bold">
            🛠️ Currently Borrowed
          </span>
        );
      case 'returned':
        return (
          <span className="px-2.5 py-1 rounded-full bg-[#F1EFE7] text-[#3A4F43] border border-[#DCD8CC] text-xs font-bold">
            ✓ Returned & Deposit Released
          </span>
        );
      case 'declined':
        return (
          <span className="px-2.5 py-1 rounded-full bg-red-50 text-red-700 border border-red-200 text-xs font-bold">
            ✕ Declined
          </span>
        );
      case 'cancelled':
        return (
          <span className="px-2.5 py-1 rounded-full bg-gray-100 text-gray-600 text-xs font-bold">
            Cancelled
          </span>
        );
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      <div className="bg-white text-[#14281D] rounded-3xl border border-[#E5E2D9] p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5 shadow-2xs">
        <div className="flex items-center gap-4">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center text-white text-lg font-extrabold shrink-0"
            style={{ backgroundColor: currentUser.avatarBg }}
          >
            {currentUser.avatarInitials}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold">{currentUser.name}’s Hub</h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#D8F3DC] text-[#1B4332] text-xs font-bold">
                <ShieldCheck className="w-3.5 h-3.5" /> Verified
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#5C7065] mt-0.5">
              {currentUser.neighborhood} • Member since {currentUser.joinedDate} • {currentUser.rating}★
            </p>
          </div>
        </div>

        <button
          onClick={onNavigateList}
          className="px-4 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 self-start sm:self-auto"
        >
          <PlusCircle className="w-4 h-4" />
          <span>List New Tool</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-2 bg-white p-2 rounded-2xl border border-[#E5E2D9]">
        <button
          onClick={() => setActiveTab('incoming')}
          className={`flex-1 sm:flex-initial px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 ${
            activeTab === 'incoming'
              ? 'bg-[#1B4332] text-white'
              : 'text-[#3A4F43] hover:bg-[#F8F7F2]'
          }`}
        >
          <span>Incoming Requests ({incomingRequests.length})</span>
          {pendingIncomingCount > 0 && (
            <span className="px-2 py-0.5 rounded-full text-xs bg-amber-500 text-white">
              {pendingIncomingCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('borrowing')}
          className={`flex-1 sm:flex-initial px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold ${
            activeTab === 'borrowing'
              ? 'bg-[#1B4332] text-white'
              : 'text-[#3A4F43] hover:bg-[#F8F7F2]'
          }`}
        >
          Items I’m Borrowing ({myBorrowRequests.length})
        </button>

        <button
          onClick={() => setActiveTab('my-items')}
          className={`flex-1 sm:flex-initial px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold ${
            activeTab === 'my-items'
              ? 'bg-[#1B4332] text-white'
              : 'text-[#3A4F43] hover:bg-[#F8F7F2]'
          }`}
        >
          My Listed Tools ({myOwnedItems.length})
        </button>
      </div>

      {activeTab === 'incoming' && (
        <div className="space-y-4">
          {incomingRequests.length === 0 ? (
            <div className="bg-white text-[#14281D] rounded-3xl border border-[#E5E2D9] p-10 text-center">
              <Package className="w-10 h-10 text-[#40916C] mx-auto mb-3" />
              <h3 className="text-base font-bold">No incoming borrow requests yet</h3>
            </div>
          ) : (
            incomingRequests.map((req) => {
              const item = items.find((i) => i.id === req.itemId);
              const borrower = users.find((u) => u.id === req.borrowerId);
              if (!item || !borrower) return null;

              return (
                <div
                  key={req.id}
                  className="bg-white text-[#14281D] rounded-2xl border border-[#E5E2D9] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                >
                  <div className="flex items-start gap-4">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-20 h-20 rounded-2xl object-cover bg-[#F1EFE7] shrink-0"
                    />
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {statusBadge(req.status)}
                        <span className="text-xs text-[#6B7F73]">
                          Requested {formatDisplayDate(req.createdAt)}
                        </span>
                      </div>
                      <h3 className="text-base font-bold">{item.title}</h3>
                      <div className="text-xs text-[#33483D]">
                        Borrower: <strong>{borrower.name}</strong> •{' '}
                        <span className="font-semibold text-[#1B4332]">
                          {formatDisplayDate(req.startDate)} → {formatDisplayDate(req.endDate)} ({req.totalDays}d)
                        </span>
                      </div>
                      <div className="p-3 rounded-xl bg-[#F8F7F2] border border-[#E6E3DA] text-xs italic">
                        “{req.message}”
                      </div>
                    </div>
                  </div>

                  <div className="flex sm:items-center gap-2.5 shrink-0">
                    {req.status === 'pending' ? (
                      <>
                        <button
                          onClick={() => onDecision(req.id, 'declined')}
                          className="px-4 py-2.5 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-bold"
                        >
                          Decline
                        </button>
                        <button
                          onClick={() => onDecision(req.id, 'approved')}
                          className="px-5 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-xs font-bold flex items-center gap-1.5"
                        >
                          <Check className="w-4 h-4" />
                          <span>Approve Request</span>
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => onInspectItem(item.id)}
                        className="px-4 py-2 rounded-xl bg-[#F8F7F2] text-[#1B4332] text-xs font-semibold"
                      >
                        View Item Calendar
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {activeTab === 'borrowing' && (
        <div className="space-y-4">
          {myBorrowRequests.length === 0 ? (
            <div className="bg-white text-[#14281D] rounded-3xl border border-[#E5E2D9] p-10 text-center">
              <h3 className="text-base font-bold">You haven’t borrowed anything yet</h3>
              <button
                onClick={onNavigateExplore}
                className="mt-4 px-5 py-2.5 rounded-xl bg-[#1B4332] text-white text-xs font-bold"
              >
                Explore Marketplace
              </button>
            </div>
          ) : (
            myBorrowRequests.map((req) => {
              const item = items.find((i) => i.id === req.itemId);
              const owner = users.find((u) => u.id === req.ownerId);
              if (!item || !owner) return null;

              return (
                <div
                  key={req.id}
                  className="bg-white text-[#14281D] rounded-2xl border border-[#E5E2D9] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                >
                  <div className="flex items-start gap-4">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-20 h-20 rounded-2xl object-cover bg-[#F1EFE7] shrink-0"
                    />
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {statusBadge(req.status)}
                        <span className="text-xs font-semibold text-[#5C7065]">
                          Deposit: ${req.totalDeposit} • Fee: ${req.totalFee}
                        </span>
                      </div>
                      <h3 className="text-base font-bold">{item.title}</h3>
                      <div className="text-xs text-[#33483D]">
                        Owner: <strong>{owner.name}</strong> ({item.neighborhood}) •{' '}
                        <span className="font-semibold text-[#1B4332]">
                          {formatDisplayDate(req.startDate)} → {formatDisplayDate(req.endDate)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {req.status === 'pending' && (
                      <button
                        onClick={() => onUpdateLifecycle(req.id, 'cancelled')}
                        className="px-4 py-2.5 rounded-xl border border-[#DCD8CC] text-xs font-bold hover:bg-red-50 hover:text-red-700"
                      >
                        Cancel Request
                      </button>
                    )}
                    {req.status === 'approved' && (
                      <button
                        onClick={() => onUpdateLifecycle(req.id, 'active')}
                        className="px-4 py-2.5 rounded-xl bg-[#1B4332] text-white text-xs font-bold"
                      >
                        Confirm Picked Up
                      </button>
                    )}
                    {req.status === 'active' && (
                      <button
                        onClick={() => onUpdateLifecycle(req.id, 'returned', 5)}
                        className="px-4 py-2.5 rounded-xl bg-[#2D6A4F] text-white text-xs font-bold"
                      >
                        Mark Returned & Rate 5★
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {activeTab === 'my-items' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {myOwnedItems.map((item) => (
            <div
              key={item.id}
              className="bg-white text-[#14281D] rounded-2xl border border-[#E5E2D9] p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start gap-4">
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  className="w-20 h-20 rounded-2xl object-cover bg-[#F1EFE7] shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase text-[#40916C]">
                      {item.category}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        item.isPaused
                          ? 'bg-gray-100 text-gray-600'
                          : 'bg-[#D8F3DC] text-[#1B4332]'
                      }`}
                    >
                      {item.isPaused ? 'Paused' : 'Active'}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold mt-1 line-clamp-1">{item.title}</h3>
                  <p className="text-xs text-[#5C7065] mt-1">
                    {item.dailyFee === 0 ? 'Free' : `$${item.dailyFee}/day`} • ${item.refundableDeposit} deposit
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-[#F1EFE7] flex items-center justify-between gap-2">
                <button
                  onClick={() => onInspectItem(item.id)}
                  className="px-3 py-2 rounded-xl bg-[#F8F7F2] text-[#1B4332] text-xs font-bold"
                >
                  Calendar
                </button>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onTogglePause(item.id)}
                    className="px-3 py-2 rounded-xl border border-[#DCD8CC] text-xs font-semibold flex items-center gap-1"
                  >
                    {item.isPaused ? (
                      <>
                        <PlayCircle className="w-3.5 h-3.5 text-[#2D6A4F]" /> Unpause
                      </>
                    ) : (
                      <>
                        <PauseCircle className="w-3.5 h-3.5 text-amber-600" /> Pause
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => onDeleteItem(item.id)}
                    className="p-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// PAGE 2: HOW IT WORKS
// ============================================================================

function HowItWorksPage({
  era,
  onStartExploring,
  onStartListing,
}: {
  era: EraMode;
  onStartExploring: () => void;
  onStartListing: () => void;
}) {
  const steps = [
    {
      num: '01',
      title: 'Browse Verified Neighborhood Gear',
      desc: 'Filter by category, search for specific tools or appliances, and inspect live availability calendars within walking or short driving distance.',
      icon: <Search className="w-6 h-6 text-[#1B4332]" />,
    },
    {
      num: '02',
      title: 'Request Your Exact Dates',
      desc: 'Select your pickup and return dates. Our conflict-free scheduler locks in your dates once the owner approves your quick intro message.',
      icon: <CalendarIcon className="w-6 h-6 text-[#1B4332]" />,
    },
    {
      num: '03',
      title: 'Pick Up, Build & Return Safely',
      desc: 'Meet on the porch or use a lockbox code. Every borrow is backed by a transparent refundable security deposit returned automatically upon drop-off.',
      icon: <ShieldCheck className="w-6 h-6 text-[#1B4332]" />,
    },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <span className="px-3.5 py-1 rounded-full bg-[#D8F3DC] text-[#1B4332] text-xs font-bold uppercase tracking-wider">
          Simple, Safe & Sustainable
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold">How BorrowBetter Works</h1>
        <p className="text-sm sm:text-base opacity-80">
          The average power drill is used for just 13 minutes over its entire lifetime. Sharing with neighbors saves money, storage space, and manufacturing emissions.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {steps.map((s) => (
          <div
            key={s.num}
            className={`p-7 space-y-4 border ${
              era === '2077'
                ? 'bg-[#0F172A] border-cyan-500/40 rounded-3xl'
                : 'bg-white text-[#14281D] border-[#E5E2D9] rounded-3xl shadow-2xs'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="w-12 h-12 rounded-2xl bg-[#D8F3DC] flex items-center justify-center">
                {s.icon}
              </div>
              <span className="text-2xl font-black opacity-30">{s.num}</span>
            </div>
            <h3 className="text-lg font-bold">{s.title}</h3>
            <p className="text-xs sm:text-sm opacity-80 leading-relaxed">{s.desc}</p>
          </div>
        ))}
      </div>

      <div className="bg-[#1B4332] text-white rounded-3xl p-8 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <h2 className="text-2xl font-extrabold">Ready to borrow or share?</h2>
          <p className="text-sm text-[#D8F3DC]">
            Jump into the live marketplace or test the full two-sided lending flow by switching between Maya, David, and Elena in the top bar.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <button
            onClick={onStartExploring}
            className="px-6 py-3 rounded-xl bg-white text-[#1B4332] text-sm font-bold"
          >
            Explore Catalog
          </button>
          <button
            onClick={onStartListing}
            className="px-6 py-3 rounded-xl bg-[#2D6A4F] border border-[#40916C] text-white text-sm font-bold"
          >
            List an Item
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// ACCOUNT SWITCHER & NEIGHBOR REGISTRATION MODAL (WITH DROP 8 ROASTS)
// ============================================================================

interface AuthSwitcherModalProps {
  users: UserProfile[];
  currentUser: UserProfile;
  onSelectUser: (id: string) => void;
  onRegisterUser: (name: string, email: string, neighborhood: string, bio: string) => void;
  onValidationRoast: (roast: string) => void;
  onClose: () => void;
}

function AuthSwitcherModal({
  users,
  currentUser,
  onSelectUser,
  onRegisterUser,
  onValidationRoast,
  onClose,
}: AuthSwitcherModalProps) {
  const [mode, setMode] = useState<'switch' | 'signup'>('switch');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [neighborhood, setNeighborhood] = useState('Cedar Park North');
  const [bio, setBio] = useState('');
  const [signupRoast, setSignupRoast] = useState('');

  const handleSignup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      const roast = 'Nameless mystery neighbor? Enter your full name so people know who’s borrowing their saw!';
      setSignupRoast(roast);
      onValidationRoast(roast);
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      const roast = 'That email looks like a cat walked across the keyboard. Try name@example.com!';
      setSignupRoast(roast);
      onValidationRoast(roast);
      return;
    }
    setSignupRoast('');
    onRegisterUser(name, email, neighborhood, bio);
  };

  return (
    <div className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white text-[#14281D] rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-[#E5E2D9]">
        <div className="px-6 py-4 bg-[#F8F7F2] border-b border-[#E5E2D9] flex items-center justify-between">
          <h3 className="text-base font-extrabold text-[#1B4332]">
            Neighbor Account & Role Switcher
          </h3>
          <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-[#EAE7DC]">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex gap-2 bg-[#F8F7F2] p-1.5 rounded-2xl border border-[#E5E2D9]">
            <button
              onClick={() => setMode('switch')}
              className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
                mode === 'switch' ? 'bg-[#1B4332] text-white' : 'text-[#42574C]'
              }`}
            >
              Switch Active Neighbor
            </button>
            <button
              onClick={() => setMode('signup')}
              className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
                mode === 'signup' ? 'bg-[#1B4332] text-white' : 'text-[#42574C]'
              }`}
            >
              Create New Profile
            </button>
          </div>

          {mode === 'switch' ? (
            <div className="space-y-2.5">
              <p className="text-xs text-[#5C7065]">
                Switch between verified community members to test sending borrow requests and approving them as an item owner:
              </p>
              {users.map((u) => {
                const isSelected = u.id === currentUser.id;
                return (
                  <button
                    key={u.id}
                    onClick={() => onSelectUser(u.id)}
                    className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all ${
                      isSelected
                        ? 'bg-[#D8F3DC]/50 border-[#2D6A4F]'
                        : 'bg-white border-[#E5E2D9] hover:border-[#2D6A4F]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-white text-xs font-bold"
                        style={{ backgroundColor: u.avatarBg }}
                      >
                        {u.avatarInitials}
                      </div>
                      <div>
                        <div className="text-sm font-bold flex items-center gap-1.5">
                          {u.name}
                          <ShieldCheck className="w-3.5 h-3.5 text-[#2D6A4F]" />
                        </div>
                        <div className="text-xs text-[#5C7065]">
                          {u.neighborhood} • {u.itemsSharedCount} tools listed
                        </div>
                      </div>
                    </div>
                    {isSelected && (
                      <span className="px-2.5 py-1 rounded-full bg-[#1B4332] text-white text-[11px] font-bold">
                        Active
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <form onSubmit={handleSignup} className="space-y-4">
              {signupRoast && (
                <div className="p-3 rounded-xl bg-purple-50 border border-purple-300 text-purple-950 text-xs font-semibold">
                  😏 {signupRoast}
                </div>
              )}
              <div>
                <label className="block text-xs font-bold mb-1">Full Name *</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Jordan Alvarez"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#DCD8CC] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Verified Email *</label>
                <input
                  type="text"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jordan@neighborhood.org"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#DCD8CC] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Neighborhood</label>
                <input
                  type="text"
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#DCD8CC] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Short Bio</label>
                <textarea
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Tell neighbors what projects you enjoy..."
                  className="w-full p-3 rounded-xl bg-[#F8F7F2] border border-[#DCD8CC] text-xs"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-sm font-bold"
              >
                Create Verified Profile & Sign In
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// FULL-STACK POSTGRESQL SCHEMA & NODE.JS EXPRESS API BLUEPRINT MODAL
// ============================================================================

function BackendBlueprintModal({ onClose }: { onClose: () => void }) {
  const [copied, setCopied] = useState(false);

  const sqlSchema = `-- BorrowBetter Replit PostgreSQL Database Schema
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  neighborhood VARCHAR(120) NOT NULL,
  verified BOOLEAN DEFAULT TRUE,
  rating NUMERIC(3,2) DEFAULT 5.00,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(180) NOT NULL,
  brand_model VARCHAR(120),
  category VARCHAR(60) NOT NULL,
  condition VARCHAR(30) NOT NULL,
  daily_fee NUMERIC(8,2) DEFAULT 0.00,
  refundable_deposit NUMERIC(8,2) DEFAULT 25.00,
  neighborhood VARCHAR(120) NOT NULL,
  description TEXT NOT NULL,
  care_instructions TEXT,
  pickup_notes TEXT,
  image_url TEXT,
  is_paused BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE borrow_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  borrower_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  total_deposit NUMERIC(8,2) NOT NULL,
  total_fee NUMERIC(8,2) NOT NULL,
  message TEXT,
  status VARCHAR(24) NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT valid_date_range CHECK (end_date >= start_date)
);`;

  const handleCopy = () => {
    navigator.clipboard?.writeText(sqlSchema);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white text-[#14281D] rounded-3xl max-w-3xl w-full overflow-hidden shadow-2xl border border-[#E5E2D9] max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 bg-[#1B4332] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Server className="w-5 h-5 text-[#95D5B2]" />
            <h3 className="text-base font-bold">
              Full-Stack Architecture: Node.js + Replit PostgreSQL
            </h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-white/15">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-xs">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold flex items-center gap-1.5">
                <Code2 className="w-4 h-4 text-[#2D6A4F]" />
                PostgreSQL Schema (schema.sql)
              </span>
              <button
                onClick={handleCopy}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#F8F7F2] hover:bg-[#EAE7DC] border border-[#DCD8CC] font-semibold text-[#1B4332]"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copied ? 'Copied!' : 'Copy SQL'}</span>
              </button>
            </div>
            <pre className="p-4 rounded-2xl bg-[#14281D] text-[#D8F3DC] overflow-x-auto font-mono text-[11px] leading-relaxed">
              {sqlSchema}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}