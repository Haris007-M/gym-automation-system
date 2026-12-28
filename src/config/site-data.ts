/*
 * ============================================================================
 *  SITE DATA — every piece of static content in one file.
 *  Brand name, menus, banners, text, packages, prices, contact details.
 *  Edit here; no component needs to change.
 *  (Values marked "placeholder" are sample data to be replaced with real ones.)
 * ============================================================================
 */
import {
  BadgeCheck,
  BarChart3,
  CalendarCheck,
  CreditCard,
  Dumbbell,
  Flame,
  Footprints,
  Inbox,
  HeartPulse,
  LayoutDashboard,
  QrCode,
  Receipt,
  ScanLine,
  ScrollText,
  Settings,
  ShieldCheck,
  Smartphone,
  Tags,
  Trophy,
  UserCog,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";

export const brand = {
  name: "FitCore Gym", // placeholder
  shortName: "FitCore",
  tagline: "Train hard. Manage smart.",
  description:
    "Memberships, payments, attendance and QR check-in — one simple system for your whole gym.",
};

export const currency = { code: "PKR", locale: "en-PK" } as const;

export const contact = {
  phone: "+92 300 0000000", // placeholder
  email: "hello@example.com", // placeholder
  address: "Main Boulevard, Your City", // placeholder
  hours: "Mon – Sat · 6:00 AM – 11:00 PM",
};

export const navLinks = [
  { label: "Home", href: "/#home" },
  { label: "Programs", href: "/#programs" },
  { label: "Schedule", href: "/#schedule" },
  { label: "Packages", href: "/#packages" },
  { label: "Contact", href: "/#contact" },
];

/** Social links in the footer. Replace the "#" with your real page addresses. */
export const socials = [
  { label: "Instagram", href: "#" },
  { label: "Facebook", href: "#" },
  { label: "YouTube", href: "#" },
  { label: "TikTok", href: "#" },
];

export const authLinks = {
  login: { label: "Log in", href: "/login" },
};

/** Banner slides. Photos are free-license stock (Unsplash), stored in /public/images. */
export const banners = [
  {
    image: "/images/banner-strength.jpg",
    alt: "Athlete preparing to lift a barbell",
    eyebrow: "Strength zone",
    title: "Unleash your potential",
    highlight: "potential",
    text: "Pro-grade equipment, certified trainers and a plan made for your goals.",
    cta: { label: "View packages", href: "/#packages" },
    position: "object-[50%_30%]",
  },
  {
    image: "/images/banner-equipment.jpg",
    alt: "Rows of dumbbells in a gym",
    eyebrow: "Free weights",
    title: "Every rack, every rep, tracked",
    highlight: "tracked",
    text: "Check in with a QR code and let the system record your attendance and progress.",
    cta: { label: "See features", href: "/#features" },
    position: "object-[40%_50%]",
  },
  {
    image: "/images/banner-classes.jpg",
    alt: "Woman doing a core workout on a mat",
    eyebrow: "Classes & training",
    title: "Train better, live stronger",
    highlight: "stronger",
    text: "Workout plans, renewal reminders and a member portal in your pocket.",
    cta: { label: "Join today", href: "/#contact" },
    position: "object-[50%_40%]",
  },
];

export const stats = [
  { icon: Smartphone, value: "24/7", label: "Member portal" },
  { icon: QrCode, value: "1 tap", label: "QR check-in" },
  { icon: Trophy, value: "100%", label: "Payments recorded" },
];

/** Round icon row right under the banner. */
export const highlights: { icon: LucideIcon; label: string; text: string }[] = [
  { icon: QrCode, label: "QR check-in", text: "Scan and walk in" },
  { icon: Dumbbell, label: "Pro equipment", text: "Racks, machines, free weights" },
  { icon: Users, label: "Expert trainers", text: "Plans made for your goals" },
  { icon: Flame, label: "Daily classes", text: "HIIT, strength, yoga" },
  { icon: HeartPulse, label: "Member portal", text: "Plans, payments, progress" },
];

/** Program cards (photo + title + one line). */
export const programs = [
  {
    title: "Strength Training",
    text: "Build muscle, increase power and transform your physique.",
    image: "/images/program-strength.jpg",
    alt: "Athlete with a barbell across her shoulders",
  },
  {
    title: "HIIT Classes",
    text: "High-intensity intervals that torch calories and build endurance.",
    image: "/images/program-hiit.jpg",
    alt: "Athlete swinging battle ropes outdoors",
  },
  {
    title: "Yoga & Mobility",
    text: "Improve flexibility, balance and recovery between hard sessions.",
    image: "/images/program-yoga.jpg",
    alt: "Yoga pose at sunset",
  },
  {
    title: "Group Classes",
    text: "Train together in guided sessions that keep you consistent.",
    image: "/images/program-classes.jpg",
    alt: "Women exercising together on mats",
  },
];

/** "Why choose us" block. The bars are sample values: replace them with your own focus areas. */
export const about = {
  eyebrow: "Why choose us",
  title: "Give shape to your body",
  highlight: "your body",
  text: "Expert coaches, proven programs and a simple system behind the front desk. You focus on training; we take care of everything else.",
  image: "/images/about-portrait.jpg",
  alt: "Athlete in a dark gym, focused",
  bars: [
    { label: "Strength training", value: 94 },
    { label: "Cardio & HIIT", value: 82 },
    { label: "Mobility & recovery", value: 88 },
  ],
  cta: { label: "Explore programs", href: "/#programs" },
};

/** Weekly class timetable (sample times). One list per category: Monday → Saturday, "" = no class. */
export const schedule = {
  days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  categories: [
    { name: "Strength", times: ["6:00 – 7:00 AM", "", "6:00 – 7:00 AM", "", "6:00 – 7:00 AM", "9:00 – 10:00 AM"] },
    { name: "Cardio", times: ["5:00 – 6:00 PM", "5:00 – 6:00 PM", "", "5:00 – 6:00 PM", "", "8:00 – 9:00 AM"] },
    { name: "HIIT", times: ["7:00 – 8:00 PM", "", "7:00 – 8:00 PM", "", "7:00 – 8:00 PM", ""] },
    { name: "Yoga", times: ["", "8:00 – 9:00 AM", "", "8:00 – 9:00 AM", "", "10:30 – 11:30 AM"] },
    { name: "Boxing", times: ["", "6:30 – 7:30 PM", "", "6:30 – 7:30 PM", "", "5:00 – 6:00 PM"] },
  ],
};

export const gallery = {
  eyebrow: "Community",
  title: "Train together",
  text: "Real people. Real progress.",
  images: [
    { src: "/images/gallery-1.jpg", alt: "Woman training with dumbbells on a bench" },
    { src: "/images/gallery-2.jpg", alt: "Man doing a barbell curl" },
    { src: "/images/gallery-3.jpg", alt: "Woman doing a core workout" },
    { src: "/images/gallery-4.jpg", alt: "Close-up of a lifter gripping a barbell" },
    { src: "/images/gallery-5.jpg", alt: "Empty training floor with treadmills" },
  ],
};

/**
 * Member reviews. Left empty on purpose: add only REAL reviews (name, role, quote) and the
 * "What members say" section appears by itself.
 */
export const testimonials: { name: string; role: string; quote: string }[] = [];

export const cta = {
  eyebrow: "Ready to begin?",
  title: "Your stronger journey starts today",
  highlight: "today",
  text: "Take the first step. Visit us, pick a plan and we will have you training the same day.",
  cta: { label: "Join now", href: "/#contact" },
  image: "/images/cta-barbell.jpg",
  alt: "Lifter crouched over a barbell in a dark gym",
};

export const features: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Users,
    title: "Member management",
    text: "Admission, profile, photo and ID in one place with a clear status for every member.",
  },
  {
    icon: CreditCard,
    title: "Invoices & payments",
    text: "Create invoices, record cash or bank payments and keep pending dues under control.",
  },
  {
    icon: QrCode,
    title: "QR check-in",
    text: "Each member gets a QR pass. Expired memberships are blocked at the door automatically.",
  },
  {
    icon: CalendarCheck,
    title: "Attendance tracking",
    text: "Daily and monthly attendance recorded instantly, visible to reception and owners.",
  },
  {
    icon: BarChart3,
    title: "Owner reports",
    text: "Revenue, active members and renewals at a glance so decisions are easy.",
  },
  {
    icon: ShieldCheck,
    title: "Role based security",
    text: "Super admin, owner, reception and member each see only what they are allowed to.",
  },
];

