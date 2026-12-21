// Daftar aspek & pertanyaan kuis.
// PENTING: jika urutan/jumlah soal diubah, naikkan QUIZ_VERSION
// supaya tes lama tetap dibandingkan dengan benar.
//
// Versi 2: soal non-skala boleh dijawab lebih dari satu pilihan.
// Jawaban disimpan sebagai bitmask (A = 1, B = 2, C = 4, D = 8).

export const QUIZ_VERSION = 2;

export const ASPECTS = [
  {
    id: 'komunikasi',
    name: 'Komunikasi',
    icon: 'chat',
    strong: 'Kalian nyambung kalau ngobrol. Cara kalian menyampaikan perasaan sudah sejalan.',
    tip: 'Coba "ngobrol 10 menit" tiap malam tanpa HP. Gantian cerita satu hal yang bikin senang dan satu hal yang bikin capek hari itu.',
  },
  {
    id: 'kepercayaan',
    name: 'Kepercayaan & Ruang',
    icon: 'lock',
    strong: 'Batasan soal privasi dan waktu sendiri sudah kalian pahami bersama.',
    tip: 'Duduk berdua dan sepakati batasan yang bikin kalian sama-sama nyaman: soal HP, teman, dan waktu sendiri. Tulis, biar nggak cuma asumsi.',
  },
  {
    id: 'konflik',
    name: 'Konflik & Emosi',
    icon: 'storm',
    strong: 'Saat ada badai kecil, kalian punya cara yang mirip untuk melewatinya.',
    tip: 'Bikin "kata aman" untuk jeda saat debat memanas, lalu janjian kapan lanjut membahasnya. Jeda bukan kabur, tapi biar kepala dingin.',
  },
  {
    id: 'masa-depan',
    name: 'Masa Depan',
    icon: 'home',
    strong: 'Gambaran masa depan kalian searah. Rencana besar jadi lebih ringan dijalani.',
    tip: 'Jadwalkan "kencan rencana" sebulan sekali: bahas satu topik besar (uang, tempat tinggal, anak) dengan santai sambil makan enak.',
  },
  {
    id: 'romansa',
    name: 'Keseharian & Romansa',
    icon: 'flower',
    strong: 'Selera kencan dan cara merasa dicintai kalian sudah klop.',
    tip: 'Gantian jadi "panitia kencan" tiap minggu. Yang jadi panitia memilih acara sesuai selera pasangan, bukan selera sendiri.',
  },
];

