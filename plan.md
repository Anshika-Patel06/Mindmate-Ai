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
Candidate styles: (0.06) editorial wellness workspace; (0.04) technical charcoal command center; (0.08) warm neo-Swiss intelligence studio. Choose the warm neo-Swiss intelligence studio.

**Design movement:** Humanist Swiss product design with a calm, editorial sensibility.
**Core principles:** Information is legible and purposeful; space gives content room to breathe; personal intelligence is approachable; interactions reveal depth without clutter.
**Color philosophy:** Warm porcelain surfaces and muted gray-green text balance a distinctive deep-violet brand. Pale lilac highlights indicate AI capability; sage accents identify useful progress and reminders. Dark mode keeps hierarchy, not just inverted colors.
**Layout paradigm:** A fixed deep-ink vertical navigation rail anchors an asymmetric workspace. The main canvas has a broad left content stream with a narrow right daily-context column. Top utility bar and one-question feature span the canvas.
**Signature elements:** Four-loop rounded MindMate mark; a soft lilac one-question panel with a concentric abstract orb built from CSS; tiny source pills and colored file badges.
**Interaction philosophy:** Clear actions, gentle hover lift, focused composers, keyboard shortcuts, source navigation, explicit confirmation for reminders and destructive controls.
**Animation:** 180–250 ms transitions; staggered content entrance at most 40 ms apart; a discreet pulse during AI thinking; honor reduced-motion preferences.
**Typography:** Manrope for the wordmark and large headlines; Inter for navigation/body/forms. Headlines use near-black weight 600/700 and tight tracking. Body text 13–15 px, labels 10–12 px with subtle uppercase tracking.
**Brand essence:** A thoughtful personal intelligence workspace that connects conversations and information for everyday clarity. Personality: grounded, thoughtful, capable.
**Brand voice:** Specific and warm: “A clearer day starts here.” and “Ask once. Bring it all together.”
**Wordmark & logo:** A custom interlocking four-loop mark in a rounded violet square, paired with a carefully spaced Manrope wordmark and small AI label.
**Signature brand color:** MindMate Iris, #7464E5.

## Integration boundaries
Firebase is replaced by managed MySQL and Manus OAuth. Native email/password and password reset are provider-managed, not independently implemented. Direct Google account credentials are not needed because Gemini is supplied through the managed proxy. No fabricated search citations. Server AI usage is rate-limited per user. No streaming is claimed until the selected route is verified to support it. Browser voice and notification support varies. Physical object deletion is not available through runtime storage and must not be claimed by soft-delete. Publication is distinct from preview/checkpoint success.
