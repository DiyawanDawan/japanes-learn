-- ============================================================================
-- Sprint 13: Perbaikan & Sinkronisasi Pra-Verifikasi (Hasil Audit 3-Arah)
-- 100% Idempoten (BEGIN ... COMMIT) — Nol Duplikasi Bank, Patuh RBAC
-- ============================================================================

BEGIN;

-- 1. Sinkronisasi Arti Gabungan 29 Kata Polisemi/Homonim di "HiraganaWord"
UPDATE "HiraganaWord" SET "meaningId" = 'Gula; Nama keluarga Jepang peringkat ke-1 (佐藤)' WHERE "languageId" = 'lang-ja' AND "word" = 'さとう';
UPDATE "HiraganaWord" SET "meaningId" = 'Bangun tidur (起きます); Meletakkan, menaruh (置きます)' WHERE "languageId" = 'lang-ja' AND "word" = 'おきます';
UPDATE "HiraganaWord" SET "meaningId" = 'Sumpit (はし); Jembatan (橋)' WHERE "languageId" = 'lang-ja' AND "word" = 'はし';
UPDATE "HiraganaWord" SET "meaningId" = 'Kertas (紙); Rambut (髪)' WHERE "languageId" = 'lang-ja' AND "word" = 'かみ';
UPDATE "HiraganaWord" SET "meaningId" = 'Bunga (花); Hidung (鼻)' WHERE "languageId" = 'lang-ja' AND "word" = 'はな';
UPDATE "HiraganaWord" SET "meaningId" = 'Datang (来ます); Memakai pakaian atasan (着ます)' WHERE "languageId" = 'lang-ja' AND "word" = 'きます';
UPDATE "HiraganaWord" SET "meaningId" = 'Mendengar; Bertanya (聞きます)' WHERE "languageId" = 'lang-ja' AND "word" = 'ききます';
UPDATE "HiraganaWord" SET "meaningId" = 'Memotret (撮ります); Mengambil; Bertambah usia (取ります)' WHERE "languageId" = 'lang-ja' AND "word" = 'とります';
UPDATE "HiraganaWord" SET "meaningId" = 'Menelepon; Memakai kacamata (かけます)' WHERE "languageId" = 'lang-ja' AND "word" = 'かけます';
UPDATE "HiraganaWord" SET "meaningId" = 'Bermain alat musik senar/piano (弾きます); Menarik (引きます)' WHERE "languageId" = 'lang-ja' AND "word" = 'ひきます';
UPDATE "HiraganaWord" SET "meaningId" = 'Mengirim; Mengantar orang (送ります)' WHERE "languageId" = 'lang-ja' AND "word" = 'おくります';
UPDATE "HiraganaWord" SET "meaningId" = 'Beristirahat, libur; Tidak masuk kerja/sekolah (休みます)' WHERE "languageId" = 'lang-ja' AND "word" = 'やすみます';
UPDATE "HiraganaWord" SET "meaningId" = 'Ada (benda mati), mempunyai; Diadakan/diselenggarakan' WHERE "languageId" = 'lang-ja' AND "word" = 'あります';
UPDATE "HiraganaWord" SET "meaningId" = 'Ada (makhluk hidup), mempunyai anak/keluarga; Tinggal' WHERE "languageId" = 'lang-ja' AND "word" = 'います';
UPDATE "HiraganaWord" SET "meaningId" = 'Keluar (kedai/kembalian); Tamat/lulus universitas (出ます)' WHERE "languageId" = 'lang-ja' AND "word" = 'でます';
UPDATE "HiraganaWord" SET "meaningId" = 'Masuk (kedai/universitas); Mandi berendam (入ります)' WHERE "languageId" = 'lang-ja' AND "word" = 'はいります';
UPDATE "HiraganaWord" SET "meaningId" = 'Minum (air/minuman keras); Minum obat (飲みます)' WHERE "languageId" = 'lang-ja' AND "word" = 'のみます';
UPDATE "HiraganaWord" SET "meaningId" = 'Mengerjakan, melakukan; Memakai dasi/aksesori' WHERE "languageId" = 'lang-ja' AND "word" = 'します';
UPDATE "HiraganaWord" SET "meaningId" = 'Mengganti, menukar (換えます); Mengubah (変えます)' WHERE "languageId" = 'lang-ja' AND "word" = 'かえます';
UPDATE "HiraganaWord" SET "meaningId" = 'Sekarang (今); Ruang tamu/keluarga (居間)' WHERE "languageId" = 'lang-ja' AND "word" = 'いま';
UPDATE "HiraganaWord" SET "meaningId" = 'Lantai - (階); Satuan frekuensi kali (回); Kerang laut (貝)' WHERE "languageId" = 'lang-ja' AND "word" = 'かい';
UPDATE "HiraganaWord" SET "meaningId" = 'Cara ~ (方); Bahu, pundak (肩)' WHERE "languageId" = 'lang-ja' AND "word" = 'かた';
UPDATE "HiraganaWord" SET "meaningId" = 'Dari ~; Karena ~, sebab ~' WHERE "languageId" = 'lang-ja' AND "word" = 'から';
UPDATE "HiraganaWord" SET "meaningId" = 'Jam -, pukul - (時); Huruf, aksara (字)' WHERE "languageId" = 'lang-ja' AND "word" = 'じ';
UPDATE "HiraganaWord" SET "meaningId" = 'Malam (晩); Nomor - (番)' WHERE "languageId" = 'lang-ja' AND "word" = 'ばん';
UPDATE "HiraganaWord" SET "meaningId" = 'Mata (目); Yang ke- / urutan (―目)' WHERE "languageId" = 'lang-ja' AND "word" = 'め';
UPDATE "HiraganaWord" SET "meaningId" = 'Sudah; ~ lagi (tambahan)' WHERE "languageId" = 'lang-ja' AND "word" = 'もう';
UPDATE "HiraganaWord" SET "meaningId" = 'Itu (jauh dari keduanya); Ah? Loh? (heran)' WHERE "languageId" = 'lang-ja' AND "word" = 'あれ';
UPDATE "HiraganaWord" SET "meaningId" = 'Terbang (飛ぶ); Meloncat (跳ぶ)' WHERE "languageId" = 'lang-ja' AND "word" = 'とぶ';

