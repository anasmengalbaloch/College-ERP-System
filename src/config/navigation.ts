import type { ErpModuleKey } from "@/lib/permissions/rbac";

export interface NavItem {
  label: string;
  href: string;
  icon: "dashboard" | "colleges" | "college_setup" | "academics" | "exams" | "finance" | "attendance" | "hr" | "library" | "reports" | "students" | "database" | "users" | "profile" | "settings";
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
    label: "Exams & Results",
    href: "/exams",
    icon: "exams",
    description: "Exam setup, marks verification, GPA/CGPA, Gazette, DMC, and Transcripts",
    requiredModule: "results_transcripts",
  },
  {
    label: "Finance & Fees",
    href: "/finance",
    icon: "finance",
    description: "Fee structures, concessions, A4 challans, payments, and student ledgers",
    requiredModule: "finance",
  },
  {
    label: "Attendance",
    href: "/attendance",
    icon: "attendance",
    description: "Subject-wise student attendance, shortage alerts, and staff attendance",
    requiredModule: "attendance",
  },
  {
    label: "HR & Payroll",
    href: "/hr",
    icon: "hr",
    description: "Employees, leave approvals, salary registers, and service history",
    requiredModule: "hr_payroll",
  },
  {
    label: "Library",
    href: "/library",
    icon: "library",
    description: "Book catalog, circulation, returns, overdue fines, and member history",
    requiredModule: "library",
  },
  {
    label: "Reports & Alerts",
    href: "/reports",
    icon: "reports",
    description: "Printable A4 college reports, workload analytics, and campus notifications",
    requiredModule: "reports",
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