/**
 * Website section "Choose your membership". Names, prices and lengths come from the dashboard (Packages & pricing).
 * Only the extra bullet points live here, matched by package name; a package without an entry shows its description.
 */
export const packagesSection = {
  text: "Pick the plan that fits you and start training today.",
  empty: "Please contact us or visit the front desk for our current packages and prices.",
};
export const packageExtras: Record<string, { badge?: string; perks: string[] }> = {
  Monthly: { perks: ["Full gym access", "QR member pass", "Member portal", "Group classes"] },
  Quarterly: { badge: "Most popular", perks: ["Everything in Monthly", "Personal workout plan", "Body check-ups"] },
  Yearly: { perks: ["Everything in Quarterly", "Trainer sessions", "Priority support"] },
};

/** Texts of the login / password pages. Error messages are deliberately generic (no account guessing). */
export const authText = {
  loginTitle: "Welcome back",
  loginSubtitle: "Log in to open your dashboard.",
  forgotTitle: "Forgot your password?",
  forgotSubtitle: "Enter your e-mail and we will send you a reset link.",
  resetTitle: "Choose a new password",
  resetSubtitle: "Use at least 10 characters with letters and numbers.",
  changeTitle: "Set your own password",
  changeSubtitle: "You are using a temporary password. Choose a new one to continue (10+ characters, letters and numbers).",
  profileProblemTitle: "We could not load your account",
  profileProblemText:
    "You are signed in, but your account details could not be read. This usually means the database setup is not finished (a migration has not been run) or the account has no profile. Log out and try again; if it continues, contact the gym administrator.",
  blockedTitle: "Account suspended",
  blockedText: "Your account is currently blocked. Please contact the gym reception or admin to get access again.",
  noAccountHint: "Accounts are created by the gym. Ask reception if you do not have a login yet.",
  invalidCredentials: "Invalid e-mail or password.",
  invalidEmail: "Please enter a valid e-mail address.",
  tooManyAttempts: "Too many attempts. Please wait a few minutes and try again.",
  notConfigured: "The server is not configured yet (Supabase keys missing in .env.local).",
  noProfile: "Your login has no gym profile yet. Please contact the gym.",
  suspended: "This account is suspended. Please contact the gym.",
  resetSent: "If an account exists for that e-mail, a reset link is on its way. Check your inbox.",
  linkExpired: "This reset link is invalid or has expired. Please request a new one.",
  linkError: "That link is invalid or has expired. Please request a new one.",
  passwordRule: "Password must be at least 10 characters and include letters and numbers.",
  passwordMismatch: "The two passwords do not match.",
  passwordUpdateFailed: "Could not update the password. Please try again.",
};

