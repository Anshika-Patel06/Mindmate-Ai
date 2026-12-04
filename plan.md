# MindMate AI

## Implementation
Build a website only using the initialized React 19 / TypeScript / Tailwind frontend, Express / tRPC server, Drizzle ORM, managed MySQL, and existing secure Manus OAuth. Managed infrastructure is a reliable alternative to Firebase that requires no additional user credentials. Use server-side Gemini 3.5 Flash Lite (`gemini-3.5-flash-lite`) from the verified project catalog, not fake completions or browser-exposed keys. The platform's catalog advertises a built-in real web-search tool; integrate it and only render source metadata actually returned. If the tool cannot be verified, mark it unavailable rather than fabricate citations.

Authenticated records are scoped by user ID. Conversations, messages, memories, extracted documents, reminders, notification inbox, and preferences are persistent. A clearly labeled sample workspace is separate from private server data and provides an exploratory view without simulated login. Switching to a personal workspace requires a real session. Sample examples are not presented as the user's stored information. Real assistant calls always require authentication.

The dashboard is the default route. Dedicated routes handle chat, documents, memories, reminders, settings, and help. Shared search filters data and navigates to results. Chat supports creating, reopening, renaming and deleting conversations, Markdown, copy, regenerate, context selection (conversation with explicitly saved memory, or all-information aggregation), and visible pending/error states. Smart memory is deliberate: users save/edit/delete information, can save messages as memory, and may disable it. Uploaded PDF, DOCX and TXT files are extracted on the server with size/type validation; originals are protected under private storage and questions use only authorized extracted text with document references and page information when available.

The signature One Question workflow aggregates authorized reminders, memories, documents and recent chat excerpts with source IDs. AI must distinguish confirmed, inferred and missing information. Reminders use explicit user-confirmed forms (including AI-interpreted drafts), UTC persisted dates, daily/weekly recurrence, completion/deletion and an in-app notification inbox. Prepare authenticated idempotent platform Heartbeat callbacks in the first deployment and register durable scheduled work only after publication. Browser notifications require user permission, and closed-browser delivery is not claimed without Web Push. Voice uses browser SpeechRecognition and speechSynthesis with clear availability/permission handling.

## Project structure
- `client/src/pages/`: dashboard workspace shell and routed module views.
- `client/src/components/mindmate/`: reusable brand, composer, modal and content elements.
- `client/src/lib/workspace.ts`: sample data types and persistence orchestration.
- `server/mindmate/`: protected feature router, AI context building, document extraction and scheduler callbacks.
- `drizzle/schema.ts` and `drizzle/`: owned-record tables and additive migrations.
- `server/_core/`: existing authentication, request context, runtime services and Express entry.
- `client/public/`: small logo/favicon and route manifest.

## Visual direction
Redesigned around the user's 17 uploaded cozy editorial & kawaii desk-companion illustrations into a cohesive **Warm Oat & Cozy Stationery** visual system.

**Design movement:** Modern warm stationery SaaS paired with charming editorial companion artwork.
**Core principles:** Calm readability and strong contrast; warm tactile surfaces that frame illustrated companions naturally; uncluttered AI chat and dashboard hierarchy; full responsive polish from desktop to phone.
**Color philosophy:** Replaces the previous violet/purple palette completely with Warm Oat Cream (`#FAF5EE`), Ivory Paper (`#FFFDF9`), Deep Espresso Cocoa (`#2D221E` text and `#261E1B` navigation rail), Warm Terracotta Rose (`#C4635F`) as the signature brand accent, and harmonious illustration-derived pastels — Matcha Sage (`#59795D` / `#EBF1E9`), Calm Periwinkle Sky (`#4A7399` / `#EAF2F8`), and Warm Honey Butter (`#BD8024` / `#FDF4DE`). Dark mode shifts smoothly to a Cozy Evening Study Desk (`#1A1513` canvas, `#241E1B` cards, `#F6EEE5` ink, and warm cream sticker frames).
**Layout paradigm:** Deep espresso cocoa navigation rail (collapsible drawer below 960 px) paired with a sunlit oat main canvas, glassmorphic sticky topbar, editorial two-column hero featuring the illustrated study desk (`study-workspace.jpg`) with anchored context chips, asymmetric dashboard stream + daily progress column, and spacious module views.
**Signature elements:** Four-loop terracotta MindMate mark; 14 curated, aspect-ratio-preserved uploaded illustrations placed naturally across Dashboard, Sidebar, AI Chat, Documents, Smart Memory, Reminders, Settings, Help, Login modal, and empty states; soft pill badges and framed paper-sticker artwork cards.
**Interaction philosophy:** Clear hover states, generous tap targets, pill-based composer controls (`Attach`, `Web`, `Personal context`, live voice badge), keyboard shortcuts (`⌘K`, `⌘J`), explicit confirmations for reminders and destructive controls.
**Animation:** Subtle 180–240 ms ease transitions, gentle page fade-in, animated thinking-cat companion in Chat empty state, and `prefers-reduced-motion` support.
**Typography:** `Plus Jakarta Sans` for display headings and wordmark; `Inter` for crisp body copy, chat responses, and forms (14–15 px body, 12–13 px labels, zero microscopic text).
**Brand essence:** A calm, thoughtful personal intelligence workspace that brings chats, documents, memories, web research, and reminders together. Personality: warm, grounded, capable.
**Wordmark & logo:** Custom four-loop mark in a rounded Terracotta Rose square (`#C4635F`) with ivory strokes, paired with `Plus Jakarta Sans` wordmark and compact AI badge.
**Signature brand color:** Warm Terracotta Rose, `#C4635F` (hover `#AC4E4A`, dark-mode `#D1746F`).

## Integration boundaries
Firebase is replaced by managed MySQL and Manus OAuth. Native email/password and password reset are provider-managed, not independently implemented. Direct Google account credentials are not needed because Gemini is supplied through the managed proxy. No fabricated search citations. Server AI usage is rate-limited per user. No streaming is claimed until the selected route is verified to support it. Browser voice and notification support varies. Physical object deletion is not available through runtime storage and must not be claimed by soft-delete. Publication is distinct from preview/checkpoint success.
