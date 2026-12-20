/* =========================================================
   ملف الإعدادات المركزي — دورة بداية الشتوية
   كل ما يتغير من دورة لأخرى موجود هنا فقط.
   ========================================================= */
window.CONFIG = {
  /* ---------- الإصدار ---------- */
  issuing: {
    open: true,                       // true = الإصدار مفتوح، false = مغلق
    start: "2026-12-20T00:00",        // بداية الإصدار (توقيت برلين)
    end:   "2027-01-31T23:59",        // نهاية الإصدار (توقيت برلين)
    timezone: "Europe/Berlin"
  },

  /* ---------- بيانات الدورة ---------- */
  course: {
    ar: "دورة بداية الشتوية",
    de: "Bidāyah – Winterseminar",
    sheikhAr: "الشيخ د. صهيب الزعبي – أبو عاصم",
    sheikhDe: "Sheikh SUHAIB ALZOBI – Abu Asem",
    placeAr: "مسجد الصحابة – هامبورغ",
    placeDe: "Assahaba Moschee – Hamburg",
    datesAr: "١٨–٢٠ ديسمبر ٢٠٢٦",
    datesDe: "18.–20. Dezember 2026"
  },

  /* ---------- المتون (الترتيب هنا هو ترتيبها في الشهادة) ---------- */
  texts: [
    {
      id: 1,
      ar: "مقدمة ابن أبي زيد القيرواني في الاعتقاد",
      de: "Die Muqaddimah des Ibn Abī Zayd al-Qayrawānī",
      tagAr: "العقيدة", tagDe: "Glaubenslehre",
      cert: "مقدمة ابن أبي زيد القيرواني في الاعتقاد"
    },
    {
      id: 2,
      ar: "المنظومة البيقونية",
      de: "Das Gedicht al-Bayqūniyyah",
      tagAr: "مصطلح الحديث", tagDe: "Hadithwissenschaft",
      cert: "المنظومة البيقونية"
    },
    {
      id: 3,
      ar: "مختارات من مختصر منهاج القاصدين",
      de: "Auszüge aus Muḫtaṣar Minhāǧ al-Qāṣidīn",
      subAr: "كتاب العلم وفضله وما يتعلق به",
      subDe: "Das Buch des Wissens, seines Vorzugs und dessen, was damit zusammenhängt",
      tagAr: "التزكية", tagDe: "Reinigung der Seele",
      cert: "مختارات من كتاب العلم وفضله وما يتعلق به من مختصر منهاج القاصدين",
      /* الفصول كما وردت في ملف المتون (Begleitheft) — احذف ما لم يُشرح */
      chapters: [
        { ar: "فصل في حكم طلب العلم",            de: "Über das Urteil des Suchens nach Wissen" },
        { ar: "فصل في علم المعاملة",              de: "Über das Wissen des Umgangs" },
        { ar: "فصل في أقسام العلوم المحمودة",     de: "Über die Arten der lobenswerten Wissenschaften" },
        { ar: "فصل في المناظرة المذمومة",         de: "Über das tadelnswerte Streitgespräch" },
        { ar: "فصل في آداب المعلم والمتعلم",      de: "Über die Verhaltensregeln des Lehrers und des Lernenden" },
        { ar: "فصل في آفات العلم، وبيان علماء السوء وعلماء الآخرة", de: "Über die Gefahren des Wissens, die schlechten Gelehrten und die Gelehrten des Jenseits" }
      ]
    }
  ],

  /* ---------- نص الشهادة ---------- */
  certificate: {
    bismillah: "بسم الله الرحمن الرحيم",
    title: "شهادة حضور",
    opening: "الحمد لله رب العالمين، والصلاة والسلام على رسوله الأمين، وعلى آله وصحبه أجمعين، وبعد:",
    nameLabel: "فإنّ الأخ/الأخت:",
    attended: "قد حضر/حضرت دورة بداية الشتوية التي أقامها فضيلة الشيخ الدكتور صهيب الزعبي – أبو عاصم – حفظه الله، في مسجد الصحابة بمدينة هامبورغ في ألمانيا، من ١٨ إلى ٢٠ ديسمبر ٢٠٢٦م،",
    textsLabel: "والتي اشتملت على المتون التالية:",
    advice: "ونوصي الأخ/الأخت بتقوى الله تعالى في جميع الأحوال، والإخلاص له في جميع الأعمال، والتوكل عليه وحده، والاستقامة على دينه، والجدّ في طلب العلم وتحصيله والعمل به.",
    issuedLabel: "حُرِّر بتاريخ:",
    issueDate: "2026-12-20",          // تاريخ التحرير الثابت في الشهادة (يُكتب بالهجري)
    sheikhRole: "المُلقي",
    sheikhLabel: "د. صهيب الزعبي – أبو عاصم",
    stampLabel: "ختم مركز بداية",
    note: "ملاحظة: لا تُعدّ هذه الشهادة تزكيةً لحاملها، ولا إجازةً علمية.",
    showSignature: true,
    showStamp: true,
    germanPage: false
  },

  fileName: "Bidayah-Teilnahmebescheinigung.pdf",

  /* ---------- البريد الإلكتروني (يُقرأ في الخادم فقط) ---------- */
  email: {
    enabled: false,                   // false = لا حقل بريد ولا إرسال (التنزيل المباشر فقط)
    senderName: "Bidāyah – مركز بداية",
    subject: "شهادة حضورك | دورة بداية الشتوية 2026 / Deine Teilnahmebescheinigung | Bidāyah-Winterseminar 2026",
    bodyAr: [
      "السلام عليكم ورحمة الله وبركاته،",
      "جزاك الله خيرًا على حضورك دورة بداية الشتوية مع فضيلة الشيخ د. صهيب الزعبي – أبو عاصم، في مسجد الصحابة بهامبورغ.",
      "تجد شهادة حضورك مرفقة بهذه الرسالة.",
      "نسأل الله أن ينفعك بما تعلّمت، وأن يجعله خالصًا لوجهه الكريم."
    ],
    bodyDe: [
      "As-salāmu ʿalaikum wa raḥmatullāhi wa barakātuh,",
      "vielen Dank für deine Teilnahme am Bidāyah-Winterseminar mit Sheikh SUHAIB ALZOBI – Abu Asem in der Assahaba Moschee in Hamburg.",
      "Im Anhang findest du deine Teilnahmebescheinigung.",
      "Möge Allah dir mit dem Gelernten Nutzen schenken."
    ],
    signature: "مركز بداية · Bidāyah"
  }
};