-- 2. Normalisasi "IMC" -> "アイエムシー" pada 5 baris audio_text (Bab 1–3) agar TTS ja-JP mulus
UPDATE "topic_materials" SET "audio_text" = 'ミラーさんは アイエムシーの しゃいんです。', "updated_at" = CURRENT_TIMESTAMP WHERE "id" = 'tm-ja-mnn1-b01-g1-3-02';
UPDATE "topic_materials" SET "audio_text" = 'ミラーさんは アイエムシーの しゃいんです。', "updated_at" = CURRENT_TIMESTAMP WHERE "id" = 'tm-ja-mnn1-b01-rev-4-03';
UPDATE "topic_materials" SET "audio_text" = 'ミラーさんは アイエムシーの しゃいんですか。はい、アイエムシーの しゃいんです。', "updated_at" = CURRENT_TIMESTAMP WHERE "id" = 'tm-ja-mnn1-b02-g1-4-02';
UPDATE "topic_materials" SET "audio_text" = 'ミラーさんは アイエムシーの しゃいんです。', "updated_at" = CURRENT_TIMESTAMP WHERE "id" = 'tm-ja-mnn1-b02-rev-3-03';
UPDATE "topic_materials" SET "audio_text" = 'ミラーさんは アイエムシーの しゃいんです。', "updated_at" = CURRENT_TIMESTAMP WHERE "id" = 'tm-ja-mnn1-b03-g1-4-03';

-- 3. Rapikan exercise_types pada 4 segmen campuran word+sentence Sprint 2 (Bab 1–2)
UPDATE "section_topics" SET "exercise_types" = ARRAY['multiple_choice', 'review_quiz']::TEXT[], "updated_at" = CURRENT_TIMESTAMP WHERE "id" = 'top-ja-mnn1-b01-v2-3';
UPDATE "section_topics" SET "exercise_types" = ARRAY['audio_card', 'multiple_choice']::TEXT[], "updated_at" = CURRENT_TIMESTAMP WHERE "id" = 'top-ja-mnn1-b01-v3-1';
UPDATE "section_topics" SET "exercise_types" = ARRAY['review_quiz', 'multiple_choice']::TEXT[], "updated_at" = CURRENT_TIMESTAMP WHERE "id" = 'top-ja-mnn1-b02-v3-4';
UPDATE "section_topics" SET "exercise_types" = ARRAY['review_quiz', 'multiple_choice']::TEXT[], "updated_at" = CURRENT_TIMESTAMP WHERE "id" = 'top-ja-mnn1-b02-rev-3';

