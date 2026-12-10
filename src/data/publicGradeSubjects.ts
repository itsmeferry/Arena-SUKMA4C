import type { QuizQuestion, SubjectConfig } from '../types/quiz';
import { SD4_SUBJECTS, SMP8_MODULES } from './subjects';

function buildGradeQuestions(
  prefix: string,
  specs: Array<{
    topic: string;
    prompt: string;
    options: [string, string, string, string];
    correct: 'A' | 'B' | 'C' | 'D';
    hint: string;
    explanation: string;
  }>,
): QuizQuestion[] {
  return specs.map((item, idx) => ({
    id: `${prefix}-q-${idx + 1}`,
    number: idx + 1,
    type: 'pilihan_ganda',
    topic: item.topic,
    prompt: item.prompt,
    options: [
      { id: 'A', text: item.options[0] },
      { id: 'B', text: item.options[1] },
      { id: 'C', text: item.options[2] },
      { id: 'D', text: item.options[3] },
    ],
    correctOptionId: item.correct,
    hint: item.hint,
    explanation: item.explanation,
    steps: [item.hint, item.explanation],
    funReactionCorrect: 'Keren! Jawabanmu tepat sekali!',
    funReactionWrong: 'Yuk baca petunjuknya pelan-pelan, kamu pasti bisa!',
  }));
}

function makeSubjClone(
  baseId: SubjectConfig['id'],
  title: string,
  shortTitle: string,
  subtitle: string,
  gradeId: string,
  questions: QuizQuestion[],
): SubjectConfig {
  const base =
    SD4_SUBJECTS.find((s) => s.id === baseId) ||
    SMP8_MODULES.find((s) => s.id === baseId) ||
    SD4_SUBJECTS[0];
  return {
    ...base,
    gradeId,
    title,
    shortTitle,
    subtitle,
    sourceLabel: `Paket Kurikulum Publik · ${gradeId.toUpperCase()}`,
    kisiKisi: questions.map((q, idx) => ({
      code: `K${idx + 1}`,
      topic: q.topic,
      summary: q.explanation,
      questionRange: `No. ${idx + 1}`,
    })),
    questions,
  };
}

const PUBLIC_GRADE_SUBJECT_CACHE = new Map<string, SubjectConfig[]>();

