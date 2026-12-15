# Panduan Deploy Vercel, GitHub Pages & Build Android APK — Aed Studio

Proyek **Aed Studio** versi terbaru sudah dilengkapi konfigurasi lengkap agar bisa langsung dideploy ke **Vercel**, **GitHub Pages**, maupun dikompilasi menjadi file **Android APK (.apk)** secara otomatis lewat GitHub Actions atau lokal dengan Android Studio.

---

## 1. Deploy ke Vercel (`aedstudio.vercel.app`)
1. Ekstrak seluruh isi arsip proyek ini dan unggah ke repositori GitHub Anda (atau jalankan `npx vercel --prod` di terminal).
2. Di dashboard **Vercel**, pilih **Import Project** → pilih repositori Anda.
3. Pengaturan bawaan sudah otomatis terbaca dari `vercel.json`:
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Setelah aktif, tambahkan custom domain **`aedstudio.vercel.app`** dan pastikan `ads.txt` dapat diakses di `https://aedstudio.vercel.app/ads.txt`.

---

## 2. Deploy ke GitHub Pages (Otomatis)
File workflow sudah tersedia di `.github/workflows/deploy-pages.yml`:
1. Unggah kode ke branch `main` atau `master` di GitHub.
2. Buka tab **Settings → Pages** di repositori GitHub Anda.
3. Pada bagian **Build and deployment → Source**, pilih **GitHub Actions**.
4. Setiap kali ada push baru (atau saat Anda menekan **Run workflow** di tab **Actions → Deploy Aed Studio to GitHub Pages**), situs akan otomatis ter-build dengan base path relatif (`./`) dan tayang di GitHub Pages Anda.

Untuk build manual di komputer lokal:
```bash
npm install --legacy-peer-deps
npm run build:pages
```

---

## 3. Build File Android APK (`.apk`)

### Cara Otomatis via GitHub Actions (Tanpa Install Android Studio)
File workflow sudah tersedia di `.github/workflows/build-apk.yml` serta konfigurasi Capacitor di `capacitor.config.json`:
1. Buka tab **Actions** pada repositori GitHub Anda.
2. Pilih workflow **Build Android APK (Aed Studio)** lalu klik **Run workflow**.
3. Tunggu proses kompilasi Gradle selesai (~3–5 menit).
4. Unduh file **`AedStudio-Android-APK`** (berisi `app-debug.apk`) dari bagian **Artifacts** di halaman ringkasan workflow, lalu pasang di HP Android Anda.

### Cara Manual di Komputer / Android Studio
```bash
npm install --legacy-peer-deps
npm run build:apk
npm install --no-save --legacy-peer-deps @capacitor/core@6 @capacitor/cli@6 @capacitor/android@6 @capacitor/app@6 @capacitor/filesystem@6 @capacitor/share@6
npx cap add android
npx cap sync android
npx cap open android
```
Lalu di **Android Studio**, pilih menu **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

---

Kontak Dukungan Resmi: **aedstudiocreative@gmail.com**