-- 4a. Tambah kalimat <練習 C> Bab 13: おなかが すきました。 (PDF hal. 104) ke ReadingSentence & sec-ja-mnn1-b13-s1
INSERT INTO "ReadingSentence" ("id", "languageId", "sentence", "romaji", "phonetic", "meaningId", "script", "level", "order", "updatedAt")
VALUES ('rs-ja-mnn1-b13-s-10', 'lang-ja', 'おなかが すきました。', 'onaka ga sukimashita', NULL, 'Saya lapar. (Perut saya kosong.)', 'hiragana', 1, 2499, CURRENT_TIMESTAMP)
ON CONFLICT ("languageId", "sentence") DO UPDATE SET "romaji" = EXCLUDED."romaji", "meaningId" = EXCLUDED."meaningId", "updatedAt" = CURRENT_TIMESTAMP;
UPDATE "section_topics" SET "title" = 'Kalimat 13 (<練習 C>) & Remember', "updated_at" = CURRENT_TIMESTAMP WHERE "id" = 'top-ja-mnn1-b13-s1-4';
UPDATE "topic_materials" SET "word_id" = NULL, "sentence_id" = (SELECT "id" FROM "ReadingSentence" WHERE "languageId" = 'lang-ja' AND "sentence" = 'おなかが すきました。' LIMIT 1), "expression" = 'おなかが すきました。', "content_type" = 'sentence', "reading" = 'onaka ga sukimashita', "meaning" = 'Saya lapar. (Perut saya kosong.)', "example_note" = 'Ungkapan <練習 C> (Hal. 83 / PDF 104): dipakai dalam bentuk lampau untuk menyatakan sedang lapar', "audio_text" = 'おなかが すきました。', "updated_at" = CURRENT_TIMESTAMP WHERE "id" = 'tm-ja-mnn1-b13-s1-4-01';

-- 4b. Lengkapi catatan 8 bahasa sekunder (PDF hal. 34) di guidebook_text Unit 9 (cu-ja-mnn1-b01-1)
UPDATE "curriculum_units" SET "guidebook_text" = '【18 Tokoh Tetap Minna no Nihongo I (Hal. xii–xiii / PDF 13–14)】
Mike Miller (AS, karyawan IMC) • Sato Keiko (Jepang, karyawan IMC) • Jose Santos (Brasil, karyawan Brazil Air) • Maria Santos (Brasil, ibu rumah tangga) • Karina (Indonesia, mahasiswi Univ. Fuji) • Wang Xue (Cina, dokter RS Kobe) • Yamada Ichiro (Jepang, karyawan IMC) • Yamada Tomoko (Jepang, pegawai bank) • Matsumoto Tadashi (Jepang, kepala bagian IMC) • Matsumoto Yoshiko (Jepang, ibu rumah tangga) • Kimura Izumi (Jepang, penyiar) • Karl Schmidt (Jerman, teknisi Power Elektro) • John Watt (Inggris, dosen Univ. Sakura) • Lee Jin Ju (Korea, peneliti AKC) • Teresa Santos (Brasil, SD 9 thn) • Yamada Taro (Jepang, SD 8 thn) • Gupta (India, karyawan IMC) • Thawaphon (Thailand, siswa sekolah bahasa Jepang).
【Organisasi & Tempat Fiksi Bab 1 (Hal. 11 / PDF 32)】 IMC (perusahaan perangkat lunak), パワー電気 (Power Elektro), ブラジルエアー (Brazil Air), AKC (Institut Riset Asia), 神戸病院 (RS Kobe), さくら大学 (Univ. Sakura), 富士大学 (Univ. Fuji).
【8 Bahasa Sekunder Tambahan (Hal. 13 / PDF 34)】 イタリア語 (Italia) • ペルシア語 (Persia) • ヒンディー語 (Hindi) • タイ語 (Thailand) • フィリピノ語 (Filipino) • ベトナム語 (Vietnam) • マレーシア語 (Malaysia) • ロシア語 (Rusia).', "updated_at" = CURRENT_TIMESTAMP WHERE "id" = 'cu-ja-mnn1-b01-1';

-- 4c. Lengkapi sinonim resmi 内閣総理大臣 pada しゅしょう (Bab 21 Ref & Review)
UPDATE "topic_materials" SET "example_note" = 'Kepala pemerintahan negara (PDF hal. 154) • Sinonim resmi: 内閣総理大臣 (ないかくそうりだいじん)', "updated_at" = CURRENT_TIMESTAMP WHERE "id" = 'tm-ja-mnn1-b21-r1-2-01';
UPDATE "topic_materials" SET "example_note" = 'Review Bab 21 Ref: Perdana Menteri • Sinonim resmi: 内閣総理大臣 (ないかくそうりだいじん)', "updated_at" = CURRENT_TIMESTAMP WHERE "id" = 'tm-ja-mnn1-b21-rev-1-03';

COMMIT;
