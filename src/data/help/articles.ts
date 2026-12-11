// Help Center knowledge base. Shown at /help and used (in full) as the help
// chat assistant's only source of truth, so keep every step accurate to the UI.
// Body is light Markdown: "## " headings, "1. " numbered steps, "- " bullets,
// "| a | b |" tables, **bold** and [links](url). In-app help links are relative
// (/help/slug); links to app screens and the website use full URLs.

export const APP = "https://app.thesocceriqlab.com";
export const SITE = "https://thesocceriqlab.com";
export const SUPPORT_EMAIL = "marcus@thesocceriqlab.com";

import { COURSES, COURSE_CATEGORIES } from "@/data/lessons";

export interface HelpCategory { id: string; title: string; icon: string; blurb: string }
export interface HelpArticle { slug: string; category: string; title: string; summary: string; body: string; keywords?: string; video?: string }

// Narrated tutorial videos (public Supabase bucket "lesson-videos", folder tutorials/).
// Recorded from the live app on a phone-sized screen; see /root/tutorials on the VPS.
const VIDEO_BASE = "https://iwvymogdhvwnzqygtjim.supabase.co/storage/v1/object/public/lesson-videos/tutorials/";
export const videoSrc = (name: string) => `${VIDEO_BASE}${name}.mp4`;
export const videoPoster = (name: string) => `${VIDEO_BASE}${name}.jpg`;
export const TUTORIAL_VIDEOS: { name: string; slug: string; title: string; length: string }[] = [
  { name: "01-getting-started", slug: "getting-started", title: "Getting started", length: "0:57" },
  { name: "02-take-a-lesson", slug: "lessons-and-courses", title: "Take a lesson", length: "1:24" },
  { name: "03-match-controls", slug: "match-controls", title: "Match controls", length: "0:48" },
  { name: "04-play-a-match", slug: "play-a-match", title: "Set up a match", length: "0:52" },
  { name: "05-small-sided-games", slug: "rondos-and-small-sided-games", title: "Rondos and small-sided games", length: "0:50" },
  { name: "06-progress-and-help", slug: "progress-and-xp", title: "Your progress and getting help", length: "0:43" },
  { name: "07-redeem-a-code", slug: "redeem-a-code", title: "Redeem a code", length: "0:34" },
];

export const HELP_CATEGORIES: HelpCategory[] = [
  { id: "start", title: "Getting started", icon: "🚀", blurb: "Create an account, install the app and find your way around." },
  { id: "account", title: "Account & sign-in", icon: "👤", blurb: "Passwords, your details, emails and deleting your account." },
  { id: "billing", title: "Free trial & billing", icon: "💳", blurb: "Your trial, plans, subscribing, cancelling and receipts." },
  { id: "teams", title: "Coaches & teams", icon: "🧑‍🏫", blurb: "Coach accounts, teams, join codes, training and the team plan." },
  { id: "learn", title: "Lessons & courses", icon: "📚", blurb: "How courses and lessons work, and building your own." },
  { id: "play", title: "Matches & games", icon: "⚽", blurb: "Play Match, controls, offside, rondos and your progress." },
  { id: "help", title: "Troubleshooting & privacy", icon: "🛠️", blurb: "Fix common problems, missing emails, and your data." },
];