export function buildPublicSubjectsForNonCoreGrade(gradeId: string): SubjectConfig[] {
  const key = gradeId.toLowerCase().trim();
  const cached = PUBLIC_GRADE_SUBJECT_CACHE.get(key);
  if (cached) return cached;

  let result: SubjectConfig[] = [];

  if (key.startsWith('sd-')) {
    const num = Number(key.split('-')[1] || 4);
    const mathQ = buildGradeQuestions(`pub-${key}-mat`, [
      {
        topic: `Bilangan & Operasi Kelas ${num} SD`,
        prompt:
          num <= 2
            ? 'Ibu membeli 14 jeruk lalu memberikan 6 jeruk kepada adik. Sisa jeruk Ibu sekarang adalah...'
            : num === 3
              ? 'Hasil dari 8 × 7 + 14 adalah...'
              : num === 5
                ? 'Sebuah kotak balok memiliki panjang 12 cm, lebar 5 cm, dan tinggi 4 cm. Volume kotak tersebut adalah...'
                : 'Luas lingkaran dengan jari-jari 7 cm (gunakan π = 22/7) adalah...',
        options:
          num <= 2
            ? ['6 jeruk', '8 jeruk', '9 jeruk', '20 jeruk']
            : num === 3
              ? ['68', '70', '72', '76']
              : num === 5
                ? ['120 cm³', '200 cm³', '240 cm³', '320 cm³']
                : ['144 cm²', '154 cm²', '176 cm²', '308 cm²'],
        correct: num <= 2 ? 'B' : num === 3 ? 'B' : num === 5 ? 'C' : 'B',
        hint:
          num <= 2
            ? 'Kurangkan jumlah awal (14) dengan yang diberikan (6).'
            : num === 3
              ? 'Kerjakan perkalian 8 × 7 terlebih dahulu, lalu tambah 14.'
              : num === 5
                ? 'Volume balok = panjang × lebar × tinggi.'
                : 'Rumus luas lingkaran: L = π × r × r.',
        explanation:
          num <= 2
            ? '14 - 6 = 8 jeruk.'
            : num === 3
              ? '8 × 7 = 56, kemudian 56 + 14 = 70.'
              : num === 5
                ? '12 × 5 × 4 = 240 cm³.'
                : 'L = (22/7) × 7 × 7 = 22 × 7 = 154 cm².',
      },
      {
        topic: `Pengukuran & Pecahan Kelas ${num} SD`,
        prompt:
          num <= 2
            ? 'Jarum pendek di angka 3 dan jarum panjang di angka 12 menunjukkan pukul...'
            : num === 3
              ? 'Satu loyang kue dipotong menjadi 4 bagian sama besar. Jika dimakan 1 bagian, sisanya adalah...'
              : num === 5
                ? 'Hasil penjumlahan pecahan 1/2 + 1/4 adalah...'
                : 'Sebuah toko memberi diskon 20% untuk buku seharga Rp50.000. Besar potongannya adalah...',
        options:
          num <= 2
            ? ['03.00', '03.12', '12.03', '06.00']
            : num === 3
              ? ['1/4', '2/4', '3/4', '4/4']
              : num === 5
                ? ['2/6', '3/4', '2/4', '1/6']
                : ['Rp5.000', 'Rp10.000', 'Rp15.000', 'Rp20.000'],
        correct: num <= 2 ? 'A' : num === 3 ? 'C' : num === 5 ? 'B' : 'B',
        hint:
          num <= 2
            ? 'Jarum panjang di angka 12 berarti menit ke-00 (tepat).'
            : num === 3
              ? '4 bagian dikurangi 1 bagian tersisa 3 bagian dari 4.'
              : num === 5
                ? 'Samakan penyebutnya ke per-4: 1/2 = 2/4.'
                : '20% sama dengan 20/100 dikali harga awal.',
        explanation:
          num <= 2
            ? 'Pukul 03.00 tepat.'
            : num === 3
              ? '4/4 - 1/4 = 3/4 bagian.'
              : num === 5
                ? '2/4 + 1/4 = 3/4.'
                : '20% × 50.000 = Rp10.000.',
      },
      {
        topic: `Bangun & Logika Kelas ${num} SD`,
        prompt: 'Bangun datar yang memiliki 4 sisi sama panjang dan 4 sudut siku-siku adalah...',
        options: ['Persegi panjang', 'Segitiga', 'Persegi', 'Trapesium'],
        correct: 'C',
        hint: 'Keempat sisinya identik dan semua sudutnya 90°.',
        explanation: 'Persegi memiliki 4 sisi sama panjang dan 4 sudut 90°.',
      },
      {
        topic: `Statistika Sederhana Kelas ${num} SD`,
        prompt: 'Dalam satu minggu, Budi membaca 2 halaman per hari. Total halaman yang dibaca dalam 5 hari adalah...',
        options: ['7 halaman', '8 halaman', '10 halaman', '12 halaman'],
        correct: 'C',
        hint: 'Kalikan 2 halaman dengan 5 hari.',
        explanation: '2 × 5 = 10 halaman.',
      },
    ]);

    const indoQ = buildGradeQuestions(`pub-${key}-ind`, [
      {
        topic: `Kalimat Efektif & Ejaan Kelas ${num} SD`,
        prompt: 'Penulisan huruf kapital yang tepat terdapat pada kalimat...',
        options: [
          'saya pergi ke malang bersama ayah.',
          'Saya pergi ke Malang bersama Ayah.',
          'Saya pergi ke malang bersama ayah.',
          'saya pergi ke Malang Bersama Ayah.',
        ],
        correct: 'B',
        hint: 'Huruf awal kalimat dan nama kota ditulis dengan huruf kapital.',
        explanation: 'Huruf pertama kalimat dan nama geografi (Malang) wajib kapital.',
      },
      {
        topic: `Gagasan Pokok Kelas ${num} SD`,
        prompt: 'Kalimat utama dalam sebuah paragraf biasanya memuat...',
        options: ['Ide pokok paragraf', 'Daftar pustaka', 'Judul buku', 'Nomor halaman'],
        correct: 'A',
        hint: 'Kalimat utama menjadi inti bahasan paragraf tersebut.',
        explanation: 'Ide pokok berada di dalam kalimat utama.',
      },
      {
        topic: `Kosakata Baku Kelas ${num} SD`,
        prompt: 'Antonim (lawan kata) dari kata "hemat" adalah...',
        options: ['Cermat', 'Rajin', 'Boros', 'Teliti'],
        correct: 'C',
        hint: 'Lawan dari sikap tidak menghambur-hamburkan uang atau sumber daya.',
        explanation: 'Hemat berlawanan arti dengan boros.',
      },
    ]);

    const ipasQ = buildGradeQuestions(`pub-${key}-ipas`, [
      {
        topic: `Sains & Lingkungan Kelas ${num} SD`,
        prompt:
          num <= 3
            ? 'Bagian tumbuhan yang berfungsi menyerap air dan zat hara dari tanah adalah...'
            : 'Perubahan wujud benda cair menjadi gas ketika air mendidih disebut...',
        options:
          num <= 3
            ? ['Daun', 'Akar', 'Bunga', 'Buah']
            : ['Membeku', 'Mencair', 'Menguap', 'Menyublim'],
        correct: num <= 3 ? 'B' : 'C',
        hint: num <= 3 ? 'Bagian ini tumbuh masuk ke dalam tanah.' : 'Air berubah menjadi uap air.',
        explanation:
          num <= 3
            ? 'Akar menyerap air dan mineral dari tanah serta menopang tumbuhan.'
            : 'Air cair yang dipanaskan terus-menerus akan menguap menjadi gas.',
      },
      {
        topic: `Energi & Gaya Kelas ${num} SD`,
        prompt: 'Sumber energi panas terbesar yang menyinari Bumi pada siang hari adalah...',
        options: ['Bulan', 'Matahari', 'Baterai', 'Lilin'],
        correct: 'B',
        hint: 'Benda langit di pusat tata surya kita.',
        explanation: 'Matahari memancarkan energi cahaya dan panas utama bagi kehidupan di Bumi.',
      },
      {
        topic: `Makhluk Hidup Kelas ${num} SD`,
        prompt: 'Tumbuhan hijau membuat makanannya sendiri dengan bantuan cahaya matahari melalui proses...',
        options: ['Respirasi', 'Fotosintesis', 'Transpirasi', 'Adaptasi'],
        correct: 'B',
        hint: 'Proses ini terjadi pada klorofil di daun.',
        explanation: 'Fotosintesis mengubah air dan CO₂ menjadi glukosa dan oksigen.',
      },
    ]);

    const pknQ = buildGradeQuestions(`pub-${key}-pkn`, [
      {
        topic: `Nilai Pancasila Kelas ${num} SD`,
        prompt: 'Bekerja sama membersihkan ruang kelas bersama teman-teman mencerminkan semangat...',
        options: ['Individualisme', 'Gotong royong', 'Persaingan tidak sehat', 'Acuh tak acuh'],
        correct: 'B',
        hint: 'Bekerja bersama untuk kepentingan bersama.',
        explanation: 'Gotong royong adalah ciri khas sila Persatuan Indonesia.',
      },
      {
        topic: `Aturan & Tanggung Jawab Kelas ${num} SD`,
        prompt: 'Jika kita menemukan barang teman yang terjatuh di halaman sekolah, sikap terbaik adalah...',
        options: ['Menyimpannya sendiri', 'Membiarkannya saja', 'Mengembalikannya kepada pemiliknya', 'Menjualnya'],
        correct: 'C',
        hint: 'Menunjukkan sikap jujur.',
        explanation: 'Mengembalikan barang milik orang lain melatih kejujuran sejak dini.',
      },
    ]);

    result = [
      makeSubjClone('matematika', `Matematika Kelas ${num} SD`, 'Matematika', `Bilangan, Geometri & Logika Kelas ${num} SD`, key, mathQ),
      makeSubjClone('bahasa-indonesia', `Bahasa Indonesia Kelas ${num} SD`, 'B. Indonesia', `Membaca Pemahaman & Kalimat Kelas ${num} SD`, key, indoQ),
      makeSubjClone('ipas', `IPAS & Sains Kelas ${num} SD`, 'IPAS / Sains', `Alam, Energi & Makhluk Hidup Kelas ${num} SD`, key, ipasQ),
      makeSubjClone('pendidikan-pancasila', `Pendidikan Pancasila Kelas ${num} SD`, 'Pancasila', `Karakter, Adab & Kebersamaan Kelas ${num} SD`, key, pknQ),
    ];
  } else if (key.startsWith('smp-')) {
    const num = Number(key.split('-')[1] || 7);
    const bioQ = buildGradeQuestions(`pub-${key}-bio`, [
      {
        topic: `Biologi & Sel Kelas ${num} SMP`,
        prompt:
          num === 7
            ? 'Urutan tingkat organisasi kehidupan dari yang paling sederhana hingga kompleks adalah...'
            : 'Pembelahan sel yang menghasilkan dua sel anak identik dengan jumlah kromosom sama dengan induknya adalah...',
        options:
          num === 7
            ? ['Sel - Jaringan - Organ - Sistem Organ - Organisme', 'Jaringan - Sel - Organ - Organisme', 'Organ - Sel - Jaringan - Sistem Organ', 'Organisme - Organ - Jaringan - Sel']
            : ['Meiosis', 'Mitosis', 'Amitosis', 'Fertilisasi'],
        correct: num === 7 ? 'A' : 'B',
        hint: num === 7 ? 'Dimulai dari unit terkecil makhluk hidup.' : 'Berperan dalam pertumbuhan dan perbaikan jaringan.',
        explanation:
          num === 7
            ? 'Sel berkumpul membentuk jaringan, jaringan membentuk organ, lalu sistem organ dan organisme.'
            : 'Mitosis menghasilkan 2 sel anakan diploid (2n) yang identik secara genetik.',
      },
      {
        topic: `Ekosistem & Genetika Kelas ${num} SMP`,
        prompt: 'Dalam ekosistem sawah, organisme yang berperan sebagai produsen adalah...',
        options: ['Belalang', 'Katak', 'Tanaman padi', 'Ular'],
        correct: 'C',
        hint: 'Organisme autotrof yang dapat berfotosintesis.',
        explanation: 'Tanaman padi menghasilkan energi kimia dari cahaya matahari sehingga disebut produsen.',
      },
      {
        topic: `Klasifikasi & Reproduksi Kelas ${num} SMP`,
        prompt: 'Penulisan nama ilmiah padi menurut tata nama binomial nomenklatur yang benar adalah...',
        options: ['oryza sativa', 'Oryza Sativa', 'Oryza sativa (cetak miring)', 'ORYZA SATIVA'],
        correct: 'C',
        hint: 'Kata pertama huruf besar (Genus), kata kedua huruf kecil (spesies), dan dicetak miring.',
        explanation: 'Aturan Binomial Nomenklatur: Genus kapital, spesies huruf kecil, miring/garis bawah.',
      },
    ]);

    const fisQ = buildGradeQuestions(`pub-${key}-fis`, [
      {
        topic: `Besaran, Gerak & Listrik Kelas ${num} SMP`,
        prompt:
          num === 7
            ? 'Satuan Sistem Internasional (SI) untuk massa dan suhu berturut-turut adalah...'
            : 'Pada rangkaian listrik berhambatan R = 6 Ω yang dialiri arus I = 2 A, tegangan listriknya adalah...',
        options:
          num === 7
            ? ['Gram dan Celsius', 'Kilogram dan Kelvin', 'Newton dan Joule', 'Kilogram dan Fahrenheit']
            : ['3 Volt', '4 Volt', '8 Volt', '12 Volt'],
        correct: num === 7 ? 'B' : 'D',
        hint: num === 7 ? 'Suhu mutlak SI bukan Celsius.' : 'Gunakan Hukum Ohm: V = I × R.',
        explanation:
          num === 7
            ? 'Satuan SI massa adalah kilogram (kg) dan suhu adalah kelvin (K).'
            : 'V = 2 A × 6 Ω = 12 Volt.',
      },
      {
        topic: `Energi & Usaha Kelas ${num} SMP`,
        prompt: 'Sebuah benda didorong dengan gaya 25 N hingga berpindah sejauh 4 meter. Usaha yang dilakukan adalah...',
        options: ['29 Joule', '75 Joule', '100 Joule', '125 Joule'],
        correct: 'C',
        hint: 'Rumus usaha: W = F × s.',
        explanation: 'W = 25 N × 4 m = 100 Joule.',
      },
    ]);

    const matQ = buildGradeQuestions(`pub-${key}-mat`, [
      {
        topic: `Aljabar & Persamaan Kelas ${num} SMP`,
        prompt:
          num === 7
            ? 'Jika 4x - 7 = 13, maka nilai x adalah...'
            : 'Akar-akar positif dari persamaan kuadrat x² - 9 = 0 adalah...',
        options: num === 7 ? ['3', '4', '5', '6'] : ['2', '3', '4', '9'],
        correct: num === 7 ? 'C' : 'B',
        hint: num === 7 ? 'Tambahkan kedua ruas dengan 7 lalu bagi 4.' : 'Faktorkan (x - 3)(x + 3) = 0.',
        explanation: num === 7 ? '4x = 20 sehingga x = 5.' : 'x² = 9 memiliki akar positif x = 3.',
      },
      {
        topic: `Geometri & Peluang Kelas ${num} SMP`,
        prompt: 'Sebuah dadu bersisi enam dilempar sekali. Peluang munculnya mata dadu genap adalah...',
        options: ['1/6', '1/3', '1/2', '2/3'],
        correct: 'C',
        hint: 'Angka genap pada dadu ada 3 buah: {2, 4, 6}.',
        explanation: 'P = 3/6 = 1/2.',
      },
    ]);

    result = [
      makeSubjClone('smp8-biologi-sel', `IPA Biologi Kelas ${num} SMP`, 'IPA Biologi', `Sel, Ekosistem & Genetika Kelas ${num} SMP`, key, bioQ),
      makeSubjClone('smp8-mekanika-fluida', `IPA Fisika Kelas ${num} SMP`, 'IPA Fisika', `Pengukuran, Energi & Listrik Kelas ${num} SMP`, key, fisQ),
      makeSubjClone('matematika', `Matematika Kelas ${num} SMP`, 'Matematika', `Aljabar, Geometri & Peluang Kelas ${num} SMP`, key, matQ),
    ];
  } else {
    // SMA 10-12
    const num = Number(key.split('-')[1] || 10);
    const matSmaQ = buildGradeQuestions(`pub-${key}-mat`, [
      {
        topic: `Eksponen, Matriks & Kalkulus Kelas ${num} SMA`,
        prompt:
          num === 10
            ? 'Nilai dari ²log 16 + ³log 9 adalah...'
            : num === 11
              ? 'Turunan pertama fungsi f(x) = 4x³ - 2x + 5 adalah...'
              : 'Hasil dari integral tentu ∫₀² 3x² dx adalah...',
        options:
          num === 10
            ? ['4', '5', '6', '7']
            : num === 11
              ? ['12x² - 2', '12x² + 5', '4x² - 2', '8x² - 2']
              : ['4', '6', '8', '12'],
        correct: num === 10 ? 'C' : num === 11 ? 'A' : 'C',
        hint:
          num === 10
            ? 'Ingat 2⁴ = 16 dan 3² = 9.'
            : num === 11
              ? 'Turunan axⁿ adalah a·n·xⁿ⁻¹.'
              : 'Antiturunan 3x² adalah x³.',
        explanation:
          num === 10
            ? '²log 16 = 4 dan ³log 9 = 2, maka 4 + 2 = 6.'
            : num === 11
              ? 'f\'(x) = 4·3x² - 2 = 12x² - 2.'
              : '[x³]₀² = 2³ - 0³ = 8.',
      },
      {
        topic: `Fungsi & Statistika Kelas ${num} SMA`,
        prompt: 'Jika f(x) = 3x - 4 dan g(x) = x + 2, maka nilai (f ∘ g)(3) adalah...',
        options: ['9', '11', '13', '15'],
        correct: 'B',
        hint: 'Hitung g(3) dahulu, lalu masukkan ke f.',
        explanation: 'g(3) = 5, kemudian f(5) = 3(5) - 4 = 11.',
      },
    ]);

    const sainsSmaQ = buildGradeQuestions(`pub-${key}-sains`, [
      {
        topic: `Fisika & Kimia Terpadu Kelas ${num} SMA`,
        prompt:
          num === 10
            ? 'Konfigurasi elektron atom Karbon (nomor atom 6) menurut kulit Bohr adalah...'
            : 'Dua buah vektor gaya tegak lurus masing-masing 6 N dan 8 N bekerja pada satu titik. Resultan gayanya adalah...',
        options:
          num === 10
            ? ['2, 4', '2, 6', '2, 8', '4, 2']
            : ['10 N', '12 N', '14 N', '48 N'],
        correct: 'A',
        hint:
          num === 10
            ? 'Kulit pertama (K) maksimal 2 elektron, sisanya di kulit L.'
            : 'Gunakan rumus Pythagoras R = √(F₁² + F₂²).',
        explanation:
          num === 10
            ? 'Z = 6 -> kulit K = 2, kulit L = 4.'
            : 'R = √(6² + 8²) = √100 = 10 N.',
      },
      {
        topic: `Biologi Molekuler Kelas ${num} SMA`,
        prompt: 'Organel sel eukariotik yang berperan utama sebagai penghasil energi ATP melalui respirasi sel adalah...',
        options: ['Ribosom', 'Mitokondria', 'Lisosom', 'Badan Golgi'],
        correct: 'B',
        hint: 'Sering dijuluki sebagai "powerhouse of the cell".',
        explanation: 'Mitokondria menjalankan siklus Krebs dan fosforilasi oksidatif menghasilkan ATP.',
      },
    ]);

    const indoSmaQ = buildGradeQuestions(`pub-${key}-ind`, [
      {
        topic: `Penalaran Teks & SNBT Kelas ${num} SMA`,
        prompt: 'Struktur teks argumentasi yang menyajikan data, alasan logis, dan bukti pendukung berada pada bagian...',
        options: ['Orientasi', 'Tubuh argumen', 'Koda', 'Abstrak'],
        correct: 'B',
        hint: 'Bagian inti tempat penulis membuktikan tesisnya.',
        explanation: 'Tubuh argumen memuat alasan dan bukti empiris untuk memperkuat pernyataan pendapat.',
      },
    ]);

    result = [
      makeSubjClone('matematika', `Matematika Kelas ${num} SMA`, 'Matematika SMA', `Aljabar, Fungsi & Persiapan SNBT Kelas ${num}`, key, matSmaQ),
      makeSubjClone('ipas', `Sains Terpadu Kelas ${num} SMA`, 'Sains SMA', `Fisika, Kimia & Biologi Kelas ${num} SMA`, key, sainsSmaQ),
      makeSubjClone('bahasa-indonesia', `Literasi & Penalaran Kelas ${num} SMA`, 'Literasi SMA', `Pemahaman Teks & Argumentasi Kelas ${num}`, key, indoSmaQ),
    ];
  }

  PUBLIC_GRADE_SUBJECT_CACHE.set(key, result);
  return result;
}