/** The gym's local time zone, used wherever a date is shown as "today". Keep in sync with gym_settings.timezone. */
export const gymTimeZone = "Asia/Karachi";

/** Titles and wording of every dashboard chart. Change the text here. */
export const chartText = {
  empty: "Nothing to show yet. Numbers appear here as soon as there is activity.",
  checkinsTitle: "Check-ins",
  checkinsText: "Members who came in, last 14 days",
  checkinsName: "Check-ins",
  collectionsTitle: "Collections",
  collectionsText: "Payments received, last 7 days",
  collectionsName: "Received",
  revenueTitle: "Revenue",
  revenueText: "Payments received per month, last 6 months",
  revenueName: "Revenue",
  newMembersTitle: "New members",
  newMembersText: "Admissions per month, last 6 months",
  newMembersName: "New members",
  statusTitle: "Membership status",
  statusText: "Where every member stands today",
  statusTotal: "members",
  plansTitle: "Members by plan",
  plansText: "Active memberships per package",
  plansTotal: "active",
  activityTitle: "System activity",
  activityText: "Recorded changes per day, last 14 days",
  activityName: "Changes",
  accountsTitle: "Logins by role",
  accountsText: "Everyone who can sign in",
  accountsTotal: "logins",
  myVisitsTitle: "My visits",
  myVisitsText: "Gym visits per week, last 8 weeks",
  myVisitsName: "Visits",
  progressTitle: "Membership progress",
  progressText: "How much of your plan is used",
  progressNone: "No active plan",
  statusLabels: {
    active: "Active",
    expired: "Expired",
    pending: "Waiting for payment",
    suspended: "Suspended",
    upcoming: "Starts soon",
    cancelled: "Cancelled",
    none: "No plan",
  } as Record<string, string>,
};

