-- =====================================================================
-- PHOENIX — 0008 Reference data (real configuration, not demo data)
-- =====================================================================

insert into public.permissions (code, group_name, description) values
  ('users.manage',               'users',         'إنشاء وتعديل وتعطيل الحسابات'),
  ('promoters.manage',           'sales',         'إدارة المروجين وربطهم بمدراء الفرق'),
  ('promoters.manage_contracts', 'sales',         'تحديد عقود ونسب عمولات المروجين'),
  ('customers.manage',           'sales',         'إدارة العملاء والمشاريع التجارية'),
  ('projects.manage',            'sales',         'إدارة جميع المشاريع'),
  ('leads.manage',               'sales',         'إدارة الطلبات والعملاء المحتملين'),
  ('applications.manage',        'sales',         'مراجعة طلبات الانضمام للمروجين'),
  ('products.manage',            'catalogue',     'إدارة المنتجات والباقات والأسعار'),
  ('subscriptions.manage',       'billing',       'اعتماد وتجديد وإيقاف الاشتراكات'),
  ('payments.record',            'finance',       'تسجيل الدفعات وإصدار الإيصالات'),
  ('payments.reverse',           'finance',       'عكس الدفعات (تصحيح موثّق)'),
  ('commissions.approve',        'finance',       'اعتماد العمولات'),
  ('payouts.record',             'finance',       'صرف مستحقات المروجين'),
  ('expenses.manage',            'finance',       'تسجيل وعكس المصروفات'),
  ('finance.view',               'finance',       'عرض البيانات المالية والتقارير المالية'),
  ('reports.view',               'reports',       'عرض مركز التقارير'),
  ('tickets.manage',             'support',       'إدارة طلبات الدعم'),
  ('settings.manage',            'settings',      'إعدادات الشركة والثيم والقوالب'),
  ('audit.view',                 'settings',      'عرض سجل النشاط')
on conflict (code) do nothing;

-- super_admin implicitly has every permission (see app.has_permission).
insert into public.role_permissions (role, permission)
select 'admin', code from public.permissions where code not in ('payments.reverse', 'settings.manage')
on conflict do nothing;

insert into public.role_permissions (role, permission) values
  ('sales_manager', 'leads.manage'),
  ('sales_manager', 'applications.manage'),
  ('sales_manager', 'reports.view')
on conflict do nothing;

insert into public.company_settings (id, company_name, legal_name, contact, social_links)
values (1, 'PHOENIX', 'Phoenix — حلول رقمية',
        '{"phone": "", "whatsapp": "", "email": "", "address": "العراق"}'::jsonb,
        '{"instagram": "", "facebook": "", "tiktok": "", "telegram": ""}'::jsonb)
on conflict (id) do nothing;

insert into public.notification_templates (key, channel, title, body) values
  ('renewal_reminder_7', 'whatsapp', 'تذكير قبل 7 أيام',
   'مرحباً {{customer_name}} 👋، نذكّرك بأن اشتراك {{product_name}} لمشروع {{business_name}} ينتهي بتاريخ {{end_date}} (بعد {{days_left}} أيام). للتجديد تواصل معنا. — فريق PHOENIX'),
  ('renewal_reminder_3', 'whatsapp', 'تذكير قبل 3 أيام',
   'مرحباً {{customer_name}}، يتبقى {{days_left}} أيام على انتهاء اشتراك {{product_name}} لمشروع {{business_name}}. جدّد الآن لضمان استمرار الخدمة. — PHOENIX'),
  ('renewal_reminder_1', 'whatsapp', 'تذكير قبل يوم',
   'تنبيه: ينتهي اشتراك {{product_name}} لمشروع {{business_name}} غداً ({{end_date}}). يسعدنا تجديده لك اليوم. — PHOENIX'),
  ('renewal_reminder_0', 'whatsapp', 'يوم الانتهاء',
   'مرحباً {{customer_name}}، انتهى اليوم اشتراك {{product_name}} لمشروع {{business_name}}. تواصل معنا للتجديد وتجنّب توقف الخدمة. — PHOENIX'),
  ('renewal_overdue', 'whatsapp', 'تأخر التجديد',
   'مرحباً {{customer_name}}، لاحظنا أن اشتراك {{product_name}} لمشروع {{business_name}} منتهٍ منذ {{end_date}}. نحن جاهزون لإعادة تفعيله متى شئت. — PHOENIX')
on conflict (key) do nothing;
