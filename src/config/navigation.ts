import type { ErpModuleKey } from "@/lib/permissions/rbac";

export interface NavItem {
  label: string;
  href: string;
  icon: "dashboard" | "colleges" | "college_setup" | "academics" | "students" | "database" | "users" | "profile" | "settings";
  description: string;
  requiredModule?: ErpModuleKey;
}

export const BRAND_CONFIG = {
  productName: "Quick Campus",
  tagline: "One Central ERP — Multiple Colleges",
  companyName: "QuickTouch Technologies Ltd.",
  domain: "quickcampus.online",
} as const;

export const MAIN_NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: "dashboard",
    description: "Role-aware overview, platform KPIs, and recent activity",
  },
  {
    label: "Colleges Management",
    href: "/colleges",
    icon: "colleges",
    description: "Register, approve, configure, and monitor independent colleges",
    requiredModule: "platform_colleges",
  },
  {
    label: "College Setup",
    href: "/college-setup",
    icon: "college_setup",
    description: "Departments, degree programs, sessions, semesters, and sections",
    requiredModule: "academics",
  },
  {
    label: "Academics & Timetable",
    href: "/academics",
    icon: "academics",
    description: "Course catalog, study schemes, offerings, and teacher allocations",
    requiredModule: "academics",
  },
  {
    label: "Students & Admissions",
    href: "/students",
    icon: "students",
    description: "Admissions intake, student profiles, roll numbers, and transfers",
    requiredModule: "admissions_students",
  },
  {
    label: "Users & Roles",
    href: "/users",
    icon: "users",
    description: "Manage accounts, multi-role RBAC, and login history",
    requiredModule: "users_roles",
  },
  {
    label: "Database & RLS",
    href: "/database",
    icon: "database",
    description: "Inspect 48-table PostgreSQL schema, migrations, and RLS isolation",
    requiredModule: "database_inspector",
  },
  {
    label: "User Profile",
    href: "/profile",
    icon: "profile",
    description: "Account identity, role details, and security preferences",
  },
  {
    label: "System Settings",
    href: "/settings",
    icon: "settings",
    description: "Platform defaults, grading templates, and audit controls",
    requiredModule: "system_settings",
  },
];

export const ROLE_LABELS: Record<string, string> = {
  platform_super_admin: "Platform Super Admin",
  college_admin: "College Admin",
  principal: "Principal",
  admission_officer: "Admission Officer",
  exam_controller: "Exam Controller",
  accountant: "Accountant",
  hod: "Head of Department",
  teacher: "Teacher",
  student: "Student",
  librarian: "Librarian",
};
