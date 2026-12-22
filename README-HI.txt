GLOBAL LINK - Updated website files

Is ZIP mein:
1) public/index.html - updated website pages
2) public/app.js - registration, login, company directory, joining requests, job board, job applications, admin approvals
3) SUPABASE-REGISTRATION-ADMIN.sql - database tables and security policies

ANDROID PHONE SE DEPLOY:
1. ZIP extract karein.
2. GitHub repository global-link-new mein public/index.html aur public/app.js ko replace karein.
3. Existing public/style.css, server.js aur package.json ko na hatayein.
4. Dono files commit karein. Render auto-deploy hone dein.
5. Supabase Dashboard > SQL Editor > New query kholein.
6. SUPABASE-REGISTRATION-ADMIN.sql ka poora code paste karke Run karein.
7. Apne GLOBAL LINK account ko admin banane ke liye file ke end se pehle diye gaye commented SQL mein YOUR-LOGIN-EMAIL ko apne registered email se badlein, comments hata kar alag se Run karein.

FEATURES:
- Individual member aur company registration.
- Admin company approval.
- Approved companies ki directory.
- Member company ko joining request bhej sakta hai.
- Company joining request accept/reject kar sakti hai.
- Approved company job post kar sakti hai.
- Individual member job ke liye apply kar sakta hai.
- Company application accept/reject kar sakti hai.

IMPORTANT:
- Existing Supabase environment variables ko na badlein.
- SUPABASE_ANON_KEY / publishable key hi browser config mein use hoti hai.
- service_role key, database password ya secret key website code mein kabhi na daalein.
- Company registration admin approval ke baad hi public directory aur job posting mein available hogi.
- User account email confirmation enabled ho to pehle email confirm karke login karein.
