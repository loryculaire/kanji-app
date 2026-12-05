/** Liste de kanji d'un manuel, leçon par leçon, proposée comme raccourci dans l'éditeur de sélection. */
export interface BookLesson {
  /** Libellé court, unique dans le livre (« Leçon 1 »). */
  label: string;
  /** Thème de la leçon, tel qu'imprimé dans le manuel. */
  topic: string;
  kanji: string[];
}

export interface Book {
  id: string;
  /** Nom de l'onglet. */
  name: string;
  /** Titre complet du manuel. */
  title: string;
  lessons: BookLesson[];
}

const lesson = (label: string, topic: string, kanji: string): BookLesson => ({ label, topic, kanji: [...kanji] });

/** 『漢字たまご 初級』 : liste des kanji présentés (提出漢字), leçons 1 à 15. */
export const KANJI_TAMAGO_SHOKYU: Book = {
  id: 'kanji-tamago-shokyu',
  name: 'Kanji Tamago',
  title: '漢字たまご 初級',
  lessons: [
    lesson('Leçon 1', 'どうぞよろしく！', '私人才学生校日本語'),
    lesson('Leçon 2', '買い物', '一二三四五六七八九十百千万円'),
    lesson('Leçon 3', 'いつ、どこで？', '月火水木金土曜何年時間分'),
    lesson('Leçon 4', '新しい町で', '東京名前国男女区市'),
    lesson('Leçon 5', '楽しい週末', '先週毎午後見食飲買物行休'),
    lesson('Leçon 6', '一緒に！', '今来帰会社聞読書話'),
    lesson('Parties de kanji', '漢字のパーツ', '寺言貝田力門'),
    lesson('Leçon 7', '何を食べる？', '肉料理野半大小'),
    lesson('Leçon 8', '家族のこと', '家族父母兄弟姉妹犬高長短'),
    lesson('Leçon 9', '好きなこと', '好歌音楽車映画旅海外'),
    lesson('Leçon 10', '待ち合わせ', '駅上下地図館右左道'),
    lesson('Leçon 11', '何時に、何をする？', '起歩乗始終勉強朝昼夜'),
    lesson('Leçon 12', '病気のとき', '体目耳口歯病院薬局'),
    lesson('Leçon 13', '旅行に行こう', '世界春夏秋冬早夕予約光'),
    lesson('Leçon 14', '気をつけて！', '入出持立使用中新古注意止'),
    lesson('Leçon 15', 'どんなニュース？', '天気雨台風多低度交通死'),
  ],
};

export const BOOKS: Book[] = [KANJI_TAMAGO_SHOKYU];
