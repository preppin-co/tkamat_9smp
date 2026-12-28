import type { RppWeekTemplate } from '@/types';

/**
 * Seed data resmi 15 Minggu RPP Pendalaman Intensif TKA Matematika SMP (Kisi-Kisi Kemendikdasmen).
 * - Minggu 1–7: FASE_1_KONSEP (25 menit penguatan konsep + 70 menit Set A interaktif + 50 menit PR Set B)
 * - Minggu 8–15: FASE_2_DRILLING (0 menit konsep + 75 menit simulasi ketat Set A + debriefing taktis)
 */
export const RPP_WEEK_TEMPLATES: RppWeekTemplate[] = [
  // =========================================================================
  // FASE 1: PENGUATAN FONDASI & KONSEP (MINGGU 1 - 7)
  // =========================================================================
  {
    weekNumber: 1,
    phase: 'FASE_1_KONSEP',
    title: 'Bilangan Real (Bagian 1)',
    focusSubtitle: 'Sifat Urutan, Eksponen, Bentuk Akar, Notasi Ilmiah, FPB & KPK',
    elements: ['BILANGAN'],
    subElements: [
      'Klasifikasi & sifat urutan bilangan real',
      'Operasi campuran, eksponen, & bentuk akar',
      'Estimasi hasil perhitungan & pembatasan nilai akar',
      'Faktorisasi prima, FPB, KPK, & bilangan kuadrat/kubik sempurna',
    ],
    conceptMinutes: 25,
    setATargetMinutes: 70,
    setBTargetMinutes: 50,
    targetAccuracyPercent: 75,
    checklistItems: [
      {
        id: 'w1-k1',
        category: 'KONSEP',
        text: 'Klasifikasi & sifat urutan bilangan real (bulat, rasional, irasional, pangkat bulat, akar, notasi ilmiah)',
      },
      {
        id: 'w1-k2',
        category: 'KONSEP',
        text: 'Operasi aritmetika campuran & hukum eksponen/bentuk akar (termasuk merasionalkan penyebut)',
      },
      {
        id: 'w1-k3',
        category: 'KONSEP',
        text: 'Teknik estimasi/perkiraan hasil perhitungan & pembatasan nilai akar',
      },
      {
        id: 'w1-k4',
        category: 'KONSEP',
        text: 'Faktorisasi prima bilangan asli, FPB, KPK, banyak faktor positif, dan syarat kuadrat sempurna',
      },
      {
        id: 'w1-m1',
        category: 'MISKONSEPSI',
        text: 'Perbedaan tanda $(-a)^n$ vs $-a^n$ dan makna pangkat negatif $a^{-n}$',
      },
      {
        id: 'w1-m2',
        category: 'MISKONSEPSI',
        text: 'Pelurusan $\\sqrt{a+b} \\neq \\sqrt{a}+\\sqrt{b}$ serta penyamaan pangkat saat menjumlahkan notasi ilmiah',
      },
    ],
    scaffoldingSummary: {
      setA: { L1: 8, L2: 12, L3: 10, PG: 14, MCMA: 8, KATEGORI: 8 },
      setB: { L1: 6, L2: 8, L3: 6, PG: 8, MCMA: 6, KATEGORI: 6 },
    },
  },
  {
    weekNumber: 2,
    phase: 'FASE_1_KONSEP',
    title: 'Rasio, Perbandingan, & Bentuk Aljabar',
    focusSubtitle: 'Skala Panjang/Luas, Senilai vs Berbalik Nilai, & Manipulasi Aljabar',
    elements: ['BILANGAN', 'ALJABAR'],
    subElements: [
      'Rasio, skala panjang vs luas, proporsi, & laju perubahan',
      'Perbandingan senilai vs berbalik nilai (skenario proyek terhenti)',
      'Sifat operasi bentuk aljabar (komutatif, asosiatif, distributif)',
      'Pemodelan dan penyederhanaan ekspresi aljabar kontekstual',
    ],
    conceptMinutes: 25,
    setATargetMinutes: 70,
    setBTargetMinutes: 50,
    targetAccuracyPercent: 75,
    checklistItems: [
      {
        id: 'w2-k1',
        category: 'KONSEP',
        text: 'Konsep rasio, skala (panjang vs luas), proporsi, dan laju perubahan (kecepatan, debit, tarif)',
      },
      {
        id: 'w2-k2',
        category: 'KONSEP',
        text: 'Perbandingan senilai vs berbalik nilai (termasuk skenario proyek terhenti / beban kerja tetap)',
      },
      {
        id: 'w2-k3',
        category: 'KONSEP',
        text: 'Bentuk aljabar dan sifat-sifat operasinya (komutatif, asosiatif, distributif)',
      },
      {
        id: 'w2-k4',
        category: 'KONSEP',
        text: 'Pemodelan dan penyederhanaan ekspresi aljabar kontekstual',
      },
      {
        id: 'w2-m1',
        category: 'MISKONSEPSI',
        text: 'Tidak menukar logika perbandingan senilai dan berbalik nilai',
      },
      {
        id: 'w2-m2',
        category: 'MISKONSEPSI',
        text: 'Pengkuadratan faktor skala saat menghitung rasio luas dan distribusi tanda negatif $-(a-b)$',
      },
    ],
    scaffoldingSummary: {
      setA: { L1: 8, L2: 12, L3: 10, PG: 14, MCMA: 8, KATEGORI: 8 },
      setB: { L1: 6, L2: 8, L3: 6, PG: 8, MCMA: 6, KATEGORI: 6 },
    },
  },
  {
    weekNumber: 3,
    phase: 'FASE_1_KONSEP',
    title: 'Persamaan & Pertidaksamaan Linier',
    focusSubtitle: 'PLSV, PtLSV, SPLDV, & Optimasi Batas Anggaran',
    elements: ['ALJABAR'],
    subElements: [
      'Prinsip kesetaraan PLSV & invers operasi',
      'Sifat urutan PtLSV & himpunan penyelesaian bilangan bulat',
      'SPLDV (substitusi, eliminasi, & interpretasi grafik)',
      'Pemodelan transaksi, umur, & batas anggaran',
    ],
    conceptMinutes: 25,
    setATargetMinutes: 70,
    setBTargetMinutes: 50,
    targetAccuracyPercent: 75,
    checklistItems: [
      {
        id: 'w3-k1',
        category: 'KONSEP',
        text: 'Prinsip kesetaraan Persamaan Linear Satu Variabel (PLSV) dan invers operasi',
      },
      {
        id: 'w3-k2',
        category: 'KONSEP',
        text: 'Sifat urutan Pertidaksamaan Linear Satu Variabel (PtLSV) dan himpunan penyelesaian bilangan bulat',
      },
      {
        id: 'w3-k3',
        category: 'KONSEP',
        text: 'Sistem Persamaan Linear Dua Variabel (SPLDV): substitusi, eliminasi, dan interpretasi grafik',
      },
      {
        id: 'w3-k4',
        category: 'KONSEP',
        text: 'Pemodelan transaksi, umur, dan optimasi syarat batas anggaran',
      },
      {
        id: 'w3-m1',
        category: 'MISKONSEPSI',
        text: 'Pembalikan tanda ketaksamaan saat dikali/dibagi bilangan negatif',
      },
      {
        id: 'w3-m2',
        category: 'MISKONSEPSI',
        text: 'Pembedaan presisi frase "kurang dari" ($<$) vs "paling banyak / tidak lebih dari" ($\\le$)',
      },
    ],
    scaffoldingSummary: {
      setA: { L1: 8, L2: 12, L3: 10, PG: 14, MCMA: 8, KATEGORI: 8 },
      setB: { L1: 6, L2: 8, L3: 6, PG: 8, MCMA: 6, KATEGORI: 6 },
    },
  },
  {
    weekNumber: 4,
    phase: 'FASE_1_KONSEP',
    title: 'Fungsi, Barisan, & Deret Berhingga',
    focusSubtitle: 'Relasi vs Fungsi, Domain/Kodomain/Range, & Pola Bilangan',
    elements: ['ALJABAR'],
    subElements: [
      'Definisi relasi vs fungsi; domain, kodomain, & range',
      'Representasi fungsi (diagram panah, pasangan berurutan, grafik, rumus)',
      'Barisan aritmetika, geometri, bertingkat, & konfigurasi figuratif',
      'Penjumlahan deret berhingga & aplikasinya',
    ],
    conceptMinutes: 25,
    setATargetMinutes: 70,
    setBTargetMinutes: 50,
    targetAccuracyPercent: 75,
    checklistItems: [
      {
        id: 'w4-k1',
        category: 'KONSEP',
        text: 'Definisi relasi vs fungsi; identifikasi domain, kodomain, dan range',
      },
      {
        id: 'w4-k2',
        category: 'KONSEP',
        text: 'Beragam penyajian fungsi (diagram panah, pasangan berurutan, grafik, rumus $f(x)=ax+b$)',
      },
      {
        id: 'w4-k3',
        category: 'KONSEP',
        text: 'Pola barisan berhingga (aritmetika, geometri, bertingkat, konfigurasi figuratif)',
      },
      {
        id: 'w4-k4',
        category: 'KONSEP',
        text: 'Penjumlahan deret berhingga bilangan dan penerapannya',
      },
      {
        id: 'w4-m1',
        category: 'MISKONSEPSI',
        text: 'Pembedaan tegas antara kodomain dan range (daerah hasil)',
      },
      {
        id: 'w4-m2',
        category: 'MISKONSEPSI',
        text: 'Menghitung banyak suku $n$ secara akurat serta tidak menukar rumus $U_n$ dengan $S_n$',
      },
    ],
    scaffoldingSummary: {
      setA: { L1: 8, L2: 12, L3: 10, PG: 14, MCMA: 8, KATEGORI: 8 },
      setB: { L1: 6, L2: 8, L3: 6, PG: 8, MCMA: 6, KATEGORI: 6 },
    },
  },
  {
    weekNumber: 5,
    phase: 'FASE_1_KONSEP',
    title: 'Objek Geometri & Transformasi Geometri',
    focusSubtitle: 'Hubungan Sudut, Pythagoras, Kesebangunan, & Transformasi Tunggal',
    elements: ['GEOMETRI'],
    subElements: [
      'Hubungan antar-sudut (garis sejajar transversal & segitiga)',
      'Teorema Pythagoras & tripel Pythagoras',
      'Kekongruenan & kesebangunan bangun datar',
      'Transformasi tunggal (refleksi, translasi, rotasi, dilatasi)',
    ],
    conceptMinutes: 25,
    setATargetMinutes: 70,
    setBTargetMinutes: 50,
    targetAccuracyPercent: 75,
    checklistItems: [
      {
        id: 'w5-k1',
        category: 'KONSEP',
        text: 'Hubungan antar-sudut (garis berpotongan, sejajar dipotong transversal, sudut dalam segitiga)',
      },
      {
        id: 'w5-k2',
        category: 'KONSEP',
        text: 'Teorema Pythagoras dan identifikasi tripel Pythagoras',
      },
      {
        id: 'w5-k3',
        category: 'KONSEP',
        text: 'Syarat kekongruenan dan kesebangunan bangun datar (termasuk pengukuran tak langsung)',
      },
      {
        id: 'w5-k4',
        category: 'KONSEP',
        text: 'Transformasi tunggal (refleksi, translasi, rotasi, dilatasi) terhadap titik, garis, dan bangun datar',
      },
      {
        id: 'w5-m1',
        category: 'MISKONSEPSI',
        text: 'Pemasangan sisi bersesuaian pada segitiga sebangun yang bertumpuk/terbalik',
      },
      {
        id: 'w5-m2',
        category: 'MISKONSEPSI',
        text: 'Arah rotasi $+90^\\circ$ (berlawanan jarum jam) vs $-90^\\circ$ (searah jarum jam)',
      },
    ],
    scaffoldingSummary: {
      setA: { L1: 8, L2: 12, L3: 10, PG: 14, MCMA: 8, KATEGORI: 8 },
      setB: { L1: 6, L2: 8, L3: 6, PG: 8, MCMA: 6, KATEGORI: 6 },
    },
  },
  {
    weekNumber: 6,
    phase: 'FASE_1_KONSEP',
    title: 'Jaring-Jaring Bangun Ruang & Pengukuran',
    focusSubtitle: 'Validasi Jaring-Jaring, Luas/Keliling Gabungan, & Volume Bangun Ruang',
    elements: ['GEOMETRI'],
    subElements: [
      'Jaring-jaring prisma, tabung, limas, & kerucut',
      'Keliling & luas segi banyak, lingkaran, juring, & arsiran gabungan',
      'Volume prisma, limas, & bola',
      'Perbandingan perubahan volume akibat perubahan dimensi',
    ],
    conceptMinutes: 25,
    setATargetMinutes: 70,
    setBTargetMinutes: 50,
    targetAccuracyPercent: 75,
    checklistItems: [
      {
        id: 'w6-k1',
        category: 'KONSEP',
        text: 'Visualisasi dan validasi jaring-jaring bangun ruang (prisma, tabung, limas, kerucut)',
      },
      {
        id: 'w6-k2',
        category: 'KONSEP',
        text: 'Keliling dan luas bangun datar (segi banyak, lingkaran, juring, dan daerah gabungan/arsiran)',
      },
      {
        id: 'w6-k3',
        category: 'KONSEP',
        text: 'Volume bangun ruang (prisma, limas, dan bola)',
      },
      {
        id: 'w6-k4',
        category: 'KONSEP',
        text: 'Analisis perbandingan perubahan volume ketika jari-jari atau tinggi diubah',
      },
      {
        id: 'w6-m1',
        category: 'MISKONSEPSI',
        text: 'Tidak menjumlahkan sisi dalam saat menghitung keliling bangun gabungan',
      },
      {
        id: 'w6-m2',
        category: 'MISKONSEPSI',
        text: 'Pembedaan tinggi sisi tegak limas vs tinggi limas, serta faktor $\\frac{1}{3}$ (limas) dan $\\frac{4}{3}$ (bola)',
      },
    ],
    scaffoldingSummary: {
      setA: { L1: 8, L2: 12, L3: 10, PG: 14, MCMA: 8, KATEGORI: 8 },
      setB: { L1: 6, L2: 8, L3: 6, PG: 8, MCMA: 6, KATEGORI: 6 },
    },
  },
  {
    weekNumber: 7,
    phase: 'FASE_1_KONSEP',
    title: 'Data dan Peluang',
    focusSubtitle: 'Representasi Data, Mean/Median/Modus/Range, & Peluang Kejadian Tunggal',
    elements: ['DATA_PELUANG'],
    subElements: [
      'Pembacaan tabel, diagram batang, garis, & lingkaran',
      'Rerata (mean), median, modus, & jangkauan (range)',
      'Perbandingan beberapa kelompok data & dampak outlier',
      'Peluang teoretis & frekuensi relatif kejadian tunggal',
    ],
    conceptMinutes: 25,
    setATargetMinutes: 70,
    setBTargetMinutes: 50,
    targetAccuracyPercent: 75,
    checklistItems: [
      {
        id: 'w7-k1',
        category: 'KONSEP',
        text: 'Perumusan pertanyaan pengumpulan data, pembacaan tabel, diagram batang, garis, dan lingkaran',
      },
      {
        id: 'w7-k2',
        category: 'KONSEP',
        text: 'Penentuan & penaksiran rerata (mean), median, modus, dan jangkauan (range)',
      },
      {
        id: 'w7-k3',
        category: 'KONSEP',
        text: 'Perbandingan ukuran pemusatan dan penyebaran beberapa kelompok data (serta dampak outlier)',
      },
      {
        id: 'w7-k4',
        category: 'KONSEP',
        text: 'Peluang teoretis dan frekuensi relatif dari kejadian tunggal',
      },
      {
        id: 'w7-m1',
        category: 'MISKONSEPSI',
        text: 'Pengurutan data wajib sebelum menentukan median & pembobotan frekuensi pada mean gabungan',
      },
      {
        id: 'w7-m2',
        category: 'MISKONSEPSI',
        text: 'Rentang nilai peluang selalu berada pada interval $0 \\le P(A) \\le 1$',
      },
    ],
    scaffoldingSummary: {
      setA: { L1: 8, L2: 12, L3: 10, PG: 14, MCMA: 8, KATEGORI: 8 },
      setB: { L1: 6, L2: 8, L3: 6, PG: 8, MCMA: 6, KATEGORI: 6 },
    },
  },

  // =========================================================================
  // FASE 2: PURE DRILLING INTENSIF TANPA MATERI KONSEP (MINGGU 8 - 15)
  // =========================================================================
  {
    weekNumber: 8,
    phase: 'FASE_2_DRILLING',
    title: 'Drilling Tematik 1: Elemen Bilangan',
    focusSubtitle: '0 Menit Materi — Simulasi Berwaktu 75 Menit & Debriefing Taktis Bilangan',
    elements: ['BILANGAN'],
    subElements: ['Simulasi terukur 30 soal Bilangan', 'Audit kecepatan estimasi & konversi satuan'],
    conceptMinutes: 0,
    setATargetMinutes: 75,
    setBTargetMinutes: 50,
    targetAccuracyPercent: 75,
    checklistItems: [
      { id: 'w8-d1', category: 'DEBRIEFING', text: "Simulasi Set A 75' tanpa interupsi" },
      { id: 'w8-d2', category: 'DEBRIEFING', text: 'Audit teknik estimasi cepat' },
      { id: 'w8-d3', category: 'DEBRIEFING', text: 'Deteksi jebakan konversi satuan' },
      { id: 'w8-d4', category: 'DEBRIEFING', text: 'Audit PR Set B' },
    ],
    scaffoldingSummary: {
      setA: { L1: 6, L2: 12, L3: 12, PG: 14, MCMA: 8, KATEGORI: 8 },
      setB: { L1: 4, L2: 8, L3: 8, PG: 8, MCMA: 6, KATEGORI: 6 },
    },
  },
  {
    weekNumber: 9,
    phase: 'FASE_2_DRILLING',
    title: 'Drilling Tematik 2: Elemen Aljabar',
    focusSubtitle: '0 Menit Materi — Simulasi Berwaktu 75 Menit & Debriefing Taktis Aljabar',
    elements: ['ALJABAR'],
    subElements: ['Simulasi terukur 30 soal Aljabar', 'Kecepatan translasi teks & uji nilai ekstrem MCMA'],
    conceptMinutes: 0,
    setATargetMinutes: 75,
    setBTargetMinutes: 50,
    targetAccuracyPercent: 75,
    checklistItems: [
      { id: 'w9-d1', category: 'DEBRIEFING', text: "Simulasi Set A 75' tanpa interupsi" },
      { id: 'w9-d2', category: 'DEBRIEFING', text: 'Audit kecepatan translasi teks ke aljabar' },
      { id: 'w9-d3', category: 'DEBRIEFING', text: 'Uji nilai ekstrem MCMA' },
      { id: 'w9-d4', category: 'DEBRIEFING', text: 'Audit PR Set B' },
    ],
    scaffoldingSummary: {
      setA: { L1: 6, L2: 12, L3: 12, PG: 14, MCMA: 8, KATEGORI: 8 },
      setB: { L1: 4, L2: 8, L3: 8, PG: 8, MCMA: 6, KATEGORI: 6 },
    },
  },
  {
    weekNumber: 10,
    phase: 'FASE_2_DRILLING',
    title: 'Drilling Tematik 3: Geometri & Pengukuran',
    focusSubtitle: '0 Menit Materi — Simulasi Berwaktu 75 Menit & Sketsa Bantu Geometri',
    elements: ['GEOMETRI'],
    subElements: ['Simulasi terukur 30 soal Geometri & Pengukuran', 'Sketsa bantu cepat & rasio tanpa hitung π dini'],
    conceptMinutes: 0,
    setATargetMinutes: 75,
    setBTargetMinutes: 50,
    targetAccuracyPercent: 75,
    checklistItems: [
      { id: 'w10-d1', category: 'DEBRIEFING', text: "Simulasi Set A 75' tanpa interupsi" },
      { id: 'w10-d2', category: 'DEBRIEFING', text: 'Audit sketsa bantu cepat di coretan' },
      { id: 'w10-d3', category: 'DEBRIEFING', text: 'Rasio sebangun/volume tanpa hitung $\\pi$ dini' },
      { id: 'w10-d4', category: 'DEBRIEFING', text: 'Audit PR Set B' },
    ],
    scaffoldingSummary: {
      setA: { L1: 6, L2: 12, L3: 12, PG: 14, MCMA: 8, KATEGORI: 8 },
      setB: { L1: 4, L2: 8, L3: 8, PG: 8, MCMA: 6, KATEGORI: 6 },
    },
  },
  {
    weekNumber: 11,
    phase: 'FASE_2_DRILLING',
    title: 'Drilling Tematik 4: Data, Peluang, & Integrasi',
    focusSubtitle: '0 Menit Materi — Simulasi Berwaktu 75 Menit & Ekstraksi Grafik Akurat',
    elements: ['DATA_PELUANG'],
    subElements: ['Simulasi terukur 30 soal Data & Peluang', 'Verifikasi pernyataan Kategori Benar/Salah'],
    conceptMinutes: 0,
    setATargetMinutes: 75,
    setBTargetMinutes: 50,
    targetAccuracyPercent: 80,
    checklistItems: [
      { id: 'w11-d1', category: 'DEBRIEFING', text: "Simulasi Set A 75' tanpa interupsi" },
      { id: 'w11-d2', category: 'DEBRIEFING', text: 'Ekstraksi sumbu/skala grafik akurat' },
      { id: 'w11-d3', category: 'DEBRIEFING', text: 'Verifikasi pernyataan Kategori Benar/Salah' },
      { id: 'w11-d4', category: 'DEBRIEFING', text: 'Audit PR Set B' },
    ],
    scaffoldingSummary: {
      setA: { L1: 6, L2: 12, L3: 12, PG: 12, MCMA: 9, KATEGORI: 9 },
      setB: { L1: 4, L2: 8, L3: 8, PG: 8, MCMA: 6, KATEGORI: 6 },
    },
  },
  {
    weekNumber: 12,
    phase: 'FASE_2_DRILLING',
    title: 'Simulasi TKA Paket 1: Campuran Standar (4 Elemen)',
    focusSubtitle: '0 Menit Materi — Simulasi Ketat 75 Menit (Checkpoint 25 / 50 / 70)',
    elements: ['BILANGAN', 'ALJABAR', 'GEOMETRI', 'DATA_PELUANG'],
    subElements: ['Proporsi penuh 4 Elemen TKA', 'Strategi skip & mark soal > 3,5 menit'],
    conceptMinutes: 0,
    setATargetMinutes: 75,
    setBTargetMinutes: 50,
    targetAccuracyPercent: 80,
    checklistItems: [
      { id: 'w12-d1', category: 'DEBRIEFING', text: "Simulasi ketat 75' (Checkpoint menit 25, 50, 70)" },
      { id: 'w12-d2', category: 'DEBRIEFING', text: 'Strategi skip & mark soal $>3{,}5$ menit' },
      { id: 'w12-d3', category: 'DEBRIEFING', text: 'Review proporsi 4 elemen' },
      { id: 'w12-d4', category: 'DEBRIEFING', text: 'Audit PR Set B' },
    ],
    scaffoldingSummary: {
      setA: { L1: 6, L2: 12, L3: 12, PG: 14, MCMA: 8, KATEGORI: 8 },
      setB: { L1: 4, L2: 8, L3: 8, PG: 8, MCMA: 6, KATEGORI: 6 },
    },
  },
  {
    weekNumber: 13,
    phase: 'FASE_2_DRILLING',
    title: 'Simulasi TKA Paket 2: Penekanan PGK (20 MCMA & Kat)',
    focusSubtitle: '0 Menit Materi — Simulasi Ketat 75 Menit Fokus Eliminasi Partial Error PGK',
    elements: ['BILANGAN', 'ALJABAR', 'GEOMETRI', 'DATA_PELUANG'],
    subElements: ['20 soal PGK (MCMA & Kategori)', 'Teknik counterexample & eliminasi partial error'],
    conceptMinutes: 0,
    setATargetMinutes: 75,
    setBTargetMinutes: 50,
    targetAccuracyPercent: 83,
    checklistItems: [
      { id: 'w13-d1', category: 'DEBRIEFING', text: "Simulasi ketat 75'" },
      { id: 'w13-d2', category: 'DEBRIEFING', text: 'Eliminasi partial error pada MCMA' },
      { id: 'w13-d3', category: 'DEBRIEFING', text: 'Teknik counterexample pada soal Kategori' },
      { id: 'w13-d4', category: 'DEBRIEFING', text: 'Audit PR Set B' },
    ],
    scaffoldingSummary: {
      setA: { L1: 5, L2: 12, L3: 13, PG: 10, MCMA: 10, KATEGORI: 10 },
      setB: { L1: 4, L2: 8, L3: 8, PG: 6, MCMA: 7, KATEGORI: 7 },
    },
  },
  {
    weekNumber: 14,
    phase: 'FASE_2_DRILLING',
    title: 'Simulasi TKA Paket 3: Penekanan Penalaran (18 L3 HOTS)',
    focusSubtitle: '0 Menit Materi — Simulasi Ketat 75 Menit Stamina Stimulus Panjang L3',
    elements: ['BILANGAN', 'ALJABAR', 'GEOMETRI', 'DATA_PELUANG'],
    subElements: ['18 soal L3 HOTS penalaran berlapis', 'Ketahanan mental & strukturisasi coretan'],
    conceptMinutes: 0,
    setATargetMinutes: 75,
    setBTargetMinutes: 50,
    targetAccuracyPercent: 80,
    checklistItems: [
      { id: 'w14-d1', category: 'DEBRIEFING', text: "Simulasi ketat 75'" },
      { id: 'w14-d2', category: 'DEBRIEFING', text: 'Evaluasi ketahanan mental stimulus panjang' },
      { id: 'w14-d3', category: 'DEBRIEFING', text: 'Strukturisasi coretan masalah berlapis' },
      { id: 'w14-d4', category: 'DEBRIEFING', text: 'Audit PR Set B' },
    ],
    scaffoldingSummary: {
      setA: { L1: 4, L2: 8, L3: 18, PG: 12, MCMA: 9, KATEGORI: 9 },
      setB: { L1: 3, L2: 7, L3: 10, PG: 6, MCMA: 7, KATEGORI: 7 },
    },
  },
  {
    weekNumber: 15,
    phase: 'FASE_2_DRILLING',
    title: 'Grand Simulation Final: Kalibrasi Akhir TKA',
    focusSubtitle: '0 Menit Materi — Simulasi Final 75 Menit & Profil Kesiapan Akhir Siswa',
    elements: ['BILANGAN', 'ALJABAR', 'GEOMETRI', 'DATA_PELUANG'],
    subElements: ['Simulasi Final Kalibrasi Penuh', 'Cross-check 5 menit terakhir & Profil Kesiapan Akhir'],
    conceptMinutes: 0,
    setATargetMinutes: 75,
    setBTargetMinutes: 50,
    targetAccuracyPercent: 90,
    checklistItems: [
      { id: 'w15-d1', category: 'DEBRIEFING', text: "Simulasi Final 75' penuh" },
      { id: 'w15-d2', category: 'DEBRIEFING', text: 'Latihan cross-check 5 menit terakhir' },
      { id: 'w15-d3', category: 'DEBRIEFING', text: 'Penyusunan Profil Kesiapan Akhir Siswa' },
      { id: 'w15-d4', category: 'DEBRIEFING', text: 'Finalisasi PR Kalibrasi' },
    ],
    scaffoldingSummary: {
      setA: { L1: 6, L2: 12, L3: 12, PG: 12, MCMA: 9, KATEGORI: 9 },
      setB: { L1: 4, L2: 8, L3: 8, PG: 8, MCMA: 6, KATEGORI: 6 },
    },
  },
];

export function getRppWeekTemplate(weekNumber: number): RppWeekTemplate {
  const found = RPP_WEEK_TEMPLATES.find((w) => w.weekNumber === weekNumber);
  if (!found) {
    return RPP_WEEK_TEMPLATES[0];
  }
  return found;
}
