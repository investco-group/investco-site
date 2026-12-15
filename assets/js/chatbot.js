/*
 * INVESTCO GROUP site assistant (chat bot).
 *
 * Two modes:
 *  - AI mode: when CHAT_ENDPOINT is set, questions go to a small Cloudflare
 *    Worker (tools/chatbot-worker/) that asks Claude, using only the group's
 *    own information. The API key lives in the Worker, never in this file.
 *  - Built-in mode: when CHAT_ENDPOINT is empty, or the Worker can't be
 *    reached, answers come from the knowledge base below (the same facts that
 *    are on the site: companies, FAQ, certificates, contact details).
 *
 * Visitors can leave their name and phone/email at any point; the enquiry and
 * the conversation are sent to info@investco-group.com through Web3Forms,
 * the same service as the contact form.
 */
(function () {
    "use strict";

    var CHAT_ENDPOINT = ""; // e.g. "https://investco-chat.<account>.workers.dev/chat"
    var WEB3FORMS_KEY = "c78029fc-db27-48c9-861f-4c2f2b2a76e0";
    var TIMEOUT_MS = 20000;
    var TEASER_KEY = "investco_chat_teaser";

    /* ---------------------------------------------------------------- text */
    var UI = {
        ar: {
            open: "افتح المساعد",
            close: "إغلاق المساعد",
            title: "مساعد INVESTCO",
            sub: "اسألني عن شركاتنا وخدماتنا",
            placeholder: "اكتب سؤالك هنا…",
            send: "إرسال",
            note: "مساعد آلي وقد يخطئ أحيانًا. للتأكيد تواصل مع فريقنا.",
            teaser: "مرحبًا! كيف نقدر نساعدك؟",
            welcome:
                "أهلًا وسهلًا بك في INVESTCO GROUP. أنا المساعد الآلي للمجموعة، أجيبك عن شركاتنا الست وخدماتها، وأوصل طلبك لفريقنا. بماذا أساعدك؟",
            lead: "تواصل مع فريقنا",
            leadIntro: "اترك بياناتك وسيتواصل معك فريقنا في أقرب وقت.",
            name: "الاسم",
            contact: "رقم الهاتف أو البريد الإلكتروني",
            msg: "كيف يمكننا مساعدتك؟ (اختياري)",
            submit: "أرسل",
            sending: "جارٍ الإرسال…",
            sent: "شكرًا لك! وصلت رسالتك إلى فريقنا وسنتواصل معك قريبًا.",
            failed: "تعذّر الإرسال الآن. يمكنك مراسلتنا على info@investco-group.com أو الاتصال على ‎+962 79 534 0107.",
            invalid: "يرجى كتابة الاسم ورقم هاتف أو بريد إلكتروني صحيح.",
            more: "اعرف المزيد",
            typing: "المساعد يكتب",
            companies: "شركاتنا",
        },
        en: {
            open: "Open the assistant",
            close: "Close the assistant",
            title: "INVESTCO Assistant",
            sub: "Ask me about our companies and services",
            placeholder: "Type your question…",
            send: "Send",
            note: "An automated assistant that can make mistakes. Please confirm with our team.",
            teaser: "Hello! How can we help?",
            welcome:
                "Welcome to INVESTCO GROUP. I'm the group's automated assistant: I can tell you about our six companies and their services, and pass your request to our team. How can I help?",
            lead: "Talk to our team",
            leadIntro: "Leave your details and our team will get back to you soon.",
            name: "Name",
            contact: "Phone number or email",
            msg: "How can we help? (optional)",
            submit: "Send",
            sending: "Sending…",
            sent: "Thank you! Your message has reached our team and we'll be in touch soon.",
            failed: "We couldn't send it right now. Please email info@investco-group.com or call +962 79 534 0107.",
            invalid: "Please enter your name and a valid phone number or email.",
            more: "Learn more",
            typing: "The assistant is typing",
            companies: "Our companies",
        },
    };

    /* ------------------------------------------------------ knowledge base */
    var CO = {
        cert: { name: "INVESTCO Cert", href: "/sector-certification.html", keys: ["cert", "شهاد", "ايزو", "iso", "اعتماد", "جوده", "quality", "certif", "تدقيق", "audit", "مطابق"] },
        tech: { name: "INVESTCO Tech", href: "/sector-technology.html", keys: ["tech", "تكنولوج", "تقني", "برمج", "مواقع", "موقع الكتروني", "تطبيق", "سحاب", "سيبران", "software", "website", "web", "cloud", "cyber", "digital", "رقمي", "it "] },
        mark: { name: "INVESTCO Mark", href: "/sector-marketing.html", keys: ["mark", "تسويق", "اعلان", "علامه تجاريه", "براند", "سوشال", "سوشيال", "تواصل الاجتماعي", "حملات", "marketing", "brand", "social", "campaign", "ads", "محتوى", "content"] },
        safe: { name: "INVESTCO Safe", href: "/sector-safety.html", keys: ["safe", "سلامه", "صحه مهنيه", "الصحه والسلامه", "اسعاف", "طوارئ", "مخاطر", "safety", "health", "first aid", "risk", "hse", "ohs"] },
        fnb: { name: "INVESTCO F&B", href: "/sector-food.html", keys: ["f&b", "fnb", "اغذيه", "مشروبات", "مطعم", "مطاعم", "كافيه", "مقهى", "ضيافه", "امتياز", "فرانشايز", "قائمه طعام", "منيو", "food", "beverage", "restaurant", "cafe", "franchise", "menu", "hospitality"] },
        trade: { name: "INVESTCO Trade", href: "/sector-trade.html", keys: ["trade", "تجار", "توريد", "توزيع", "استيراد", "تصدير", "سلاسل", "منتجات", "import", "export", "supply", "distribut", "trading", "products"] },
    };

    var OVERVIEW = {
        cert: {
            ar: "INVESTCO Cert متخصصة في الشهادات والجودة: حلول الاعتماد وإدارة الجودة وضمان المطابقة للمعايير المحلية والدولية، مثل ISO 9001 وISO 14001 وISO 45001 وISO/IEC 27001 وISO 22000 وHACCP وHALAL وغيرها. نرافقك من التقييم الأولي حتى إصدار الشهادة.",
            en: "INVESTCO Cert specialises in certification and quality: accreditation, quality management and conformity with local and international standards such as ISO 9001, ISO 14001, ISO 45001, ISO/IEC 27001, ISO 22000, HACCP, HALAL and more. We support you from the first assessment to issuing the certificate.",
        },
        tech: {
            ar: "INVESTCO Tech تقدم خدمات تقنية وحلولًا رقمية: تطوير البرمجيات والمواقع، والحلول السحابية، والأمن السيبراني، ودعم التحوّل الرقمي للمنشآت، مع دعم فني مستمر بعد التسليم.",
            en: "INVESTCO Tech offers technology services and digital solutions: software and web development, cloud solutions, cybersecurity and support for digital transformation, with ongoing technical support after delivery.",
        },
        mark: {
            ar: "INVESTCO Mark تبني استراتيجيات تسويق متكاملة: هوية العلامة التجارية، وإدارة المحتوى والحملات الرقمية على وسائل التواصل، وبحوث السوق والإنتاج الإعلامي الاحترافي.",
            en: "INVESTCO Mark builds integrated marketing strategies: brand identity, content and digital campaigns on social media, market research and professional media production.",
        },
        safe: {
            ar: "INVESTCO Safe تقدم خدمات التأهيل في مجال الصحة والسلامة المهنية: تدريب العاملين، وتأهيل المنشآت لأنظمة السلامة، وتقييم المخاطر، والإسعافات الأولية والاستجابة للطوارئ، والتهيئة لتطبيق ISO 45001.",
            en: "INVESTCO Safe provides occupational health and safety qualification: staff training, preparing facilities for safety systems, risk assessment, first aid and emergency response, and preparing for ISO 45001.",
        },
        fnb: {
            ar: "INVESTCO F&B تعمل في قطاع الأغذية والمشروبات: استشارات وتأسيس المشاريع الناشئة، وتصميم وتطبيق نموذج الامتياز التجاري، وإعداد أدلة التشغيل، وهندسة القوائم وتطوير المنتجات.",
            en: "INVESTCO F&B works in food and beverage: startup consulting and launching, franchise model design, operations manuals, and menu engineering and product development.",
        },
        trade: {
            ar: "INVESTCO Trade تعمل في التجارة العامة، وتوزيع المنتجات، والاستيراد والتصدير، وإدارة سلاسل التوريد، وتوفّر المنتجات حسب المواصفات والكميات المطلوبة.",
            en: "INVESTCO Trade works in general trading, product distribution, import and export and supply chain management, supplying products to the specifications and quantities you need.",
        },
    };

    // Questions from the site FAQ, by company.
    var FAQ = [
        { co: "cert", q: { ar: "كيف أحصل على شهادة ISO؟", en: "How do I get ISO certified?" }, keys: ["كيف", "احصل", "خطوات", "مراحل", "how", "get", "steps", "process"], ar: "نرافقك من التقييم الأولي وحتى إصدار الشهادة: نقيّم جاهزية منشأتك، ثم تدقيق المرحلة الأولى والثانية، وبعدها المراجعة الفنية وقرار المنح وإصدار الشهادة.", en: "We support you from the initial assessment to certification: a readiness assessment, then the Stage 1 and Stage 2 audits, followed by the technical review, the certification decision and issuing the certificate." },
        { co: "cert", q: { ar: "كم تستغرق رحلة الاعتماد؟", en: "How long does it take?" }, keys: ["مده", "وقت", "تستغرق", "تاخذ", "بتاخد", "قديش بدها", "long", "duration", "weeks", "months"], ar: "تختلف المدة حسب حجم المنشأة ومدى جاهزيتها، وتتراوح عادةً بين عدة أسابيع وعدة أشهر من بدء التدقيق حتى إصدار الشهادة.", en: "It depends on the size and readiness of your organisation, usually between several weeks and several months from the start of the audit to the certificate." },
        { co: "cert", q: { ar: "هل الشهادات معترف بها دوليًا؟", en: "Are the certificates recognised internationally?" }, keys: ["معترف", "دولي", "iaf", "mla", "recogn", "international", "accredit"], ar: "نعم، تصدر الشهادات من جهة معتمدة دوليًا ومعترف بها من المنتدى الدولي للاعتماد (IAF) عبر اتفاقية الاعتراف المتبادل (MLA).", en: "Yes. Certificates are issued by an internationally accredited body recognised by the International Accreditation Forum (IAF) through the Multilateral Recognition Arrangement (MLA)." },
        { co: "tech", q: { ar: "هل تطورون حلولًا مخصّصة؟", en: "Do you build custom solutions?" }, keys: ["مخصص", "خاص", "حسب", "custom", "tailor", "bespoke"], ar: "نعم، نصمم ونطوّر الحلول بناءً على احتياجات عملك وأهدافه التشغيلية بدلًا من قوالب جاهزة.", en: "Yes. We design and build solutions around your business needs and operational goals rather than off-the-shelf templates." },
        { co: "tech", q: { ar: "هل يوجد دعم فني بعد التسليم؟", en: "Is there support after delivery?" }, keys: ["دعم", "صيانه", "بعد التسليم", "support", "maintenance", "after"], ar: "نعم، نوفّر متابعة وصيانة ودعمًا فنيًا مستمرًا لضمان استقرار أنظمتك وتطويرها عند الحاجة.", en: "Yes. We provide ongoing monitoring, maintenance and technical support to keep your systems stable and develop them as needed." },
        { co: "mark", q: { ar: "هل تديرون حملات السوشال ميديا؟", en: "Do you manage social media?" }, keys: ["سوشال", "سوشيال", "تواصل الاجتماعي", "حملات", "انستغرام", "فيسبوك", "social", "instagram", "facebook", "campaign"], ar: "نعم، نتولى إدارة المحتوى والحملات الرقمية ونحلّل نتائجها بشكل دوري لتحسين الأداء.", en: "Yes. We handle content and digital campaigns and analyse their results regularly to improve performance." },
        { co: "mark", q: { ar: "هل تقدمون بحوث السوق؟", en: "Do you do market research?" }, keys: ["بحوث", "بحث", "دراسه السوق", "research", "survey"], ar: "نعم، نجري بحوث السوق والإنتاج الإعلامي الاحترافي لدعم قراراتك التسويقية.", en: "Yes. We carry out market research and professional media production to support your marketing decisions." },
        { co: "mark", q: { ar: "كيف تبنون العلامة التجارية؟", en: "How do you build a brand?" }, keys: ["علامه", "هويه", "براند", "brand", "identity"], ar: "نضع استراتيجية تسويقية مدروسة، ونبني هوية العلامة، وندير الحملات الرقمية لتعزيز حضورك في السوق.", en: "We set a well-studied marketing strategy, build your brand identity and run digital campaigns to strengthen your market presence." },
        { co: "trade", q: { ar: "هل توفرون منتجات بمواصفات محددة؟", en: "Can you supply to specification?" }, keys: ["مواصفات", "كميات", "محدد", "spec", "quantit", "requirement"], ar: "نعم، نوفّر منتجات وخدمات حسب المواصفات والكميات المطلوبة وبمعايير موثوقة.", en: "Yes. We supply products and services to the specifications and quantities you require, to trusted standards." },
        { co: "trade", q: { ar: "كيف تضمنون سرعة التسليم؟", en: "How fast is delivery?" }, keys: ["تسليم", "توصيل", "سرعه", "مواعيد", "delivery", "fast", "deliver"], ar: "عبر شبكة توزيع فعّالة وإدارة دقيقة للمخزون تضمن الالتزام بمواعيد التسليم.", en: "Through an effective distribution network and precise inventory management that keep deliveries on schedule." },
        { co: "safe", q: { ar: "هل تساعدون في تطبيق ISO 45001؟", en: "Do you help with ISO 45001?" }, keys: ["45001"], ar: "نعم، نهيّئ منشأتك لتطبيق نظام إدارة الصحة والسلامة المهنية ISO 45001 والمطابقة للاشتراطات القانونية.", en: "Yes. We prepare your organisation to apply the ISO 45001 occupational health and safety management system and meet legal requirements." },
        { co: "safe", q: { ar: "هل التدريب عملي داخل المنشأة؟", en: "Is training on site?" }, keys: ["تدريب", "دورات", "دوره", "عملي", "داخل", "training", "course", "on site", "practical"], ar: "نعم، نوفّر تدريبًا تطبيقيًا داخل المنشأة مرتبطًا بواقع بيئة العمل، إضافة إلى برامج تدريب عامة.", en: "Yes. We deliver hands-on training on site, connected to the real work environment, alongside general training programmes." },
        { co: "fnb", q: { ar: "هل تساعدون في إطلاق مطعم جديد؟", en: "Can you help launch a restaurant?" }, keys: ["اطلاق", "افتتاح", "افتح", "جديد", "دراسه جدوى", "launch", "open", "new", "feasib"], ar: "نعم، ندعمك من الفكرة حتى الافتتاح عبر دراسة الجدوى وخطة العمل والإرشاد التشغيلي.", en: "Yes. We support you from concept to opening through feasibility studies, business planning and operational guidance." },
        { co: "fnb", q: { ar: "كيف تضمنون ثبات الجودة بين الفروع؟", en: "Consistent quality across branches?" }, keys: ["فروع", "فرع", "ثبات", "branch", "consisten"], ar: "عبر إعداد أدلة تشغيل وإجراءات موحّدة ومعايير واضحة تضمن ثبات الجودة والخدمة في كل فرع.", en: "By developing operations manuals and standard procedures with clear standards that keep quality and service consistent in every branch." },
    ];

    // Certificates with their own page under /sector-certification/.
    var STANDARDS = [
        ["iso-9001-quality-management", "ISO 9001", ["9001"]],
        ["iso-14001-environmental-management", "ISO 14001", ["14001"]],
        ["iso-45001-occupational-health-and-safety", "ISO 45001", ["45001"]],
        ["iso-22000-food-safety-management", "ISO 22000", ["22000"]],
        ["iso-iec-27001-information-security", "ISO/IEC 27001", ["27001"]],
        ["iso-iec-27701-privacy-information-management", "ISO/IEC 27701", ["27701"]],
        ["iso-iec-20000-1-it-service-management", "ISO/IEC 20000-1", ["20000"]],
        ["iso-iec-38500-it-governance", "ISO/IEC 38500", ["38500"]],
        ["iso-iec-42001-artificial-intelligence-management", "ISO/IEC 42001", ["42001"]],
        ["iso-10002-customer-satisfaction", "ISO 10002", ["10002"]],
        ["iso-13485-medical-devices-quality-management", "ISO 13485", ["13485"]],
        ["iso-15378-primary-packaging-for-medicinal-products", "ISO 15378", ["15378"]],
        ["iso-15489-records-management", "ISO 15489", ["15489"]],
        ["iso-17351-braille-on-medicinal-product-packaging", "ISO 17351", ["17351"]],
        ["iso-21001-educational-organizations", "ISO 21001", ["21001"]],
        ["iso-22301-business-continuity", "ISO 22301", ["22301"]],
        ["iso-26000-social-responsibility", "ISO 26000", ["26000"]],
        ["iso-28000-supply-chain-security-management", "ISO 28000", ["28000"]],
        ["iso-29993-learning-services", "ISO 29993", ["29993"]],
        ["iso-31000-risk-management", "ISO 31000", ["31000"]],
        ["iso-37001-anti-bribery-management", "ISO 37001", ["37001"]],
        ["iso-41001-facility-management", "ISO 41001", ["41001"]],
        ["iso-50001-energy-management", "ISO 50001", ["50001"]],
        ["iso-55001-asset-management", "ISO 55001", ["55001"]],
        ["haccp-hazard-analysis-and-critical-control-points", "HACCP", ["haccp", "هاسب", "هاسيب"]],
        ["halal-certification", "HALAL", ["halal", "حلال"]],
        ["fssc-22000-food-safety-system-certification", "FSSC 22000", ["fssc"]],
        ["brcgs-global-standard-for-food-safety", "BRCGS", ["brc"]],
        ["globalgap-good-agricultural-practices", "GLOBALG.A.P.", ["globalgap", "global gap", "global g.a.p", "جلوبال جاب", "غلوبال غاب"]],
        ["us-fda-registration-for-food-and-drugs", "US FDA Registration", ["fda", "اف دي ايه", "الغذاء والدواء الامريكي"]],
    ];

    var GENERAL = [
        { id: "greet", keys: ["مرحب", "اهلا", "هلا", "السلام", "مسا", "صباح", "hello", "hi", "hey", "good morning", "good evening"], ar: "أهلًا وسهلًا! اسألني عن أيّ من شركاتنا الست، أو اختر من الاقتراحات بالأسفل.", en: "Hello! Ask me about any of our six companies, or pick one of the suggestions below.", chips: "companies" },
        { id: "thanks", keys: ["شكرا", "مشكور", "يعطيك العافيه", "thank", "thanks"], ar: "العفو، يسعدنا خدمتك. هل تحتاج شيئًا آخر؟", en: "You're welcome. Is there anything else I can help with?" },
        { id: "about", keys: ["مين انتم", "من انتم", "عن المجموعه", "المجموعه", "انفستكو", "investco", "شركاتكم", "شو بتعملوا", "ماذا تعملون", "who are", "about", "what do you do", "group", "companies"], ar: "تضم INVESTCO GROUP ست شركات متخصصة تحت مظلة واحدة في عمّان: INVESTCO Cert للشهادات والجودة، وINVESTCO Tech للتكنولوجيا، وINVESTCO Mark للتسويق، وINVESTCO Safe للصحة والسلامة المهنية، وINVESTCO F&B للأغذية والمشروبات، وINVESTCO Trade للتجارة. لكل شركة تخصصها واستقلاليتها، ويجمعها التزام واحد بالجودة والاحترافية.", en: "INVESTCO GROUP brings six specialised companies together in Amman: INVESTCO Cert (certification and quality), INVESTCO Tech (technology), INVESTCO Mark (marketing), INVESTCO Safe (occupational health and safety), INVESTCO F&B (food and beverage) and INVESTCO Trade (trade). Each company keeps its own specialism, under one commitment to quality and professionalism.", chips: "companies" },
        { id: "contact", keys: ["تواصل", "اتصل", "اتصال", "رقم", "هاتف", "تلفون", "موبايل", "ايميل", "بريد", "واتس", "contact", "phone", "call", "email", "whatsapp", "number", "reach"], ar: "يمكنك التواصل معنا عبر البريد info@investco-group.com، أو الهاتف وواتساب ‎+962 79 534 0107. ويمكنك أيضًا ترك بياناتك هنا وسيتواصل معك فريقنا.", en: "You can reach us at info@investco-group.com, or by phone and WhatsApp on +962 79 534 0107. You can also leave your details here and our team will contact you.", lead: true },
        { id: "where", keys: ["وين", "اين", "موقعكم", "عنوان", "مقر", "مكتب", "عمان", "where", "location", "address", "office", "located"], ar: "مقر المجموعة في عمّان، المملكة الأردنية الهاشمية. لترتيب زيارة أو اجتماع، اترك بياناتك وسيتواصل معك فريقنا.", en: "The group is based in Amman, Jordan. To arrange a visit or meeting, leave your details and our team will contact you.", lead: true },
        { id: "price", keys: ["سعر", "اسعار", "تكلف", "كلفه", "بكلف", "بتكلف", "كم بدفع", "عرض سعر", "price", "cost", "quote", "how much", "fee", "pricing"], ar: "تختلف التكلفة حسب طبيعة المشروع وحجمه، لذلك يجهّز فريقنا عرضًا مخصصًا لك. اترك بياناتك وسنتواصل معك.", en: "Costs depend on the nature and size of the project, so our team prepares a tailored quote. Leave your details and we'll get in touch.", lead: true },
        { id: "join", keys: ["انضم", "انضمام", "شراكه", "شريك", "تعاون", "استثمار", "join", "partner", "invest", "collaborat"], ar: "يسعدنا ذلك! سواء كنت مهتمًا بالتعاون مع إحدى شركاتنا أو بالانضمام إلى المجموعة، اترك بياناتك وسيتواصل معك فريقنا.", en: "We'd be glad to hear from you. Whether you're interested in working with one of our companies or joining the group, leave your details and our team will contact you.", lead: true },
        { id: "jobs", keys: ["وظيف", "توظيف", "شاغر", "سيره ذاتيه", "cv", "career", "job", "hiring", "vacanc"], ar: "ليست لديّ معلومات عن الوظائف الشاغرة. يمكنك مراسلتنا على info@investco-group.com.", en: "I don't have information about vacancies. You can write to us at info@investco-group.com." },
        { id: "human", keys: ["موظف", "شخص", "انسان", "بدي احكي", "اكلم", "human", "person", "agent", "someone", "representative"], ar: "أكيد. اترك بياناتك هنا وسيتواصل معك أحد أعضاء فريقنا، أو راسلنا مباشرة على واتساب ‎+962 79 534 0107.", en: "Of course. Leave your details here and a member of our team will contact you, or message us on WhatsApp at +962 79 534 0107.", lead: true },
    ];

    /* -------------------------------------------------------------- helpers */
    function lang() {
        return document.documentElement.getAttribute("lang") === "en" ? "en" : "ar";
    }
    function t(key) {
        return UI[lang()][key];
    }
    function norm(s) {
        return (" " + String(s || "") + " ")
            .toLowerCase()
            .replace(/[ً-ْـ]/g, "")
            .replace(/[أإآ]/g, "ا")
            .replace(/ة/g, "ه")
            .replace(/ى/g, "ي")
            .replace(/ؤ/g, "و")
            .replace(/ئ/g, "ي")
            .replace(/[؟?!.,،؛:()"']/g, " ")
            .replace(/\s+/g, " ");
    }
    function hits(text, keys) {
        var n = 0;
        for (var i = 0; i < keys.length; i++) {
            var k = norm(keys[i]).trim();
            if (k.length <= 3 && /^[a-z]+$/.test(k)) {
                if (text.indexOf(" " + k + " ") !== -1) n++;
            } else if (text.indexOf(k) !== -1) {
                n++;
            }
        }
        return n;
    }
    function el(tag, cls, text) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = text;
        return e;
    }

    /* ------------------------------------------------- built-in answering */
    var context = null; // last company discussed

    function answer(question) {
        var L = lang();
        var q = norm(question);
        var named = /investco\s*(cert|tech|mark|safe|f&b|fnb|trade)/.test(q);

        for (var s = 0; s < STANDARDS.length; s++) {
            if (hits(q, STANDARDS[s][2])) {
                context = "cert";
                var std = STANDARDS[s][1];
                return {
                    text:
                        L === "ar"
                            ? "نعم، نقدم خدمات شهادة " + std + " عبر INVESTCO Cert، ونرافقك من تقييم الجاهزية حتى إصدار الشهادة. تجد التفاصيل في صفحة الشهادة."
                            : "Yes, INVESTCO Cert offers " + std + " certification and supports you from the readiness assessment to the certificate. See the certificate page for details.",
                    link: { href: "/sector-certification/" + STANDARDS[s][0] + ".html", label: std },
                    chips: "cert",
                };
            }
        }

        var best = null, bestScore = 0;
        function consider(score, result) {
            if (score > bestScore) { bestScore = score; best = result; }
        }

        var coHits = {};
        Object.keys(CO).forEach(function (id) {
            coHits[id] = hits(q, CO[id].keys);
            if (coHits[id]) consider(1.7 + 0.1 * coHits[id], { co: id });
        });

        FAQ.forEach(function (f) {
            var qh = hits(q, f.keys);
            if (!qh) return;
            if (coHits[f.co]) consider(2.5 + qh + coHits[f.co], { faq: f });
            else if (context === f.co) consider(1.5 + qh, { faq: f });
        });

        GENERAL.forEach(function (g) {
            var h = hits(q, g.keys);
            if (g.id === "about" && named) return;
            if (h) consider((g.id === "greet" || g.id === "thanks" ? 0.9 : 1.6) * h, { gen: g });
        });

        if (!best) {
            return {
                text:
                    L === "ar"
                        ? "لست متأكدًا من الإجابة على هذا السؤال، ولا أريد أن أعطيك معلومة غير دقيقة. يمكنني تحويل سؤالك إلى فريقنا ليتواصل معك مباشرة."
                        : "I'm not sure about that one, and I'd rather not give you something inaccurate. I can pass your question to our team so they contact you directly.",
                lead: true,
                chips: "companies",
            };
        }
        if (best.co) {
            context = best.co;
            return { text: OVERVIEW[best.co][L], link: { href: CO[best.co].href, label: CO[best.co].name }, chips: best.co };
        }
        if (best.faq) {
            context = best.faq.co;
            return { text: best.faq[L], link: { href: CO[best.faq.co].href, label: CO[best.faq.co].name }, chips: best.faq.co };
        }
        return { text: best.gen[L], lead: !!best.gen.lead, chips: best.gen.chips };
    }

    /* ------------------------------------------------------------- AI mode */
    var history = []; // {role, content}

    function askAI(question) {
        var controller = typeof AbortController === "function" ? new AbortController() : null;
        var timer = controller ? setTimeout(function () { controller.abort(); }, TIMEOUT_MS) : null;
        return fetch(CHAT_ENDPOINT, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ lang: lang(), page: location.pathname, messages: history.slice(-12) }),
            signal: controller ? controller.signal : undefined,
        })
            .then(function (res) {
                if (!res.ok) throw new Error("chat " + res.status);
                return res.json();
            })
            .then(function (data) {
                if (!data || typeof data.reply !== "string" || !data.reply.trim()) throw new Error("empty");
                return { text: data.reply.trim(), lead: !!data.lead, link: data.link || null };
            })
            .finally(function () {
                if (timer) clearTimeout(timer);
            });
    }

    /* ------------------------------------------------------------------ UI */
    var root, launcher, panel, log, input, form, teaser, chipsBox;
    var opened = false, busy = false, started = false;

    var ROSETTE =
        '<svg viewBox="-110 -110 220 220" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="1.6">' +
        '<circle r="100"/><circle r="92"/>' +
        [0, 60, 120, 180, 240, 300]
            .map(function (a) {
                var r = (a * Math.PI) / 180, x = (92 * Math.sin(r)).toFixed(2), y = (-92 * Math.cos(r)).toFixed(2);
                return '<path d="M0,0 A92,92 0 0 1 ' + x + "," + y + " A92,92 0 0 1 0,0Z" + '"/>';
            })
            .join("") +
        "</g></svg>";

    function build() {
        root = el("div", "ichat");
        root.setAttribute("data-ichat", "");

        teaser = el("button", "ichat-teaser");
        teaser.type = "button";
        teaser.hidden = true;

        launcher = el("button", "ichat-launcher");
        launcher.type = "button";
        launcher.setAttribute("aria-expanded", "false");
        launcher.setAttribute("aria-controls", "ichatPanel");
        launcher.innerHTML =
            '<i class="fa-solid fa-comment-dots ichat-ico-open" aria-hidden="true"></i><i class="fa-solid fa-xmark ichat-ico-close" aria-hidden="true"></i>';

        panel = el("section", "ichat-panel");
        panel.id = "ichatPanel";
        panel.setAttribute("role", "dialog");
        panel.setAttribute("aria-modal", "false");
        panel.setAttribute("aria-labelledby", "ichatTitle");

        var head = el("header", "ichat-head");
        var deco = el("span", "ichat-head-rosette");
        deco.innerHTML = ROSETTE;
        var avatar = el("span", "ichat-avatar");
        var img = document.createElement("img");
        img.src = "/assets/img/800_6af4327e5bd0c.jpg";
        img.alt = "";
        img.width = 40;
        img.height = 40;
        avatar.appendChild(img);
        var titles = el("div", "ichat-titles");
        var h = el("h2", "ichat-title");
        h.id = "ichatTitle";
        var sub = el("p", "ichat-sub");
        titles.appendChild(h);
        titles.appendChild(sub);
        var closeBtn = el("button", "ichat-close");
        closeBtn.type = "button";
        closeBtn.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
        closeBtn.addEventListener("click", function () { toggle(false); });
        head.appendChild(deco);
        head.appendChild(avatar);
        head.appendChild(titles);
        head.appendChild(closeBtn);

        log = el("div", "ichat-log");
        log.setAttribute("role", "log");
        log.setAttribute("aria-live", "polite");

        chipsBox = el("div", "ichat-chips");

        form = el("form", "ichat-input");
        input = el("textarea");
        input.rows = 1;
        input.maxLength = 500;
        input.setAttribute("enterkeyhint", "send");
        var sendBtn = el("button", "ichat-send");
        sendBtn.type = "submit";
        sendBtn.innerHTML = '<i class="fa-solid fa-paper-plane" aria-hidden="true"></i>';
        form.appendChild(input);
        form.appendChild(sendBtn);

        var note = el("p", "ichat-note");

        panel.appendChild(head);
        panel.appendChild(log);
        panel.appendChild(chipsBox);
        panel.appendChild(form);
        panel.appendChild(note);

        root.appendChild(panel);
        root.appendChild(teaser);
        root.appendChild(launcher);
        document.body.appendChild(root);
        document.documentElement.classList.add("has-ichat");

        function labels() {
            var L = lang();
            root.setAttribute("dir", L === "ar" ? "rtl" : "ltr");
            root.setAttribute("lang", L);
            launcher.setAttribute("aria-label", opened ? t("close") : t("open"));
            closeBtn.setAttribute("aria-label", t("close"));
            h.textContent = t("title");
            sub.textContent = t("sub");
            input.placeholder = t("placeholder");
            input.setAttribute("aria-label", t("placeholder"));
            sendBtn.setAttribute("aria-label", t("send"));
            note.textContent = t("note");
            teaser.textContent = t("teaser");
            root._labels = labels;
        }
        labels();
        document.addEventListener("appbuilder:langchange", function () {
            labels();
            if (!busy && chipsBox.childNodes.length) setChips(chipsBox._kind || "companies");
        });

        launcher.addEventListener("click", function () { toggle(!opened); });
        teaser.addEventListener("click", function () { toggle(true); });

        form.addEventListener("submit", function (e) {
            e.preventDefault();
            send(input.value);
        });
        input.addEventListener("keydown", function (e) {
            if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
                e.preventDefault();
                send(input.value);
            }
        });
        input.addEventListener("input", grow);

        document.addEventListener("keydown", function (e) {
            if (e.key === "Escape" && opened) {
                toggle(false);
                launcher.focus();
            }
        });

        // One gentle hello per visitor, after they've had time to look around.
        var seen = false;
        try { seen = localStorage.getItem(TEASER_KEY) === "1"; } catch (err) { seen = true; }
        if (!seen) {
            setTimeout(function () {
                if (opened) return;
                teaser.hidden = false;
                requestAnimationFrame(function () { teaser.classList.add("is-shown"); });
                try { localStorage.setItem(TEASER_KEY, "1"); } catch (err) {}
                setTimeout(hideTeaser, 9000);
            }, 7000);
        }
    }

    function hideTeaser() {
        if (!teaser || teaser.hidden) return;
        teaser.classList.remove("is-shown");
        setTimeout(function () { teaser.hidden = true; }, 200);
    }

    function grow() {
        input.style.height = "auto";
        input.style.height = Math.min(input.scrollHeight, 120) + "px";
    }

    function toggle(open) {
        opened = open;
        hideTeaser();
        root.classList.toggle("is-open", open);
        launcher.setAttribute("aria-expanded", open ? "true" : "false");
        launcher.setAttribute("aria-label", open ? t("close") : t("open"));
        document.documentElement.classList.toggle("ichat-open", open);
        if (open) {
            if (!started) {
                started = true;
                botSay({ text: t("welcome"), chips: "companies" }, true);
            }
            if (window.matchMedia("(pointer: fine)").matches) {
                setTimeout(function () { input.focus({ preventScroll: true }); }, 60);
            }
        }
    }

    function scrollDown() {
        log.scrollTop = log.scrollHeight;
    }

    function userSay(text) {
        var b = el("div", "ichat-msg ichat-msg-user");
        b.appendChild(el("p", null, text));
        log.appendChild(b);
        scrollDown();
    }

    function botSay(res, instant) {
        var b = el("div", "ichat-msg ichat-msg-bot");
        String(res.text).split(/\n{2,}/).forEach(function (para) {
            var p = el("p");
            para.split("\n").forEach(function (line, i) {
                if (i) p.appendChild(document.createElement("br"));
                p.appendChild(document.createTextNode(line));
            });
            b.appendChild(p);
        });
        if (res.link && res.link.href && /^\/[a-z0-9\-\/]+\.html$/i.test(res.link.href)) {
            var a = el("a", "ichat-more");
            a.href = res.link.href;
            a.appendChild(el("span", null, t("more") + " · " + res.link.label));
            a.insertAdjacentHTML("beforeend", '<i class="fa-solid fa-arrow-left" aria-hidden="true"></i>');
            b.appendChild(a);
        }
        if (instant) b.classList.add("is-instant");
        log.appendChild(b);
        setChips(res.chips || (res.lead ? "lead" : "companies"), res.lead);
        if (res.lead) {
            var pending = log.querySelector(".ichat-lead:not(.is-done)");
            if (pending) log.appendChild(pending); // bring the open form back under the latest answer
            else leadCard();
        }
        scrollDown();
    }

    function setChips(kind, hasLead) {
        chipsBox._kind = kind;
        chipsBox.textContent = "";
        var L = lang();
        var items = [];
        if (kind === "companies" || kind === "lead") {
            Object.keys(CO).forEach(function (id) {
                items.push({ label: CO[id].name, ask: CO[id].name, co: id });
            });
        } else if (CO[kind]) {
            FAQ.forEach(function (f) {
                if (f.co === kind) items.push({ label: f.q[L], ask: f.q[L] });
            });
            items.push({ label: t("companies"), kind: "companies" });
        }
        if (!hasLead && !log.querySelector(".ichat-lead:not(.is-done)")) {
            items.push({ label: t("lead"), lead: true });
        }
        items.forEach(function (it) {
            var c = el("button", "ichat-chip" + (it.lead ? " ichat-chip-lead" : ""), it.label);
            c.type = "button";
            if (it.co) c.setAttribute("dir", "ltr");
            c.addEventListener("click", function () {
                if (busy) return;
                if (it.lead) {
                    userSay(it.label);
                    botSay({ text: t("leadIntro"), lead: true, chips: "companies" });
                } else if (it.kind) {
                    setChips(it.kind);
                } else if (it.co) {
                    send(it.ask, { text: OVERVIEW[it.co][lang()], link: { href: CO[it.co].href, label: CO[it.co].name }, chips: it.co, co: it.co });
                } else {
                    send(it.ask);
                }
            });
            chipsBox.appendChild(c);
        });
    }

    function typing(on) {
        var dots = log.querySelector(".ichat-typing");
        if (on && !dots) {
            dots = el("div", "ichat-msg ichat-msg-bot ichat-typing");
            dots.setAttribute("aria-label", t("typing"));
            dots.innerHTML = "<span></span><span></span><span></span>";
            log.appendChild(dots);
            scrollDown();
        } else if (!on && dots) {
            dots.remove();
        }
    }

    function send(raw, preset) {
        var text = String(raw || "").trim();
        if (!text || busy) return;
        busy = true;
        input.value = "";
        grow();
        userSay(text);
        history.push({ role: "user", content: text });
        typing(true);
        var started = Date.now();

        if (preset && preset.co) context = preset.co;
        var reply = preset
            ? Promise.resolve(preset)
            : CHAT_ENDPOINT
            ? askAI(text).catch(function () { return answer(text); })
            : Promise.resolve(answer(text));

        reply.then(function (res) {
            var wait = Math.max(0, 550 + Math.min(text.length * 8, 450) - (Date.now() - started));
            setTimeout(function () {
                typing(false);
                history.push({ role: "assistant", content: res.text });
                botSay(res);
                busy = false;
            }, wait);
        });
    }

    /* ----------------------------------------------------------- lead form */
    function leadCard() {
        var L = lang();
        var card = el("form", "ichat-lead");
        card.noValidate = true;
        var fName = field("text", t("name"), "name", "name");
        var fContact = field("text", t("contact"), "contact", "tel");
        fContact.input.setAttribute("dir", "ltr");
        var fMsg = field("textarea", t("msg"), "message");
        var honey = el("input");
        honey.type = "checkbox";
        honey.name = "botcheck";
        honey.tabIndex = -1;
        honey.className = "ichat-honey";
        honey.setAttribute("aria-hidden", "true");
        var status = el("p", "ichat-lead-status");
        status.setAttribute("role", "status");
        var btn = el("button", "ichat-lead-send", t("submit"));
        btn.type = "submit";
        [fName.wrap, fContact.wrap, fMsg.wrap, honey, btn, status].forEach(function (n) { card.appendChild(n); });
        log.appendChild(card);

        card.addEventListener("submit", function (e) {
            e.preventDefault();
            var name = fName.input.value.trim();
            var contact = fContact.input.value.trim();
            var isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact);
            var isPhone = /^[+\d][\d\s\-()]{6,}$/.test(contact);
            if (name.length < 2 || !(isEmail || isPhone)) {
                status.textContent = t("invalid");
                status.className = "ichat-lead-status is-error";
                (name.length < 2 ? fName.input : fContact.input).focus();
                return;
            }
            btn.disabled = true;
            btn.textContent = t("sending");
            status.textContent = "";
            var transcript = history
                .map(function (m) { return (m.role === "user" ? "Visitor: " : "Assistant: ") + m.content; })
                .join("\n\n");
            var payload = {
                access_key: WEB3FORMS_KEY,
                subject: "INVESTCO website chat - " + name,
                from_name: "INVESTCO GROUP website chat",
                Name: name,
                Contact: contact,
                Message: fMsg.input.value.trim() || "-",
                Language: L,
                Page: location.href,
                Conversation: transcript || "-",
                botcheck: honey.checked ? "1" : "",
            };
            if (isEmail) payload.replyto = contact;

            var controller = typeof AbortController === "function" ? new AbortController() : null;
            var timer = controller ? setTimeout(function () { controller.abort(); }, 15000) : null;
            fetch("https://api.web3forms.com/submit", {
                method: "POST",
                headers: { "Content-Type": "application/json", Accept: "application/json" },
                body: JSON.stringify(payload),
                signal: controller ? controller.signal : undefined,
            })
                .then(function (res) {
                    return res.json().catch(function () { return {}; }).then(function (d) { return res.ok && d.success === true; });
                })
                .catch(function () { return false; })
                .then(function (ok) {
                    if (timer) clearTimeout(timer);
                    if (ok) {
                        card.classList.add("is-done");
                        card.textContent = "";
                        card.appendChild(el("p", "ichat-lead-ok", t("sent")));
                        setChips("companies", true);
                    } else {
                        btn.disabled = false;
                        btn.textContent = t("submit");
                        status.textContent = t("failed");
                        status.className = "ichat-lead-status is-error";
                    }
                    scrollDown();
                });
        });

        function field(type, label, name, auto) {
            var wrap = el("label", "ichat-field");
            wrap.appendChild(el("span", null, label));
            var inp = type === "textarea" ? el("textarea") : el("input");
            if (type === "textarea") inp.rows = 2;
            else inp.type = type;
            inp.name = name;
            if (auto) inp.autocomplete = auto;
            wrap.appendChild(inp);
            return { wrap: wrap, input: inp };
        }
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
    else build();
})();
