# Skillora — The Deliberate Learning Engine

<div align="center">
  <img src="public/logo.svg" alt="Skillora Learning Owl" width="80" height="80" />
  <h3>Master Anything, Large or Small</h3>
  <p>An intentional, minimalist micro-learning app inspired by Swiss modernist editorial design.</p>
</div>

---

## Overview

**Skillora** breaks down music, languages, tactile crafts, everyday hobbies, and digital workflows into structured, manageable steps with realistic time horizons, vetted external resources, and interactive AI-powered deliberate practice.

### Key Pillars
- **Minimalist Aesthetic**: High-signal, typography-driven editorial design with zero unicode emojis, one icon set (Lucide via `AppIcon`), automatic light/dark CSS token theming, and a warm linen canvas (`#F7F5F0`).
- **Clear Information Architecture**:
  - **Ask Archimedes (`/library`)**: Chat or speak with Archimedes, the interactive learning owl, to discover skills, resize draft plans shorter or longer, and add custom plans straight to your Studio.
  - **Studio (`/dashboard`)**: Your personal workspace featuring a "Continue where you left off" focus card, spaced refreshers, weekly activity strip, category/duration/search filters, editable personal skill plans, before-and-after progress photos, and shareable Certificates.
- **Interactive Practice Room**:
  - Focused step cards with built-in focus timer, personal step notes, hand-picked video & article links, and domain-specific interactive aids (4/4 metronome, 15° whetstone angle gauge, 1:2 espresso extraction dial, Cyrillic phonetic soundboard, and actionable checkpoint blueprints).
  - Discipline-aware **AI Technique Coach**, **Memory Aids**, **Step Rewriter** (easier/harder), **Whisper Pronunciation Grader**, and **Skill Certification Assessments** with printable and shareable certificates (`/c/[token]`).

---

## Tech Stack

- **Framework**: [Next.js 14](https://nextjs.org/) (App Router, React 18, TypeScript)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/) with semantic CSS variable tokens (`src/app/globals.css`, `tailwind.config.ts`)
- **Iconography**: [Lucide](https://lucide.dev/) via `AppIcon` (`src/components/ui/AppIcon.tsx`)
- **Avatars**: [DiceBear Notionists](https://www.dicebear.com/) via `@dicebear/core` & `@dicebear/collection`
- **Backend & Database**: [Supabase](https://supabase.com/) (PostgreSQL with Row Level Security, Private Storage, and Edge Functions)
- **AI Engine**: [OpenAI](https://openai.com/) (GPT-4o-mini, Whisper-1, TTS-1)

---

## Design System

Tokens live in `tailwind.config.ts` and `src/app/globals.css`. Use semantic tokens instead of raw Tailwind colors or hardcoded hex values so light and dark themes stay consistent.

| Purpose | Tokens |
|---|---|
| Page & surfaces | `canvas`, `surface`, `surface-subtle`, `surface-muted`, `surface-border`, `paper`, `paper-warm`, `paper-deep` |
| Text | `ink`, `ink-secondary`, `ink-muted`, `ink-subtle` (WCAG AA on canvas and surface) |
| Brand accent | `accent-vermilion` (+ `-hover`, `-light`, `-border`) |
| States | `success`, `warning`, `danger`, `info` — each with `hover`, `strong`, `light`, `soft`, `border` |
| Dark surfaces | `night` (+ `raised`, `line`, `hover`, `text`, `muted`, `subtle`) |
| Categories | `deck-music`, `deck-languages`, `deck-life`, `deck-tech` |

Rules of thumb:
- Smallest text is `text-xs` (12px).
- Reuse shared primitives in `src/components/ui`: `Button` / `buttonClasses`, `IconButton`, `SegmentedControl`, `Input` + `Field`, `Switch`, `EmptyState`, `Badge`, `Modal`, `Toast`.
- Naming: **Studio** (dashboard), **Ask Archimedes** (AI chat), **Certificates** (earned credentials), **Assessment** (final exam).

---

## Getting Started

### 1. Clone and install
```bash
git clone https://github.com/robertterquin/Skillora.git
cd Skillora
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env` and fill in your Supabase and OpenAI keys:
```bash
cp .env.example .env
```

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
OPENAI_API_KEY=your_openai_api_key
```

### 3. Database Setup
Run these in your **Supabase Dashboard → SQL Editor**, in this order (each is safe to re-run):
1. [`schema.sql`](supabase/schema.sql): core tables, profile trigger, read access
2. [`seed.sql`](supabase/seed.sql): categories and the built-in skill catalog
3. [`allow_skill_creation_and_enrollment.sql`](supabase/allow_skill_creation_and_enrollment.sql): enrollment rules
4. [`create_user_certifications.sql`](supabase/create_user_certifications.sql), [`create_user_practice_stats.sql`](supabase/create_user_practice_stats.sql), [`create_owl_consultations.sql`](supabase/create_owl_consultations.sql)
5. [`secure_skills.sql`](supabase/secure_skills.sql): skill owners and owner-only writes (**required** after `schema.sql`)
6. [`harden_functions.sql`](supabase/harden_functions.sql): locks down the sign-up trigger function
7. [`create_user_step_notes.sql`](supabase/create_user_step_notes.sql), [`create_reminder_preferences.sql`](supabase/create_reminder_preferences.sql), [`create_resource_feedback.sql`](supabase/create_resource_feedback.sql)
8. [`share_certificates.sql`](supabase/share_certificates.sql): shareable certificate links
9. [`create_progress_photos.sql`](supabase/create_progress_photos.sql): private photo storage bucket and table
10. [`optimize_rls_policies.sql`](supabase/optimize_rls_policies.sql): faster row-level-security checks (`(select auth.uid())`)
11. [`create_ai_usage.sql`](supabase/create_ai_usage.sql): daily AI request counter behind the per-learner limit (`AI_DAILY_LIMIT`, default 100)

### 4. Email reminders and weekly recap (optional)
Learners turn these on in **Settings**. A Supabase edge function sends them through [Resend](https://resend.com) every 15 minutes:
1. Verify your sending domain and create an API key in Resend.
2. Deploy the function: `supabase functions deploy reminders`
3. Set its secrets:
   ```bash
   supabase secrets set RESEND_API_KEY=re_... EMAIL_FROM="Skillora <hello@your-domain>" SITE_URL=https://your-site CRON_SECRET=<long random string>
   ```
4. Enable `pg_cron` and `pg_net` in Supabase Extensions, fill in `<project-ref>` and `<cron-secret>` in [`supabase/schedule_reminders.sql`](supabase/schedule_reminders.sql), and run it.

### 5. Run development server
```bash
npm run dev
```
Open [http://localhost:3001](http://localhost:3001) in your browser.

---

## License
MIT
