# Roadmap

- [x] **Phase 1 — Foundation**: project, design system, DB + RLS + finance engine, auth & roles, tests, Railway setup.
- [x] **Phase 2 — Corporate website**: home (animated hero), services & detail pages, dynamic plans, custom-system request, promoter recruitment page.
- [x] **Phase 3 — Admin dashboard**: users & permission matrix, customers, projects, products/plans, subscriptions, leads/CRM with notes and conversion, applications, settings, activity log, WhatsApp click-to-chat.
- [x] **Phase 4 — Sales portal**: projects list/detail/new, follow-ups, assigned leads, "my earnings" with filters and chart, team view for managers.
- [x] **Phase 5 — Finance**: summary, payments & printable receipts, expenses with attachments, commission approval/payouts, verified ledger, 8 reports with Excel/PDF export.
- [x] **Phase 6 — Customer portal**: subscriptions with renewal requests, invoices & receipts, support tickets; admin support desk.
- [x] **Phase 7 — PWA & motion**: manifest, privacy-safe service worker, offline page, install prompt (Android) + iOS guide, loading skeletons, page transitions, reduced-motion support.
- [x] **Phase 8 — Testing & deployment**: DB tests for operational functions, browser end-to-end flows, clean-clone build + first-boot check, `railway.json` (Dockerfile builder + health check).

## Later (needs an external provider — not connected on purpose)
- Automatic WhatsApp messages (WhatsApp Business API) and transactional email (SMTP or a provider). Today the app uses click-to-chat links only.
- Off-site backups of the Railway volume (CVs, expense attachments).
