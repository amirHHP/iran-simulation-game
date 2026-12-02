# iran-simulation-game (یک سال در اتاق — حالت بی‌پایان)

یک بازی شبیه‌ساز بقای تک‌فایل (Zero-Asset) با پیکس‌آرت روی HTML5 Canvas و پشتیبانی از Edge Worker.

## لینک‌های پروژه
- **مخزن گیت‌هاب:** https://github.com/amirHHP/iran-simulation-game
- **حمایت مالی (دونیت):** https://pay.theminiceo.ir/link/785333

## ساختار فایل‌ها
- `iran-simulator.html`: نسخه کامل و مستقل کلاینت (HTML + CSS + Canvas + Web Audio + موتور شبیه‌سازی).
- `build-worker.js`: اسکریپت همگام‌سازی برای تولید `worker.js` از روی `iran-simulator.html`.
- `worker.js`: اسکریپت آماده دیپلوی روی Edge (سرو HTML + مسیرهای `/api/start`، `/api/finish` و `/api/leaderboard`).

## همگام‌سازی Worker پس از ویرایش HTML
```bash
node build-worker.js
```

## ذخیره دائمی جدول برترین‌ها (`/api/leaderboard`)
مسیرهای `/api/start`، `/api/finish` و `/api/leaderboard` به‌صورت توکار داخل [`worker.js`](worker.js) پیاده‌سازی شده‌اند:
- **اجرای محلی (`file://`)**: مرورگر به‌طور خودکار از `localStorage` استفاده می‌کند.
- **دیپلوی روی Edge Worker بدون دیتابیس**: جدول در حافظه موقت ایزوله (`memLeaderboard`) کار می‌کند و با ری‌استارت/تغییر نود ریست می‌شود.
- **ذخیره‌سازی مشترک و دائمی بین همه کاربران**: در پنل Worker (ابر آروان / کلادفلر)، یک فضای Key-Value بسازید و با نام متغیر **`LEADERBOARD_KV`** به Worker متصل (Bind) کنید. کد `worker.js` به‌طور خودکار وجود `LEADERBOARD_KV` را تشخیص می‌دهد.