/** Texts of the admission form, member list and member pages. */
export const membersText = {
  admissionTitle: "New admission",
  admissionSubtitle: "Register a member, choose a package, take the first payment and activate the membership in one go.",
  sectionMember: "1 · Member details",
  sectionPackage: "2 · Package",
  sectionPayment: "3 · Payment",
  sectionLogin: "4 · Member app login (optional)",
  submit: "Admit member",
  maxStaffDiscount: "Discount above 20% needs an owner.",
  payNow: "Collect payment now",
  payLater: "Pay later (membership stays pending)",
  payLaterHint: "The invoice is created and stays open. The membership starts as soon as it is paid in full.",
  partialHint: "A partial payment is saved, but the membership only starts once the invoice is paid in full.",
  loginLabel: "Create a login so the member can use the member portal",
  loginHint: "Needs an e-mail address. A temporary password is shown once; the member must choose their own at first login.",
  terms: "The member has read and accepted the gym rules and terms.",
  successTitle: "Member admitted",
  successActive: "Membership is active. Hand over the member card.",
  successPending: "Invoice is open. The membership starts when it is paid in full.",
  loginCreatedTitle: "Member login created",
  newAdmission: "Admit another member",
  viewMember: "Open member",
  printCard: "Print card & receipt",
  membersTitle: "Members",
  membersSubtitle: "Search, open a member, take payments and print cards.",
  searchPlaceholder: "Search by name, phone or member ID",
  noMembers: "No members match. Try another search or filter.",
  nameRequired: "Please enter the member's full name.",
  phoneInvalid: "Phone may contain only digits, spaces, + - ( ), at least 5 characters.",
  emailInvalid: "Please enter a valid e-mail address.",
  dobInvalid: "Please enter a valid date of birth.",
  packageRequired: "Please choose a package.",
  amountInvalid: "Please enter a valid amount.",
  termsRequired: "The member must accept the gym rules.",
  loginNeedsEmail: "An e-mail address is needed to create a login.",
  payAmountRequired: "Enter the amount received, or choose Pay later.",
  paymentSaved: "Payment recorded.",
  alreadyHasLogin: "This member already has a login.",
  noPackages: "There are no active packages yet. An owner must add one before members can be admitted.",
  paymentMethods: { cash: "Cash", bank_transfer: "Bank transfer", card: "Card", other: "Other" } as Record<string, string>,
  filters: [
    { value: "", label: "All" },
    { value: "active", label: "Active" },
    { value: "pending", label: "Waiting for payment" },
    { value: "expired", label: "Expired" },
    { value: "dues", label: "Has dues" },
    { value: "archived", label: "Archived" },
  ],
};

/** Texts for looking after an existing member: edit, archive, photo and ID, new QR pass, suspend. */
export const careText = {
  editButton: "Edit details",
  editTitle: "Edit member",
  save: "Save changes",
  cancel: "Cancel",
  emailHint: "Contact e-mail only. The e-mail used to log in stays the same.",
  photoAlt: "Photo of the member",
  addPhoto: "Add photo",
  changePhoto: "Change photo",
  idTitle: "ID document",
  idText: "A picture or PDF of the ID card. Only staff and the member can open it.",
  idNone: "No ID document saved yet.",
  idOpen: "Open ID document",
  addId: "Add ID",
  changeId: "Replace ID",
  fileSaved: "Saved.",
  fileMissing: "Please choose a file.",
  fileTooBig: "This file is too big. The limit is 3 MB.",
  fileType: "This file cannot be used. Choose a JPG, PNG or WebP picture (for an ID, a PDF also works).",
  uploadFailed: "The file could not be saved. Please try again.",
  passTitle: "QR pass",
  passText: "Lost phone or card? Issue a new pass. The old one stops working at once.",
  passButton: "Issue new QR pass",
  passConfirm: "Issue a new QR pass? The member's old card and QR code stop working immediately.",
  passIssued: "New pass issued. Print the new card for the member.",
  periodsTitle: "Memberships",
  periodsText: "Suspending blocks entry. The end date does not move, so suspended days are not added back.",
  periodsNone: "No membership yet.",
  suspend: "Suspend",
  suspendConfirm: "Suspend this membership? The member cannot enter until you resume it.",
  suspended: "Membership suspended.",
  resume: "Resume",
  resumeConfirm: "Resume this membership? The member can enter again until the end date.",
  resumed: "Membership active again.",
  endedWhileSuspended: "Ended while suspended. Sell a new package below.",
  changedMeanwhile: "This membership has changed in the meantime. Reload the page and look again.",
  archiveTitle: "Archive",
  archiveText: "For people who left the gym. They disappear from the lists and cannot check in. All records are kept.",
  archiveButton: "Archive member",
  archiveConfirm: "Archive this member? They cannot check in until you bring them back. Nothing is deleted.",
  archived: "Member archived.",
  archivedBadge: "Archived",
  restoreText: "This member is archived: hidden from the lists and refused at check-in.",
  restoreButton: "Bring member back",
  restoreConfirm: "Bring this member back to the lists?",
  restored: "Member is back in the lists.",
};

