import React from 'react';
import {
  Menu,
  Sparkles,
  Shield,
  Zap,
  ArrowRight,
  Activity,
  RefreshCw,
  Music,
  Clock,
  ScanLine,
  Briefcase,
  Film,
  Image as ImageIcon,
  FileText,
  Cpu,
  HelpCircle,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { ToolCategory } from '../types';
import { TOOLS_DATA } from '../data/toolsData';

interface HomeDescriptionProps {
  onOpenMenu: () => void;
  onSelectCategory: (cat: ToolCategory) => void;
  onOpenVisualizer: () => void;
  onOpenVideoConverter: () => void;
  onOpenAudioFxStudio: () => void;
  onOpenImageTimemark: () => void;
  onOpenPdfScanner: () => void;
  onOpenWpsAdobeCategory: () => void;
}

const CATEGORY_CARDS: {
  id: ToolCategory;
  title: string;
  badge: string;
  description: string;
  highlights: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
}[] = [
  {
    id: 'video',
    title: 'Konversi & Editor Video MP4',
    badge: '14 Alat Video',
    description:
      'Ubah rekaman layar WebM, MOV, atau MKV menjadi video MP4 H.264 + AAC berdurasi akurat yang langsung bisa diputar dan dibagikan ke WhatsApp, Android, iPhone, maupun Smart TV.',
    highlights: 'WebM ke MP4 · Studio Visualizer 240+ Efek · Kompres Video WA · Potong & Gabung Klip',
    icon: Film,
    accentClass: 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-500/10 border-sky-200/70 dark:border-sky-500/20',
  },
  {
    id: 'audio',
    title: 'Studio Audio, Vokal & MP3',
    badge: '11 Alat Audio',
    description:
      'Olah rekaman suara dan musik langsung di peramban: pisahkan vokal karaoke, buat efek panggung 8D spatial, atur equalizer bass booster, ubah pitch/tempo, hingga normalisasi podcast.',
    highlights: 'Karaoke & 8D Audio · Potong & Gabung MP3 · Perekam Suara · Konversi WAV/OGG ke MP3',
    icon: Music,
    accentClass:
      'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/10 border-indigo-200/70 dark:border-indigo-500/20',
  },
  {
    id: 'image',
    title: 'Foto, Pas Foto & Image Timemark',
    badge: '13 Alat Gambar',
    description:
      'Tambahkan cap waktu kamera profesional lengkap dengan nama jalan, desa/kecamatan, kabupaten, kode pos, dan koordinat GPS akurat, atau siapkan pas foto resmi berlatar merah/biru.',
    highlights: 'Image Timemark GPS Lengkap · Pas Foto 2x3/3x4/4x6 · Kompres WebP/JPG · Watermark',
    icon: ImageIcon,
    accentClass:
      'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 border-amber-200/70 dark:border-amber-500/20',
  },
  {
    id: 'pdf',
    title: 'Scan Dokumen & Utilitas PDF',
    badge: '10 Alat PDF',
    description:
      'Ubah foto dokumen menjadi berkas scan PDF A4/F4 yang tajam dan bersih, gabungkan banyak lampiran PDF, pisahkan halaman tertentu, beri nomor halaman, hingga ekstrak teks dokumen.',
    highlights: 'Scan Dokumen ke PDF · Gabung & Pisah PDF · Gambar ke PDF · PDF ke JPG · Nomor Halaman',
    icon: FileText,
    accentClass:
      'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200/70 dark:border-emerald-500/20',
  },
  {
    id: 'office',
    title: 'WPS Office & Adobe Suite',
    badge: '11 Alat Kantor',
    description:
      'Percepat administrasi harian dan UMKM: konversi Word DOCX dan tabel Excel/CSV, buat kwitansi dan nota penjualan Rupiah otomatis (terbilang), hingga tanda tangan digital PDF e-Sign.',
    highlights: 'Kwitansi & Nota Rupiah · Word & Excel Konverter · Adobe PDF e-Sign · Preset Warna Foto',
    icon: Briefcase,
    accentClass:
      'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 border-rose-200/70 dark:border-rose-500/20',
  },
  {
    id: 'ai',
    title: 'AI Kreatif & Produktivitas Cerdas',
    badge: '11 Alat AI',
    description:
      'Tingkatkan ketajaman foto buram, hapus latar belakang otomatis, rangkum isi dokumen PDF/Word panjang menjadi poin inti, rancang QR Code berlogo, hingga buat naskah konten kreator.',
    highlights: 'AI Penghapus Background · Peringkas Dokumen PDF/Word · Smart QR Art · AI Thumbnail',
    icon: Cpu,
    accentClass:
      'text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-500/10 border-violet-200/70 dark:border-violet-500/20',
  },
];

const FAQ_ITEMS: { q: string; a: string }[] = [
  {
    q: 'Apakah berkas video, foto, dan dokumen saya aman saat diproses di Aed Studio?',
    a: 'Sangat aman. Seluruh proses konversi video, pengeditan audio, cap waktu foto, maupun penggabungan dokumen PDF berjalan secara lokal di dalam peramban perangkat Anda (client-side processing). Berkas pribadi Anda tidak diunggah atau disimpan di server eksternal.',
  },
  {
    q: 'Mengapa hasil video dari Aed Studio tidak mengalami masalah durasi 0 detik di WhatsApp?',
    a: 'Aed Studio menggunakan mesin enkoder MP4 universal (H.264 Baseline/High + AAC) serta perbaikan struktur header durasi otomatis. Hasil video memiliki tabel indeks waktu yang utuh sehingga terbaca akurat saat dikirim ke WhatsApp, diputar di galeri HP Android/iPhone, maupun diimpor ke aplikasi edit video.',
  },
  {
    q: 'Bagaimana cara menampilkan alamat jalan lengkap dan kode pos pada fitur Image Timemark?',
    a: 'Buka alat Image Timemark Kamera, unggah foto dokumentasi Anda, lalu klik tombol Ambil Lokasi GPS. Sistem akan menerjemahkan titik koordinat menjadi detail alamat lengkap mulai dari nama jalan/kampung, desa/kelurahan, kecamatan, kabupaten/kota, kode pos, hingga koordinat derajat desimal. Anda juga bebas menyunting teks alamat secara manual.',
  },
  {
    q: 'Apakah Aed Studio memakan banyak kuota internet atau membuat HP menjadi berat?',
    a: 'Tidak. Antarmuka Aed Studio dirancang ultra-ringan dengan sistem pemuatan modul sesuai kebutuhan (lazy-loading) serta pembersihan memori kanvas otomatis begitu berkas selesai diunduh, sehingga tetap lancar digunakan pada ponsel dengan RAM terbatas.',
  },
  {
    q: 'Apakah seluruh ratusan perkakas di Aed Studio dapat digunakan secara gratis tanpa daftar akun?',
    a: 'Ya, Anda dapat langsung memakai seluruh perkakas versi terbaru—mulai dari konversi WebM ke MP4, Scan PDF, Kwitansi WPS, hingga AI Document Summarizer—secara gratis tanpa perlu registrasi akun atau berlangganan.',
  },
];

export const HomeDescription: React.FC<HomeDescriptionProps> = ({
  onOpenMenu,
  onSelectCategory,
  onOpenVisualizer,
  onOpenVideoConverter,
  onOpenAudioFxStudio,
  onOpenImageTimemark,
  onOpenPdfScanner,
  onOpenWpsAdobeCategory,
}) => {
  const totalToolsCount = TOOLS_DATA.length;
  const categoryCountMap = React.useMemo(() => {
    const counts: Record<string, number> = {};
    for (const t of TOOLS_DATA) {
      counts[t.category] = (counts[t.category] || 0) + 1;
    }
    return counts;
  }, []);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-12">
      {/* Slim, Lightweight Hero Card */}
      <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800/80 bg-white dark:bg-[#080f1e] px-6 py-10 sm:px-12 sm:py-12 text-center">
        <div className="max-w-2xl mx-auto space-y-5">
          <div className="flex justify-center">
            <BrandLogo size="lg" subtitle="Multimedia, Dokumen WPS/Adobe & AI Workspace · Edisi Terbaru" />
          </div>

          <h1 className="text-2xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-slate-900 dark:text-white leading-[1.18]">
            Pengolah Media &amp; Dokumen Modern.{' '}
            <span className="text-sky-600 dark:text-sky-400">
              Cepat, Ramping &amp; Hemat Memori.
            </span>
          </h1>

          <p className="text-slate-600 dark:text-slate-400 text-sm sm:text-[15px] leading-relaxed">
            Kini hadir {totalToolsCount}+ alat versi terbaru mencakup Image Timemark alamat GPS lengkap, Scan Dokumen ke PDF, perkakas WPS Office &amp; Adobe Suite, Konversi WebM ke MP4 universal WhatsApp, Karaoke &amp; 8D Audio MP3, hingga Studio Visualizer 240+ efek langsung di peramban Anda.
          </p>

          {/* Compact Primary Actions */}
          <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
            <button
              onClick={onOpenMenu}
              className="h-10 px-4 sm:px-5 bg-slate-900 hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white font-semibold text-xs sm:text-sm rounded-xl transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <Menu className="w-4 h-4 opacity-85" />
              <span>Buka Semua {totalToolsCount} Alat</span>
              <ArrowRight className="w-3.5 h-3.5 opacity-85" />
            </button>

            <button
              onClick={onOpenImageTimemark}
              className="h-10 px-4 bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-xs sm:text-sm rounded-xl transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span>Image Timemark</span>
            </button>

            <button
              onClick={onOpenPdfScanner}
              className="h-10 px-4 bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-xs sm:text-sm rounded-xl transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <ScanLine className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Scan PDF</span>
            </button>

            <button
              onClick={onOpenWpsAdobeCategory}
              className="h-10 px-4 bg-sky-50 hover:bg-sky-100/80 dark:bg-sky-500/15 dark:hover:bg-sky-500/25 border border-sky-200 dark:border-sky-500/30 text-sky-700 dark:text-sky-300 font-semibold text-xs sm:text-sm rounded-xl transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <Briefcase className="w-4 h-4" />
              <span>Tools WPS &amp; Adobe</span>
            </button>

            <button
              onClick={onOpenVideoConverter}
              className="h-10 px-4 bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-xs sm:text-sm rounded-xl transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <span>WebM ke MP4</span>
            </button>

            <button
              onClick={onOpenAudioFxStudio}
              className="h-10 px-4 bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-xs sm:text-sm rounded-xl transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <Music className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Karaoke &amp; 8D MP3</span>
            </button>

            <button
              onClick={onOpenVisualizer}
              className="h-10 px-4 bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-xs sm:text-sm rounded-xl transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <Activity className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Studio Visualizer</span>
            </button>
          </div>
        </div>
      </section>

      {/* Slim 3-Pillar Feature Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4" aria-label="Keunggulan Utama">
        <div className="p-5 rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#080f1e] space-y-2.5">
          <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200/70 dark:border-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <Shield className="w-4 h-4" />
          </div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Privasi Lokal 100% Tanpa Unggah Server
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Seluruh berkas foto dokumentasi, dokumen PDF/WPS, dan audio-video diproses langsung di memori peramban perangkat Anda sehingga kerahasiaan data terjaga penuh.
          </p>
        </div>

        <div className="p-5 rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#080f1e] space-y-2.5">
          <div className="w-9 h-9 rounded-lg bg-sky-50 dark:bg-sky-500/10 border border-sky-200/70 dark:border-sky-500/20 text-sky-600 dark:text-sky-400 flex items-center justify-center">
            <Zap className="w-4 h-4" />
          </div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Arsitektur Ringan &amp; Hemat RAM
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Modul enkoder hanya dimuat ketika alat dibuka dan langsung membersihkan alokasi memori begitu berkas selesai diunduh, menjaga kinerja ponsel maupun laptop tetap gesit.
          </p>
        </div>

        <div className="p-5 rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#080f1e] space-y-2.5">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/70 dark:border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Sparkles className="w-4 h-4" />
          </div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Kompatibilitas Universal Semua Perangkat
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Video MP4 H.264 memiliki durasi terbaca akurat untuk WhatsApp, dokumen PDF terbuka mulus walaupun berproteksi cetak, dan cap lokasi GPS mendukung alamat jalan lengkap.
          </p>
        </div>
      </section>

      {/* Rich Editorial Directory of 6 Suites */}
      <section className="space-y-5" aria-labelledby="kategori-katalog-heading">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div className="space-y-1">
            <h2
              id="kategori-katalog-heading"
              className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white"
            >
              Direktori Lengkap {totalToolsCount} Perkakas Produktivitas Digital
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Pilih kategori ruang kerja sesuai jenis berkas yang ingin Anda konversi, sunting, atau buat hari ini.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenMenu}
            className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1 self-start sm:self-auto cursor-pointer"
          >
            <span>Lihat Daftar Semua Alat</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {CATEGORY_CARDS.map((card) => {
            const Icon = card.icon;
            const dynamicCount = categoryCountMap[card.id] || 100;
            const categoryShortName =
              card.id === 'video'
                ? 'Video'
                : card.id === 'audio'
                ? 'Audio'
                : card.id === 'image'
                ? 'Gambar'
                : card.id === 'pdf'
                ? 'PDF'
                : card.id === 'office'
                ? 'Kantor'
                : 'AI';
            return (
              <article
                key={card.id}
                className="p-5 rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#080f1e] flex flex-col justify-between gap-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`w-9 h-9 rounded-lg border flex items-center justify-center ${card.accentClass}`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {dynamicCount} Alat {categoryShortName}
                    </span>
                  </div>

                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    {card.title}
                  </h3>

                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {card.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-2.5">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    {card.highlights}
                  </p>
                  <button
                    type="button"
                    onClick={() => onSelectCategory(card.id)}
                    className="text-xs font-semibold text-slate-900 dark:text-sky-400 hover:text-sky-600 dark:hover:text-sky-300 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Buka Kategori Ini</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Workflow & Practical Guide Section */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#080f1e] p-6 sm:p-8 space-y-6">
        <div className="max-w-3xl space-y-2">
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
            Cara Kerja Cepat Tanpa Instalasi Aplikasi Tambahan
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Tidak perlu mengunduh perangkat lunak berukuran besar untuk tugas harian seperti mengecilkan ukuran video WhatsApp, memberi cap lokasi laporan lapangan, atau merapikan berkas administrasi kantor.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="space-y-1.5">
            <span className="font-mono text-xs font-semibold text-sky-600 dark:text-sky-400">
              LANGKAH 01
            </span>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Pilih Perkakas Sesuai Format
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Gunakan tombol navigasi kategori di bagian atas atau kolom pencarian cepat untuk menemukan alat pengolahan video, audio, foto, PDF, maupun dokumen kantor.
            </p>
          </div>

          <div className="space-y-1.5">
            <span className="font-mono text-xs font-semibold text-sky-600 dark:text-sky-400">
              LANGKAH 02
            </span>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Atur Parameter &amp; Pratinjau Langsung
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Masukkan berkas dari galeri atau komputer Anda, sesuaikan resolusi, kualitas kompresi, alamat GPS, atau efek audio, lalu pantau hasilnya secara instan.
            </p>
          </div>

          <div className="space-y-1.5">
            <span className="font-mono text-xs font-semibold text-sky-600 dark:text-sky-400">
              LANGKAH 03
            </span>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Unduh Hasil Siap Pakai
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Simpan berkas hasil olahan langsung ke perangkat Anda dalam format standar industri (MP4, MP3, PNG/JPG, PDF, DOCX, atau CSV) tanpa antrean server.
            </p>
          </div>
        </div>
      </section>

      {/* Native Zero-Overhead FAQ Section */}
      <section className="space-y-4" aria-labelledby="faq-heading">
        <div className="flex items-center gap-2">
          <HelpCircle className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
          <h2 id="faq-heading" className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
            Pertanyaan yang Sering Diajukan (FAQ)
          </h2>
        </div>

        <div className="space-y-2.5">
          {FAQ_ITEMS.map((item, idx) => (
            <details
              key={idx}
              className="group rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#080f1e] px-5 py-4"
            >
              <summary className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white cursor-pointer list-none flex items-center justify-between gap-3">
                <span>{item.q}</span>
                <span className="text-slate-400 group-open:rotate-45 transition-transform text-base leading-none shrink-0">
                  +
                </span>
              </summary>
              <p className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {item.a}
              </p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
};
