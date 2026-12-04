export type NavItem = { href: string; label: string; icon: string; soon?: boolean; exact?: boolean };
export type NavSection = { title?: string; items: NavItem[] };

// `soon` items belong to later build phases; they are shown disabled so the roadmap is visible but never broken.
export const ADMIN_NAV: NavSection[] = [
  { items: [{ href: "/admin", label: "لوحة التحكم", icon: "LayoutDashboard", exact: true }] },
  {
    title: "المبيعات",
    items: [
      { href: "/admin/leads", label: "الطلبات (CRM)", icon: "Inbox" },
      { href: "/admin/projects", label: "المشاريع", icon: "Store" },
      { href: "/admin/customers", label: "العملاء", icon: "Contact" },
      { href: "/admin/promoters", label: "المروجون", icon: "Users" },
      { href: "/admin/applications", label: "طلبات الانضمام", icon: "UserPlus" },
    ],
  },
  {
    title: "الاشتراكات والمالية",
    items: [
      { href: "/admin/subscriptions", label: "الاشتراكات", icon: "RefreshCcw" },
      { href: "/admin/finance", label: "المالية", icon: "Wallet" },
      { href: "/admin/reports", label: "التقارير", icon: "BarChart3" },
      { href: "/admin/tickets", label: "الدعم الفني", icon: "LifeBuoy" },
    ],
  },
  {
    title: "الإدارة",
    items: [
      { href: "/admin/products", label: "المنتجات والباقات", icon: "Boxes" },
      { href: "/admin/users", label: "المستخدمون والصلاحيات", icon: "ShieldCheck" },
      { href: "/admin/settings", label: "إعدادات الشركة", icon: "Settings" },
      { href: "/admin/activity", label: "سجل النشاط", icon: "History" },
    ],
  },
];

export const SALES_NAV: NavSection[] = [
  {
    items: [
      { href: "/sales", label: "الرئيسية", icon: "LayoutDashboard", exact: true },
      { href: "/sales/projects", label: "مشاريعي", icon: "Store", exact: true },
      { href: "/sales/projects/new", label: "مشروع جديد", icon: "PlusCircle" },
      { href: "/sales/leads", label: "طلبات مسندة إليّ", icon: "Inbox" },
      { href: "/sales/earnings", label: "مستحقاتي", icon: "Wallet" },
    ],
  },
];

export const SALES_MANAGER_NAV: NavSection[] = [
  ...SALES_NAV,
  { title: "الإدارة", items: [{ href: "/sales/team", label: "فريقي", icon: "Users" }] },
];

export const PORTAL_NAV: NavSection[] = [
  {
    items: [
      { href: "/portal", label: "اشتراكاتي", icon: "LayoutDashboard", exact: true },
      { href: "/portal/invoices", label: "الفواتير والإيصالات", icon: "Receipt" },
      { href: "/portal/tickets", label: "الدعم الفني", icon: "LifeBuoy" },
    ],
  },
];