/** Texts of the "Users & roles" / "Staff" pages. */
export const usersText = {
  superAdminTitle: "Users & roles",
  superAdminSubtitle: "Create gym owners and receptionists, reset passwords and suspend accounts.",
  ownerTitle: "Staff & permissions",
  ownerSubtitle: "Create receptionist logins, reset passwords and suspend accounts.",
  createTitle: "Add a new login",
  createButton: "Create login",
  listTitle: "Accounts",
  empty: "No accounts yet. Create the first one above.",
  resetButton: "New temporary password",
  suspendButton: "Suspend",
  activateButton: "Re-activate",
  suspendConfirm: "Suspend this account? The person will be blocked immediately.",
  resetConfirm: "Create a new temporary password? The old password stops working at once.",
  credentialsTitle: "Login created",
  resetCredentialsTitle: "New temporary password",
  credentialsWarning:
    "Shown only once. Give it to the person privately (in person or by a private message). They must choose their own password the first time they log in.",
  mustChangeBadge: "Temporary password",
  nameRequired: "Please enter the full name.",
  emailInvalid: "Please enter a valid e-mail address.",
  phoneInvalid: "Phone may contain only digits, spaces, + - ( ).",
  roleInvalid: "Please choose a role.",
  emailTaken: "A login with this e-mail already exists.",
  notAllowed: "You are not allowed to do that.",
  notYourself: "You cannot do this to your own account.",
  generic: "Something went wrong. Nothing was changed. Please try again.",
};

export const roleLabels = {
  super_admin: "Super Admin",
  gym_owner: "Gym Owner",
  receptionist: "Receptionist",
  member: "Member",
} as const;

/** `short` = the one-word label the phone's bottom bar shows when the full label is too long. */
export type NavItem = { label: string; href: string; icon: LucideIcon; soon?: boolean; short?: string; feature?: ReceptionFeature };

/** Owner-level pages the owner / super admin can hand to the receptionist, one switch each (Gym settings). */
export const receptionFeatures = [
  { key: "packages", label: "Packages & pricing", hint: "Create, edit and remove membership plans and prices." },
  { key: "requests", label: "Member requests", hint: "Approve or reject renewal and cancellation requests from members." },
  { key: "reports", label: "Reports & money charts", hint: "Collections, outstanding dues, revenue charts and the CSV export." },
  { key: "audit", label: "Audit logs", hint: "See who changed what and when." },
  { key: "billing", label: "Invoice & discount controls", hint: "Void invoices, give discounts above 20 %, change membership status and dates." },
] as const;
export type ReceptionFeature = (typeof receptionFeatures)[number]["key"];

/** Sidebar / mobile menu of each dashboard area. `soon: true` shows the page as "coming soon". */
export const dashboardAreas: Record<
  "super-admin" | "owner" | "reception" | "member",
  { title: string; welcome: string; nav: NavItem[] }
> = {
  "super-admin": {
    title: "Super Admin",
    welcome: "Platform control: users, roles, settings and audit history.",
    nav: [
      { label: "Overview", href: "/super-admin", icon: LayoutDashboard, short: "Home" },
      { label: "Users & roles", href: "/super-admin/users", icon: UserCog, short: "Users" },
      { label: "Attendance", href: "/super-admin/attendance", icon: CalendarCheck, short: "Attendance" },
      { label: "Gym settings", href: "/super-admin/settings", icon: Settings, short: "Settings" },
      { label: "Audit logs", href: "/super-admin/audit", icon: ScrollText, short: "Audit" },
    ],
  },
  owner: {
    title: "Gym Owner",
    welcome: "Your gym at a glance: members, money and staff.",
    nav: [
      { label: "Overview", href: "/owner", icon: LayoutDashboard, short: "Home" },
      { label: "New admission", href: "/owner/admission", icon: UserPlus, short: "Admit" },
      { label: "Members", href: "/owner/members", icon: Users, short: "Members" },
      { label: "Staff & permissions", href: "/owner/staff", icon: UserCog, short: "Staff" },
      { label: "Invoices & payments", href: "/owner/payments", icon: CreditCard, short: "Payments" },
      { label: "Attendance", href: "/owner/attendance", icon: CalendarCheck, short: "Attendance" },
      { label: "Packages & pricing", href: "/owner/packages", icon: Tags, short: "Packages" },
      { label: "Member requests", href: "/owner/requests", icon: Inbox, short: "Requests" },
      { label: "Reports", href: "/owner/reports", icon: BarChart3, short: "Reports" },
      { label: "Audit logs", href: "/owner/audit", icon: ScrollText, short: "Audit" },
      { label: "Gym settings", href: "/owner/settings", icon: Settings, short: "Settings" },
    ],
  },
  reception: {
    title: "Reception",
    welcome: "Admissions, payments and check-in at the front desk.",
    nav: [
      { label: "Overview", href: "/reception", icon: LayoutDashboard, short: "Home" },
      { label: "New admission", href: "/reception/admission", icon: UserPlus, short: "Admit" },
      { label: "Members", href: "/reception/members", icon: Users, short: "Members" },
      { label: "Invoices & payments", href: "/reception/payments", icon: CreditCard, short: "Payments" },
      { label: "QR check-in", href: "/reception/check-in", icon: ScanLine, short: "Check-in" },
      { label: "Attendance", href: "/reception/attendance", icon: CalendarCheck, short: "Attendance" },
      { label: "Walk-ins & trials", href: "/reception/visitors", icon: Footprints, short: "Visitors" },
      // owner-level pages: each one shows only if the owner / super admin switched it on for the receptionist (Gym settings)
      { label: "Packages & pricing", href: "/reception/packages", icon: Tags, short: "Packages", feature: "packages" },
      { label: "Member requests", href: "/reception/requests", icon: Inbox, short: "Requests", feature: "requests" },
      { label: "Reports", href: "/reception/reports", icon: BarChart3, short: "Reports", feature: "reports" },
      { label: "Audit logs", href: "/reception/audit", icon: ScrollText, short: "Audit", feature: "audit" },
    ],
  },
  member: {
    title: "Member",
    welcome: "Your membership, QR pass and payments.",
    nav: [
      { label: "Overview", href: "/member", icon: LayoutDashboard, short: "Home" },
      { label: "My membership", href: "/member/membership", icon: BadgeCheck, short: "Plan" },
      { label: "QR pass", href: "/member/qr", icon: QrCode, short: "QR pass" },
      { label: "Payments", href: "/member/payments", icon: Receipt, short: "Payments" },
      { label: "Attendance", href: "/member/attendance", icon: CalendarCheck, short: "Visits" },
    ],
  },
};

