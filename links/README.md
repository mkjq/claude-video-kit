# صفحة الروابط (blog.mkq.one)

صفحة واحدة للبايو فيها كل رابط ذكرناه بفيديو. المشاهد بيبحث عن الموضوع، أو بيكتب الرابط القصير مباشرة مثل `blog.mkq.one/chatgpt-astra`.

## الملفات
- `links.json`: البيانات. كل رابط سطر واحد.
- `template.html`: شكل الصفحة (عربي، من اليمين، داكن مع شبكة حمرا وبطاقات كريمية).
- `build.py`: يبني الموقع في `_site/` (بدون إنترنت وبدون مكتبات).
- `add.py`: يضيف رابط أو يعدّله ويتأكد إنه صحيح.
- `config.json`: الدومين واسم القناة.
- `fonts/`: خط IBM Plex Sans Arabic (رخصة OFL)، محفوظ هون عشان الصفحة ما تطلب إشي من برّا.

## شكل كل رابط
```json
{"slug": "chatgpt-astra", "title": "GPT-6.3 Astra", "desc": "سطر واحد بالعربي", "url": "https://chatgpt.com", "date": "2026-12-12", "tags": ["astra", "استرا"]}
```
- `slug`: حروف إنجليزية صغيرة وأرقام وشرطات. هو الرابط القصير.
- `url`: الرابط المباشر (التسجيل أو المستودع أو المنتج)، مش خبر الإعلان. لازم يبدأ بـ https.
- `tags`: كلمات يبحث فيها الناس، بالعربي والإنجليزي وبأكثر من تهجئة.

## إضافة رابط لفيديو جديد
1. في `studio/script.json` حط `direct_link` (موجود أصلًا) وبلوك `link`:
   ```json
   "link": {"slug": "chatgpt-astra", "title": "GPT-6.3 Astra", "desc": "سطر واحد بالعربي", "tags": ["astra", "استرا"]}
   ```
2. على فرع `main`: `python3 links/add.py --from-script studio/script.json`
   (أو بدون سكربت: `python3 links/add.py --slug ... --title ... --desc ... --url ... --tags "a,b"`).
3. `git commit` و `git push` على `main`. الـ workflow `links` يبني وينشر على فرع `gh-pages` خلال دقيقة تقريبًا.

## النشر
GitHub Pages من فرع `gh-pages`. المستودع عام، فدقائق Actions مجانية.
الدومين `blog.mkq.one` في `config.json`، و`build.py` يكتب ملف `CNAME`. في Cloudflare لازم سجل:
`CNAME  blog  →  mkjq.github.io` (DNS only، السحابة رمادية).

الصفحة ما فيها أي تتبع أو إحصائيات، وما بتحمّل إشي من مواقع ثانية.
