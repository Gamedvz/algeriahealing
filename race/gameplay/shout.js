// What runners shout. SAY is for the Say button; the others come by themselves when something happens to somebody.
export const SAY = ['وين راك رايح؟', 'استناني خويا!', 'بالعقل عليك!', 'الحق فيا إذا تقدر!', 'نورمال!', 'يا لطيف!', 'خلي الطريق!', 'واش هذا السلحفاة؟'];
const any = L => L[Math.floor(Math.random() * L.length)];
// [who says it, lines]
const LINES = {
  rides: [['who', ['هيا يا طاكسي!', 'طلعني خويا!', 'ازرب يا حصاني!']], ['on', ['انزل من فوقي!', 'يا ظهري!']]], 'thrown off': [['who', ['طيحتني!', 'آي يا يما!']]], splashes: [['on', ['الماء بارد!', 'وليت دوش!']]], flattens: [['on', ['وليت مطلوع!', 'وليت بيتزا!']]],
  drums: [['who', ['هيا نشطحو!']]], grows: [['who', ['أنا الكبير هنا!']]], swaps: [['on', ['وين راني؟!']], ['who', ['بدلنا البلاصة!']]], hat: [['on', ['ما نشوف والو!', 'شكون طفا الضو؟']]], floats: [['who', ['راني طاير!', 'سلام من الفوق!']]], bounces: [['who', ['هوبا!', 'يا سلام!']]],
  steals: [['who', ['هات هنا!', 'هذي تاعي!']], ['on', ['سراق! سراق!']]], shrinks: [['who', ['وليت نملة!', 'علاه راني صغير؟']]], traps: [['on', ['خرجوني من هنا!', 'راني في صابونة!']]], rockets: [['who', ['ابعدوا من الطريق!', 'صاروخ!']]], bumps: [['on', ['شكون هذا؟!']]], blocks: [['who', ['خمسة في عينيك!']]],
  'slipper hits': [['on', ['كلاكيطة تاع يما!', 'آي راسي!']]], 'axe hits': [['on', ['واش درتلك؟']]], 'lasso catches': [['on', ['اطلقني!']], ['who', ['حكمتك!']]], 'knocked down': [['who', ['آي آي آي!', 'شكون حط هذي هنا؟']]], finish: [['who', ['وصلت!', 'أتاي من فضلك!']]],
};
export const reply = l => { const out = []; for (const [k, L] of LINES[l.kind] || []) if (l[k]) out.push([l[k], any(L)]); return out; };
