/* Bilingual dictionary (Arabic / English) and language switching. */
window.I18N = (function () {
    var translations = {
        ar: {
            "brand.tagline": "مجموعة أعمال",
            "nav.home": "الرئيسية",
            "nav.about": "عن المجموعة",
            "nav.sectors": "مجالات عملنا",
            "nav.values": "قيمنا",
            "nav.faq": "الأسئلة الشائعة",
            "nav.contact": "تواصل معنا",
            "nav.news": "الأخبار",
            "nav.companyNews": "أخبار Investco Group",
            "nav.worldNews": "أخبار العالم",
            "header.langSwitch": "English",
            "header.langAria": "تغيير اللغة",
            "header.menuOpen": "فتح القائمة",
            "header.menuClose": "إغلاق القائمة",
            "header.menuLabel": "القائمة",
            "hero.kicker": "مجموعة أعمال أردنية",
            "hero.title": "شركات متخصّصة برؤية واحدة",
            "hero.subtitle":
                "نربط في INVESTCO GROUP شركات متخصصة في مجالات متعددة، لتقديم منظومة خدمات متكاملة وتعزيز التعاون وخلق فرص أعمال وشراكات تدعم النمو المستدام.",
            "hero.cta1": "تعرّف على قطاعاتنا",
            "hero.cta2": "تواصل معنا",
            "hero.soundToggle": "تشغيل أو كتم صوت الفيديو",
            "hero.playToggle": "إيقاف مؤقت أو تشغيل الفيديو",
            "hero.fullscreen": "عرض بملء الشاشة",
            "hero.slide1": "الفيديو التعريفي",
            "hero.slide2": "شعار المجموعة",
            "hero.prev": "الشريحة السابقة",
            "hero.next": "الشريحة التالية",
            "companies.kicker": "شركات المجموعة",
            "about.kicker": "عن المجموعة",
            "about.title": "هوية مؤسسية موحّدة، واستقلالية لكل شركة",
            "about.p1":
                "تجمع مجموعة INVESTCO GROUP شركات متخصصة تحت مظلة واحدة، لتقديم منظومة متكاملة من الخدمات ترتكز على الجودة والاحترافية والابتكار في تطوير الأعمال.",
            "about.p2":
                "نؤمن بأن التعاون بين الشركات يخلق قيمة مضاعفة، لذلك نعمل على تعزيز الشراكات وبناء فرص أعمال تدعم التوسع والنمو المستدام، مع الحفاظ على تخصص كل شركة واستقلاليتها.",
            "about.card1.title": "ربط الشركات والخدمات",
            "about.card1.text": "ربط الشركات والخدمات المتخصصة ضمن منظومة عمل واحدة تخدم عملاءنا بمرونة وكفاءة.",
            "about.card2.title": "خلق فرص الأعمال",
            "about.card2.text": "بناء شراكات وفرص أعمال تدعم النمو المستدام للمجموعة وشركاتها.",
            "about.stat1.label": "قطاعات متخصّصة",
            "about.stat2.label": "هوية مؤسسية موحّدة",
            "about.stat3.label": "التزام بالجودة",
            "about.vision.title": "رؤيتنا",
            "about.vision.text":
                "أن نصبح مجموعة موثوقة ومعروفة في مجال حلول الأعمال، نتميز بجودة خدماتنا، ومهنيتنا في العمل، والعلاقات المستدامة التي نبنيها مع عملائنا.",
            "about.mission.title": "رسالتنا",
            "about.mission.text":
                "تقديم خدمات عالية الجودة ودعم موثوق للشركات والمؤسسات ضمن مختلف قطاعات أعمالنا، بما يشمل خدمات الشهادات، والتأهيل والدعم الفني، والتسويق، وتكنولوجيا المعلومات، والأغذية والمشروبات. ونلتزم بتقديم حلول عملية، والحفاظ على المعايير المهنية، وبناء علاقات مستدامة قائمة على الثقة والقيمة.",
            "sectors.kicker": "شركاتنا ومجالات عملنا",
            "sectors.title": "مجالات متخصّصة تحت مظلة واحدة",
            "sectors.intro": "تضم المجموعة شركات تعمل في قطاعات حيوية متكاملة، تخدم الأفراد والمنشآت بمعايير احترافية عالية.",
            "sectors.0.title": "الشهادات والجودة",
            "sectors.0.desc": "حلول الاعتماد وإدارة الجودة وضمان المطابقة للمعايير المحلية والدولية.",
            "sectors.1.title": "التكنولوجيا",
            "sectors.1.desc": "خدمات تقنية وحلول رقمية تدعم التحول الرقمي وكفاءة الأعمال.",
            "sectors.2.title": "التسويق",
            "sectors.2.desc": "استراتيجيات تسويق متكاملة تبني العلامة التجارية وتوسّع الوصول.",
            "sectors.3.title": "التجارة",
            "sectors.3.desc": "أنشطة تجارية وتوزيع منتجات وخدمات بمعايير احترافية موثوقة.",
            "sectors.4.title": "خدمات التأهيل في مجال الصحة والسلامة المهنية",
            "sectors.4.desc": "برامج تأهيل وتدريب في الصحة والسلامة المهنية وتهيئة بيئات عمل آمنة.",
            "sectors.5.title": "الأغذية والمشروبات",
            "sectors.5.desc": "مشاريع ضيافة وأغذية ومشروبات بمعايير جودة عالية.",
            "sectors.cta": "هل ترغب بالتعاون معنا؟ تواصل الآن",
            "values.kicker": "قيمنا",
            "values.title": "مبادئ تقود عملنا ومستقبل شركاتنا",
            "values.0.title": "الجودة",
            "values.0.desc": "نلتزم بمعايير عالية في كل خدمة نقدمها عبر شركاتنا.",
            "values.1.title": "الاحترافية",
            "values.1.desc": "فريق متخصص يعمل بدقة ومسؤولية لتحقيق أفضل النتائج.",
            "values.2.title": "الابتكار",
            "values.2.desc": "نطوّر أساليب عملنا وحلولنا لمواكبة متطلبات السوق.",
            "values.3.title": "التعاون",
            "values.3.desc": "نبني شراكات مستدامة تعزز التعاون بين الشركات والقطاعات.",
            "values.4.title": "النمو المستدام",
            "values.4.desc": "نستثمر في فرص تدعم النمو طويل الأمد للمجموعة.",
            "values.5.title": "الربط بين الشركات",
            "values.5.desc": "نوظّف تكامل التخصصات لخلق قيمة مضاعفة لعملائنا.",
            "contact.kicker": "تواصل معنا",
            "contact.title": "لنبدأ حوارًا حول فرص التعاون",
            "contact.intro":
                "سواء كنت مهتمًا بالتعاون مع إحدى شركاتنا أو بالانضمام إلى المجموعة، أرسل لنا رسالتك وسيتواصل معك فريقنا في أقرب وقت.",
            "contact.locationLabel": "المقر",
            "contact.location": "عمّان، المملكة الأردنية الهاشمية",
            "contact.emailLabel": "البريد الإلكتروني",
            "contact.phoneLabel": "الهاتف",
            "contact.whatsappLabel": "واتساب",
            "contact.whatsappCta": "راسلنا على واتساب",
            "whatsapp.float": "تواصل معنا عبر واتساب",
            "form.name": "الاسم",
            "form.namePh": "اسمك الكامل",
            "form.email": "البريد الإلكتروني",
            "form.emailPh": "you@example.com",
            "form.phone": "رقم الهاتف",
            "form.phonePh": "+962 7X XXX XXXX",
            "form.message": "الرسالة",
            "form.messagePh": "كيف يمكننا مساعدتك؟",
            "form.submit": "إرسال",
            "form.sending": "جارٍ الإرسال...",
            "form.success": "شكرًا لك! تم استلام رسالتك وسنتواصل معك قريبًا.",
            "form.error": "تعذّر إرسال رسالتك. يرجى المحاولة مرة أخرى أو مراسلتنا على info@investco-group.com أو الاتصال على ‎+962 79 534 0107.",
            "form.networkError": "حدثت مشكلة في الاتصال. يرجى المحاولة مرة أخرى أو مراسلتنا على info@investco-group.com أو الاتصال على ‎+962 79 534 0107.",
            "form.unavailable": "خدمة التواصل غير متاحة حاليًا، يرجى المحاولة لاحقًا.",
            "footer.about": "مجموعة أعمال أردنية تربط شركات متخصصة تحت هوية مؤسسية موحّدة، وتدعم التعاون وخلق فرص الأعمال والنمو المستدام.",
            "footer.explore": "استكشف",
            "footer.companies": "شركاتنا",
            "footer.location": "المقر",
            "footer.address": "عمّان، المملكة الأردنية الهاشمية",
            "footer.rights": "© 2026 INVESTCO GROUP. جميع الحقوق محفوظة.",
            "footer.tagline": "هوية موحّدة، تخصص في كل شركة.",
        },
        en: {
            "brand.tagline": "Business Group",
            "nav.home": "Home",
            "nav.about": "About",
            "nav.sectors": "Sectors",
            "nav.values": "Values",
            "nav.faq": "FAQ",
            "nav.contact": "Contact",
            "nav.news": "News",
            "nav.companyNews": "Investco Group News",
            "nav.worldNews": "World News",
            "header.langSwitch": "عربي",
            "header.langAria": "Change language",
            "header.menuOpen": "Open menu",
            "header.menuClose": "Close menu",
            "header.menuLabel": "Menu",
            "hero.kicker": "A Jordanian business group",
            "hero.title": "Specialised Companies, One Vision",
            "hero.subtitle":
                "INVESTCO GROUP brings together specialised companies across multiple sectors, delivering an integrated portfolio of services that fosters collaboration, creates business opportunities and partnerships, and drives sustainable growth.",
            "hero.cta1": "Explore our sectors",
            "hero.cta2": "Contact us",
            "hero.soundToggle": "Turn video sound on or off",
            "hero.playToggle": "Pause or play the video",
            "hero.fullscreen": "View full screen",
            "hero.slide1": "Introduction video",
            "hero.slide2": "Group logo",
            "hero.prev": "Previous slide",
            "hero.next": "Next slide",
            "companies.kicker": "Group companies",
            "about.kicker": "About the group",
            "about.title": "A unified corporate identity, independent companies",
            "about.p1":
                "INVESTCO GROUP unites specialised companies under one umbrella, offering an integrated range of services built on quality, professionalism and innovation in business development.",
            "about.p2":
                "We believe that collaboration between companies creates multiplied value, so we strengthen partnerships and build business opportunities that support expansion and sustainable growth while preserving each company’s specialisation and independence.",
            "about.card1.title": "Connecting companies and services",
            "about.card1.text": "Linking specialised companies and services within one flexible, efficient working ecosystem.",
            "about.card2.title": "Creating business opportunities",
            "about.card2.text": "Building partnerships and business opportunities that support the group’s sustainable growth.",
            "about.stat1.label": "Specialised sectors",
            "about.stat2.label": "Unified corporate identity",
            "about.stat3.label": "Commitment to quality",
            "about.vision.title": "Our Vision",
            "about.vision.text":
                "To become a trusted and recognized business solutions group, distinguished by the quality of our services, the professionalism of our approach, and the lasting relationships we build with our clients.",
            "about.mission.title": "Our Mission",
            "about.mission.text":
                "To provide businesses with high-quality services and dependable support across our diverse business sectors, including certification, qualification and technical support, marketing, information technology and food and beverage. We are committed to delivering practical solutions, maintaining professional standards, and building lasting relationships based on trust and value.",
            "sectors.kicker": "Our companies and sectors",
            "sectors.title": "Specialised fields under one umbrella",
            "sectors.intro":
                "The group includes companies operating in vital, integrated sectors, serving individuals and organisations to high professional standards.",
            "sectors.0.title": "Certification & Quality",
            "sectors.0.desc": "Accreditation solutions, quality management and compliance with local and international standards.",
            "sectors.1.title": "Technology",
            "sectors.1.desc": "Technology services and digital solutions that support digital transformation and business efficiency.",
            "sectors.2.title": "Marketing",
            "sectors.2.desc": "Integrated marketing strategies that build the brand and expand reach.",
            "sectors.3.title": "Trade",
            "sectors.3.desc": "Commercial activities, product distribution and services to trusted professional standards.",
            "sectors.4.title": "Occupational Health & Safety Qualification Services",
            "sectors.4.desc": "Qualification and training programmes in occupational health and safety that build safe workplaces.",
            "sectors.5.title": "Food & Beverage",
            "sectors.5.desc": "Hospitality, food and beverage projects to high quality standards.",
            "sectors.cta": "Interested in partnering with us? Get in touch",
            "values.kicker": "Our values",
            "values.title": "Principles that guide our work and our companies’ future",
            "values.0.title": "Quality",
            "values.0.desc": "We are committed to high standards in every service we deliver across our companies.",
            "values.1.title": "Professionalism",
            "values.1.desc": "A specialised team working with precision and responsibility to achieve the best results.",
            "values.2.title": "Innovation",
            "values.2.desc": "We develop our methods and solutions to keep pace with market demands.",
            "values.3.title": "Collaboration",
            "values.3.desc": "We build lasting partnerships that strengthen cooperation between companies and sectors.",
            "values.4.title": "Sustainable growth",
            "values.4.desc": "We invest in opportunities that support the group’s long-term growth.",
            "values.5.title": "Connecting companies",
            "values.5.desc": "We harness the integration of specialisations to create multiplied value for our clients.",
            "contact.kicker": "Contact us",
            "contact.title": "Let’s start a conversation about cooperation",
            "contact.intro":
                "Whether you are interested in partnering with one of our companies or joining the group, send us your message and our team will get back to you soon.",
            "contact.locationLabel": "Head office",
            "contact.location": "Amman, Hashemite Kingdom of Jordan",
            "contact.emailLabel": "Email",
            "contact.phoneLabel": "Phone",
            "contact.whatsappLabel": "WhatsApp",
            "contact.whatsappCta": "Message us on WhatsApp",
            "whatsapp.float": "Chat with us on WhatsApp",
            "form.name": "Name",
            "form.namePh": "Your full name",
            "form.email": "Email",
            "form.emailPh": "you@example.com",
            "form.phone": "Phone number",
            "form.phonePh": "+962 7X XXX XXXX",
            "form.message": "Message",
            "form.messagePh": "How can we help you?",
            "form.submit": "Send",
            "form.sending": "Sending...",
            "form.success": "Thank you! We have received your message and will get back to you soon.",
            "form.error": "We could not send your message. Please try again, email info@investco-group.com or call +962 79 534 0107.",
            "form.networkError": "A connection problem occurred. Please try again, email info@investco-group.com or call +962 79 534 0107.",
            "form.unavailable": "The contact service is currently unavailable, please try again later.",
            "footer.about":
                "A Jordanian business group connecting specialised companies under a unified corporate identity, fostering collaboration, business opportunities and sustainable growth.",
            "footer.explore": "Explore",
            "footer.companies": "Our companies",
            "footer.location": "Head office",
            "footer.address": "Amman, Hashemite Kingdom of Jordan",
            "footer.rights": "© 2026 INVESTCO GROUP. All rights reserved.",
            "footer.tagline": "One identity, specialisation in every company.",
        },
    };

    var current = "ar";

    function t(key) {
        if (translations[current] && typeof translations[current][key] === "string") {
            return translations[current][key];
        }
        if (translations.ar[key]) {
            return translations.ar[key];
        }
        return "";
    }

    function apply() {
        document.querySelectorAll("[data-i18n]").forEach(function (el) {
            var value = t(el.getAttribute("data-i18n"));
            if (value) {
                el.textContent = value;
            }
        });
        document.querySelectorAll("[data-i18n-placeholder]").forEach(function (el) {
            var value = t(el.getAttribute("data-i18n-placeholder"));
            if (value) {
                el.setAttribute("placeholder", value);
            }
        });
        document.querySelectorAll("[data-i18n-aria]").forEach(function (el) {
            var value = t(el.getAttribute("data-i18n-aria"));
            if (value) {
                el.setAttribute("aria-label", value);
            }
        });
    }

    function get() {
        return current;
    }

    function set(lang) {
        current = lang === "en" ? "en" : "ar";
        document.documentElement.setAttribute("lang", current);
        document.documentElement.setAttribute("dir", current === "en" ? "ltr" : "rtl");
        try {
            window.localStorage.setItem("app_lang", current);
        } catch (e) {
            /* storage unavailable */
        }
        apply();
        document.dispatchEvent(new window.CustomEvent("appbuilder:langchange", { detail: { lang: current } }));
    }

    function init() {
        var stored = "ar";
        try {
            stored = window.localStorage.getItem("app_lang") || "ar";
        } catch (e) {
            stored = "ar";
        }
        set(stored);
    }

    function register(dict) {
        if (!dict) {
            return;
        }
        ["ar", "en"].forEach(function (lang) {
            if (dict[lang]) {
                Object.keys(dict[lang]).forEach(function (key) {
                    translations[lang][key] = dict[lang][key];
                });
            }
        });
    }

    return { t: t, get: get, set: set, init: init, apply: apply, register: register };
})();
