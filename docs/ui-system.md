# SatuDesa UI system

## Direction
Enterprise Government SaaS: calm, trustworthy, accessible, responsive, and information-dense without visual clutter.

## Stack
- Tailwind CSS v4
- shadcn/ui conventions with Radix primitives, CVA, and cn utility
- Lucide icons
- Framer Motion for purposeful transitions
- CSS design tokens and a shared light/dark theme

## Principles
- Mobile-first layouts; navigation collapses into a responsive drawer.
- Consistent spacing, rounded-xl/2xl surfaces, restrained shadows, and blue/indigo brand accents.
- Animations are short and subtle; respect prefers-reduced-motion.
- Data shown in the current dashboard is illustrative until connected to tenant-scoped Supabase queries.
- Authentication screen is a visual scaffold; do not treat it as working sign-in until Supabase Auth is connected.
- Do not expose private citizen data in public routes.

## Components
The components/ui directory contains reusable Button, Card, Badge, Input, Separator, and Avatar primitives. Extend through the shadcn CLI or add Radix-backed components following the same conventions.
