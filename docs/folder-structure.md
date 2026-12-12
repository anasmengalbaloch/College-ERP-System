# Quick Campus ERP — Folder & File Structure Document

- **Product:** Quick Campus (`quickcampus.online`)
- **Pattern:** Feature-Based Modular Architecture (Next.js App Router + TypeScript)

---

## 1. Repository Root Layout

```text
D:\College ERP\
├── docs/                          # Project blueprint, architecture, schema, roadmap, testing docs
│   ├── project-requirements.md
│   ├── system-architecture.md
│   ├── database-design.md
│   ├── roles-permissions.md
│   ├── folder-structure.md
│   ├── development-roadmap.md
│   └── testing-plan.md
├── public/                        # Static assets (brand logos, default avatars, print badges)
├── supabase/                      # SQL migrations, seed scripts, RLS tests (applied only after approval)
│   └── migrations/
├── src/
│   ├── app/                       # Next.js App Router pages, layouts, and API routes
│   │   ├── (auth)/login/          # Sign-in & password reset pages
│   │   ├── (platform)/            # Central ERP shell (Sidebar + Header)
│   │   │   ├── dashboard/         # Super Admin Dashboard (and role-aware landing)
│   │   │   ├── colleges/          # Colleges list, registration, and college profile/settings
│   │   │   ├── profile/           # Logged-in user profile
│   │   │   └── settings/          # Platform & system settings
│   │   ├── layout.tsx
│   │   └── globals.css
│   ├── components/                # Shared reusable UI & layout components
│   │   ├── layout/                # AppShell, Sidebar, Header, Breadcrumbs
│   │   └── ui/                    # StatCard, StatusBadge, DataTable, Modal, FormField, etc.
│   ├── config/                    # Navigation items, brand metadata, role labels, app constants
│   ├── features/                  # Self-contained ERP domain modules
│   │   ├── auth/
│   │   ├── institutions/          # College management (types, validation, mock service, components)
│   │   ├── students/
│   │   ├── admissions/
│   │   ├── academics/
│   │   ├── examinations/
│   │   ├── results/
│   │   ├── finance/
│   │   ├── attendance/
│   │   ├── teachers/
│   │   ├── hr/
│   │   ├── library/
│   │   ├── reports/
│   │   ├── notifications/
│   │   ├── settings/
│   │   └── users/
│   ├── hooks/                     # Shared React hooks (e.g., useAuthSession, useInstitutionContext)
│   ├── lib/                       # Shared utilities, validation helpers, Supabase client wrappers
│   │   ├── supabase/              # Browser, server, and middleware Supabase helpers (Phase 2+)
│   │   └── utils/                 # Formatting, CSV/print helpers, className merge
│   └── types/                     # Shared global TypeScript types (roles, pagination, audit)
├── tests/                         # Automated unit, integration, and security/RLS tests
├── .env.example                   # Safe placeholder environment variables (no secrets)
├── .gitignore
├── next.config.ts
├── package.json
├── tsconfig.json
└── README.md
```

---

## 2. Feature Module Convention (`src/features/<module>/`)

Every feature module follows a consistent internal layout so beginners and contributors always know where code belongs:

```text
src/features/<module>/
├── types.ts             # Domain interfaces & status enums
├── schemas.ts           # Form & input validation rules
├── mock-data.ts         # Isolated Phase-1 sample data (never imported by production DB repos)
├── service.ts           # Business logic & repository interface
├── components/          # Feature-specific UI components (tables, modals, forms, cards)
└── index.ts             # Clean public exports for pages and other modules
```

### Why This Structure Matters
1. **Change Isolation:** Updating Finance voucher logic does not break Examination result compilation.
2. **Clean Mock-to-Supabase Transition:** UI components talk to `service.ts` / context providers rather than raw mock arrays or raw SQL, making Phase 2–3 database integration seamless.
3. **Predictable Navigation:** URL routes in `src/app/` remain thin wrappers that compose feature modules.