/* ------------------------------------------------------------------ front desk (check-in, invoices, visitors) */
export const deskText = {
  amountInvalid: "Please enter a valid amount.",
  attendance: {
    title: "Attendance",
    subtitle: "Who came to the gym, day by day. Refused scans are listed too.",
    present: "Present",
    refused: "Refused",
    month: "Visits this month",
    prev: "Previous day",
    next: "Next day",
    today: "Today",
    day: "Day",
    go: "Show",
    all: "All",
    tabs: { all: "All", allowed: "Present", denied: "Refused" } as Record<string, string>,
    searchPlaceholder: "Search by member name, ID or phone",
    empty: "No check-ins on this day.",
    emptySearch: "No check-ins match this search.",
    recordedBy: "Checked in by",
    entries: (n: number) => (n === 1 ? "1 entry" : `${n} entries`),
  },
  checkIn: {
    scanButton: "Scan QR",
    title: "QR check-in",
    subtitle: "Scan the member's QR pass, or type their member ID or phone number.",
    startCamera: "Start camera",
    stopCamera: "Stop camera",
    cameraHint: "Hold the member's QR pass in front of the camera.",
    cameraBlocked: "The camera is blocked. Allow camera access in the browser, or type the member ID below.",
    cameraUnsupported: "This device cannot scan from the camera. Type the member ID or phone number below.",
    manualLabel: "Member ID or phone",
    manualPlaceholder: "M-000123 or 0300 1234567",
    manualButton: "Check in",
    codeInvalid: "Enter a member ID like M-000123 or a phone number.",
    badQr: "This is not a member pass.",
    notFound: "No member found with these details.",
    ambiguous: "More than one member matches. Use the member ID instead.",
    allowedTitle: "Welcome in",
    alreadyIn: "Already checked in today",
    daysLeft: (n: number) => (n === 0 ? "Membership ends today" : n === 1 ? "1 day left" : `${n} days left`),
    deniedTitle: "Do not let in",
    reasons: {
      unknown_member: "This QR pass is not known. Ask the member for their latest pass.",
      member_archived: "This member is marked inactive.",
      payment_pending: "Payment is still pending. Take the payment first.",
      membership_suspended: "The membership is suspended.",
      membership_expired: "The membership has expired. Renew it first.",
      no_membership: "This member has no membership yet.",
    } as Record<string, string>,
    todayTitle: "Today's check-ins",
    todayEmpty: "Nobody has checked in yet today.",
    allowed: "Allowed",
    denied: "Denied",
    viewOnlyTitle: "Check-in is done at the front desk",
    viewOnlyText: "Below is the live list of today's visits.",
    methods: { qr: "QR", manual: "Typed" } as Record<string, string>,
  },
  renew: {
    title: "Renew or add a package",
    button: "Renew membership",
    packageRequired: "Please choose a package.",
    payAmountRequired: "Enter the amount received.",
    success: "Renewal saved",
    open: "This member already has an unpaid membership. Record that payment first.",
  },
  invoices: {
    title: "Invoices & payments",
    subtitle: "Every invoice and every payment received at the desk.",
    tabs: { pending: "Unpaid", paid: "Paid", void: "Cancelled", all: "All" } as Record<string, string>,
    searchPlaceholder: "Search invoice no. or member",
    empty: "No invoices match.",
    newTitle: "New invoice",
    newText: "A one-off charge for an existing member (personal training, locker, merchandise).",
    memberCode: "Member ID",
    memberCodePlaceholder: "M-000123",
    memberCodeInvalid: "Enter the member ID like M-000123.",
    description: "What is it for?",
    descriptionRequired: "Please describe what the invoice is for.",
    amount: "Amount (PKR)",
    dueDate: "Due date (optional)",
    notes: "Note (optional)",
    create: "Create invoice",
    created: (no: string, name: string) => `Invoice ${no} created for ${name}.`,
    voidButton: "Cancel invoice",
    voidConfirm: "Cancel this invoice? A membership waiting for it is cancelled too. This cannot be undone.",
    voided: "Invoice cancelled.",
    recentPayments: "Recent payments",
    paymentsEmpty: "No payments yet.",
    colInvoice: "Invoice",
    colMember: "Member",
    colTotal: "Total",
    colPaid: "Paid",
    colStatus: "Status",
    status: { pending: "Unpaid", paid: "Paid", void: "Cancelled" } as Record<string, string>,
  },
  visitors: {
    title: "Walk-ins & trials",
    subtitle: "Write down everyone who visits, so nobody is forgotten. Turn them into members when they join.",
    newTitle: "Add a visitor",
    save: "Save visitor",
    saved: "Visitor saved.",
    updated: "Status updated.",
    empty: "No visitors yet.",
    kinds: { walk_in: "Walk-in", trial: "Free trial", tour: "Gym tour" } as Record<string, string>,
    statuses: { new: "New", booked: "Booked", attended: "Attended", no_show: "No-show", converted: "Became a member", not_interested: "Not interested" } as Record<string, string>,
    statusTones: { new: "brand", booked: "warning", attended: "brand", no_show: "danger", converted: "success", not_interested: "neutral" } as Record<string, "brand" | "warning" | "danger" | "success" | "neutral">,
    join: "Admit as member",
  },
};