// scale: true -> pilihan berurutan, hanya boleh satu jawaban;
//                jawaban bersebelahan dapat nilai setengah.
// Tanpa scale  -> boleh pilih lebih dari satu (lihat isMulti).
export const QUESTIONS = [
  // Komunikasi
  {
    aspect: 'komunikasi',
    text: 'Cara paling nyaman buat ngobrolin hal serius?',
    options: ['Langsung tatap muka', 'Lewat chat dulu biar tertata', 'Telepon atau video call', 'Nunggu suasana santai, sambil jalan atau makan'],
  },
  {
    aspect: 'komunikasi',
    text: 'Kalau lagi sedih, kamu paling butuh pasangan untuk…',
    options: ['Mendengarkan tanpa menghakimi', 'Bantu cari solusi', 'Peluk dan temani aja', 'Kasih ruang sendiri dulu'],
  },
  {
    aspect: 'komunikasi',
    text: 'Idealnya, seberapa sering kalian kabar-kabaran dalam sehari?',
    options: ['Sesekali aja cukup', 'Beberapa kali', 'Cukup sering', 'Hampir sepanjang hari'],
    scale: true,
  },
  {
    aspect: 'komunikasi',
    text: 'Cara kamu paling sering menunjukkan sayang?',
    options: ['Kata-kata manis dan pujian', 'Meluangkan waktu berdua', 'Sentuhan: peluk, gandengan', 'Bantuan dan hadiah kecil'],
  },
  {
    aspect: 'komunikasi',
    text: 'Kalau ada yang bikin kesal dari pasangan, kamu biasanya…',
    options: ['Langsung bilang saat itu juga', 'Tunggu tenang dulu, baru bilang', 'Kasih kode dulu, berharap dia peka', 'Dipendam, nanti juga hilang'],
  },

  // Kepercayaan & Ruang
  {
    aspect: 'kepercayaan',
    text: 'Pendapatmu soal saling cek HP pasangan?',
    options: ['Bebas, nggak ada yang disembunyikan', 'Boleh, asal izin dulu', 'Kurang nyaman, privasi itu penting', 'Nggak perlu sama sekali'],
  },
  {
    aspect: 'kepercayaan',
    text: 'Berteman dekat dengan lawan jenis itu…',
    options: ['Wajar dan nggak masalah', 'Boleh, asal terbuka', 'Boleh, tapi ada batasnya', 'Sebaiknya dihindari'],
    scale: true,
  },
  {
    aspect: 'kepercayaan',
    text: 'Seberapa penting "me time" buatmu?',
    options: ['Nggak terlalu butuh', 'Sesekali perlu', 'Penting', 'Penting banget'],
    scale: true,
  },
  {
    aspect: 'kepercayaan',
    text: 'Pasangan nggak ada kabar beberapa jam. Kamu merasa…',
    options: ['Santai, pasti lagi sibuk', 'Sedikit kepikiran', 'Khawatir, lalu coba hubungi', 'Kesal karena merasa diabaikan'],
    scale: true,
  },
  {
    aspect: 'kepercayaan',
    text: 'Soal password dan akun media sosial?',
    options: ['Saling tahu semua', 'Tahu sebagian', 'Masing-masing aja', 'Belum pernah kepikiran'],
  },

  // Konflik & Emosi
  {
    aspect: 'konflik',
    text: 'Saat bertengkar, kamu cenderung…',
    options: ['Ingin selesai saat itu juga', 'Butuh jeda dulu, baru dibahas', 'Mengalah biar cepat damai', 'Diam sampai emosinya reda sendiri'],
  },
  {
    aspect: 'konflik',
    text: 'Menurutmu, minta maaf duluan itu…',
    options: ['Tanda dewasa, siapa pun yang mulai', 'Tugas yang salah', 'Gantian aja biar adil', 'Nggak wajib, yang penting baikan'],
  },
  {
    aspect: 'konflik',
    text: 'Aturan "jangan tidur sebelum baikan" menurutmu?',
    options: ['Wajib!', 'Bagus, tapi nggak harus', 'Kadang lebih baik tidur dulu', 'Nggak perlu aturan begitu'],
    scale: true,
  },
  {
    aspect: 'konflik',
    text: 'Cara baikan favoritmu?',
    options: ['Ngobrol sampai tuntas', 'Pelukan', 'Ajak makan atau jalan', 'Bercanda biar suasana cair'],
  },
  {
    aspect: 'konflik',
    text: 'Seberapa sering kalian beda pendapat?',
    options: ['Jarang banget', 'Sesekali', 'Lumayan sering', 'Sering banget'],
    scale: true,
  },

  // Masa Depan
  {
    aspect: 'masa-depan',
    text: 'Gambaran hubungan kalian tiga tahun lagi?',
    options: ['Sudah menikah', 'Makin serius, mulai rencana menikah', 'Jalani aja dulu', 'Belum kepikiran'],
    scale: true,
  },
  {
    aspect: 'masa-depan',
    text: 'Soal keuangan setelah menikah?',
    options: ['Digabung semua', 'Sebagian digabung, sebagian pribadi', 'Masing-masing kelola sendiri', 'Satu orang yang pegang'],
  },
  {
    aspect: 'masa-depan',
    text: 'Soal punya anak?',
    options: ['Ingin, secepatnya', 'Ingin, tapi nanti', 'Masih ragu', 'Tidak ingin'],
    scale: true,
  },
  {
    aspect: 'masa-depan',
    text: 'Idealnya nanti tinggal di mana?',
    options: ['Dekat keluarga', 'Di kota besar', 'Di tempat yang tenang', 'Di mana saja, asal bareng'],
  },
  {
    aspect: 'masa-depan',
    text: 'Prioritas utama lima tahun ke depan?',
    options: ['Karier', 'Keluarga', 'Keuangan dan aset', 'Pengalaman dan traveling'],
  },

  // Keseharian & Romansa
  {
    aspect: 'romansa',
    text: 'Kencan ideal versi kamu?',
    options: ['Makan enak di tempat baru', 'Rebahan sambil nonton di rumah', 'Jalan-jalan ke alam', 'Main atau aktivitas seru'],
  },
  {
    aspect: 'romansa',
    text: 'Seberapa penting merayakan hari spesial, seperti anniversary?',
    options: ['Biasa aja', 'Lumayan penting', 'Penting', 'Penting banget, wajib dirayakan'],
    scale: true,
  },
  {
    aspect: 'romansa',
    text: 'Gaya liburan favorit?',
    options: ['Santai di pantai atau vila', 'Petualangan dan eksplor', 'Wisata kuliner', 'Staycation di kota sendiri'],
  },
  {
    aspect: 'romansa',
    text: 'Weekend ideal?',
    options: ['Full berdua', 'Setengah berdua, setengah sendiri', 'Kumpul bareng teman atau keluarga', 'Fleksibel, ikut mood'],
  },
  {
    aspect: 'romansa',
    text: 'Hal kecil yang paling bikin kamu merasa dicintai?',
    options: ['Diingat hal-hal kecilnya', 'Dikabari tanpa diminta', 'Dimanja dan diperhatikan', 'Didukung impian dan keputusan'],
  },
];

export const TIERS = [
  {
    min: 90,
    title: 'Satu Frekuensi',
    text: 'Jawaban kalian hampir selalu sama. Kalian sudah hafal cara pikir satu sama lain, dan itu modal besar. Jaga dengan tetap penasaran: orang bisa berubah, dan itu seru untuk diikuti bareng.',
  },
  {
    min: 75,
    title: 'Pasangan Serasi',
    text: 'Kalian sejalan di banyak hal penting. Perbedaan kecil yang ada justru bahan obrolan yang menyenangkan, bukan ancaman.',
  },
  {
    min: 60,
    title: 'Tim Kompak, Masih Belajar',
    text: 'Fondasinya sudah ada, tapi beberapa hal masih kalian lihat dari sudut berbeda. Bahas jawaban yang beda satu per satu, tanpa saling menyalahkan.',
  },
  {
    min: 40,
    title: 'Beda Warna, Saling Melengkapi',
    text: 'Cara pandang kalian banyak yang berbeda. Itu bukan tanda buruk, asal kalian mau saling mengerti. Mulai dari aspek dengan skor terendah.',
  },
  {
    min: 0,
    title: 'Saatnya Ngobrol dari Hati',
    text: 'Banyak jawaban kalian berbeda, artinya masih banyak hal yang belum kalian bicarakan. Kabar baiknya: sekarang kalian tahu harus mulai dari mana.',
  },
];

// Soal non-skala boleh dijawab lebih dari satu pilihan.
export const isMulti = (question) => !question.scale;
