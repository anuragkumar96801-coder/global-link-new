GLOBAL LINK v2 — Hindi setup

इस ZIP में नया वेबसाइट कोड है। इसे पुराने GLOBAL LINK repository में डालने से पहले backup रखें।

1) ZIP extract करें।
2) GitHub repository global-link-new खोलें।
3) पुराने project files को इस ZIP के files से replace करें:
   - package.json
   - server.js
   - public/index.html
   - public/style.css
   - public/app.js
   - SUPABASE-SETUP.sql (यह SQL file GitHub root में भी रख सकते हैं)
4) GitHub में Commit changes करें।
5) Render में वही service खुली रखें। Build Command: npm install; Start Command: npm start.
6) Render > Environment में:
   SUPABASE_URL = https://YOUR_PROJECT_REF.supabase.co
   SUPABASE_ANON_KEY = आपका sb_publishable_... key
   Key का नाम SUPABASE_ANON_KEY ही रखें।
7) Save Changes / Manual Deploy करें।
8) Supabase SQL Editor में SUPABASE-SETUP.sql का पूरा SQL चलाएँ।
9) वेबसाइट खोलकर Register, email confirmation, Login और Post requirement test करें।

सुरक्षा:
- Publishable key browser में उपयोग के लिए बनी है; फिर भी केवल Supabase Publishable key इस्तेमाल करें।
- Secret/service_role key कभी frontend या Render की public config में न डालें।
- Database password किसी से साझा न करें।
- Email confirmation चालू हो तो signup के बाद ईमेल verify करके login करना होगा।
- इस starter में payments, admin verification, private messaging और business verification अभी शामिल नहीं हैं।
- किसी कंपनी को verified न बताएं जब तक उसकी जाँच वास्तव में न हुई हो।
