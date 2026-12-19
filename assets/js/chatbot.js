/*
 * INVESTCO GROUP site assistant "Saif" (chat bot).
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
            open: "احكي مع سيف",
            close: "سكّر المحادثة",
            title: "سيف",
            sub: "مساعد INVESTCO GROUP",
            placeholder: "اكتب سؤالك هون…",
            send: "إرسال",
            note: "سيف مساعد آلي وممكن يغلط أحيانًا. للتأكيد احكي مع فريقنا.",
            teaser: "هلا والله! أنا سيف، كيف بقدر أساعدك؟",
            welcome:
                "أهلًا وسهلًا فيك بمجموعتنا! أنا سيف، المساعد الآلي لـ INVESTCO GROUP. اسألني عن أي شركة من شركاتنا الست، أو احكيلي شو مجال شغلك وبوجهك للمكان الصح.",
            lead: "احكي مع فريقنا",
            leadIntro: "أكيد! عبّيلي اسمك ورقمك وبحوّلك على القسم المختص. وإذا بتفضّل الإيميل، اكتبه كمان.",
            name: "الاسم",
            phone: "رقم التلفون",
            email: "الإيميل (اختياري)",
            msg: "شو بتحتاج؟ (اختياري)",
            wa: "كمّل على واتساب",
            byEmail: "ابعت على الإيميل",
            sending: "لحظة…",
            sentWa: "تمام! فتحتلك واتساب ورسالتك جاهزة، بس اكبس إرسال. وفريقنا بيرد عليك خلال 24 ساعة كحد أقصى.",
            sent: "وصلت رسالتك لفريقنا، وبيتواصلوا معك خلال 24 ساعة كحد أقصى.",
            failed: "ما زبط الإرسال هلأ. راسلنا على info@investco-group.com أو احكي معنا على ‎+962 79 534 0107.",
            invalid: "اكتبلي اسمك ورقم تلفون صحيح لو سمحت.",
            invalidEmail: "اكتبلي إيميل صحيح عشان نبعتلك عليه.",
            closing: "إحنا بدنا نكون سطر في قصة نجاحك.",
            more: "اعرف أكثر",
            typing: "سيف بيكتب",
            companies: "شركاتنا",
            mic: "احكي بصوتك",
            micStop: "خلصت، ابعت",
            listening: "عم بسمعك… احكي",
            micDenied: "ما قدرت أوصل للمايك. اسمحلي أستخدمه من إعدادات المتصفح، أو اكتبلي سؤالك عادي.",
            micNothing: "ما سمعت إشي، جرّب مرة ثانية وقرّب من المايك، أو اكتبلي سؤالك.",
        },
        en: {
            open: "Chat with Saif",
            close: "Close the chat",
            title: "Saif",
            sub: "INVESTCO GROUP assistant",
            placeholder: "Type your question…",
            send: "Send",
            note: "Saif is an automated assistant and can make mistakes. Please confirm with our team.",
            teaser: "Hi! I'm Saif. How can I help?",
            welcome:
                "Welcome to INVESTCO GROUP! I'm Saif, the group's automated assistant. Ask me about any of our six companies, or tell me what your business does and I'll point you to the right place.",
            lead: "Talk to our team",
            leadIntro: "Sure! Leave your name and number and I'll pass you to the right team. If you prefer email, add it too.",
            name: "Name",
            phone: "Phone number",
            email: "Email (optional)",
            msg: "What do you need? (optional)",
            wa: "Continue on WhatsApp",
            byEmail: "Send by email",
            sending: "One moment…",
            sentWa: "Done! WhatsApp is open with your message ready, just press send. Our team replies within 24 hours at most.",
            sent: "Your message reached our team, and they'll contact you within 24 hours at most.",
            failed: "We couldn't send it right now. Please email info@investco-group.com or call +962 79 534 0107.",
            invalid: "Please enter your name and a valid phone number.",
            invalidEmail: "Please enter a valid email so we can reply to it.",
            closing: "We want to be a line in your success story.",
            more: "Learn more",
            typing: "Saif is typing",
            companies: "Our companies",
            mic: "Speak your question",
            micStop: "Done, send it",
            listening: "Listening… go ahead",
            micDenied: "I couldn't use the microphone. Allow it in your browser settings, or just type your question.",
            micNothing: "I didn't hear anything. Try again a little closer to the mic, or type your question.",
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
            ar: "INVESTCO Cert شركتنا المختصة بالشهادات والجودة. بنرافقك من تقييم الجاهزية لحتى إصدار الشهادة، بشهادات مثل ISO 9001 وISO 14001 وISO 45001 وISO/IEC 27001 وISO 22000 وHACCP والحلال وغيرها. اعتمادنا أمريكي من هيئة UAF ومعترف فيه دوليًا من IAF، وبيميّزنا سرعة إصدار الشهادة والمرونة مع العميل.",
            en: "INVESTCO Cert is our certification and quality company. We take you from the readiness assessment to the certificate, for standards such as ISO 9001, ISO 14001, ISO 45001, ISO/IEC 27001, ISO 22000, HACCP, HALAL and more. Our accreditation is American, from UAF, and internationally recognised by IAF; we're known for fast issuing and flexibility.",
        },
        tech: {
            ar: "INVESTCO Tech بتشتغل بالحلول التقنية: تطوير برمجيات ومواقع وتطبيقات على مقاس شغلك، وحلول سحابية، وأمن سيبراني، وأتمتة العمليات وربط الأنظمة. ومعك دعم فني وصيانة مستمرة بعد التسليم.",
            en: "INVESTCO Tech builds technology solutions: software, websites and apps tailored to your business, cloud solutions, cybersecurity, and process automation and system integration, with ongoing support and maintenance after delivery.",
        },
        mark: {
            ar: "INVESTCO Mark شركتنا للتسويق: بنبنيلك استراتيجية مبنية على دراسة السوق والجمهور، وهوية علامة تجارية، وبنديرلك المحتوى والحملات على السوشال ميديا، وكمان بحوث سوق وإنتاج إعلامي احترافي.",
            en: "INVESTCO Mark is our marketing company: strategy built on market and audience research, brand identity, content and social media campaigns, plus market research and professional media production.",
        },
        safe: {
            ar: "INVESTCO Safe بتأهّل المنشآت والعاملين بالصحة والسلامة المهنية: تدريب عملي داخل المنشأة، وتجهيز لتطبيق ISO 45001 والاشتراطات القانونية، وتقييم مخاطر بيئة العمل، وإسعافات أولية وخطط طوارئ وإخلاء، مع مدربين معتمدين.",
            en: "INVESTCO Safe qualifies facilities and staff in occupational health and safety: hands-on training on site, preparation for ISO 45001 and legal requirements, workplace risk assessment, and first aid, emergency and evacuation planning, with certified trainers.",
        },
        fnb: {
            ar: "INVESTCO F&B بتشتغل بالأغذية والمشروبات: بنرافقك من فكرة المشروع لحتى الافتتاح (دراسة جدوى وخطة عمل)، وبنصمّم نموذج الفرانشايز، وبنجهّز أدلة التشغيل عشان الجودة تضل ثابتة بكل الفروع، وكمان هندسة المنيو وتطوير الأصناف.",
            en: "INVESTCO F&B works in food and beverage: from concept to opening (feasibility study and business plan), franchise model design, operations manuals that keep quality consistent across branches, and menu engineering and product development.",
        },
        trade: {
            ar: "INVESTCO Trade بتشتغل بالتجارة العامة والتوريد، وتوزيع المنتجات، والاستيراد والتصدير والامتثال الجمركي، وإدارة سلاسل التوريد. وبنوفّرلك المنتجات حسب المواصفات والكميات اللي بتحتاجها.",
            en: "INVESTCO Trade works in general trading and supply, product distribution, import, export and customs compliance, and supply chain management, supplying products to the specifications and quantities you need.",
        },
    };

    // Questions from the site FAQ, by company.
    var FAQ = [
        { co: "cert", q: { ar: "كيف بطلع شهادة ISO؟", en: "How do I get ISO certified?" }, keys: ["كيف", "احصل", "اطلع", "بطلع", "خطوات", "مراحل", "how", "get", "steps", "process"], ar: "بنمشي معك خطوة خطوة: أول إشي بنقيّم جاهزية منشأتك، بعدين تدقيق المرحلة الأولى والثانية، وبعدها المراجعة الفنية وقرار المنح وإصدار الشهادة. وخلال دورة الشهادة في تدقيقات متابعة دورية.", en: "We go step by step: a readiness assessment, then the Stage 1 and Stage 2 audits, then the technical review, the certification decision and issuing the certificate, with periodic surveillance audits during the certificate cycle." },
        { co: "cert", q: { ar: "قديش بتاخد الشهادة وقت؟", en: "How long does it take?" }, keys: ["مده", "وقت", "تستغرق", "تاخذ", "بتاخد", "قديش بتاخد", "قديش بدها", "long", "duration", "weeks", "months"], ar: "المدة بتختلف حسب حجم منشأتك وقديش جاهزة. وسرعة الإصدار من أكثر الإشي اللي بيميّزنا. فريقنا بيحدّدلك المدة بالزبط بعد ما يعرف وضعك.", en: "It depends on the size and readiness of your organisation, and fast issuing is one of the things we're known for. Our team will give you an exact timeline once they know your situation.", lead: true },
        { co: "cert", q: { ar: "مين الاعتماد تبعكم؟", en: "Who accredits you?" }, keys: ["معترف", "دولي", "iaf", "mla", "uaf", "recogn", "international", "accredit", "اعتمادكم", "الاعتماد", "معتمد"], ar: "اعتمادنا أمريكي من هيئة الاعتماد UAF، وشهاداتنا معترف فيها دوليًا من المنتدى الدولي للاعتماد IAF، ومشمولة باتفاقية الاعتراف المتبادل MLA، وصادرة وفق معايير الآيزو الدولية.", en: "Our accreditation is American, from the UAF accreditation body. Our certificates are internationally recognised by the International Accreditation Forum (IAF), covered by the MLA, and issued to international ISO standards." },
        { co: "tech", q: { ar: "بتعملوا حلول على مقاس شغلي؟", en: "Do you build custom solutions?" }, keys: ["مخصص", "خاص", "حسب", "مقاس", "custom", "tailor", "bespoke"], ar: "أكيد، بنصمّم ونطوّر الحل حسب احتياج شغلك وأهدافه، مش قوالب جاهزة. وبنخلّيه قابل يكبر مع شغلك.", en: "Yes. We design and build around your needs and goals, not off-the-shelf templates, and make it ready to grow with your business." },
        { co: "tech", q: { ar: "في دعم فني بعد التسليم؟", en: "Is there support after delivery?" }, keys: ["دعم", "صيانه", "بعد التسليم", "support", "maintenance", "after"], ar: "آه، بنضل معك بعد التسليم بمتابعة وصيانة ودعم فني مستمر، وفريقنا الفني موجود 24 ساعة.", en: "Yes. We stay with you after delivery with monitoring, maintenance and ongoing support, and our technical team is available 24 hours." },
        { co: "mark", q: { ar: "بتديروا السوشال ميديا؟", en: "Do you manage social media?" }, keys: ["سوشال", "سوشيال", "تواصل الاجتماعي", "حملات", "انستغرام", "فيسبوك", "social", "instagram", "facebook", "campaign"], ar: "آه، بنديرلك المحتوى والحملات على السوشال ميديا، وبنحلّل النتائج بشكل دوري عشان نحسّن الأداء.", en: "Yes. We handle your content and social media campaigns and analyse the results regularly to improve performance." },
        { co: "mark", q: { ar: "بتعملوا بحوث سوق؟", en: "Do you do market research?" }, keys: ["بحوث", "بحث", "دراسه السوق", "research", "survey"], ar: "آه، بنعمل بحوث سوق وإنتاج إعلامي احترافي عشان قراراتك التسويقية تكون مبنية على معلومات.", en: "Yes. We carry out market research and professional media production so your marketing decisions are based on real information." },
        { co: "mark", q: { ar: "كيف بتبنوا العلامة التجارية؟", en: "How do you build a brand?" }, keys: ["علامه", "هويه", "براند", "brand", "identity"], ar: "بنحطلك استراتيجية تسويق مدروسة، وبنبني هوية العلامة، وبنديرلك الحملات الرقمية عشان حضورك بالسوق يقوى.", en: "We set a well-studied marketing strategy, build your brand identity and run digital campaigns to strengthen your presence in the market." },
        { co: "trade", q: { ar: "بتوفروا منتجات بمواصفات محددة؟", en: "Can you supply to specification?" }, keys: ["مواصفات", "كميات", "محدد", "spec", "quantit", "requirement"], ar: "آه، بنوفّرلك المنتجات حسب المواصفات والكميات اللي بدك إياها، ومن موردين وشركاء موثوقين.", en: "Yes. We supply products to the specifications and quantities you need, from trusted suppliers and partners." },
        { co: "trade", q: { ar: "قديش التسليم سريع؟", en: "How fast is delivery?" }, keys: ["تسليم", "توصيل", "سرعه", "مواعيد", "delivery", "fast", "deliver"], ar: "عنا شبكة توزيع وإدارة دقيقة للمخزون بتضمن الالتزام بمواعيد التسليم. والمدة بالزبط بتعتمد على طلبك، وفريقنا بيحدّدها معك.", en: "Our distribution network and careful inventory management keep deliveries on schedule. The exact timing depends on your order, and our team will confirm it with you." },
        { co: "safe", q: { ar: "بتساعدوا بتطبيق ISO 45001؟", en: "Do you help with ISO 45001?" }, keys: ["45001"], ar: "أكيد، بنجهّز منشأتك لتطبيق نظام الصحة والسلامة المهنية ISO 45001 والمطابقة للاشتراطات القانونية.", en: "Yes. We prepare your facility to apply the ISO 45001 occupational health and safety system and meet legal requirements." },
        { co: "safe", q: { ar: "التدريب عملي داخل المنشأة؟", en: "Is training on site?" }, keys: ["تدريب", "دورات", "دوره", "عملي", "داخل", "training", "course", "on site", "practical"], ar: "آه، التدريب عملي جوا منشأتك ومربوط بواقع شغلكم، مع مدربين معتمدين، وفي كمان برامج تدريب عامة.", en: "Yes. Training is hands-on at your site and tied to your real work environment, with certified trainers, alongside general programmes." },
        { co: "fnb", q: { ar: "بتساعدوني أفتح مطعم؟", en: "Can you help me open a restaurant?" }, keys: ["اطلاق", "افتتاح", "افتح", "جديد", "دراسه جدوى", "launch", "open", "new", "feasib"], ar: "أكيد، بنكون معك من الفكرة لحتى الافتتاح: دراسة الجدوى وخطة العمل والإرشاد التشغيلي. وإذا بدك، شركاتنا الثانية بتساعدك بالتسويق وتدريب السلامة وشهادات سلامة الغذاء والحلال.", en: "Of course. We're with you from concept to opening: feasibility study, business plan and operational guidance. Our other companies can also help with marketing, safety training and food safety or HALAL certification." },
        { co: "fnb", q: { ar: "كيف بتضل الجودة ثابتة بين الفروع؟", en: "Consistent quality across branches?" }, keys: ["فروع", "فرع", "ثبات", "branch", "consisten"], ar: "بنجهّزلك أدلة تشغيل وإجراءات موحّدة ومعايير واضحة، عشان الجودة والخدمة تضل نفسها بكل فرع.", en: "We prepare operations manuals, standard procedures and clear standards so quality and service stay the same in every branch." },
    ];
    // Certificates with their own page under /sector-certification/.
    var STANDARDS = [
        ["iso-9001-quality-management", "ISO 9001", ["9001"]],
        ["iso-14001-environmental-management", "ISO 14001", ["14001"]],
        ["iso-45001-occupational-health-and-safety", "ISO 45001", ["45001"]],
        ["iso-21384-3-unmanned-aircraft-systems", "ISO 21384-3", ["21384", "drone", "uas", "درون", "طائرات بدون طيار", "طائرة بدون طيار"]],
        ["iso-22716-cosmetics-good-manufacturing-practices", "ISO 22716", ["22716", "cosmetic", "cosmetics", "مستحضرات التجميل", "تجميل", "كوزمتكس"]],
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

    // What a visitor's own business usually needs. Saif names the usual certificates for the sector
    // and the sister companies that fit; the team confirms the right mix for each client.
    var SECTORS = [
        { id: "food", keys: ["مصنع غذائي", "مصنع اغذيه", "غذائي", "تصنيع غذائي", "صناعات غذائيه", "اغذيه", "مخبز", "مخابز", "حلويات", "البان", "الالبان", "لحوم", "دواجن", "عصير", "عصائر", "مياه", "مكسرات", "بهارات", "معلبات", "food factory", "food production", "food manufactur", "bakery", "dairy", "beverage factory"],
          ar: "ممتاز، مصنع أغذية! أهم الشهادات بالعادة لمصانع الأغذية:\n• ISO 22000 أو FSSC 22000 لسلامة الغذاء، وFSSC أقوى إذا بتورّد لسلاسل كبيرة.\n• HACCP كأساس لتحليل المخاطر بخط الإنتاج.\n• شهادة الحلال، ومهمة كثير إذا بتصدّر للخليج.\n• BRCGS إذا بتورّد لسلاسل تجزئة عالمية، وتسجيل FDA إذا بتصدّر لأمريكا.\n• ISO 9001 للجودة بشكل عام.\nوكمان INVESTCO Safe بتدرّب عمالك على السلامة، وINVESTCO Trade بتساعدك بالتصدير والتوريد. فريقنا بيحددلك الأنسب حسب منتجاتك والأسواق اللي بتبيع فيها.",
          en: "Great, a food factory! The usual certificates for food manufacturers:\n• ISO 22000 or FSSC 22000 for food safety (FSSC carries more weight with large retailers).\n• HACCP as the base for hazard control on the line.\n• HALAL, especially for exports to the Gulf.\n• BRCGS for global retail chains, and FDA registration for exports to the US.\n• ISO 9001 for overall quality.\nINVESTCO Safe can train your staff on safety, and INVESTCO Trade can help with export and supply. Our team will pick the right mix for your products and markets." },
        { id: "restaurant", keys: ["مطعم", "مطاعم", "كافيه", "كوفي شوب", "مقهى", "كافتيريا", "مطبخ مركزي", "كيترنج", "تموين", "restaurant", "cafe", "coffee shop", "catering", "cloud kitchen"],
          ar: "حلو، مطعم! أهم الشهادات بالعادة للمطاعم والكافيهات:\n• HACCP لسلامة الغذاء بالمطبخ، وهي الأساس.\n• ISO 22000 إذا بدك نظام سلامة غذاء متكامل، خصوصًا مع الفروع أو المطبخ المركزي.\n• شهادة الحلال إذا بتحتاجها لزبائنك أو للتوسّع.\nوغير الشهادات، INVESTCO F&B بتساعدك بأدلة التشغيل وهندسة المنيو والفرانشايز، وINVESTCO Mark بالتسويق والسوشال ميديا، وINVESTCO Safe بتدريب الموظفين على السلامة والإسعافات الأولية.",
          en: "Nice, a restaurant! The usual certificates for restaurants and cafés:\n• HACCP for kitchen food safety, the foundation.\n• ISO 22000 for a complete food safety system, especially with branches or a central kitchen.\n• HALAL if your customers or expansion plans need it.\nBeyond certificates, INVESTCO F&B helps with operations manuals, menu engineering and franchising, INVESTCO Mark with marketing and social media, and INVESTCO Safe with staff safety and first-aid training." },
        { id: "medical", keys: ["اجهزه طبيه", "مستلزمات طبيه", "طبي", "مستشفى", "مستشفيات", "عياده", "عيادات", "مختبر", "صيدلي", "صيدليه", "ادويه", "دوائي", "medical", "clinic", "hospital", "pharma", "laboratory"],
          ar: "تمام، بالمجال الطبي الشهادات بتختلف حسب نوع شغلك:\n• ISO 13485 إذا بتصنّع أو بتوزّع أجهزة أو مستلزمات طبية.\n• ISO 15378 لمصنّعي مواد التغليف الأولية للأدوية.\n• ISO 9001 للمستشفيات والعيادات والمختبرات كنظام جودة.\n• ISO 45001 لسلامة الكوادر، وISO 14001 للتعامل مع النفايات.\nاحكيلي شو بالزبط طبيعة شغلك، أو خلّي فريقنا يحدّدلك الأنسب.",
          en: "In healthcare, it depends on what you do:\n• ISO 13485 if you make or distribute medical devices or supplies.\n• ISO 15378 for makers of primary packaging for medicines.\n• ISO 9001 as a quality system for hospitals, clinics and labs.\n• ISO 45001 for staff safety, and ISO 14001 for waste handling.\nTell me exactly what you do, or let our team pick the right fit." },
        { id: "contracting", keys: ["مقاولات", "مقاول", "انشاءات", "انشائيه", "بناء", "هندسيه", "مكتب هندسي", "تشطيبات", "contracting", "construction", "contractor", "engineering firm", "civil works"],
          ar: "ممتاز، شركة مقاولات! أكثر ثلاث شهادات بتنطلب بالمناقصات والمشاريع الكبيرة لشركات المقاولات:\n• ISO 9001 لإدارة الجودة.\n• ISO 45001 للصحة والسلامة المهنية، وهاي مهمة كثير بمواقع العمل.\n• ISO 14001 للإدارة البيئية.\nوكثير شركات بتطلعهم مع بعض كنظام متكامل. وكمان INVESTCO Safe بتدرّب عمالك بالموقع وبتعملك تقييم مخاطر وخطط طوارئ.",
          en: "Great, a contracting company! The three certificates most often required in tenders and large projects:\n• ISO 9001 for quality management.\n• ISO 45001 for occupational health and safety, vital on site.\n• ISO 14001 for environmental management.\nMany contractors get them together as an integrated system. INVESTCO Safe can also train your site crews and handle risk assessment and emergency plans." },
        { id: "plastic", keys: ["بلاستيك", "كرتون", "تغليف", "معادن", "حديد", "المنيوم", "كيماويات", "كيماوي", "دهانات", "نسيج", "ملابس", "اثاث", "زجاج", "ورق", "مطاط", "plastic", "packaging", "metal", "steel", "chemical", "paint", "textile", "furniture"],
          ar: "حلو، مصنع! بالعادة أهم الشهادات لمصانع زي مصنعك:\n• ISO 9001 للجودة، وهاي أول وحدة بيطلبها الزبائن والمناقصات.\n• ISO 14001 للبيئة، ومهمة كثير بالصناعات اللي فيها انبعاثات أو نفايات.\n• ISO 45001 لسلامة العمال على خطوط الإنتاج.\n• ISO 50001 لإدارة الطاقة إذا استهلاككم للكهرباء عالي.\nوإذا بتصنّعوا تغليف أو عبوات للأغذية، بتلزمكم كمان FSSC 22000 أو ISO 22000. وINVESTCO Safe بتدرّب عمالكم على السلامة جوا المصنع.",
          en: "Nice, a factory! The usual certificates for plants like yours:\n• ISO 9001 for quality, the first one customers and tenders ask for.\n• ISO 14001 for the environment, important where there are emissions or waste.\n• ISO 45001 for worker safety on the production lines.\n• ISO 50001 for energy management if your power use is high.\nIf you make food packaging, you'll also need FSSC 22000 or ISO 22000. INVESTCO Safe can train your workers on safety inside the plant." },
        { id: "factory", keys: ["مصنع", "مصانع", "صناعي", "صناعيه", "خط انتاج", "factory", "plant", "manufactur", "industrial"],
          ar: "حلو، عندك مصنع! بالعادة أهم الشهادات للمصانع:\n• ISO 9001 للجودة.\n• ISO 14001 للبيئة.\n• ISO 45001 لسلامة العمال.\n• ISO 50001 إذا استهلاك الطاقة عندكم عالي.\nوإذا المصنع للأغذية أو بيصنّع تغليف أغذية، بتلزمك كمان شهادات سلامة الغذاء زي ISO 22000 وHACCP. شو بتصنّعوا بالزبط؟ عشان أعطيك صورة أوضح.",
          en: "Nice, a factory! The usual certificates for manufacturers:\n• ISO 9001 for quality.\n• ISO 14001 for the environment.\n• ISO 45001 for worker safety.\n• ISO 50001 if your energy use is high.\nIf you make food or food packaging, you'll also need food safety certificates such as ISO 22000 and HACCP. What exactly do you make? Then I can be more specific." },
        { id: "it", keys: ["شركه برمجه", "شركه برمجيات", "شركه تقنيه", "شركه تكنولوجيا", "شركه اتصالات", "بنك", "بنوك", "فنتك", "شركه تمويل", "دفع الكتروني", "استضافه", "داتا سنتر", "ذكاء اصطناعي", "software company", "tech company", "it company", "bank", "fintech", "payments", "hosting", "data center", "saas"],
          ar: "تمام، بشغل التقنية والبيانات أهم الشهادات بالعادة:\n• ISO/IEC 27001 لأمن المعلومات، وهاي الأشهر والأكثر طلبًا.\n• ISO/IEC 27701 لخصوصية البيانات الشخصية.\n• ISO/IEC 20000-1 إذا بتقدّم خدمات تقنية أو دعم للعملاء.\n• ISO 22301 لاستمرارية الأعمال.\n• ISO/IEC 42001 إذا عندك أنظمة ذكاء اصطناعي.\nوINVESTCO Tech بتساعدك كمان بالأمن السيبراني والحلول السحابية.",
          en: "In technology and data, the usual certificates are:\n• ISO/IEC 27001 for information security, the best known.\n• ISO/IEC 27701 for personal data privacy.\n• ISO/IEC 20000-1 if you provide IT services or support.\n• ISO 22301 for business continuity.\n• ISO/IEC 42001 if you run AI systems.\nINVESTCO Tech can also help with cybersecurity and cloud solutions." },
        { id: "education", keys: ["مدرسه", "مدارس", "جامعه", "كليه", "روضه", "حضانه", "اكاديميه", "مركز تدريب", "معهد", "تعليم", "school", "university", "college", "academy", "training center", "institute"],
          ar: "حلو، بالتعليم والتدريب أهم الشهادات:\n• ISO 21001 لأنظمة إدارة المؤسسات التعليمية.\n• ISO 29993 لخدمات التعلّم والتدريب برا التعليم النظامي، زي مراكز التدريب.\n• ISO 9001 للجودة بشكل عام.\n• ISO 45001 لسلامة الطلاب والكوادر.",
          en: "In education and training, the usual certificates are:\n• ISO 21001 for educational organisations.\n• ISO 29993 for learning services outside formal education, such as training centres.\n• ISO 9001 for overall quality.\n• ISO 45001 for the safety of students and staff." },
        { id: "logistics", keys: ["نقل", "شحن", "لوجست", "مستودع", "مستودعات", "تخزين", "تخليص", "logistics", "shipping", "warehouse", "transport", "freight", "storage"],
          ar: "تمام، بالنقل والشحن والتخزين أهم الشهادات بالعادة:\n• ISO 9001 للجودة.\n• ISO 28000 لأمن سلاسل التوريد.\n• ISO 45001 لسلامة السواقين والعمال.\n• ISO 14001 للبيئة.\nوإذا بتنقل أو بتخزّن أغذية، بتلزمك كمان HACCP أو ISO 22000.",
          en: "In transport, shipping and storage, the usual certificates are:\n• ISO 9001 for quality.\n• ISO 28000 for supply chain security.\n• ISO 45001 for driver and worker safety.\n• ISO 14001 for the environment.\nIf you move or store food, you'll also need HACCP or ISO 22000." },
        { id: "hotel", keys: ["فندق", "فنادق", "منتجع", "شقق فندقيه", "سياحه", "hotel", "resort", "hospitality"],
          ar: "حلو، بالفنادق والضيافة أهم الشهادات بالعادة:\n• ISO 9001 لجودة الخدمة.\n• HACCP أو ISO 22000 لمطابخ الفندق.\n• ISO 45001 لسلامة الموظفين والنزلاء.\n• ISO 14001 وISO 50001 للبيئة والطاقة.\nوINVESTCO Mark بتساعدك بالتسويق، وINVESTCO Safe بخطط الطوارئ والإخلاء.",
          en: "In hotels and hospitality, the usual certificates are:\n• ISO 9001 for service quality.\n• HACCP or ISO 22000 for the hotel kitchens.\n• ISO 45001 for staff and guest safety.\n• ISO 14001 and ISO 50001 for environment and energy.\nINVESTCO Mark can help with marketing, and INVESTCO Safe with emergency and evacuation plans." },
        { id: "agri", keys: ["مزرعه", "مزارع", "زراعه", "زراعي", "خضار", "فواكه", "بيوت بلاستيكيه", "farm", "agricultur", "produce", "greenhouse"],
          ar: "تمام، بالزراعة أهم الشهادات بالعادة:\n• GLOBALG.A.P. للممارسات الزراعية الجيدة، وهاي اللي بيطلبها المستوردين والأسواق الكبيرة.\n• HACCP إذا عندك تعبئة أو تجهيز للمنتجات.\n• شهادة الحلال لبعض المنتجات والأسواق.\nوINVESTCO Trade بتساعدك بالتصدير والتوزيع.",
          en: "In agriculture, the usual certificates are:\n• GLOBALG.A.P. for good agricultural practice, what importers and large markets ask for.\n• HACCP if you pack or process produce.\n• HALAL for some products and markets.\nINVESTCO Trade can help with export and distribution." },
        { id: "energy", keys: ["طاقه", "طاقه شمسيه", "نفط", "بترول", "غاز", "محطه", "محطات", "كهرباء", "energy", "oil", "gas", "solar", "power plant"],
          ar: "تمام، بقطاع الطاقة أهم الشهادات بالعادة:\n• ISO 45001 للصحة والسلامة المهنية.\n• ISO 14001 للإدارة البيئية.\n• ISO 50001 لإدارة الطاقة.\n• ISO 9001 للجودة.\nوINVESTCO Safe بتدرّب فرقك على السلامة وتقييم المخاطر والطوارئ.",
          en: "In energy, the usual certificates are:\n• ISO 45001 for occupational health and safety.\n• ISO 14001 for environmental management.\n• ISO 50001 for energy management.\n• ISO 9001 for quality.\nINVESTCO Safe can train your teams on safety, risk assessment and emergencies." },
        { id: "trading", keys: ["شركه تجاريه", "شركه استيراد", "شركه توزيع", "محلات", "سوبرماركت", "متجر", "تجاره الكترونيه", "trading company", "import company", "distribution company", "retail", "supermarket", "e-commerce", "online store"],
          ar: "تمام، للشركات التجارية والتوزيع أهم الشهادات بالعادة:\n• ISO 9001 للجودة.\n• ISO 10002 لرضا العملاء وإدارة الشكاوى.\n• ISO 28000 لأمن سلاسل التوريد.\nوإذا بتتعامل بمواد غذائية، بتلزمك HACCP أو ISO 22000. وINVESTCO Trade بتساعدك بالاستيراد والتوزيع، وINVESTCO Mark بالتسويق.",
          en: "For trading and distribution companies, the usual certificates are:\n• ISO 9001 for quality.\n• ISO 10002 for customer satisfaction and complaints.\n• ISO 28000 for supply chain security.\nIf you handle food, you'll also need HACCP or ISO 22000. INVESTCO Trade can help with import and distribution, and INVESTCO Mark with marketing." },
        { id: "services", keys: ["شركه خدمات", "خدمات تنظيف", "تنظيف", "حراسه", "امن وحمايه", "استشارات", "مكتب محاسبه", "صيانه", "services company", "cleaning", "security services", "consulting", "maintenance company"],
          ar: "تمام، لشركات الخدمات أهم الشهادات بالعادة:\n• ISO 9001 للجودة، وهاي الأساس.\n• ISO 10002 لرضا العملاء وإدارة الشكاوى.\n• ISO 45001 إذا موظفينك بيشتغلوا بمواقع العملاء.\n• ISO 41001 إذا بتديروا مرافق ومباني.",
          en: "For service companies, the usual certificates are:\n• ISO 9001 for quality, the foundation.\n• ISO 10002 for customer satisfaction and complaints.\n• ISO 45001 if your staff work at client sites.\n• ISO 41001 if you manage facilities and buildings." },
    ];
    var OWNER_KEYS = ["عندي", "عنا", "عندنا", "شركتي", "شركتنا", "مصنعي", "مصنعنا", "مطعمي", "محلي", "مجالي", "مجالنا", "بشتغل", "بنشتغل", "اشتغل", "صاحب", "لدي", "لدينا", "افتح", "بفتح", "i have", "we have", "i own", "i run", "my company", "our company", "my business", "we are a", "i'm a", "we run"];
    var CERT_ASK_KEYS = ["شهاد", "ايزو", "iso", "بتناسبني", "بتناسبنا", "بناسبني", "بحتاج", "بنحتاج", "شو لازمني", "شو بلزمني", "certif", "which", "need"];
    var HELP_KEYS = ["بشو بتفيدني", "بشو ممكن تفيدني", "كيف بتفيدني", "كيف ممكن تفيدني", "بشو بتفيدونا", "كيف بتفيدونا", "كيف بتساعدني", "بشو بتساعدني", "شو بتقدر تعمل", "شو بتقدروا تعملوا", "شو بتقدملي", "شو بتقدمولي", "how can you help", "what can you do", "how can investco help"];
    var lastSector = null, sectorRepeats = 0;

    var CONTACT_AR = "واتساب وتلفون ‎+962 79 534 0107، أو إيميل info@investco-group.com";
    var CONTACT_EN = "WhatsApp or phone +962 79 534 0107, or email info@investco-group.com";
    var GENERAL = [
        { id: "greet", keys: ["مرحب", "اهلا", "هلا", "السلام", "مسا", "صباح", "كيفك", "كيف الحال", "hello", "hi", "hey", "good morning", "good evening"], ar: "هلا والله، نوّرت! كيف أمورك؟ أنا سيف، اسألني عن أي شركة من شركاتنا الست، أو احكيلي شو مجال شغلك.", en: "Hi, and welcome! I'm Saif. Ask me about any of our six companies, or tell me what your business does.", chips: "companies" },
        { id: "thanks", keys: ["شكرا", "مشكور", "يعطيك العافيه", "تسلم", "باي", "مع السلامه", "thank", "thanks", "bye"], ar: "العفو، بخدمتك دايمًا! وإذا احتجت أي إشي إحنا موجودين.", en: "You're welcome, any time! We're here whenever you need us.", closing: true },
        { id: "accr", keys: ["مين الاعتماد", "الاعتماد تبعكم", "اعتمادكم", "جهه الاعتماد", "معتمدين من", "who accredit", "accreditation body", "accredited by"], ar: "اعتمادنا أمريكي من هيئة الاعتماد UAF، وشهاداتنا معترف فيها دوليًا من المنتدى الدولي للاعتماد IAF، ومشمولة باتفاقية الاعتراف المتبادل MLA، وصادرة وفق معايير الآيزو الدولية.", en: "Our accreditation is American, from the UAF accreditation body. Our certificates are internationally recognised by the IAF, covered by the MLA, and issued to international ISO standards.", link: "cert", weight: 3 },
        { id: "clients", keys: ["مع مين اشتغلتو", "مين عملائكم", "عملاءكم", "عملائكم", "زبائنكم", "اشتغلتوا مع", "سابقه اعمال", "مشاريعكم", "clients", "customers", "worked with", "portfolio", "references"], ar: "اشتغلنا مع شركات من قطاعات صناعية وخدمية، وعنا خبرات كبيرة ومشاريع، وفريقنا بيقدر يخدمك بكل التفاصيل الثانية.", en: "We've worked with companies across industrial and service sectors, with strong experience and projects behind us, and our team can walk you through any other details.", lead: true, weight: 2 },
        { id: "about", keys: ["مين انتو", "مين انتم", "من انتم", "عن المجموعه", "المجموعه", "انفستكو", "investco", "شركاتكم", "شو بتعملوا", "تفاصيل الشركه", "who are", "about", "what do you do", "group", "companies"], ar: "INVESTCO GROUP مجموعة مقرها عمّان، بتجمع ست شركات متخصصة: Cert للشهادات والجودة، وTech للتكنولوجيا، وMark للتسويق، وSafe للصحة والسلامة المهنية، وF&B للأغذية والمشروبات، وTrade للتجارة. تأسست المجموعة سنة 2026، وفريقها عنده خبرة لا تقل عن 4 سنين. أكثر إشي بيميّزنا الشفافية وخدمة العميل أولًا، ودايمًا حق العميل قبل حق الشركة. شو مجال شغلك عشان أوجهك للشركة المناسبة؟", en: "INVESTCO GROUP is based in Amman and brings together six specialised companies: Cert (certification and quality), Tech (technology), Mark (marketing), Safe (occupational health and safety), F&B (food and beverage) and Trade. The group was founded in 2026 and its team has at least 4 years of experience. What sets us apart is transparency and putting the client first, always protecting the client's interest before our own. What does your business do, so I can point you to the right company?", chips: "companies" },
        { id: "why", keys: ["ليش اختاركم", "شو بميزكم", "شو بيميزكم", "ليش انتو", "why choose", "why you", "different"], ar: "أكثر إشي بيميّزنا الشفافية وخدمة العميل أولًا، ودايمًا حق العميل قبل حق الشركة. وبالشهادات تحديدًا بيميّزنا الاعتماد، وسرعة إصدار الشهادة، والمرونة مع العميل.", en: "What sets us apart is transparency and putting the client first, always protecting the client's interest before our own. In certification specifically: our accreditation, fast issuing and flexibility." },
        { id: "markets", keys: ["دول", "بلاد", "العراق", "سوريا", "برا الاردن", "خارج الاردن", "countries", "iraq", "syria", "outside jordan"], ar: "بنشتغل حاليًا بالأردن والعراق وسوريا.", en: "We currently work in Jordan, Iraq and Syria." },
        { id: "hours", keys: ["دوام", "ساعات", "اوقات", "مفتوحين", "فاتحين", "اي ساعه", "hours", "open", "working days"], ar: "دوامنا من السبت للخميس، من 9 الصبح لـ 6 المسا. والفريق الفني والدعم الفني موجودين 24 ساعة، فبنرد عليك خلال 24 ساعة حتى لو برا الدوام.", en: "We work Saturday to Thursday, 9 am to 6 pm. Our technical and support teams are available 24 hours, so we reply within 24 hours even outside working hours." },
        { id: "contact", keys: ["تواصل", "اتصل", "اتصال", "رقم", "هاتف", "تلفون", "موبايل", "ايميل", "بريد", "واتس", "contact", "phone", "call", "email", "whatsapp", "number", "reach"], ar: "تقدر تحكي معنا على " + CONTACT_AR + ". أو عبّيلي اسمك ورقمك هون وبحوّلك على القسم المختص.", en: "You can reach us on " + CONTACT_EN + ". Or leave your name and number here and I'll pass you to the right team.", lead: true },
        { id: "where", keys: ["وين", "اين", "موقعكم", "عنوان", "مقر", "مكتب", "عمان", "where", "location", "address", "office", "located"], ar: "مقرنا بعمّان، منطقة الدوار السابع. إذا حابب تزورنا أو ترتب اجتماع، عبّيلي اسمك ورقمك وفريقنا بيرتب معك.", en: "We're in Amman, in the 7th Circle area. To arrange a visit or meeting, leave your name and number and our team will set it up with you.", lead: true },
        { id: "price", keys: ["سعر", "اسعار", "تكلف", "كلفه", "بكلف", "بتكلف", "قديش بدفع", "كم بدفع", "عرض سعر", "مصاري", "price", "cost", "quote", "how much", "fee", "pricing"], ar: "السعر بيعتمد على طبيعة شغلك وحجمه، عشان هيك فريقنا بيعطيك عرض سعر خاص فيك. وفي كمان استشارة أولية مجانية على التلفون. عبّيلي اسمك ورقمك وبحوّلك عليهم.", en: "Pricing depends on the nature and size of your work, so our team prepares a quote just for you, and there's a free initial consultation by phone. Leave your name and number and I'll pass you to them.", lead: true, weight: 3 },
        { id: "consult", keys: ["استشاره", "استشير", "consult", "advice"], ar: "أكيد، عنا استشارة أولية مجانية على التلفون مع فريقنا. عبّيلي اسمك ورقمك وبيتواصلوا معك.", en: "Sure, we offer a free initial consultation by phone with our team. Leave your name and number and they'll contact you.", lead: true },
        { id: "join", keys: ["انضم", "انضمام", "شراكه", "شريك", "تعاون", "استثمار", "join", "partner", "invest", "collaborat"], ar: "يا هلا! سواء حابب تتعاون مع وحدة من شركاتنا أو تنضم للمجموعة، عبّيلي اسمك ورقمك وفريقنا بيحكي معك.", en: "Great to hear! Whether you'd like to work with one of our companies or join the group, leave your name and number and our team will talk with you.", lead: true },
        { id: "jobs", keys: ["وظيف", "توظيف", "شاغر", "سيره ذاتيه", "تدريب صيفي", "تدريب طلاب", "انترن", "cv", "career", "job", "hiring", "vacanc", "intern"], ar: "بحوّلك على القسم المعني بهالخصوص. تقدر تحكي معهم على ‎+962 79 534 0107، أو تبعت إيميل على info@investco-group.com.", en: "I'll point you to the right department for that. You can call +962 79 534 0107 or email info@investco-group.com.", weight: 2 },
        { id: "human", keys: ["موظف", "شخص", "انسان", "بدي احكي", "اكلم", "بشري", "حولني", "حوّلني", "وصلني", "human", "person", "agent", "someone", "representative", "transfer me"], ar: "على راسي! أنا مساعد آلي، وإذا بدك الجواب من أهله: احذف إجابتين واستعين بصديق، وصديقك هون فريقنا. احكي معهم على واتساب ‎+962 79 534 0107 أو إيميل info@investco-group.com، أو عبّيلي اسمك ورقمك وبحوّلك عليهم هلأ.", en: "Of course! I'm an automated assistant, so time for a lifeline: phone a friend, and your friend here is our team. Reach them on WhatsApp +962 79 534 0107 or info@investco-group.com, or leave your name and number and I'll connect you now.", lead: true, lifeline: true, weight: 1, ar2: "على راسي! أنا مساعد آلي، وفريقنا جاهز يحكي معك. احكي معهم على واتساب ‎+962 79 534 0107 أو إيميل info@investco-group.com، أو عبّيلي اسمك ورقمك وبحوّلك عليهم هلأ.", en2: "Of course! I'm an automated assistant, and our team is ready to talk with you. Reach them on WhatsApp +962 79 534 0107 or info@investco-group.com, or leave your name and number and I'll connect you now." },
        { id: "confused", keys: ["محتار", "محتاره", "حيران", "مش عارف", "مش متاكد", "ما بعرف", "مش فاهم", "مش واضح", "تايه", "confused", "not sure", "don't know", "dont know", "unsure"], ar: "ليش محتار؟ ولا يهمك، احذف إجابتين واستعين بصديق! فريقنا بيسمع منك وبيدلّك على الأنسب لشغلك بدون أي التزام. احكي معهم على واتساب ‎+962 79 534 0107 أو إيميل info@investco-group.com، أو عبّيلي اسمك ورقمك وبحوّلك عليهم.", en: "Not sure which way to go? No problem, use a lifeline: phone a friend! Our team will listen and point you to what fits your business, with no commitment. Reach them on WhatsApp +962 79 534 0107 or info@investco-group.com, or leave your name and number and I'll connect you.", lead: true, lifeline: true, weight: 2, ar2: "ولا يهمك، فريقنا بيسمع منك وبيدلّك على الأنسب لشغلك بدون أي التزام. احكي معهم على واتساب ‎+962 79 534 0107 أو إيميل info@investco-group.com، أو عبّيلي اسمك ورقمك وبحوّلك عليهم.", en2: "No problem, our team will listen and point you to what fits your business, with no commitment. Reach them on WhatsApp +962 79 534 0107 or info@investco-group.com, or leave your name and number and I'll connect you." },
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
                            ? "أكيد، بنقدّم شهادة " + std + " من خلال INVESTCO Cert، وبنمشي معك من تقييم الجاهزية لحتى إصدار الشهادة. التفاصيل موجودة بصفحة الشهادة."
                            : "Yes, INVESTCO Cert offers " + std + " certification and supports you from the readiness assessment to the certificate. See the certificate page for details.",
                    link: { href: "/sector-certification/" + STANDARDS[s][0] + ".html", label: std },
                    chips: "cert",
                };
            }
        }

        // The visitor's own business: name the certificates and sister companies that usually fit.
        var sector = null, sectorHits = 0;
        SECTORS.forEach(function (sc) {
            var h = hits(q, sc.keys);
            if (h > sectorHits) { sectorHits = h; sector = sc; }
        });
        var owner = hits(q, OWNER_KEYS) > 0;
        var certAsk = hits(q, CERT_ASK_KEYS) > 0;
        var helpAsk = hits(q, HELP_KEYS) > 0;
        if (sector && (owner || certAsk || helpAsk || q.trim().split(" ").length <= 3)) {
            return sectorAnswer(sector, L);
        }
        if ((certAsk && /بتناسب|بناسب|بحتاج|بنحتاج|لازمني|بلزمني|which|need/.test(q) && !/(9001|14001|45001|22000|27001|haccp|حلال)/.test(q)) || helpAsk) {
            if (lastSector) return sectorAnswer(lastSector, L);
            return {
                text: L === "ar"
                    ? (helpAsk
                        ? "بكل سرور! عنا ست شركات بتغطي الشهادات والجودة، والتكنولوجيا، والتسويق، والسلامة المهنية، والأغذية والمشروبات، والتجارة. احكيلي شو مجال شغلك (مصنع؟ مطعم؟ مقاولات؟ شركة تقنية؟…) وبقلك بالزبط كيف بنقدر نفيدك."
                        : "بتعتمد على مجال شغلك. احكيلي شو بتشتغل (مصنع؟ مطعم؟ مقاولات؟ شركة تقنية؟ مدرسة؟…) وبقلك أشهر الشهادات اللي بتناسبك.")
                    : (helpAsk
                        ? "Happy to help! Our six companies cover certification and quality, technology, marketing, occupational safety, food and beverage, and trade. Tell me what your business does (a factory? restaurant? contractor? tech company?…) and I'll tell you exactly how we can help."
                        : "It depends on your field. Tell me what your business does (a factory? restaurant? contractor? tech company? school?…) and I'll name the certificates that usually fit."),
                chips: "companies",
            };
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
            if (h) consider((g.id === "greet" || g.id === "thanks" ? 0.9 : 1.6) * h + (g.weight || 0), { gen: g });
        });

        if (!best) {
            return {
                text:
                    L === "ar"
                        ? "هاد السؤال بدّه حدا من فريقنا يجاوبك عليه بالتفصيل، وما بدي أعطيك معلومة مش دقيقة. عبّيلي اسمك ورقمك وبحوّلك على القسم المختص."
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
            return { text: best.faq[L], link: { href: CO[best.faq.co].href, label: CO[best.faq.co].name }, chips: best.faq.co, lead: !!best.faq.lead };
        }
        var g = best.gen;
        var text = g.lifeline && lifelineUsed ? g[L + "2"] : g[L];
        if (g.lifeline) lifelineUsed = true;
        return {
            text: text,
            lead: !!g.lead,
            chips: g.chips,
            closing: !!g.closing,
            link: g.link ? { href: CO[g.link].href, label: CO[g.link].name } : null,
        };
    }

    function sectorAnswer(sc, L) {
        context = "cert";
        if (lastSector === sc) {
            // Asked again about the same business: the next step is a person who can look at the details.
            return {
                text: L === "ar"
                    ? "حكيتلك أشهر الشهادات لمجالك، بس اختيار الأنسب إلك بالزبط بدّه حدا يعرف تفاصيل شغلك: حجمه ومنتجاتك والأسواق اللي بتشتغل فيها. هون الأحسن تحذف إجابتين وتستعين بصديق، والصديق فريقنا! عبّيلي اسمك ورقمك وبحوّلك عليهم."
                    : "Those are the usual certificates for your field, but picking exactly the right ones needs someone who knows your details: size, products and markets. Time for a lifeline: phone a friend, and the friend is our team! Leave your name and number and I'll connect you.",
                lead: true,
                lifelineLine: true,
            };
        }
        sectorRepeats = lastSector === sc ? sectorRepeats + 1 : 0;
        lastSector = sc;
        return { text: sc[L], link: { href: CO.cert.href, label: CO.cert.name }, chips: "cert" };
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
                if (data.reply.indexOf("استعين بصديق") !== -1 || /phone a friend/i.test(data.reply)) lifelineUsed = true;
                return { text: data.reply.trim(), lead: !!data.lead, link: data.link || null };
            })
            .finally(function () {
                if (timer) clearTimeout(timer);
            });
    }

    /* ------------------------------------------------------------------ UI */
    var root, launcher, panel, log, input, form, teaser, chipsBox;
    var opened = false, busy = false, started = false, asked = 0, offered = false, lifelineUsed = false;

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
        var micBtn = voiceButton();
        if (micBtn) form.appendChild(micBtn);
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
            if (micBtn) micBtn.setAttribute("aria-label", micBtn.classList.contains("is-live") ? t("micStop") : t("mic"));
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

    /* --------------------------------------------------- voice (speech to text) */
    // The visitor talks, the browser turns it into text, and Saif answers it like a typed question.
    // Uses the browser's own speech recognition (Chrome, Edge, Safari); the button is hidden where it isn't available.
    var Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    function voiceButton() {
        if (!Recognition) return null;
        var btn = el("button", "ichat-mic");
        btn.type = "button";
        btn.innerHTML = '<i class="fa-solid fa-microphone" aria-hidden="true"></i>';
        var rec = null, finalText = "", before = "";

        function stop(send) {
            if (!rec) return;
            var r = rec;
            rec = null;
            btn.classList.remove("is-live");
            btn.setAttribute("aria-label", t("mic"));
            input.placeholder = t("placeholder");
            try { r.stop(); } catch (e) {}
            if (send && input.value.trim()) form.requestSubmit ? form.requestSubmit() : sendFromInput();
        }

        btn.addEventListener("click", function () {
            if (rec) return stop(true);
            if (busy) return;
            rec = new Recognition();
            rec.lang = lang() === "ar" ? "ar-JO" : "en-US";
            rec.interimResults = true;
            rec.continuous = false;
            rec.maxAlternatives = 1;
            finalText = "";
            before = input.value.trim();
            btn.classList.add("is-live");
            btn.setAttribute("aria-label", t("micStop"));
            input.placeholder = t("listening");

            rec.onresult = function (e) {
                var interim = "";
                for (var i = e.resultIndex; i < e.results.length; i++) {
                    if (e.results[i].isFinal) finalText += e.results[i][0].transcript;
                    else interim += e.results[i][0].transcript;
                }
                input.value = (before ? before + " " : "") + (finalText + interim).trim();
                grow();
            };
            rec.onerror = function (e) {
                var r = rec;
                rec = null;
                btn.classList.remove("is-live");
                input.placeholder = t("placeholder");
                if (e.error === "not-allowed" || e.error === "service-not-allowed") {
                    botSay({ text: t("micDenied"), chips: chipsBox._kind || "companies" });
                } else if (e.error === "no-speech") {
                    botSay({ text: t("micNothing"), chips: chipsBox._kind || "companies" });
                }
            };
            rec.onend = function () {
                if (rec) stop(true);
            };
            try { rec.start(); } catch (err) { stop(false); }
        });
        btn.setAttribute("aria-label", t("mic"));
        return btn;
    }

    function sendFromInput() {
        send(input.value);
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
        if (res.closing) b.appendChild(el("p", "ichat-closing", t("closing")));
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

        asked++;
        reply.then(function (res) {
            var lastBot = history.filter(function (m) { return m.role === "assistant"; }).pop();
            if (lastBot && lastBot.content === res.text && !preset) {
                res = {
                    text: lang() === "ar"
                        ? "عشان أفيدك صح، احكيلي أكثر عن شغلك: شو مجالك وشو حابب تحقق؟ وإذا بتحب تختصر الطريق، فريقنا جاهز يحكي معك."
                        : "To help you properly, tell me a bit more about your business: what field are you in and what would you like to achieve? Or, to save time, our team is ready to talk with you.",
                    chips: "companies",
                };
            }
            // After several questions, offer the team once (the AI follows the same rule itself).
            if (!CHAT_ENDPOINT && asked >= 5 && !offered && !res.lead && !preset) {
                offered = true;
                var ll = !lifelineUsed;
                lifelineUsed = true;
                res = {
                    text: res.text + "\n\n" + (lang() === "ar"
                        ? (ll ? "وإذا حابب ندخل بالتفاصيل أكثر، احذف إجابتين واستعين بصديق: فريقنا بيفيدك أحسن مني. " : "وإذا حابب تدخل بالتفاصيل أكثر، فريقنا بيقدر يفيدك أحسن مني. ") + "عبّيلي اسمك ورقمك وبحوّلك عليهم."
                        : (ll ? "If you'd like to go deeper, time for a lifeline: phone a friend. Our team can help you better than I can. " : "If you'd like to go into more detail, our team can help you better than I can. ") + "Leave your name and number and I'll pass you to them."),
                    link: res.link,
                    chips: res.chips,
                    lead: true,
                };
            }
            if (res.lifelineLine) lifelineUsed = true;
            if (res.lead && !lifelineUsed) {
                lifelineUsed = true;
                res = {
                    text: (lang() === "ar"
                        ? "هون بصراحة بنصحك تحذف إجابتين وتستعين بصديق، والصديق هو فريقنا! "
                        : "Honestly, this is the moment for a lifeline: phone a friend, and the friend is our team! ") + res.text,
                    link: res.link,
                    chips: res.chips,
                    lead: true,
                    closing: res.closing,
                };
            }
            if (res.lead) offered = true;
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
    var WA_NUMBER = "962795340107";

    function leadCard() {
        var L = lang();
        var card = el("form", "ichat-lead");
        card.noValidate = true;
        var fName = field("text", t("name"), "name", "name");
        var fPhone = field("tel", t("phone"), "phone", "tel");
        fPhone.input.setAttribute("dir", "ltr");
        fPhone.input.inputMode = "tel";
        var fEmail = field("email", t("email"), "email", "email");
        fEmail.input.setAttribute("dir", "ltr");
        var fMsg = field("textarea", t("msg"), "message");
        var honey = el("input");
        honey.type = "checkbox";
        honey.name = "botcheck";
        honey.tabIndex = -1;
        honey.className = "ichat-honey";
        honey.setAttribute("aria-hidden", "true");
        var status = el("p", "ichat-lead-status");
        status.setAttribute("role", "status");
        var actions = el("div", "ichat-lead-actions");
        var waBtn = el("button", "ichat-lead-send ichat-lead-wa");
        waBtn.type = "submit";
        waBtn.innerHTML = '<i class="fa-brands fa-whatsapp" aria-hidden="true"></i>';
        waBtn.appendChild(el("span", null, t("wa")));
        var mailBtn = el("button", "ichat-lead-send ichat-lead-mail", t("byEmail"));
        mailBtn.type = "button";
        actions.appendChild(waBtn);
        actions.appendChild(mailBtn);
        [fName.wrap, fPhone.wrap, fEmail.wrap, fMsg.wrap, honey, actions, status].forEach(function (n) { card.appendChild(n); });
        log.appendChild(card);

        function check(needEmail) {
            var name = fName.input.value.trim();
            var phone = fPhone.input.value.trim();
            var email = fEmail.input.value.trim();
            var phoneOk = /^[+\d][\d\s\-()]{6,}$/.test(phone);
            var emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
            status.className = "ichat-lead-status is-error";
            if (name.length < 2 || !phoneOk) {
                status.textContent = t("invalid");
                (name.length < 2 ? fName.input : fPhone.input).focus();
                return null;
            }
            if ((needEmail || email) && !emailOk) {
                status.textContent = t("invalidEmail");
                fEmail.input.focus();
                return null;
            }
            status.textContent = "";
            return { name: name, phone: phone, email: emailOk ? email : "", note: fMsg.input.value.trim() };
        }

        function summary() {
            // The visitor's own questions, newest last, kept short for a WhatsApp message.
            var qs = history.filter(function (m) { return m.role === "user"; }).map(function (m) { return "- " + m.content; });
            var txt = qs.slice(-4).join("\n");
            return txt.length > 600 ? txt.slice(0, 600) + "…" : txt;
        }

        function record(d, channel) {
            var transcript = history
                .map(function (m) { return (m.role === "user" ? "Visitor: " : "Saif: ") + m.content; })
                .join("\n\n");
            var payload = {
                access_key: WEB3FORMS_KEY,
                subject: "INVESTCO website chat (" + channel + ") - " + d.name,
                from_name: "INVESTCO GROUP website chat (Saif)",
                Name: d.name,
                Phone: d.phone,
                Email: d.email || "-",
                Message: d.note || "-",
                "Prefers": channel,
                Language: L,
                Page: location.href,
                Conversation: transcript || "-",
                botcheck: honey.checked ? "1" : "",
            };
            if (d.email) payload.replyto = d.email;
            var controller = typeof AbortController === "function" ? new AbortController() : null;
            var timer = controller ? setTimeout(function () { controller.abort(); }, 15000) : null;
            return fetch("https://api.web3forms.com/submit", {
                method: "POST",
                headers: { "Content-Type": "application/json", Accept: "application/json" },
                body: JSON.stringify(payload),
                signal: controller ? controller.signal : undefined,
            })
                .then(function (res) {
                    return res.json().catch(function () { return {}; }).then(function (x) { return res.ok && x.success === true; });
                })
                .catch(function () { return false; })
                .then(function (ok) {
                    if (timer) clearTimeout(timer);
                    return ok;
                });
        }

        function done(message) {
            card.classList.add("is-done");
            card.textContent = "";
            card.appendChild(el("p", "ichat-lead-ok", message));
            card.appendChild(el("p", "ichat-closing", t("closing")));
            setChips("companies", true);
            scrollDown();
        }

        // WhatsApp first: open it straight from the click (so it isn't blocked), and keep a copy by email.
        card.addEventListener("submit", function (e) {
            e.preventDefault();
            var d = check(false);
            if (!d) return;
            var lines = L === "ar"
                ? ["مرحبا، أنا " + d.name + " (" + d.phone + ")", "جاي من المحادثة مع سيف على موقع INVESTCO."]
                : ["Hello, I'm " + d.name + " (" + d.phone + ")", "I'm coming from the chat with Saif on the INVESTCO website."];
            var qs = summary();
            if (qs) lines.push((L === "ar" ? "أسئلتي:" : "My questions:") + "\n" + qs);
            if (d.note) lines.push(d.note);
            window.open("https://wa.me/" + WA_NUMBER + "?text=" + encodeURIComponent(lines.join("\n\n")), "_blank", "noopener");
            record(d, "WhatsApp");
            done(t("sentWa"));
        });

        mailBtn.addEventListener("click", function () {
            var d = check(true);
            if (!d) return;
            mailBtn.disabled = waBtn.disabled = true;
            mailBtn.textContent = t("sending");
            record(d, "Email").then(function (ok) {
                if (ok) return done(t("sent"));
                mailBtn.disabled = waBtn.disabled = false;
                mailBtn.textContent = t("byEmail");
                status.textContent = t("failed");
                status.className = "ichat-lead-status is-error";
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
