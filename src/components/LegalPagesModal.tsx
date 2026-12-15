import React, { useEffect } from 'react';
import { X, ShieldCheck, FileText, Info, Mail, CheckCircle2, Lock, Cookie, Globe } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { TOOLS_DATA } from '../data/toolsData';

export type LegalPageId = 'about' | 'privacy' | 'terms' | 'contact';

interface LegalPagesModalProps {
  activePage: LegalPageId;
  onSelectPage: (page: LegalPageId) => void;
  onClose: () => void;
}

const TABS: { id: LegalPageId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'about', label: 'Tentang Kami', icon: Info },
  { id: 'privacy', label: 'Kebijakan Privasi', icon: ShieldCheck },
  { id: 'terms', label: 'Syarat & Ketentuan', icon: FileText },
  { id: 'contact', label: 'Kontak', icon: Mail },
];

export const LegalPagesModal: React.FC<LegalPagesModalProps> = ({
  activePage,
  onSelectPage,
  onClose,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
    >
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#080f1e] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo size="sm" />
            <span className="hidden sm:inline text-slate-300 dark:text-slate-700">|</span>
            <h2
              id="legal-modal-title"
              className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate"
            >
              Informasi Resmi &amp; Kebijakan Layanan
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup halaman informasi"
            className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 py-2.5 border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-50/80 dark:bg-slate-900/40 flex items-center gap-2 overflow-x-auto">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activePage === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectPage(tab.id)}
                className={`h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 text-white dark:bg-sky-600 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800/70'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          {activePage === 'about' && (
            <article className="space-y-5">
              <header className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                  Profil Platform
                </p>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                  Tentang Aed Studio (AED STUDIO | AEDKACRUT)
                </h3>
              </header>

              <p>
                <strong>Aed Studio</strong> (<span className="font-mono text-xs">https://aedstudio.vercel.app</span>) adalah ruang kerja produktivitas multimedia, dokumen perkantoran, dan utilitas kreatif modern berbasis peramban yang dirancang agar ringan, cepat, serta hemat penggunaan memori (RAM) di perangkat seluler maupun komputer desktop.
              </p>

              <p>
                Kami menghadirkan <strong>{TOOLS_DATA.length} perkakas versi terbaru</strong> yang terbagi ke dalam enam kategori utama: Pengolahan Video Universal (MP4 H.264/AAC yang kompatibel penuh dengan WhatsApp, Android, dan iOS), Studio Audio &amp; Efek Vokal MP3, Pengolahan Gambar &amp; Image Timemark GPS Alamat Lengkap, Pemindai (Scan) &amp; Utilitas Dokumen PDF, Perkakas WPS Office &amp; Adobe Suite, serta Ruang Kerja AI Produktivitas.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 space-y-1.5">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                    <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Pemrosesan Sisi Klien (Local-First)</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Berkas video, rekaman suara, foto pribadi, hingga dokumen kontrak dan kwitansi Anda diproses langsung di memori peramban tanpa diunggah ke server penyimpanan eksternal.
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 space-y-1.5">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                    <CheckCircle2 className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                    <span>Dirancang untuk Kebutuhan Nyata</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Mendukung kebutuhan kreator konten, pekerja lapangan (foto laporan Timemark GPS), pelaku UMKM (nota &amp; kwitansi Rupiah), pelajar, dan staf administrasi di Indonesia.
                  </p>
                </div>
              </div>
            </article>
          )}

          {activePage === 'privacy' && (
            <article className="space-y-5">
              <header className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Perlindungan Data &amp; Cookie
                </p>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                  Kebijakan Privasi Aed Studio
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Berlaku efektif untuk domain resmi https://aedstudio.vercel.app
                </p>
              </header>

              <section className="space-y-2">
                <h4 className="font-bold text-slate-900 dark:text-white">
                  1. Pemrosesan Berkas Media &amp; Dokumen Secara Lokal
                </h4>
                <p>
                  Privasi pengguna adalah prioritas utama di Aed Studio. Seluruh berkas yang Anda pilih atau seret ke dalam aplikasi—baik berupa video (MP4/WebM/MOV), audio (MP3/WAV), foto (JPG/PNG/WebP), maupun dokumen (PDF/DOCX/XLSX)—diproses secara lokal di perangkat Anda menggunakan teknologi standar web modern (HTML5 Canvas, Web Audio API, WebCodecs, dan WebAssembly). Kami <strong>tidak menyimpan, menyalin, atau mengunggah</strong> berkas pribadi Anda ke server kami.
                </p>
              </section>

              <section className="space-y-2">
                <h4 className="font-bold text-slate-900 dark:text-white">
                  2. Izin Lokasi GPS &amp; Kamera (Opsional)
                </h4>
                <p>
                  Beberapa perkakas spesifik seperti <em>Image Timemark Kamera</em> atau <em>Scan Dokumen</em> dapat meminta izin akses lokasi (Geolocation) atau kamera peramban Anda. Izin ini bersifat sepenuhnya opsional:
                </p>
                <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm">
                  <li>
                    Koordinat GPS hanya digunakan saat Anda menekan tombol deteksi lokasi untuk menampilkan nama jalan, kecamatan, kabupaten/kota, dan kode pos secara akurat pada cap waktu foto laporan Anda.
                  </li>
                  <li>
                    Anda selalu dapat mengetik alamat secara manual tanpa memberikan izin lokasi GPS.
                  </li>
                </ul>
              </section>

              <section className="p-4 rounded-xl border border-amber-200/80 dark:border-amber-500/25 bg-amber-50/60 dark:bg-amber-950/20 space-y-2.5">
                <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                  <Cookie className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <h4>3. Penayangan Iklan Google AdSense &amp; Cookie Pihak Ketiga</h4>
                </div>
                <p>
                  Untuk menjaga agar seluruh {TOOLS_DATA.length} perkakas di Aed Studio tetap dapat diakses secara gratis oleh seluruh pengguna, situs ini menayangkan iklan yang disediakan oleh <strong>Google AdSense</strong>. Sehubungan dengan layanan periklanan tersebut, harap perhatikan ketentuan berikut:
                </p>
                <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm">
                  <li>
                    Vendor pihak ketiga, termasuk <strong>Google</strong>, menggunakan cookie (seperti cookie DoubleClick DART) untuk menayangkan iklan berdasarkan kunjungan pengguna sebelumnya ke situs web ini atau situs web lainnya di internet.
                  </li>
                  <li>
                    Penggunaan cookie iklan oleh Google memungkinkan Google dan mitranya menayangkan iklan yang lebih relevan kepada pengguna berdasarkan kunjungan mereka ke <span className="font-mono text-xs">aedstudio.vercel.app</span> dan/atau situs lainnya di internet.
                  </li>
                  <li>
                    Pengguna dapat memilih untuk menonaktifkan iklan yang dipersonalisasi kapan saja dengan mengunjungi halaman{' '}
                    <a
                      href="https://adssettings.google.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sky-600 dark:text-sky-400 underline font-medium"
                    >
                      Setelan Iklan Google (Google Ads Settings)
                    </a>{' '}
                    atau melalui halaman pengelolaan cookie industri di{' '}
                    <a
                      href="https://www.aboutads.info/choices/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sky-600 dark:text-sky-400 underline font-medium"
                    >
                      www.aboutads.info/choices
                    </a>
                    .
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h4 className="font-bold text-slate-900 dark:text-white">
                  4. Penyimpanan Preferensi Lokal (LocalStorage)
                </h4>
                <p>
                  Aed Studio menggunakan penyimpanan lokal peramban (<em>localStorage</em>) semata-mata untuk mengingat preferensi antarmuka Anda, seperti pilihan tema tampilan Terang atau Gelap, tanpa menyimpan identitas pribadi sensitif.
                </p>
              </section>
            </article>
          )}

          {activePage === 'terms' && (
            <article className="space-y-5">
              <header className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Ketentuan Penggunaan
                </p>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                  Syarat &amp; Ketentuan Layanan
                </h3>
              </header>

              <section className="space-y-2">
                <h4 className="font-bold text-slate-900 dark:text-white">
                  1. Penerimaan Ketentuan
                </h4>
                <p>
                  Dengan mengakses dan menggunakan perkakas di <strong>Aed Studio</strong> (<span className="font-mono text-xs">https://aedstudio.vercel.app</span>), Anda menyetujui untuk mematuhi Syarat dan Ketentuan Layanan ini serta seluruh peraturan hukum yang berlaku di Republik Indonesia.
                </p>
              </section>

              <section className="space-y-2">
                <h4 className="font-bold text-slate-900 dark:text-white">
                  2. Penggunaan yang Sah &amp; Tanggung Jawab Konten
                </h4>
                <p>
                  Seluruh perkakas konversi media, pemindai dokumen, pembuat nota/kwitansi, dan pengolahan foto disediakan untuk tujuan produktivitas yang sah. Pengguna bertanggung jawab penuh atas hak cipta, keaslian data, dan legalitas berkas yang diproses menggunakan layanan ini. Dilarang menggunakan perkakas di situs ini untuk memalsukan dokumen negara, melanggar hak kekayaan intelektual pihak lain, atau aktivitas melanggar hukum lainnya.
                </p>
              </section>

              <section className="space-y-2">
                <h4 className="font-bold text-slate-900 dark:text-white">
                  3. Identitas Produk &amp; Atribusi Watermark
                </h4>
                <p>
                  Sebagian produk visual dan dokumen yang dihasilkan melalui ruang kerja gratis Aed Studio menyertakan tanda pengenal standar <strong>AED STUDIO | AEDKACRUT</strong> sebagai penanda keaslian sistem pemrosesan studio kami.
                </p>
              </section>

              <section className="space-y-2">
                <h4 className="font-bold text-slate-900 dark:text-white">
                  4. Batasan Jaminan Teknis
                </h4>
                <p>
                  Layanan disediakan sebagaimana adanya (<em>&ldquo;as is&rdquo;</em>). Meskipun kami terus menguji kompatibilitas hasil ekspor MP4, MP3, gambar, dan PDF di berbagai perangkat modern, kecepatan pemrosesan tetap bergantung pada kapasitas prosesor dan memori peramban perangkat Anda masing-masing. Pastikan Anda selalu menyimpan salinan cadangan berkas asli sebelum melakukan pemotongan atau kompresi.
                </p>
              </section>
            </article>
          )}

          {activePage === 'contact' && (
            <article className="space-y-5">
              <header className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                  Bantuan &amp; Masukan
                </p>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                  Hubungi Tim Aed Studio
                </h3>
              </header>

              <p>
                Kami sangat menghargai laporan kendala teknis (<em>bug report</em>), saran penambahan perkakas baru, maupun pertanyaan kerja sama dan kebijakan privasi dari para pengguna Aed Studio.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                    <Mail className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                    <span>Surat Elektronik Resmi</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Untuk kendala teknis alat, pertanyaan privasi/AdSense, atau masukan fitur:
                  </p>
                  <p>
                    <a
                      href="mailto:aedstudiocreative@gmail.com"
                      className="font-mono text-xs sm:text-sm font-semibold text-sky-700 dark:text-sky-300 hover:underline select-all"
                    >
                      aedstudiocreative@gmail.com
                    </a>
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                    <Globe className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span>Alamat Portal Resmi</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Akses selalu versi terbaru seluruh perkakas melalui alamat web resmi kami:
                  </p>
                  <p className="font-mono text-xs sm:text-sm font-semibold text-indigo-700 dark:text-indigo-300 select-all">
                    https://aedstudio.vercel.app
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                <p className="font-semibold text-slate-900 dark:text-white">
                  Tips Melaporkan Kendala Alat:
                </p>
                <p>
                  Sebutkan nama perkakas yang sedang digunakan (misalnya <em>WebM ke MP4</em> atau <em>Image Timemark</em>), jenis perangkat dan peramban (misalnya Chrome di Android atau Safari di iOS), serta format ukuran berkas agar tim teknis kami dapat mereproduksi dan memperbaikinya dengan cepat.
                </p>
              </div>
            </article>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/40 flex items-center justify-between gap-3 text-xs">
          <span className="text-slate-500 dark:text-slate-400 font-medium">
            @ {new Date().getFullYear()} | Aed Studio Creative
          </span>
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white font-semibold transition-colors cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
