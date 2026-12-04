export type NavItem = { href: string; label: string; icon: string; soon?: boolean; exact?: boolean };
export type NavSection = { title?: string; items: NavItem[] };

// `soon` items belong to later build phases; they are shown disabled so the roadmap is visible but never broken.
export const ADMIN_NAV: NavSection[] = [
  { items: [{ href: "/admin", label: "لوحة التحكم", icon: "LayoutDashboard", exact: true }] },
  {
    title: "المبيعات",
    items: [
      { href: "/admin/projects", label: "العملاء والمشاريع", icon: "Store", soon: true },
      { href: "/admin/leads", label: "الطلبات (CRM)", icon: "Inbox", soon: true },
      { href: "/admin/promoters", label: "المروجون", icon: "Users", soon: true },
      { href: "/admin/applications", label: "طلبات الانضمام", icon: "UserPlus", soon: true },
    ],
  },
  {
    title: "الاشتراكات والمالية",
    items: [
      { href: "/admin/subscriptions", label: "الاشتراكات", icon: "RefreshCcw", soon: true },
      { href: "/admin/finance", label: "المالية", icon: "Wallet", soon: true },
      { href: "/admin/reports", label: "التقارير", icon: "BarChart3", soon: true },
    ],
  },
  {
    title: "الإدارة",
    items: [
      { href: "/admin/products", label: "المنتجات والباقات", icon: "Boxes", soon: true },
      { href: "/admin/users", label: "المستخدمون والصلاحيات", icon: "ShieldCheck", soon: true },
      { href: "/admin/settings", label: "إعدادات الشركة", icon: "Settings", soon: true },
    ],
  },
];

export const SALES_NAV: NavSection[] = [
  {
    items: [
      { href: "/sales", label: "الرئيسية", icon: "LayoutDashboard", exact: true },
      { href: "/sales/projects", label: "مشاريعي", icon: "Store", soon: true },
      { href: "/sales/projects/new", label: "مشروع جديد", icon: "PlusCircle", soon: true },
      { href: "/sales/earnings", label: "مستحقاتي", icon: "Wallet", soon: true },
    ],
  },
];

export const PORTAL_NAV: NavSection[] = [
  {
    items: [
      { href: "/portal", label: "اشتراكاتي", icon: "LayoutDashboard", exact: true },
      { href: "/portal/invoices", label: "الفواتير", icon: "Receipt", soon: true },
      { href: "/portal/tickets", label: "طلبات الدعم", icon: "LifeBuoy", soon: true },
    ],
  },
];