export const HELP_ARTICLES: HelpArticle[] = [
  // ───────────────────────────── Getting started ─────────────────────────────
  {
    slug: "getting-started", video: "01-getting-started", category: "start", title: "Getting started with Soccer IQ Lab",
    summary: "What Soccer IQ Lab is and a tour of the home screen.",
    keywords: "tour home screen overview what is",
    body: `Soccer IQ Lab teaches young players (ages 7+) to read the game: where to stand, when to pass, when to press. Players learn with short interactive lessons, then play live games against computer players on a phone, tablet or computer.

## The home screen
After you sign in at [app.thesocceriqlab.com](${APP}), the home screen shows:
- **Settings** (top left): your account, plan, name, email and password. See [Change your name, email or password](/help/change-account-details).
- **Learn**: courses of lessons that end in a live game. See [How lessons and courses work](/help/lessons-and-courses).
- **Play Match**: a full 3v3, 5v5 or 7v7 game. See [Play a match](/help/play-a-match).
- **Rondos & Small-Sided Games**: keep-the-ball games in a box. See [Rondos and small-sided games](/help/rondos-and-small-sided-games).
- **Tactical Drills**: marked *Coming Soon*.
- **Team & Training**: join your coach's team, or (coaches) create teams and schedule training. See [Join a team](/help/join-a-team).
- **My Progress**: your XP, level, skill ratings and badges. See [Your progress, XP and levels](/help/progress-and-xp).
- **Account & Plan**: a shortcut to your plan and billing.

## Where to start
1. Open **Learn** and tap the **5v5** category.
2. Open the **5v5 Pilot Course** and start **Playing Out of the Back**.
3. Finish the lesson's live game, then try **Play Match** on your own.`,
  },
  {
    slug: "create-account", category: "start", title: "Create an account",
    summary: "Sign up as a player or a coach and start your free trial.",
    keywords: "sign up register new account join",
    body: `## Steps
1. Go to [the sign-up page](${APP}/login?mode=signup) (or tap **Start free trial** on [thesocceriqlab.com](${SITE})).
2. Choose **I'm a player** or **I'm a coach**.
3. Enter a **Display name**, your **Email** and a **Password**.
4. Tap **Create account**.
5. If we ask you to confirm your email, open the email from Soccer IQ Lab, tap the link, then sign in.

Your 14-day free trial starts right away, with no card needed. See [How the free trial works](/help/free-trial).

## Signing up as a coach
Coach tools (teams, training, lesson builder) are switched on by hand, usually within a day. Until then you can use everything as a player. See [Become a coach](/help/become-a-coach).

## Already have an account?
Go to [Sign in](${APP}/login). Forgot your password? See [Reset your password](/help/reset-password).`,
  },
  {
    slug: "install-app", category: "start", title: "Use Soccer IQ Lab on your phone, tablet or computer",
    summary: "Add it to your iPhone home screen, install on Android, or use any browser.",
    keywords: "iphone ipad android app store download install home screen computer browser",
    body: `Soccer IQ Lab runs in any modern browser at [app.thesocceriqlab.com](${APP}). Your progress syncs across devices when you sign in with the same account.

## iPhone or iPad
There isn't an App Store app yet. To get an app-style icon:
1. Open [app.thesocceriqlab.com](${APP}) in **Safari**.
2. Tap the **Share** button (the square with an arrow).
3. Tap **Add to Home Screen**, then **Add**.
4. Open Soccer IQ Lab from the new icon on your home screen.

## Android
1. Open [the sign-in page](${APP}/login) on your Android phone.
2. Under **Get the mobile app**, tap **Download for Android**.
3. Open the downloaded file. If your phone asks, tap **Install anyway**.

Prefer not to install? Chrome on Android works too.

## Computer
Open [app.thesocceriqlab.com](${APP}) in Chrome, Safari, Edge or Firefox. In matches you can use the **arrow keys**, **A** to pass and **S** to shoot. See [Match controls](/help/match-controls).`,
  },

  // ─────────────────────────────── Account ───────────────────────────────
  {
    slug: "reset-password", category: "account", title: "Reset your password",
    summary: "Get a reset link if you forgot your password.",
    keywords: "forgot password can't sign in login reset link locked out",
    body: `## Steps
1. Go to [Sign in](${APP}/login).
2. Tap **Forgot password?** under the password box.
3. Enter the email you signed up with and tap **Send reset link**.
4. Open the email from Soccer IQ Lab and tap the link.
5. Enter your new password twice and save it. You're signed in.

## Didn't get the email?
- Wait a couple of minutes, then check your **spam** or **promotions** folder.
- Make sure you typed the same email you signed up with.
- Still nothing? See [I'm not getting emails](/help/missing-emails).

## Know your password and want to change it?
See [Change your name, email or password](/help/change-account-details).`,
  },
  {
    slug: "change-account-details", category: "account", title: "Change your name, email or password",
    summary: "Update your details from Settings.",
    keywords: "settings account profile display name change email change password",
    body: `All of these are in **Settings**: tap **Settings** at the top left of the home screen, or go straight to [your account](${APP}/account).

## Change your name
1. Open [Settings](${APP}/account).
2. Under **Profile**, edit **Your name**.
3. Tap **Change**. You'll see "Name saved."

## Change your email
1. Open [Settings](${APP}/account) and edit **Email** under **Profile**.
2. Tap **Change**.
3. We send a confirmation link to the **new** address. Tap it to finish. If asked, also confirm from your current inbox.
4. You'll see "Email change confirmed." Use the new email to sign in from now on.

## Change your password
1. Open [Settings](${APP}/account) and go to **Password**.
2. Enter a new password (at least 8 characters), then type it again.
3. Tap **Change password**. You'll see "Password changed."`,
  },
  {
    slug: "delete-account", category: "account", title: "Delete your account",
    summary: "Permanently delete your account and progress.",
    keywords: "remove account close account delete data",
    body: `Deleting your account is permanent. It removes your progress and lessons, and cancels any subscription so you won't be charged again.

## Players
1. Open [Settings](${APP}/account).
2. Scroll to **Sign out & delete** and tap **Delete my account…**
3. Type **DELETE** to confirm, then tap **Delete**.

## Coaches and admins
Coach and admin accounts can't be deleted from Settings, because your teams and schedules need handing over first. Email [${SUPPORT_EMAIL}](mailto:${SUPPORT_EMAIL}) and we'll do it for you.

Only want to stop paying? [Cancel your subscription](/help/cancel-subscription) instead; your account and progress stay.`,
  },
  {
    slug: "newsletter", category: "account", title: "Turn the newsletter on or off",
    summary: "Choose whether you get soccer-IQ tips and app updates by email.",
    keywords: "unsubscribe emails newsletter marketing stop emails",
    body: `Soccer IQ Lab members get a short newsletter every couple of weeks: one soccer-IQ habit, a way to practice it, and app news.

## Turn it off (or back on)
1. Open [Settings](${APP}/account).
2. Find **Newsletter** and tap the switch.

You can also tap **Unsubscribe** at the bottom of any newsletter email. Account emails (password resets, receipts, trial reminders, training notices) still arrive either way.`,
  },

  // ─────────────────────────────── Billing ───────────────────────────────
  {
    slug: "free-trial", category: "billing", title: "How the free trial works",
    summary: "14 days of full access, no card needed.",
    keywords: "trial free days how long card required",
    body: `- Every new account gets **14 days of full access**: all lessons, matches, rondos and progress tracking.
- **No card is needed** to start.
- Your trial end date shows in a banner on the home screen and on the [Subscribe page](${APP}/subscribe).
- We email you about 3 days before it ends, and again when it ends.

## Keep going after the trial
Subscribe any time during the trial. **You won't be charged until your trial ends.** See [Subscribe to a plan](/help/subscribe).

## If you don't subscribe
Nothing happens and you're never charged. Learn, Play Match, Rondos, Drills and My Progress lock, but your account and progress stay saved. Subscribe any time to pick up where you left off. See [My trial ended](/help/trial-ended).`,
  },
  {
    slug: "pricing", category: "billing", title: "Plans and pricing",
    summary: "Player plan, team plan, monthly and annual prices.",
    keywords: "price cost how much monthly annual yearly team plan per player tax",
    body: `| Plan | Monthly | Annual |
|---|---|---|
| **Player** (one player) | $7.99 / month | $79.99 / year (about 2 months free) |
| **Team plan** (coaches) | $7.99 per player / month | $79.99 per player / year |

- Applicable **sales tax** is calculated and added at checkout.
- Plans **renew automatically** until you cancel. See [Cancel your subscription](/help/cancel-subscription).
- With a **team plan**, every player on the coach's teams is covered, so players don't need their own plan. See [The team plan](/help/team-plan).

Ready? See [Subscribe to a plan](/help/subscribe).`,
  },
  {
    slug: "subscribe", category: "billing", title: "Subscribe to a plan",
    summary: "Pick monthly or annual and check out securely.",
    keywords: "subscribe buy pay upgrade checkout start plan",
    body: `## Steps
1. Open the [Subscribe page](${APP}/subscribe). You can also tap **Subscribe →** on the trial banner, or **My plan** / **Subscribe** at the top of the home screen.
2. Choose **Monthly** or **Annual** at the top.
3. Under **Player**, tap **Subscribe**. (Coaches: tap **Start team plan**. See [The team plan](/help/team-plan).)
4. Enter your card details on the secure Stripe checkout page and confirm.
5. You're sent back to Soccer IQ Lab, and the page shows you're subscribed.

If you subscribe during your free trial, **you won't be charged until the trial ends**.

Have a code? Redeem it first, then subscribe. See [Redeem a code](/help/redeem-a-code).

## Is your coach paying?
If your coach has a team plan, you don't need your own. [Join their team](/help/join-a-team) with their join code instead.`,
  },
  {
    slug: "redeem-a-code", video: "07-redeem-a-code", category: "billing", title: "Redeem a code",
    summary: "Use a free-access or discount code from Soccer IQ Lab.",
    keywords: "code coupon promo promotion voucher discount redeem free access lifetime gift",
    body: `## Steps
1. On the home screen, tap **Account & Plan**.
2. Under **Plan**, tap **🎟️ Have a code?** (You can also open the [Plan page](${APP}/subscribe) and tap **Have a code? Redeem it here**.)
3. Type your code exactly as you got it and tap **Redeem**.

## What happens next
- **Free-access code:** your account switches to free access straight away. No card needed, and it doesn't run out.
- **Discount code:** you'll see the discount above the plans. Pick a plan and tap **Subscribe**, and the discount is taken off at checkout.

## It didn't work?
- Check the spelling. Codes aren't case-sensitive, but every letter and dash counts.
- Each code can only be used a set number of times, so it may already be used up.
- Already paying for a plan? Cancel it first in **Manage billing**, or [contact us](/help/something-not-working) and we'll switch it for you.`,
  },
  {
    slug: "cancel-subscription", category: "billing", title: "Cancel your subscription",
    summary: "Cancel any time; you keep access until the end of the period.",
    keywords: "cancel stop subscription end plan don't renew billing",
    body: `## Steps
1. Open the [Subscribe page](${APP}/subscribe), or [Settings](${APP}/account) → **Plan details →**.
2. Tap **Manage billing — cancel, change card, receipts**.
3. On the billing page, tap **Cancel subscription**.
4. Choose a reason if you'd like (it helps us improve), then confirm.

## What happens next
- You **keep full access until the end of the period you've paid for**, and you won't be charged again.
- The Subscribe page shows **"Ends [date] (canceled)"**.
- Your account and progress stay saved. You can subscribe again any time.

## Changed your mind?
Before the end date, open **Manage billing** and tap **Renew subscription**.

Need a refund? See [Refunds](/help/refunds).`,
  },
  {
    slug: "switch-plan", category: "billing", title: "Switch between monthly and annual",
    summary: "Change your billing period from Manage billing.",
    keywords: "switch annual yearly monthly change plan upgrade downgrade",
    body: `## Steps
1. Open the [Subscribe page](${APP}/subscribe).
2. Tap **Manage billing — cancel, change card, receipts**.
3. Tap **Update subscription** (some screens say **Update plan**).
4. Choose the monthly or annual price, then tap **Continue** and **Confirm**.

The billing page shows exactly what you'll pay before you confirm, including any prorated amount for the change.`,
  },
  {
    slug: "card-and-receipts", category: "billing", title: "Update your card or download receipts",
    summary: "Change your payment method and see past invoices.",
    keywords: "card payment method update credit card receipt invoice billing history",
    body: `## Update your card
1. Open the [Subscribe page](${APP}/subscribe).
2. Tap **Manage billing — cancel, change card, receipts**.
3. Under **Payment method**, tap **Add payment method** (or the options next to your current card).
4. Enter the new card and save. Make it the default if asked.

## Download receipts and invoices
1. Open **Manage billing** the same way.
2. Scroll to **Invoice history**.
3. Tap an invoice to view or download it as a PDF.`,
  },
  {
    slug: "failed-payment", category: "billing", title: "My payment failed",
    summary: "What happens when a renewal can't be charged, and how to fix it.",
    keywords: "payment failed declined card expired past due",
    body: `If a renewal payment fails:
- You **keep access** while we retry the card automatically over the next couple of weeks.
- We email you a link to update your card.
- The [Subscribe page](${APP}/subscribe) shows **"Payment failed — please update your card."**

## Fix it
1. Open the [Subscribe page](${APP}/subscribe) and tap **Manage billing**.
2. Update your card. See [Update your card](/help/card-and-receipts).
3. The next retry uses the new card.

If every retry fails, the subscription is cancelled and paid features lock. Your progress stays saved, and you can [subscribe again](/help/subscribe) any time.`,
  },
  {
    slug: "refunds", category: "billing", title: "Refunds",
    summary: "Our refund policy and what to do if you were charged in error.",
    keywords: "refund money back charged wrong mistake",
    body: `- Payments aren't refundable, and we don't give credits for partial billing periods, **except where the law requires it**.
- If you cancel, you keep access until the end of the period you've paid for. See [Cancel your subscription](/help/cancel-subscription).
- **Charged in error?** Email [${SUPPORT_EMAIL}](mailto:${SUPPORT_EMAIL}) within 14 days of the charge, with your account email and the charge date, and we'll make it right.

Full details are in our [Terms](${SITE}/terms).`,
  },
  {
    slug: "trial-ended", category: "billing", title: "My trial ended: what can I still use?",
    summary: "What locks after the trial, and how to unlock it again.",
    keywords: "trial ended expired locked can't play subscribe access",
    body: `When your trial ends without a subscription:
- **Locked:** Learn, Play Match, Rondos & Small-Sided Games, Drills and My Progress. Opening them takes you to the Subscribe page.
- **Still available:** Settings, Team & Training and the Subscribe page.
- **Saved:** all your progress and lessons.

## Unlock everything again
- [Subscribe to a plan](/help/subscribe), or
- if your coach has a team plan, [join their team](/help/join-a-team). Team plan players get access as soon as they join.`,
  },

  // ─────────────────────────────── Teams ───────────────────────────────
  {
    slug: "become-a-coach", category: "teams", title: "Become a coach",
    summary: "How coach accounts get switched on.",
    keywords: "coach account role coach tools approve",
    body: `Coach accounts can create teams, share join codes, schedule training and build lessons.

## New account
1. On [sign-up](${APP}/login?mode=signup), choose **I'm a coach**.
2. Finish creating your account.
3. We switch on coach tools by hand, usually within a day. Until then you can use everything as a player.

## Existing player account
Email [${SUPPORT_EMAIL}](mailto:${SUPPORT_EMAIL}) from your account email and ask for coach access.

Once you're a coach, the home screen's **Team & Training** card reads "Your teams, join codes & training schedule".`,
  },
  {
    slug: "create-team", category: "teams", title: "Create a team and share the join code",
    summary: "Coaches: set up a team and invite players.",
    keywords: "create team join code invite players roster coach",
    body: `## Create a team
1. Open [Team & Training](${APP}/team).
2. Under **MY TEAMS**, type the team name.
3. Tap **Create**. Your team appears with its **JOIN CODE** (6 letters and numbers).

## Invite players
Send the join code to your players or their parents. They enter it on their own Team & Training page. See [Join a team](/help/join-a-team).

## Manage your roster
Your players are listed under each team on [Team & Training](${APP}/team). Tap **Remove from team** next to a player to take them off.

Paying for your players? See [The team plan](/help/team-plan).`,
  },
  {
    slug: "join-a-team", category: "teams", title: "Join a team",
    summary: "Players: join your coach's team with a join code.",
    keywords: "join team code coach player enter code",
    body: `## Steps
1. Get the **join code** from your coach (6 letters and numbers).
2. Open [Team & Training](${APP}/team) from the home screen.
3. Under **TEAMS I'M ON**, enter the code.
4. Tap **Join**. The team now appears in your list.

You'll see your team's **upcoming training** on Team & Training and on the home screen, and you'll get emails when your coach schedules or cancels a session.

If your coach has a **team plan**, joining also gives you full access, with no subscription of your own needed.

## Leave a team
On [Team & Training](${APP}/team), tap **Leave** next to the team.`,
  },
  {
    slug: "schedule-training", category: "teams", title: "Schedule a training session",
    summary: "Coaches: schedule training and notify players automatically.",
    keywords: "schedule training session practice calendar notify players reminder",
    body: `## Steps
1. Open [Team & Training](${APP}/team).
2. Under **SCHEDULE TRAINING**, pick the **TEAM**.
3. Fill in **TITLE**, **DATE**, **START TIME** and **LENGTH**.
4. Optional: add a **LOCATION**, a **PREP LESSON** for players to do beforehand, and **NOTES FOR PLAYERS** (for example "Bring shin guards and water").
5. Tap **Schedule & notify players**.

Every player on the team gets an email straight away, plus a **reminder** the day of the session. The session shows under **UPCOMING TRAINING** for you and your players.

## Cancel a session
Under **UPCOMING TRAINING**, tap **Cancel** on the session and confirm. Your players are emailed automatically.

You need at least one team first. See [Create a team](/help/create-team).`,
  },
  {
    slug: "team-plan", category: "teams", title: "The team plan",
    summary: "Coaches pay once for every player on their teams.",
    keywords: "team plan coach pays seats per player club",
    body: `With a team plan, the coach pays and **every player on the coach's teams gets full access**.

- **Price:** $7.99 per player per month, or $79.99 per player per year.
- **Seats adjust automatically:** the price updates (prorated) as players join or leave your teams.
- Players just [join your team](/help/join-a-team); they don't need their own plan.

## Start a team plan
1. [Create your team](/help/create-team) and have players join.
2. Open the [Subscribe page](${APP}/subscribe).
3. Choose **Monthly** or **Annual**, then tap **Start team plan**.
4. Complete checkout.

Manage, switch or cancel it the same way as any plan: **Manage billing** on the Subscribe page.`,
  },
  {
    slug: "manage-users", category: "teams", title: "Manage users (program admins)",
    summary: "Admins: add people, set roles and manage team membership.",
    keywords: "admin manage users roles master add user approve coach",
    body: `**Manage Users** is only for the program admin (master) account. Open it from the home screen.

- **Add someone:** tap **+ Add user**, enter their details, and choose whether to set a password or email an invite.
- **Change a role:** tap **Master**, **Coach** or **Player** on their row.
- **Approve a coach:** people who signed up as coaches show **Wants coach access**. Change their role to **Coach**.
- **Teams:** pick a team in the team filter to see who's on it, add people with **Add someone**, or tap **Remove from team**.
- **Edit:** tap **Edit** on a row to change their name, email or teams, extend their trial, give free access, send a password reset, or remove them.

## Change a course's level or hide lessons
Open the course from **Learn**. As the program admin you'll see two extra controls that nobody else sees:
- **Level:** tap the level next to the course title and pick **Beginner**, **Intermediate** or **Advanced**.
- **Hide:** tap **Hide** next to a lesson to hide it from players and coaches. Tap **Show** to bring it back.
- **Status:** under the course description, pick **Live** (anyone can open it), **Coming soon** (shows greyed out and can't be opened) or **Hidden** (doesn't show for players or coaches at all).

Hidden courses and lessons disappear for everyone else, can't be opened from a link, and don't count toward course progress. You still see them, marked **Hidden**.`,
  },

  // ─────────────────────────────── Learn ───────────────────────────────
  {
    slug: "lessons-and-courses", video: "02-take-a-lesson", category: "learn", title: "How lessons and courses work",
    summary: "Categories, courses, lessons, and how each lesson ends in a live game.",
    keywords: "learn course lesson category 3v3 5v5 7v7 positions progress complete",
    body: `## Find a lesson
1. On the home screen, tap **Learn**.
2. Use the chips at the top (**All · 3v3 · 5v5 · 7v7 · Positions**), or tap a category tile.
3. Tap a course (for example **5v5 Pilot Course**) to see its lessons.
4. Tap a lesson to start.

**Not sure where to begin?** Start with the **5v5** category and the **5v5 Pilot Course**.

## Inside a lesson
Each lesson is a short series of steps, shown as **Step 1 / 5** at the top with a progress bar. Steps include tap-to-learn boards, drag-the-player questions, multiple-choice questions and live games. See [Lesson step types](/help/lesson-step-types).
- Tap **Next** to move on, and **Back** to go to the previous step.
- Your **Score** counts the questions you got right.
- The last step is usually a live game. Finish it to complete the lesson, then rate it.

Completed lessons fill the course's "done" bar on Learn. To leave a lesson, tap **← Lessons** at the top left.`,
  },
  {
    slug: "course-catalog", category: "learn", title: "All courses",
    summary: "Every course in Learn, by category, with what each one teaches.",
    keywords: "courses list catalog which course position winger striker anchor 3v3 5v5 7v7 recommend",
    body: courseCatalog(),
  },
  {
    slug: "whats-coming", category: "learn", title: "New lessons: what's coming and when",
    summary: "Our release plan for new lessons and courses.",
    keywords: "new lessons release schedule roadmap coming soon when next update 5v5 course video",
    body: `We release **two new lessons every week**. Our focus is one complete, step-by-step **5v5 course: 25 lessons**, each with a short coach video before the interactive part, finished by the **end of February 2027**.

## The plan
- **December 2026:** restarts and the basics: defending goal kicks, showing for throw-ins, kickoffs, corners, the 5v5 shape, the field and its lines, and talking and scanning.
- **January 2027:** keeping the ball: getting open, receiving to play forward, keeping possession, width and the switch, finishing, and escaping the press.
- **February 2027:** defending and transitions: pressing, winning it back fast, the give-and-go, 1v1s, covering, protecting the middle, recovering goal-side and countering, ending with Game Day.

Courses marked **Coming soon** (like 5v5 Beginner and 5v5 Intermediate) will be filled in by this course.

We're also improving how the computer players move in matches. Dates can shift a little as we test each lesson. What we build first depends on your feedback: share it on the [feedback page](${APP}/feedback) or tap **Talk to a person** in the [Help Center](${APP}/help).`,
  },
  {
    slug: "lesson-step-types", category: "learn", title: "Lesson step types",
    summary: "Tap, drag, multiple choice, live scenarios and games.",
    keywords: "lesson steps drag tap multiple choice scenario how to answer stuck",
    body: `- **Tap to learn:** tap each highlighted Blue player to read their job. View them all to continue.
- **Move a player:** drag the named player to the right spot on the board, then check your answer. Wrong? Read the hint and try again.
- **Draw an arrow:** drag the tip of the arrow to where the pass or run should go.
- **Multiple choice:** pick the best answer. The explanation tells you why.
- **Live scenario:** a short live game with one goal, like "#6 receives in the zone 4 times". The counter shows your progress, and reps reset automatically.
- **Rondo / small-sided game:** keep the ball in a box. See [Rondos and small-sided games](/help/rondos-and-small-sided-games).
- **Play:** a full match to put the lesson into practice. See [Match controls](/help/match-controls).

**Stuck on a question?** After a wrong answer you get a hint, and the next one is more specific.`,
  },
  {
    slug: "lesson-builder", category: "learn", title: "Build your own lessons (coaches)",
    summary: "Coaches: create lessons, choose a category and edit course lessons.",
    keywords: "lesson builder author create lesson edit lesson coach custom",
    body: `Coaches and admins can build lessons.

## Create a lesson
1. Open **Learn** and tap **+ Create lesson** (or **Lesson Builder** on the home screen).
2. Give it a title and choose a **Learn category** (None, 3v3, 5v5, 7v7 or Positions).
3. Add steps with **+ Instr**, **+ Scenario**, **+ Game** or **+ Rondo**, and set each one up.
4. Tap **Test** to try it, then **Save lesson**.

Lessons you build show inside their category on Learn (under "More … lessons") and in **Lessons you built**.

## Edit a course lesson (admins)
Open the lesson's course and tap **Edit** on the lesson. Saving makes your version the one played in the course. The original ships with the app, so you can always reset it.`,
  },

  // ─────────────────────────────── Play ───────────────────────────────
  {
    slug: "play-a-match", video: "04-play-a-match", category: "play", title: "Play a match",
    summary: "Set up a 3v3, 5v5 or 7v7 game against computer players.",
    keywords: "play match setup format position difficulty opponent tactic length",
    body: `## Steps
1. On the home screen, tap **Play Match**.
2. Choose your **FORMAT**: 3v3, 5v5 or 7v7.
3. Pick **YOUR POSITION** (for example #6 Center Midfield or #10 Forward). You control that player.
4. Pick the **OPPONENT TACTIC**: Possession, Counter-Attack or High Press.
5. Choose the **MATCH LENGTH** (2:00, 3:00 or 5:00) and **DEFENDER DIFFICULTY** (Easy, Medium, Hard or Elite).
6. Optional: turn **OFFSIDE** on. See [Offside](/help/offside).
7. Start the match. On the kick-off screen you can still change difficulty and game speed, then tap **Kick off**.

You always play for the **Blues**, attacking the **top goal**. Learn the controls in [Match controls](/help/match-controls).

To go back to the setup screen, tap **← Setup** at the top left.`,
  },
  {
    slug: "match-controls", video: "03-match-controls", category: "play", title: "Match controls",
    summary: "Joystick, pass, shoot, pause and game speed.",
    keywords: "controls joystick pass shoot keyboard pause speed left handed move",
    body: `You control the Blue player with the **gold ring**. Your team attacks the **top goal**.

## On a phone or tablet
- **Move:** use the **joystick** below the field, or drag your player.
- **Pass:** tap **Pass**. The ball goes the way you're **facing**, with a small nudge toward the teammate there. Face the wrong way and it can go astray or out of play.
- **Receiving:** your player has to actually touch the ball. Move into its path to collect it.
- **Cross:** out wide in the final third and facing the box, **Pass** becomes a lofted cross over the defenders to a runner.
- **Through ball:** facing goal with a teammate ahead of you, **Pass** plays it into the space in front of them to run onto.
- **Shoot:** tap **Shoot** when it lights up near goal.
- **Left-handed?** Tap **⇆** in the header to swap the joystick and buttons.

## On a computer
- **Arrow keys** to move, **A** to pass, **S** to shoot.

## During the match
- **Pause:** tap **❚❚** in the header, then **Resume** to carry on.
- **Speed and difficulty:** set them on the kick-off screen (the **Slow–Fast** slider and **DEFENDER DIFFICULTY**).
- **Buildout Lines:** a toggle on the kick-off screen that shows the build-out line markings.

## When a keeper catches the ball
- The keeper holds it for about **3 to 4 seconds**. A white ring around them counts down.
- Nobody can tackle a keeper holding the ball.
- While the ring runs down, both teams jog back into shape. The **#6** opens up beside the box, away from where the ball came from.
- If the **build-out line** is on, the other team has to get back behind it before the keeper plays (the keeper waits a little longer if they need it).
- On a back pass to the keeper's feet, the #6 drops beside the box on the open side so the keeper has a short option.

## Tips
Face your teammate before you pass. Look for space before the ball arrives, and pass early when a Red closes you down.`,
  },
  {
    slug: "offside", category: "play", title: "Offside in matches",
    summary: "Turn offside on, see the offside line, and how it's called.",
    keywords: "offside line yellow rule free kick",
    body: `Offside is **on** by default in Play Match. You can turn it off for any game in the setup screen.

## Turn it on
1. Open **Play Match**.
2. Under **OFFSIDE**, tap **On** or **Off**.
3. Under **SHOW OFFSIDE LINE**, choose **Show** (a dotted yellow line) or **Hide**.

## How it works
- The yellow line sits level with the **second-to-last defender** (the keeper counts) and moves with them.
- You're offside if, when a teammate passes or shoots, you're in the opponents' half, ahead of **both** the ball and that line, **and** you then touch the ball. Level with the line is onside.
- Offside gives the other team a **free kick** from where you were. Everyone resets to their positions around the ball. In the kicking team's own third the **keeper** takes it; otherwise the player whose starting position is closest takes it. Free kicks always restart with a **pass**: if you're taking it, aim with the joystick and tap **Pass**.
- You **can't** be offside straight from a throw-in, goal kick or corner.

**Tip:** stay level with the yellow line, then time your run as the pass is played.`,
  },
  {
    slug: "rondos-and-small-sided-games", video: "05-small-sided-games", category: "play", title: "Rondos and small-sided games",
    summary: "Keep-the-ball games in a box: how to play and score.",
    keywords: "rondo small sided possession game box neutrals bumpers 3v1 4v2 touch limit",
    body: `## Start a game
1. On the home screen, tap **Rondos & Small-Sided Games**.
2. Choose **Rondos**, **Possession** or **My games** with the chips at the top.
3. Tap a game (for example **Rondo 3v1**).
4. Pick your options: **YOU START** (on the outside or in the middle), difficulty, **TOUCH LIMIT** (Free, 2-touch or 1-touch) and **GAME SPEED**.
5. Tap **Start**.

## Rules
- **Rondos:** Blues keep the ball on the outside and Reds try to win it in the middle. **a set number of passes in a row = a point** (8 in the standard rondos), and a pass **between two defenders** counts double. Lose it and you go in the middle; win it back to get out.
- **Possession games:** keep the ball as a team. **Purple neutrals** and **orange bumpers** play for whoever has the ball.

## Controls
Move with the joystick. **Pass** goes to the teammate you're facing (the dashed line), or **tap a teammate** to pass to them.

Want your own setup? See [Build your own game](/help/build-a-game).`,
  },
  {
    slug: "build-a-game", category: "play", title: "Build and share your own game",
    summary: "Create a custom rondo or possession game and share a link.",
    keywords: "build game custom rondo share link my games",
    body: `## Build it
1. Open **Rondos & Small-Sided Games** and tap **+ Build a game**.
2. Set the numbers on each team, any neutrals or bumpers, the box size and the rules.
3. Save it. It appears under **My games**.

## Share it
Under **My games**, tap **Share** on the game. That copies a link that opens the same setup, so your team can play it too.

**Edit** and **Delete** are on the same card. Custom games are saved on the device you built them on.`,
  },
  {
    slug: "progress-and-xp", video: "06-progress-and-help", category: "play", title: "Your progress, XP and levels",
    summary: "How XP, levels, skill ratings and badges work.",
    keywords: "progress xp level badges achievements skill ratings stats",
    body: `Open **My Progress** from the home screen to see:
- **TOTAL XP** and your **level** (starting at Grassroots). The bar on the home screen shows your XP toward the next level.
- **MATCHES**, **DRILLS** and **BADGES** counts.
- **Skill Ratings** for passing, movement, shooting, defending, game reading and positioning. They improve as you play matches and complete drills.
- **Achievements:** the badges you've earned.

You earn XP by playing matches, finishing lessons and completing drills. Progress is saved to your account and syncs across your devices when you're signed in.`,
  },

  // ─────────────────────────────── Help ───────────────────────────────
  {
    slug: "something-not-working", category: "help", title: "Something isn't working",
    summary: "Quick fixes for loading problems, frozen games and controls.",
    keywords: "not working bug broken frozen stuck loading error crash slow",
    body: `## Try these first
1. **Refresh** the page, or close and reopen the app.
2. Make sure you're **signed in**: tap **Settings** at the top of the home screen. If it asks you to sign in, do that.
3. **Update your browser**, or try another one (Chrome or Safari).
4. On iPhone, if you added it to your home screen, close it fully and reopen it.

## A game feels stuck
- Check it isn't **paused** (❚❚ / **Resume**).
- In lesson scenarios, reps reset on their own after a few seconds.
- Use **← Setup** or **← Lessons** at the top left to leave and start again.

## Something locked that shouldn't be?
If Learn or Play Match takes you to the Subscribe page, your trial or plan may have ended. See [My trial ended](/help/trial-ended).

## Still broken?
Email [${SUPPORT_EMAIL}](mailto:${SUPPORT_EMAIL}) with what you were doing, what you expected and what happened instead. Include your device and browser, and a screenshot if you can.`,
  },
  {
    slug: "missing-emails", category: "help", title: "I'm not getting emails",
    summary: "Find password resets, confirmations and training emails.",
    keywords: "email not received spam reset link confirmation didn't arrive",
    body: `Our account emails come from **noreply@thesocceriqlab.com**.

## Steps
1. Wait 2–3 minutes. Some inboxes are slow.
2. Check **Spam**, **Junk** and Gmail's **Promotions** tab.
3. Search your inbox for "Soccer IQ Lab".
4. Make sure you're using the right address: open [Settings](${APP}/account) to see the email on your account.
5. Add **noreply@thesocceriqlab.com** to your contacts so future emails land in your inbox.

Still nothing? Email [${SUPPORT_EMAIL}](mailto:${SUPPORT_EMAIL}) and tell us which email you're waiting for.`,
  },
  {
    slug: "privacy-and-data", category: "help", title: "Your privacy and data",
    summary: "What we collect, children's privacy and getting your data.",
    keywords: "privacy data gdpr coppa children delete data export personal information",
    body: `- Read our full [Privacy Policy](${SITE}/privacy) for what we collect and why.
- We store your account details (name, email), your progress, and any lessons or teams you create.
- **Payments** are handled by Stripe. We never see or store your full card details.
- **Get a copy of your data, or have it deleted:** email [${SUPPORT_EMAIL}](mailto:${SUPPORT_EMAIL}) from your account email. Players can also [delete their account](/help/delete-account) themselves.
- **Parents:** if your child uses Soccer IQ Lab and you have a privacy question, email us any time.`,
  },
  {
    slug: "contact-support", category: "help", title: "Talk to a person",
    summary: "Reach a real person: support hours and how to get in touch.",
    keywords: "contact human person agent email support talk live hours",
    body: `For now, the person who answers is **Marcus, our founder**.

**Support hours:** 8:00 AM–5:00 PM and 8:00–9:00 PM Eastern, Monday to Friday. During those hours you'll usually hear back within a few hours. Messages sent in the evening are answered the next morning, and weekend messages on Monday morning.

## Ways to reach us
1. Open the [Help Center](${APP}/help), scroll to **Still need help?**, and send a message. Or tap **Talk to a person** at the bottom of the help assistant chat.
2. Or email [${SUPPORT_EMAIL}](mailto:${SUPPORT_EMAIL}).

You'll get an email confirming we have your message, and Marcus's reply comes to your inbox. If you're signed in, you can also see the conversation and reply under **Account → Messages with support**.

To help us help you faster, include:
- the **email address** on your account,
- what you were trying to do and what happened,
- your **device and browser**, and a screenshot if you can,
- for billing: the **date and amount** of the charge.

You can also ask the **help assistant** (the chat bubble at the bottom right) for step-by-step answers any time.`,
  },
];

function courseCatalog(): string {
  const parts = ["Open **Learn** from the home screen and use the category chips to find these. Tap a course to see its lessons."];
  for (const cat of COURSE_CATEGORIES) {
    const list = COURSES.filter((c) => c.category === cat.id);
    if (!list.length) continue;
    parts.push(`## ${cat.title}`);
    parts.push(list.map((c) => `- **[${c.title}](${APP}/learn/course/${c.id})** (${c.level}, ${c.lessonIds.length} lessons)${c.comingSoon ? " *Coming soon.*" : ""} ${c.description}`).join("\n"));
  }
  return parts.join("\n\n");
}

export const articleBySlug = (slug: string) => HELP_ARTICLES.find((a) => a.slug === slug);

/** The whole knowledge base as one text block, for the assistant's instructions. */
export function knowledgeBaseText(): string {
  return HELP_ARTICLES.map((a) => {
    const cat = HELP_CATEGORIES.find((c) => c.id === a.category)?.title ?? "";
    return `### ${a.title}\nURL: ${APP}/help/${a.slug}\nCategory: ${cat}\n\n${a.body.replace(/\]\(\/help\//g, `](${APP}/help/`)}`;
  }).join("\n\n---\n\n");
}
