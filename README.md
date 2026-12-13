# Quick Campus ERP

**Product:** Quick Campus  
**Company:** QuickTouch Technologies Ltd. (`quickcampus.online`)  
**Architecture:** One Central ERP — Multiple Colleges (Multi-Tenant SaaS)

## Overview

Quick Campus is a multi-tenant College ERP System built with **Next.js (App Router)**, **React**, **TypeScript**, **Tailwind CSS**, and **PostgreSQL / Supabase**. Every college operates inside one centralized platform with strict `institution_id` isolation enforced at the database level via Row-Level Security (RLS).

## Documentation

Complete architecture and planning docs are maintained in [`docs/`](./docs/):

- [`docs/project-requirements.md`](./docs/project-requirements.md) — Functional modules, academic rules, and non-functional requirements
- [`docs/system-architecture.md`](./docs/system-architecture.md) — Multi-tenancy, service boundaries, security, and print architecture
- [`docs/database-design.md`](./docs/database-design.md) — Multi-college PostgreSQL schema, indexes, constraints, and RLS design
- [`docs/roles-permissions.md`](./docs/roles-permissions.md) — 10-role RBAC permission matrix
- [`docs/folder-structure.md`](./docs/folder-structure.md) — Modular feature-based project layout
- [`docs/development-roadmap.md`](./docs/development-roadmap.md) — 12-phase delivery roadmap
- [`docs/testing-plan.md`](./docs/testing-plan.md) — Verification, test layers, and phase checklists
- [`docs/deployment-onboarding-playbook.md`](./docs/deployment-onboarding-playbook.md) — Production Vercel deployment, Supabase migration, backup, and college onboarding playbook

## Local Development

The app runs with local mock data by default, even if Supabase credentials are present.
Mock changes are saved in this browser's local storage. Supabase is only enabled when
`NEXT_PUBLIC_DATA_MODE="live"` is explicitly set with valid credentials.

```bash
npm install
npm run dev
```

## Quality Checks

```bash
npm run typecheck
npm run lint
npm test
npm run build
```