/* ------------------------------------------------------------------ owner pages */
export const ownerText = {
  packages: {
    title: "Packages & pricing",
    subtitle: "What you sell and for how much. Changing a price never changes invoices already issued.",
    newTitle: "Add a package",
    editTitle: "Edit package",
    name: "Name",
    description: "Short description (optional)",
    duration: "Length (days)",
    price: "Price (PKR)",
    sort: "Order in lists",
    active: "On sale (shown at admission)",
    save: "Save package",
    cancel: "Cancel",
    edit: "Edit",
    empty: "No packages yet. Add the first one.",
    nameRequired: "Please enter a package name.",
    durationInvalid: "Length must be between 1 and 1830 days.",
    priceInvalid: "Please enter a valid price.",
    nameTaken: "A package with this name already exists.",
    created: "Package added.",
    updated: "Package updated.",
    inactive: "Not on sale",
    days: (n: number) => `${n} days`,
  },
  requests: {
    title: "Member requests",
    subtitle: "Renewal and cancellation requests sent from the member app.",
    empty: "No requests waiting.",
    pendingTitle: "Waiting for a decision",
    doneTitle: "Decided",
    approve: "Approve",
    reject: "Reject",
    note: "Note for the member (optional)",
    types: { renewal: "Wants to renew", cancellation: "Wants to cancel" } as Record<string, string>,
    renewHint: "After approving, open the member and use “Renew membership”.",
    alreadyDecided: "This request was already decided.",
    approved: "Request approved.",
    rejected: "Request rejected.",
    statuses: { pending: "Waiting", approved: "Approved", rejected: "Rejected" } as Record<string, string>,
  },
  reports: {
    title: "Reports",
    subtitle: "Money, members and visits for any period.",
    presets: { month: "This month", last: "Last month", quarter: "Last 90 days" } as Record<string, string>,
    from: "From",
    to: "To",
    apply: "Show report",
    export: "Download payments (CSV)",
    collected: "Money received",
    invoiced: "Invoiced",
    outstanding: "Still owed (all time)",
    newMembers: "New members",
    visits: "Visits",
    denied: "Denied entries",
    active: "Active members now",
    expiring: "Ending in 30 days",
    byMethod: "Received by method",
    byMethodText: "How members paid in this period.",
    topPackages: "Packages sold",
    topPackagesText: "Memberships started in this period.",
    none: "Nothing in this period.",
    invalid: "Please choose a valid period (at most 13 months).",
  },
  audit: {
    title: "Audit log",
    subtitle: "Who changed what, and when. Entries cannot be edited or deleted.",
    empty: "No entries match.",
    all: "All",
    tables: "Area",
    actions: "Action",
    colWhen: "When",
    colWho: "Who",
    colWhat: "What",
    details: "Details",
    system: "System",
    tableNames: { members: "Members", memberships: "Memberships", invoices: "Invoices", payments: "Payments", packages: "Packages", profiles: "Accounts", visitors: "Visitors", membership_requests: "Requests", gym_settings: "Gym settings", attendance: "Attendance" } as Record<string, string>,
    actionNames: { INSERT: "Created", UPDATE: "Changed", DELETE: "Deleted", CREATE_USER: "Login created", RESET_PASSWORD: "Password reset", CREATE_MEMBER_LOGIN: "Member login created" } as Record<string, string>,
  },
};

