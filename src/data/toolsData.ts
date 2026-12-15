import { ToolItem } from '../types';
import { EXTENDED_TOOLS_DATA } from './extendedToolsData';

const CORE_TOOLS_DATA: ToolItem[] = [
  // --- VIDEO TOOLS (Alat Video) ---
  {
    id: 'video-visualizer',
    title: 'Studio Visualizer Video (240+ Visual)',
    description: 'Tambahkan ratusan efek spektrum visualizer audio-reaktif untuk latar video diam (foto) maupun video gerak (MP4 loop).',
    category: 'video',
    icon: 'Activity',
    popular: true,
    badge: '240+ Visual',
    acceptedMimeTypes: 'video/*,audio/*,image/*',
    acceptedExtensions: ['.mp4', '.mp3', '.wav', '.jpg', '.png', '.webm']
  },
  {
    id: 'webm-to-mp4',
    title: 'Konversi WebM ke MP4 & Multi-Format',
    description: 'Ubah berkas WebM, MOV, MKV, atau AVI menjadi MP4 H.264 universal, MP3, WAV, maupun animasi GIF.',
    category: 'video',
    icon: 'RefreshCw',
    popular: true,
    badge: 'Multi-Format',
    acceptedMimeTypes: 'video/*',
    acceptedExtensions: ['.webm', '.mp4', '.mov', '.mkv', '.avi', '.m4v']
  },
  {
    id: 'mp4-to-webm',
    title: 'Konversi MP4 ke WebM (VP9)',
    description: 'Konversi video MP4 atau MOV ke format WebM VP9 ramping siap tayang untuk website modern.',
    category: 'video',
    icon: 'Film',
    popular: true,
    acceptedMimeTypes: 'video/*',
    acceptedExtensions: ['.mp4', '.mov', '.mkv', '.webm']
  },
  {
    id: 'mp3-to-mp4',
    title: 'MP3 ke MP4 (Audio to Video)',
    description: 'Gabungkan audio MP3 dengan foto cover menjadi video klip MP4 bervisualisasi siap tayang.',
    category: 'video',
    icon: 'Film',
    popular: true,
    badge: 'Fitur Baru',
    acceptedMimeTypes: 'audio/*,image/*',
    acceptedExtensions: ['.mp3', '.jpg', '.png', '.wav', '.webp']
  },
  {
    id: 'video-compress',
    title: 'Compress Video',
    description: 'Kompres ukuran file video MP4/WebM secara efisien tanpa kehilangan kualitas visual.',
    category: 'video',
    icon: 'Minimize2',
    popular: true,
    acceptedMimeTypes: 'video/*',
    acceptedExtensions: ['.mp4', '.webm', '.mov', '.mkv']
  },
  {
    id: 'video-to-mp3',
    title: 'Video ke MP3',
    description: 'Ekstrak trek audio jernih beresolusi tinggi langsung dari file video Anda.',
    category: 'video',
    icon: 'Music',
    popular: true,
    acceptedMimeTypes: 'video/*',
    acceptedExtensions: ['.mp4', '.webm', '.mov', '.avi']
  },
  {
    id: 'video-trim',
    title: 'Trim Video',
    description: 'Potong bagian video dengan penanda waktu mulai dan selesai yang presisi.',
    category: 'video',
    icon: 'Scissors',
    popular: true,
    acceptedMimeTypes: 'video/*',
    acceptedExtensions: ['.mp4', '.webm', '.mov']
  },
  {
    id: 'video-volume',
    title: 'Ubah Volume Video',
    description: 'Tingkatkan suara video hingga 200% atau kecilkan volume sesuai kebutuhan.',
    category: 'video',
    icon: 'Volume2',
    acceptedMimeTypes: 'video/*',
    acceptedExtensions: ['.mp4', '.webm', '.mov']
  },
  {
    id: 'video-mute',
    title: 'Mute Video',
    description: 'Hilangkan atau bisukan trek audio secara permanen dari video.',
    category: 'video',
    icon: 'VolumeX',
    acceptedMimeTypes: 'video/*',
    acceptedExtensions: ['.mp4', '.webm', '.mov']
  },
  {
    id: 'video-to-gif',
    title: 'Video ke GIF',
    description: 'Ubah cuplikan klip video menjadi animasi GIF ringan yang siap dibagikan.',
    category: 'video',
    icon: 'Film',
    acceptedMimeTypes: 'video/*',
    acceptedExtensions: ['.mp4', '.webm', '.mov']
  },
  {
    id: 'video-resize',
    title: 'Resize Video',
    description: 'Ubah resolusi video ke 1080p, 720p, 480p, atau rasio aspek kustom (16:9, 9:16).',
    category: 'video',
    icon: 'Maximize2',
    acceptedMimeTypes: 'video/*',
    acceptedExtensions: ['.mp4', '.webm', '.mov']
  },
  {
    id: 'video-adjust',
    title: 'Atur Warna Video',
    description: 'Sesuaikan kecerahan, kontras, dan saturasi warna video secara visual.',
    category: 'video',
    icon: 'SunMedium',
    acceptedMimeTypes: 'video/*',
    acceptedExtensions: ['.mp4', '.webm', '.mov']
  },
  {
    id: 'video-speed',
    title: 'Kecepatan Video',
    description: 'Percepat atau perlambat tempo putar video dari 0.5x hingga 2x.',
    category: 'video',
    icon: 'FastForward',
    acceptedMimeTypes: 'video/*',
    acceptedExtensions: ['.mp4', '.webm', '.mov']
  },
  {
    id: 'video-rotate',
    title: 'Putar & Balik Video',
    description: 'Putar video 90°, 180°, 270° searah jarum jam atau balik horizontal/vertikal (mirror).',
    category: 'video',
    icon: 'RotateCw',
    badge: 'Populer',
    acceptedMimeTypes: 'video/*',
    acceptedExtensions: ['.mp4', '.webm', '.mov']
  },
  {
    id: 'video-snapshot',
    title: 'Tangkap Frame HD (Snapshot)',
    description: 'Ambil tangkapan layar/frame resolusi tinggi dari video pada detik tertentu ke format PNG/JPG.',
    category: 'video',
    icon: 'Camera',
    popular: true,
    acceptedMimeTypes: 'video/*',
    acceptedExtensions: ['.mp4', '.webm', '.mov']
  },
  {
    id: 'video-watermark',
    title: 'Watermark Video',
    description: 'Bubuhi teks cap air tanda kepemilikan atau hak cipta transparan pada sudut video.',
    category: 'video',
    icon: 'Type',
    acceptedMimeTypes: 'video/*',
    acceptedExtensions: ['.mp4', '.webm', '.mov']
  },
  {
    id: 'video-aspect-frame',
    title: 'Auto-Fit Rasio Video (9:16, 1:1, 16:9)',
    description: 'Ubah rasio video ke 9:16 TikTok/Reels, 1:1 Feed IG, atau 16:9 YouTube dengan latar blur sinematik hemat RAM.',
    category: 'video',
    icon: 'Maximize2',
    popular: true,
    badge: 'Reels / TikTok',
    acceptedMimeTypes: 'video/*',
    acceptedExtensions: ['.mp4', '.webm', '.mov']
  },
  {
    id: 'video-cinema-lut',
    title: 'Filter Sinematik & Retro VHS Video',
    description: 'Terapkan color grading layar lebar Letterbox 2.35:1, Warm Analog Film, atau efek Camcorder VHS 90s.',
    category: 'video',
    icon: 'Film',
    badge: 'Cinema LUT',
    acceptedMimeTypes: 'video/*',
    acceptedExtensions: ['.mp4', '.webm', '.mov']
  },

  // --- AUDIO TOOLS (Alat Audio) ---
  {
    id: 'audio-vocal-fx-studio',
    title: 'Studio Karaoke, Slowed+Reverb & 8D Audio MP3',
    description: 'Ubah lagu MP3/WAV menjadi musik Karaoke Minus-One, Slowed + Hall Reverb, 8D Surround 360°, atau Nightcore.',
    category: 'audio',
    icon: 'Sliders',
    popular: true,
    badge: 'Karaoke & 8D',
    acceptedMimeTypes: 'audio/*,video/*',
    acceptedExtensions: ['.mp3', '.wav', '.m4a', '.ogg', '.flac', '.mp4']
  },
  {
    id: 'audio-visualizer',
    title: 'Audio Spectrum Visualizer (240+ Efek)',
    description: 'Ubah musik atau rekaman suara menjadi video spektrum ratusan visual di atas latar diam atau video bergerak.',
    category: 'audio',
    icon: 'Activity',
    popular: true,
    badge: '240+ Visual',
    acceptedMimeTypes: 'audio/*,video/*,image/*',
    acceptedExtensions: ['.mp3', '.wav', '.ogg', '.m4a', '.mp4']
  },
  {
    id: 'audio-compress',
    title: 'Compress Audio',
    description: 'Kurangi ukuran file audio MP3/WAV dengan memilih bitrate optimal.',
    category: 'audio',
    icon: 'FileAudio',
    popular: true,
    acceptedMimeTypes: 'audio/*',
    acceptedExtensions: ['.mp3', '.wav', '.ogg', '.m4a']
  },
  {
    id: 'audio-trim',
    title: 'Trim Audio / Cutter',
    description: 'Potong lagu atau rekaman suara dengan visual waveform yang interaktif.',
    category: 'audio',
    icon: 'Scissors',
    popular: true,
    acceptedMimeTypes: 'audio/*',
    acceptedExtensions: ['.mp3', '.wav', '.ogg', '.m4a']
  },
  {
    id: 'audio-volume',
    title: 'Tingkatkan Volume Audio',
    description: 'Boost kenyaringan suara musik atau rekaman hingga 300% tanpa distorsi berlebih.',
    category: 'audio',
    icon: 'Volume1',
    acceptedMimeTypes: 'audio/*',
    acceptedExtensions: ['.mp3', '.wav', '.ogg']
  },
  {
    id: 'audio-merge',
    title: 'Gabung Audio (Joiner)',
    description: 'Gabungkan beberapa file rekaman atau lagu menjadi satu kesatuan trek berurutan.',
    category: 'audio',
    icon: 'Layers',
    acceptedMimeTypes: 'audio/*',
    acceptedExtensions: ['.mp3', '.wav', '.ogg']
  },
  {
    id: 'audio-convert',
    title: 'Konversi Format Audio',
    description: 'Ubah format suara antara WAV, MP3, OGG, WebM Audio secara instan.',
    category: 'audio',
    icon: 'RefreshCw',
    acceptedMimeTypes: 'audio/*',
    acceptedExtensions: ['.mp3', '.wav', '.ogg', '.m4a', '.flac']
  },
  {
    id: 'audio-reverse',
    title: 'Reverse Audio',
    description: 'Putar balik suara audio dari belakang ke depan untuk efek suara unik.',
    category: 'audio',
    icon: 'Rewind',
    acceptedMimeTypes: 'audio/*',
    acceptedExtensions: ['.mp3', '.wav', '.ogg']
  },
  {
    id: 'audio-speed-pitch',
    title: 'Kecepatan Tempo Audio',
    description: 'Percepat atau perlambat tempo putar lagu dari 0.5x hingga 2.0x tanpa kehilangan kejernihan.',
    category: 'audio',
    icon: 'FastForward',
    popular: true,
    acceptedMimeTypes: 'audio/*',
    acceptedExtensions: ['.mp3', '.wav', '.ogg', '.m4a']
  },
  {
    id: 'audio-bass-boost',
    title: 'Bass Booster & 3-Band EQ',
    description: 'Tingkatkan dentuman bass rendah, mid vokal, atau treble renyah dengan equalizer terpadu.',
    category: 'audio',
    icon: 'Sliders',
    badge: 'Pro Audio',
    acceptedMimeTypes: 'audio/*',
    acceptedExtensions: ['.mp3', '.wav', '.ogg']
  },
  {
    id: 'audio-fade',
    title: 'Fade In & Fade Out Audio',
    description: 'Terapkan efek transisi memudar halus di awal (fade in) dan di akhir (fade out) lagu.',
    category: 'audio',
    icon: 'Activity',
    acceptedMimeTypes: 'audio/*',
    acceptedExtensions: ['.mp3', '.wav', '.ogg']
  },
  {
    id: 'audio-channel',
    title: 'Stereo ke Mono & Panning',
    description: 'Konversi trek stereo ke mono seimbang, atau atur keseimbangan fokus channel speaker.',
    category: 'audio',
    icon: 'Layers',
    acceptedMimeTypes: 'audio/*',
    acceptedExtensions: ['.mp3', '.wav', '.ogg']
  },
  {
    id: 'audio-lofi-radio',
    title: 'Efek Lo-Fi Vinyl, Radio & Walkie-Talkie',
    description: 'Sulap lagu atau vokal menjadi bernuansa Lo-Fi Chill piringan hitam, kaset analog hangat, atau radio HT.',
    category: 'audio',
    icon: 'Music',
    popular: true,
    badge: 'Lo-Fi & Retro',
    acceptedMimeTypes: 'audio/*',
    acceptedExtensions: ['.mp3', '.wav', '.ogg', '.m4a']
  },
  {
    id: 'audio-normalizer',
    title: 'Normalisasi Volume & Pangkas Hening',
    description: 'Seimbangkan puncak kenyaringan (dBFS) standar podcast/siaran sekaligus memotong ruang hening awal & akhir.',
    category: 'audio',
    icon: 'Volume2',
    badge: 'Mastering',
    acceptedMimeTypes: 'audio/*',
    acceptedExtensions: ['.mp3', '.wav', '.ogg', '.m4a']
  },

  // --- IMAGE TOOLS (Alat Gambar) ---
  {
    id: 'image-timemark',
    title: 'Image Timemark (Timestamp & Lokasi Kamera)',
    description: 'Bubuhi stempel waktu presisi, tanggal, koordinat GPS/lokasi, dan catatan petugas seperti aplikasi kamera absensi & proyek.',
    category: 'image',
    icon: 'Clock',
    popular: true,
    badge: 'Timemark Pro',
    acceptedMimeTypes: 'image/*',
    acceptedExtensions: ['.jpg', '.jpeg', '.png', '.webp']
  },
  {
    id: 'image-compress',
    title: 'Compress Gambar',
    description: 'Kecilkan bobot file JPG, PNG, atau WebP hingga 80% dengan kendali kualitas real-time.',
    category: 'image',
    icon: 'FileArchive',
    popular: true,
    acceptedMimeTypes: 'image/*',
    acceptedExtensions: ['.jpg', '.jpeg', '.png', '.webp']
  },
  {
    id: 'image-convert',
    title: 'Konversi Format Gambar',
    description: 'Ubah format foto seketika: JPG ke PNG, PNG ke JPG, WebP, BMP, atau SVG ke PNG.',
    category: 'image',
    icon: 'Image',
    popular: true,
    acceptedMimeTypes: 'image/*',
    acceptedExtensions: ['.jpg', '.jpeg', '.png', '.webp', '.bmp', '.svg']
  },
  {
    id: 'image-resize',
    title: 'Resize Gambar',
    description: 'Ubah dimensi foto berdasarkan lebar, tinggi pixel, atau persentase skala.',
    category: 'image',
    icon: 'Maximize',
    acceptedMimeTypes: 'image/*',
    acceptedExtensions: ['.jpg', '.jpeg', '.png', '.webp']
  },
  {
    id: 'image-crop',
    title: 'Crop & Potong Foto',
    description: 'Potong foto dengan rasio aspek populer (1:1 Square, 16:9, 4:3, atau bebas).',
    category: 'image',
    icon: 'Crop',
    acceptedMimeTypes: 'image/*',
    acceptedExtensions: ['.jpg', '.jpeg', '.png', '.webp']
  },
  {
    id: 'image-filter',
    title: 'Filter & Efek Gambar',
    description: 'Atur kecerahan, kontras, saturasi, sepia, blur, dan efek visual artistik.',
    category: 'image',
    icon: 'Sliders',
    acceptedMimeTypes: 'image/*',
    acceptedExtensions: ['.jpg', '.jpeg', '.png', '.webp']
  },
  {
    id: 'image-grayscale',
    title: 'Foto Hitam Putih',
    description: 'Ubah foto berwarna menjadi hitam-putih monokrom artistik dengan satu klik.',
    category: 'image',
    icon: 'CircleDashed',
    acceptedMimeTypes: 'image/*',
    acceptedExtensions: ['.jpg', '.jpeg', '.png', '.webp']
  },
  {
    id: 'image-rotate',
    title: 'Putar & Flip Gambar',
    description: 'Putar foto 90°, 180°, 270° searah jarum jam atau balik horizontal/vertikal.',
    category: 'image',
    icon: 'RotateCw',
    acceptedMimeTypes: 'image/*',
    acceptedExtensions: ['.jpg', '.jpeg', '.png', '.webp']
  },
  {
    id: 'image-watermark',
    title: 'Watermark Gambar',
    description: 'Sematkan teks cap air, hak cipta, atau tanda kepemilikan dengan transparansi.',
    category: 'image',
    icon: 'Type',
    acceptedMimeTypes: 'image/*',
    acceptedExtensions: ['.jpg', '.jpeg', '.png', '.webp']
  },
  {
    id: 'image-blur-vignette',
    title: 'Blur Fokus & Vignette',
    description: 'Tambahkan efek blur lensa artistik dan bingkai gelap sinematik vignette.',
    category: 'image',
    icon: 'Eye',
    popular: true,
    acceptedMimeTypes: 'image/*',
    acceptedExtensions: ['.jpg', '.jpeg', '.png', '.webp']
  },
  {
    id: 'image-border-frame',
    title: 'Border & Frame Foto',
    description: 'Tambahkan bingkai polaroid klasik, garis tepi tebal, rounded corner, atau glow neon.',
    category: 'image',
    icon: 'Frame',
    acceptedMimeTypes: 'image/*',
    acceptedExtensions: ['.jpg', '.jpeg', '.png', '.webp']
  },
  {
    id: 'image-duotone',
    title: 'Efek Gradasi Duo-Tone',
    description: 'Gaya pewarnaan artistik dua warna gradasi (Cyberpunk, Sunset, Spotify Vibe).',
    category: 'image',
    icon: 'Palette',
    badge: 'Artistik',
    acceptedMimeTypes: 'image/*',
    acceptedExtensions: ['.jpg', '.jpeg', '.png', '.webp']
  },
  {
    id: 'image-metadata-cleaner',
    title: 'Pembersih Privasi & EXIF',
    description: 'Hapus data lokasi GPS, riwayat kamera, dan timestamp foto untuk privasi total.',
    category: 'image',
    icon: 'ShieldCheck',
    badge: 'Privasi',
    acceptedMimeTypes: 'image/*',
    acceptedExtensions: ['.jpg', '.jpeg', '.png', '.webp']
  },
  {
    id: 'image-pas-foto',
    title: 'Studio Pas Foto Resmi (2x3, 3x4, 4x6)',
    description: 'Buat pas foto standar cetak 300 DPI lengkap dengan pengganti latar Merah Resmi, Biru Resmi, atau Putih.',
    category: 'image',
    icon: 'Camera',
    popular: true,
    badge: 'Pas Foto ID',
    acceptedMimeTypes: 'image/*',
    acceptedExtensions: ['.jpg', '.jpeg', '.png', '.webp']
  },
  {
    id: 'image-pixelate-censor',
    title: 'Sensor Privasi Foto (Pixelate & Blur)',
    description: 'Tutup bagian sensitif seperti NIK KTP, plat kendaraan, nomor kartu, atau wajah dengan mozaik piksel & blur.',
    category: 'image',
    icon: 'Eye',
    badge: 'Sensor KTP',
    acceptedMimeTypes: 'image/*',
    acceptedExtensions: ['.jpg', '.jpeg', '.png', '.webp']
  },

  // --- PDF & DOKUMEN TOOLS (Alat PDF) ---
  {
    id: 'pdf-scanner',
    title: 'Scan Dokumen ke PDF (CamScanner)',
    description: 'Ubah foto kertas, KTP, kuitansi, atau surat menjadi dokumen PDF bersih berstandar cetak (B&W Tajam, Magic Color, A4/F4).',
    category: 'pdf',
    icon: 'ScanLine',
    popular: true,
    badge: 'Scan Jernih',
    acceptedMimeTypes: 'image/*',
    acceptedExtensions: ['.jpg', '.jpeg', '.png', '.webp']
  },
  {
    id: 'pdf-merge',
    title: 'Gabung PDF (Merge)',
    description: 'Satukan beberapa dokumen PDF menjadi satu berkas rapi tanpa batas halaman.',
    category: 'pdf',
    icon: 'Combine',
    popular: true,
    acceptedMimeTypes: 'application/pdf',
    acceptedExtensions: ['.pdf']
  },
  {
    id: 'pdf-split',
    title: 'Pisah / Ekstrak PDF',
    description: 'Ekstrak halaman tertentu atau pecah file PDF menjadi dokumen terpisah.',
    category: 'pdf',
    icon: 'Split',
    popular: true,
    acceptedMimeTypes: 'application/pdf',
    acceptedExtensions: ['.pdf']
  },
  {
    id: 'pdf-image-to-pdf',
    title: 'Gambar ke PDF',
    description: 'Konversi satu atau banyak foto (JPG/PNG) menjadi dokumen PDF siap cetak.',
    category: 'pdf',
    icon: 'FileText',
    popular: true,
    acceptedMimeTypes: 'image/*',
    acceptedExtensions: ['.jpg', '.jpeg', '.png', '.webp']
  },
  {
    id: 'pdf-watermark',
    title: 'Watermark PDF',
    description: 'Tambahkan cap air teks resmi atau label kerahasiaan pada setiap halaman PDF.',
    category: 'pdf',
    icon: 'Stamp',
    acceptedMimeTypes: 'application/pdf',
    acceptedExtensions: ['.pdf']
  },
  {
    id: 'pdf-rotate',
    title: 'Putar Halaman PDF',
    description: 'Perbaiki orientasi halaman PDF yang miring dengan rotasi 90°, 180°, atau 270°.',
    category: 'pdf',
    icon: 'RotateCw',
    acceptedMimeTypes: 'application/pdf',
    acceptedExtensions: ['.pdf']
  },
  {
    id: 'pdf-page-number',
    title: 'Penomoran Halaman Otomatis',
    description: 'Sematkan nomor halaman otomatis pada bagian bawah tengah atau kanan dokumen.',
    category: 'pdf',
    icon: 'Hash',
    badge: 'Fitur Baru',
    acceptedMimeTypes: 'application/pdf',
    acceptedExtensions: ['.pdf']
  },
  {
    id: 'pdf-delete-pages',
    title: 'Hapus Halaman PDF',
    description: 'Pilih dan buang halaman yang tidak diinginkan dari berkas dokumen PDF secara instan.',
    category: 'pdf',
    icon: 'Trash2',
    acceptedMimeTypes: 'application/pdf',
    acceptedExtensions: ['.pdf']
  },
  {
    id: 'pdf-extract-text',
    title: 'Ekstrak Teks & Info PDF',
    description: 'Ekstraksi informasi struktur halaman dan metadata dokumen PDF ke berkas catatan .txt.',
    category: 'pdf',
    icon: 'FileText',
    acceptedMimeTypes: 'application/pdf',
    acceptedExtensions: ['.pdf']
  },
  {
    id: 'pdf-reorder-duplicate',
    title: 'Susun Ulang & Duplikat Halaman PDF',
    description: 'Atur ulang urutan halaman, gandakan halaman tertentu, atau balikkan urutan dokumen PDF dari akhir ke awal.',
    category: 'pdf',
    icon: 'Layers',
    popular: true,
    badge: 'Atur Halaman',
    acceptedMimeTypes: 'application/pdf',
    acceptedExtensions: ['.pdf']
  },
  {
    id: 'pdf-metadata-editor',
    title: 'Edit Metadata, Judul & Info PDF',
    description: 'Perbarui properti Title, Author/Instansi, Subjek, dan Kata Kunci pencarian pada berkas dokumen PDF.',
    category: 'pdf',
    icon: 'FileText',
    acceptedMimeTypes: 'application/pdf',
    acceptedExtensions: ['.pdf']
  },

  // --- WPS OFFICE & ADOBE SUITE (Alat WPS & Adobe) ---
  {
    id: 'wps-word-to-pdf',
    title: 'WPS Word / Dokumen ke PDF Resmi',
    description: 'Konversi berkas Word (.docx, .doc) atau naskah teks menjadi dokumen PDF A4/F4 rapi siap cetak dengan penataan paragraf otomatis.',
    category: 'office',
    icon: 'FileText',
    popular: true,
    badge: 'WPS Writer',
    acceptedMimeTypes: '.docx,.doc,.txt,.md,.html,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword',
    acceptedExtensions: ['.docx', '.doc', '.txt', '.md']
  },
  {
    id: 'wps-pdf-to-word',
    title: 'PDF ke WPS Word (.doc)',
    description: 'Ekstrak isi teks dari dokumen PDF menjadi berkas Word (.doc) yang langsung dapat disunting di WPS Office maupun Microsoft Word.',
    category: 'office',
    icon: 'FileSpreadsheet',
    popular: true,
    badge: 'WPS Office',
    acceptedMimeTypes: 'application/pdf',
    acceptedExtensions: ['.pdf']
  },
  {
    id: 'wps-excel-converter',
    title: 'WPS Spreadsheet: CSV/Tabel ke Excel & PDF',
    description: 'Ubah data CSV, TSV, atau JSON menjadi lembar kerja Excel (.xls) bergaya header rapi atau tabel PDF A4 Landscape.',
    category: 'office',
    icon: 'Table',
    popular: true,
    badge: 'WPS Sheet',
    acceptedMimeTypes: '.csv,.tsv,.json,.txt,text/csv,application/json,text/plain',
    acceptedExtensions: ['.csv', '.tsv', '.json', '.txt']
  },
  {
    id: 'wps-doc-template',
    title: 'WPS Pembuat Surat Resmi, Invoice & CV',
    description: 'Susun cepat Surat Undangan Resmi, Invoice Tagihan, Berita Acara, atau CV ATS lalu unduh langsung ke format .DOC atau .PDF.',
    category: 'office',
    icon: 'Briefcase',
    popular: true,
    badge: 'Template Siap',
    acceptedMimeTypes: '.txt,.docx,.doc,text/plain',
    acceptedExtensions: ['.doc', '.pdf', '.txt']
  },
  {
    id: 'adobe-sign-pdf',
    title: 'Adobe Acrobat: Tanda Tangan PDF (e-Sign)',
    description: 'Goreskan tanda tangan digital langsung di layar sentuh/mouse dan sematkan beserta nama & tanggal pada dokumen PDF.',
    category: 'office',
    icon: 'PenTool',
    popular: true,
    badge: 'Acrobat Sign',
    acceptedMimeTypes: 'application/pdf',
    acceptedExtensions: ['.pdf']
  },
  {
    id: 'adobe-protect-flatten',
    title: 'Adobe Acrobat: Flatten & Segel Verifikasi PDF',
    description: 'Kunci isian formulir PDF (flatten read-only) dan bubuhi pita segel verifikasi dokumen resmi di setiap halaman.',
    category: 'office',
    icon: 'ShieldCheck',
    badge: 'Acrobat Pro',
    acceptedMimeTypes: 'application/pdf',
    acceptedExtensions: ['.pdf']
  },
  {
    id: 'adobe-psd-lightroom',
    title: 'Adobe Lightroom: Tone, Dehaze & Preset Foto',
    description: 'Koreksi pencahayaan Exposure, pemulihan bayangan Shadows, penjernih kabut Dehaze, Vibrance, dan preset warna komersial.',
    category: 'office',
    icon: 'Sliders',
    popular: true,
    badge: 'Lightroom',
    acceptedMimeTypes: 'image/*',
    acceptedExtensions: ['.jpg', '.jpeg', '.png', '.webp']
  },
  {
    id: 'adobe-color-swatch',
    title: 'Adobe Color: Ekstraktor Palet HEX / CMYK',
    description: 'Ekstrak 6 warna dominan dari foto/desain lengkap dengan kode HEX, RGB, dan CMYK siap cetak beserta lembar presentasi PNG.',
    category: 'office',
    icon: 'Palette',
    badge: 'Adobe Color',
    acceptedMimeTypes: 'image/*',
    acceptedExtensions: ['.jpg', '.jpeg', '.png', '.webp']
  },
  {
    id: 'wps-kwitansi-nota',
    title: 'WPS Pembuat Kwitansi & Nota Pembayaran',
    description: 'Buat slip Kwitansi Pembayaran resmi siap cetak (.PDF & .DOC) lengkap dengan konversi kalimat Terbilang Rupiah otomatis.',
    category: 'office',
    icon: 'Briefcase',
    popular: true,
    badge: 'Kwitansi Rp',
    acceptedMimeTypes: '.txt,.doc,.pdf,text/plain',
    acceptedExtensions: ['.pdf', '.doc']
  },
  {
    id: 'adobe-posterize-halftone',
    title: 'Adobe Illustrator: Posterize & Pop-Art',
    description: 'Ubah foto menjadi seni ilustrasi Posterize Vector datar, titik Komik Halftone Pop-Art, atau sketsa Blueprint CAD.',
    category: 'office',
    icon: 'PenTool',
    badge: 'Illustrator',
    acceptedMimeTypes: 'image/*',
    acceptedExtensions: ['.jpg', '.jpeg', '.png', '.webp']
  },

  // --- AI MODERN SUITE ("Di poles dengan efek AI kekinian") ---
  {
    id: 'ai-vocal-karaoke',
    title: 'Pemisah Vokal Karaoke & Fokus Vokal MP3',
    description: 'Reduksi vokal tengah lagu menjadi musik Karaoke Minus-One atau perjelas vokal utama dengan pemisahan fase stereo.',
    category: 'ai',
    icon: 'Mic',
    isAi: true,
    popular: true,
    badge: 'Karaoke MP3',
    acceptedMimeTypes: 'audio/*,video/*',
    acceptedExtensions: ['.mp3', '.wav', '.m4a', '.ogg', '.mp4']
  },
  {
    id: 'ai-enhancer',
    title: 'AI Image Super-Clarity',
    description: 'Tingkatkan ketajaman, detail mikro, dan resolusi foto dengan algoritma restorasi AI.',
    category: 'ai',
    icon: 'Sparkles',
    isAi: true,
    popular: true,
    badge: 'AI Powered',
    acceptedMimeTypes: 'image/*',
    acceptedExtensions: ['.jpg', '.jpeg', '.png', '.webp']
  },
  {
    id: 'ai-bg-remover',
    title: 'AI Magic BG Remover',
    description: 'Hapus latar belakang foto otomatis dengan deteksi subjek dan tepi presisi.',
    category: 'ai',
    icon: 'Wand2',
    isAi: true,
    popular: true,
    badge: 'AI Neural',
    acceptedMimeTypes: 'image/*',
    acceptedExtensions: ['.jpg', '.jpeg', '.png', '.webp']
  },
  {
    id: 'ai-color-grade',
    title: 'AI Cinematic Color Grade',
    description: 'Terapkan palet warna sinematik kekinian (Cyberpunk, Teal-Orange, Golden Hour, Moody).',
    category: 'ai',
    icon: 'Palette',
    isAi: true,
    badge: 'AI Style',
    acceptedMimeTypes: 'image/*',
    acceptedExtensions: ['.jpg', '.jpeg', '.png', '.webp']
  },
  {
    id: 'ai-transcriber',
    title: 'AI Voice-to-Text & Subtitle',
    description: 'Transkripsikan rekaman audio/suara menjadi teks subtitle .SRT atau dokumen transkrip.',
    category: 'ai',
    icon: 'Mic',
    isAi: true,
    badge: 'AI Speech',
    acceptedMimeTypes: 'audio/*,video/*',
    acceptedExtensions: ['.mp3', '.wav', '.ogg', '.m4a', '.mp4', '.webm']
  },
  {
    id: 'ai-media-inspector',
    title: 'AI Smart Media Inspector',
    description: 'Diagnosis struktur file media Anda secara mendalam dan dapatkan rekomendasi optimasi cerdas.',
    category: 'ai',
    icon: 'ScanLine',
    isAi: true,
    badge: 'AI Diagnostic',
    acceptedMimeTypes: '*/*',
    acceptedExtensions: ['.mp4', '.mp3', '.png', '.jpg', '.pdf', '.webp']
  },
  {
    id: 'ai-prompt-generator',
    title: 'AI Video & Image Prompt Creator',
    description: 'Hasilkan prompt visual berdefinisi tinggi untuk Sora, Midjourney v6, Kling, dan Flux.',
    category: 'ai',
    icon: 'Sparkles',
    isAi: true,
    popular: true,
    badge: 'Sora/MJ Prompt',
    acceptedMimeTypes: '*/*',
    acceptedExtensions: ['.txt', '.png', '.jpg']
  },
  {
    id: 'ai-script-writer',
    title: 'AI Viral Script & Hook Writer',
    description: 'Generator naskah video pendek 30-60 detik dengan hook memikat untuk TikTok, Reels, dan Shorts.',
    category: 'ai',
    icon: 'Wand2',
    isAi: true,
    popular: true,
    badge: 'TikTok/Reels',
    acceptedMimeTypes: '*/*',
    acceptedExtensions: ['.txt', '.mp4']
  },
  {
    id: 'ai-voiceover-studio',
    title: 'AI Voiceover Narator Studio',
    description: 'Sintesis teks menjadi narasi vokal audio jernih dengan kontrol nada pitch dan tempo suara.',
    category: 'ai',
    icon: 'Mic',
    isAi: true,
    badge: 'Text-to-Speech',
    acceptedMimeTypes: '*/*',
    acceptedExtensions: ['.txt', '.mp3', '.wav']
  },
  {
    id: 'ai-music-mood',
    title: 'AI Audio Vibe & Mood Detector',
    description: 'Analisis karakteristik ritme, BPM, energi suara, dan mood emosi dari file audio musik Anda.',
    category: 'ai',
    icon: 'Activity',
    isAi: true,
    badge: 'Audio AI',
    acceptedMimeTypes: 'audio/*',
    acceptedExtensions: ['.mp3', '.wav', '.ogg', '.m4a']
  },
  {
    id: 'ai-smart-thumbnail',
    title: 'AI Thumbnail & Cover Maker (YT/TikTok)',
    description: 'Rancang cover thumbnail 16:9 YouTube, 9:16 TikTok/Reels, atau 1:1 Feed dengan tipografi outline tebal & badge aksen.',
    category: 'ai',
    icon: 'Image',
    isAi: true,
    popular: true,
    badge: 'Thumbnail Pro',
    acceptedMimeTypes: 'image/*',
    acceptedExtensions: ['.jpg', '.jpeg', '.png', '.webp']
  },
  {
    id: 'ai-caption-hashtag',
    title: 'AI Caption, Hook & Riset Hashtag Sosmed',
    description: 'Susun kalimat hook pembuka, caption storytelling, rekomendasi jam upload, dan riset hashtag TikTok/IG/YT/LinkedIn.',
    category: 'ai',
    icon: 'Sparkles',
    isAi: true,
    popular: true,
    badge: 'Riset Sosmed',
    acceptedMimeTypes: '*/*',
    acceptedExtensions: ['.txt']
  },
  {
    id: 'ai-doc-summarizer',
    title: 'AI Document Summarizer (PDF & Word)',
    description: 'Ringkas dokumen PDF, Word (.docx), atau naskah panjang menjadi poin inti eksekutif, kata kunci, dan laporan siap unduh.',
    category: 'ai',
    icon: 'FileText',
    isAi: true,
    popular: true,
    badge: 'Ringkasan Cepat',
    acceptedMimeTypes: 'application/pdf,text/plain,.pdf,.txt,.docx,.md',
    acceptedExtensions: ['.pdf', '.docx', '.txt', '.md']
  },
  {
    id: 'ai-qr-generator',
    title: 'AI Smart QR & Link Art Studio',
    description: 'Buat poster QR Code HD beresolusi tinggi untuk tautan Website, WhatsApp, atau Wi-Fi lengkap dengan bingkai brand & logo.',
    category: 'ai',
    icon: 'Maximize',
    isAi: true,
    popular: true,
    badge: 'QR Studio HD',
    acceptedMimeTypes: 'image/*',
    acceptedExtensions: ['.png', '.jpg', '.webp']
  }
];

export const TOOLS_DATA: ToolItem[] = [
  ...CORE_TOOLS_DATA,
  ...EXTENDED_TOOLS_DATA
];

export const CATEGORIES = [
  { id: 'all', label: 'Semua Alat', count: TOOLS_DATA.length },
  { id: 'video', label: 'Alat Video', count: TOOLS_DATA.filter(t => t.category === 'video').length },
  { id: 'audio', label: 'Alat Audio', count: TOOLS_DATA.filter(t => t.category === 'audio').length },
  { id: 'image', label: 'Alat Gambar', count: TOOLS_DATA.filter(t => t.category === 'image').length },
  { id: 'pdf', label: 'Alat PDF', count: TOOLS_DATA.filter(t => t.category === 'pdf').length },
  { id: 'office', label: 'WPS & Adobe', count: TOOLS_DATA.filter(t => t.category === 'office').length },
  { id: 'ai', label: 'AI Suite', count: TOOLS_DATA.filter(t => t.category === 'ai').length }
];
