# JEEVERSE AI

Your Entire JEE Journey. One Intelligent Platform.

**Status: Phases 1–2.** Built: authentication, three role-based portals, the JEE Main 2027 Paper 1 syllabus (imported from the official PDF), per-topic progress, notifications, admin user/teacher management, audit and error logs, learning resources (teacher-submitted links, admin review, mapped to syllabus units), concepts and topic editing by admins, and a source registry. Not built yet: AI tutor, RAG, file uploads, YouTube sync, quizzes, planner, video studio. **New to this? Read `SETUP_GUIDE.md`.** See `docs/02-feature-matrix.md`.

## Run it

Requires Node 20+ and a Supabase project.

1. `npm install`
2. Copy `.env.example` to `.env`; set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (public anon key only).
3. In the Supabase SQL editor (or `supabase db push`), run in order:
   `supabase/migrations/0001_identity.sql`, `0002_syllabus.sql`, `0003_notifications.sql`, `0004_resources.sql`, then `supabase/seed/seed_syllabus.sql`.
4. In Supabase → Authentication, set the Site URL to where the app runs. Keep email confirmation on for production.
5. Register in the app, then make yourself the first administrator (SQL editor):
   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin' from auth.users where email = 'you@example.com';
   ```
   Sign out and in again. Later admins are created from Admin → Users.
6. `npm run dev`

## Test it

| Command | What it checks | Needs |
|---|---|---|
| `npm run typecheck` | Strict TypeScript | — |
| `npm test` | Unit and component tests, syllabus seed integrity | — |
| `npm run build` | Production build | — |
| `npm run test:db` | Migrations, seed (idempotent), 73 RLS/privilege assertions | local PostgreSQL 16 + pgvector |
| `PGRST_BIN=/path/to/postgrest python3 scripts/test_api.py` | 56 checks of the frontend's real HTTP calls through PostgREST with signed JWTs | the above + a PostgREST binary |

The local database tests use a minimal stand-in for Supabase's `auth` schema (`supabase/tests/00_supabase_stub.sql`). They prove the SQL and policies; they do not replace testing against a real Supabase project.

## Regenerate the syllabus seed
`pdftotext -layout <syllabus.pdf> syllabus.txt && python3 scripts/parse_syllabus.py syllabus.txt supabase/seed/syllabus_jee_main_2027_paper1.json && python3 scripts/build_seed_sql.py`

## Layout
`src/` React app · `supabase/migrations` schema + RLS · `supabase/seed` syllabus · `supabase/tests` SQL tests · `scripts/` tooling · `docs/` architecture, matrix, DB plan, RAG design, roadmap, credentials, test report.