export const settingsText = {
  title: "Gym settings",
  subtitle: "The gym profile used on invoices and for the opening-hours clock.",
  name: "Gym name",
  phone: "Phone",
  email: "E-mail",
  address: "Address",
  timezone: "Time zone",
  timezoneHint: "Decides when “today” starts for check-ins, due dates and reports.",
  reminder: "Remind about renewals (days before the end)",
  accessTitle: "What the receptionist may also do",
  needsMigration: "The receptionist access switches will appear here after you run supabase/update_0008.sql once in the Supabase SQL Editor.",
  accessHint: "Everything is off until you tick it. Creating or changing logins (staff & roles) always stays with the owner and super admin. Switch what you need, then save.",
  save: "Save settings",
  saved: "Settings saved.",
  nameRequired: "Please enter the gym name.",
  timezoneInvalid: "Please choose a time zone from the list.",
  reminderInvalid: "Reminder days must be between 0 and 60.",
  note: "If you change the time zone, also update gymTimeZone in the site-data file so dates shown on screen match. The website text and photos are edited in the same file. Website prices come from Packages & pricing.",
};
export const timeZones = ["Asia/Karachi", "Asia/Dubai", "Asia/Riyadh", "Asia/Kolkata", "Asia/Dhaka", "Europe/London", "Europe/Istanbul", "America/New_York", "America/Los_Angeles", "Australia/Sydney", "UTC"] as const;

/* ------------------------------------------------------------------ member portal */
export const memberPortalText = {
  noProfile: "Your login is not linked to a member record yet. Please ask the front desk.",
  membership: {
    title: "My membership",
    subtitle: "Your plan, dates and what happens next.",
    current: "Current plan",
    from: "Started",
    until: "Ends",
    left: (n: number) => (n < 0 ? "Ended" : n === 0 ? "Ends today" : n === 1 ? "1 day left" : `${n} days left`),
    none: "You do not have a membership yet. Visit the front desk to join.",
    history: "History",
    requestTitle: "Need a change?",
    renew: "I want to renew",
    cancel: "I want to cancel",
    reason: "Message for the gym (optional)",
    send: "Send request",
    yourRequests: "Your requests",
    requestHint: "The gym owner will review it. For a renewal, the front desk will contact you to take payment.",
  },
  requestOpen: "You already have an open request of this kind.",
  requestSent: "Request sent. The gym will get back to you.",
  qr: {
    title: "My QR pass",
    subtitle: "Show this at the front desk when you arrive.",
    tip: "Keep this code private. Anyone who has it can enter as you. If you lose your phone, ask the front desk for a new pass.",
    brightness: "Tip: turn the screen brightness up when scanning.",
    notActive: "Your membership is not active right now. The desk may ask you to renew before you can enter.",
  },
  payments: {
    title: "My payments",
    subtitle: "Invoices from the gym and the payments recorded against them.",
    empty: "No invoices yet.",
    due: "Still to pay",
    payHint: "Pay at the front desk; it is recorded here right away.",
  },
  attendance: {
    title: "My attendance",
    subtitle: "Your visits to the gym.",
    thisMonth: "Visits this month",
    total: "Total visits",
    streak: "Visits in the last 30 days",
    empty: "No visits yet. Your first one will show up here.",
    denied: "Entry refused",
  },
};

/** The super admin can open the owner and reception areas to look, never to change anything. */
export const readOnlyText = {
  bannerTitle: (area: string) => `Read-only view of ${area}.`,
  bannerText: "You can look at everything here. Changes are made from each person's own area (the front desk works in Reception, the owner in Owner).",
  notice: "This page is read-only from here.",
  noticeText: "Open it from your own area to make changes.",
};

export const footer = {
  note: "Photos: free stock images from Unsplash.",
  rights: "All rights reserved.",
};
