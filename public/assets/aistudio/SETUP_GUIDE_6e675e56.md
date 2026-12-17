# JEEVERSE AI — Setup Guide (no programming experience needed)

Follow these steps in order. Everything here is free. Budget about 45 minutes the first time.

## What you need
1. A computer (Windows, Mac or Linux) and an email address.
2. **Node.js** — download the "LTS" version from https://nodejs.org and install it (click Next through the installer).
3. A free account at **https://supabase.com** (this is the database and login system).
4. Later, for putting the site online: a free account at **https://vercel.com** or **https://netlify.com**.

## Part 1 — Create the database (Supabase)
1. In Supabase click **New project**. Name it `jeeverse`. Choose a database password and **save it somewhere**. Pick the region nearest you (for India, "Mumbai"). Wait about 2 minutes for it to finish.
2. Open **Project Settings → API**. You need two values:
   - **Project URL** (looks like `https://abcdxyz.supabase.co`)
   - **anon public** key (a long text)
   
   **Never copy the `service_role` key into this project. It is a master password.**
3. Open **SQL Editor → New query**. For each file below, in this exact order: open the file from the project folder in a text editor (Notepad is fine), copy everything, paste it into the SQL Editor and click **Run**. Each should say "Success".
   1. `supabase/migrations/0001_identity.sql`
   2. `supabase/migrations/0002_syllabus.sql`
   3. `supabase/migrations/0003_notifications.sql`
   4. `supabase/migrations/0004_resources.sql`
   5. `supabase/seed/seed_syllabus.sql` (this loads the JEE Main syllabus; it is a long file, that is normal)
4. Check it worked: **Table Editor → units** should show 54 rows, **topics** 164 rows.
5. Open **Authentication → Sign In / Providers → Email** and turn **off** "Confirm email" while you are testing (turn it back on before real students use it). Open **Authentication → URL Configuration** and set **Site URL** to `http://localhost:5173`.

## Part 2 — Run the website on your computer
1. Unzip `jeeverse-ai-phase1.zip`. Open the `jeeverse` folder.
2. Make a copy of the file `.env.example` and name the copy `.env` (if you cannot see files starting with a dot, enable "show hidden files"). Open `.env` in Notepad and replace the two placeholder values with your Project URL and anon key. Save.
3. Open a terminal in that folder (Windows: click the folder's address bar, type `cmd`, press Enter. Mac: right-click the folder → "New Terminal at Folder").
4. Type `npm install` and press Enter. Wait until it finishes (a few minutes).
5. Type `npm run dev` and press Enter. Open the address it prints (normally http://localhost:5173) in your browser. You should see the JEEVERSE AI sign-in page. If you see "Connect your backend" instead, your `.env` values are wrong or missing.

## Part 3 — Make yourself the administrator
1. On the website click **Create an account**, choose **Student**, and register with your email.
2. In Supabase open **SQL Editor**, paste this (change the email to yours) and **Run**:
   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin' from auth.users where email = 'you@example.com';
   ```
3. On the website sign out and sign in again. You now land in the **Administrator** portal. The sidebar has a link back to the Student portal.

## Part 4 — Try the full flow (10 minutes)
1. Open a private/incognito window and register a second account as **Teacher**.
2. In your admin window: **Users → Approve teacher**.
3. In the teacher window: reload the page. **My resources → Add resource**, paste any https link (for example a YouTube video), pick a syllabus unit, save.
4. In the admin window: **Resources → Approve**.
5. Register a third account as **Student**, complete the short setup, open **Physics → Units and Measurements**. The resource appears under "Learning resources", and you can mark topics as completed.

## Part 5 — Put it online (optional)
**Easiest, using Netlify drag-and-drop:**
1. In your terminal run `npm run build`. This makes a folder called `dist`.
2. On https://app.netlify.com choose **Add new site → Deploy manually** and drag the `dist` folder in.
3. Important: the two Supabase values are built into the site when you run `npm run build`, so your `.env` file must already be filled in **before** you build. If you change `.env` later, run `npm run build` again and re-upload.
4. Netlify gives you an address like `https://something.netlify.app`. In Supabase **Authentication → URL Configuration** set **Site URL** to that address and add it under **Redirect URLs**.
5. Turn **Confirm email** back on in Supabase before inviting real students.

(Vercel works too: import the project from GitHub, add the two variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, and deploy. The `vercel.json` file is already included.)

## If something goes wrong
| What you see | Likely cause and fix |
|---|---|
| "Connect your backend" page | `.env` is missing or has the placeholder values. Fix it and restart `npm run dev`. |
| A SQL file shows an error | A file was run out of order or twice. Run them in the order above. If you must start over: Supabase → Project Settings → General → delete the project and create a new one. |
| "Invalid login credentials" right after registering | "Confirm email" is still on and you have not clicked the link, or you mistyped the password. |
| You sign in but land on the student portal, not admin | You did not sign out and in again after the admin SQL, or the email in the SQL differs from the one you registered with. |
| A teacher still sees "under review" after approval | Ask them to reload the page (it also updates when they come back to the tab). |
| A page shows a red error box | Press "Try again". If it repeats, open **Admin → Error log** and send me the message. |

When asking for help, send: what you clicked, what you expected, what happened, and a screenshot of any red message.

## What does not exist yet
The AI tutor, document upload and search, YouTube discovery, quizzes, PYQs, planner, calendar, timers and the video studio. They are planned in `docs/05-roadmap.md` and are not in this version. Resources are **links** to material hosted elsewhere; uploading files comes with Phase 3.
