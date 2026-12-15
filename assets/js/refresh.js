/* Turns each list of certification groups into tabs, so the page shows one group at a time.
   Without JavaScript every group stays visible as before. */
document.addEventListener("DOMContentLoaded", function () {
    var grids = [];
    document.querySelectorAll(".cert-group").forEach(function (group) {
        var parent = group.parentElement;
        if (parent && grids.indexOf(parent) === -1) grids.push(parent);
    });

    grids.forEach(function (grid, gridIndex) {
        var groups = Array.prototype.slice.call(grid.children).filter(function (el) {
            return el.classList.contains("cert-group");
        });
        if (groups.length < 2) return;

        var tabList = document.createElement("div");
        tabList.className = "cert-tabs";
        tabList.setAttribute("role", "tablist");

        var tabs = groups.map(function (group, i) {
            var title = group.querySelector(".cert-group-title");
            var icon = group.querySelector(".value-icon i");
            var count = group.querySelectorAll(".cert-item").length;
            var id = "cert-group-" + gridIndex + "-" + i;

            group.id = group.id || id;
            group.setAttribute("role", "tabpanel");

            var tab = document.createElement("button");
            tab.type = "button";
            tab.className = "cert-tab";
            tab.setAttribute("role", "tab");
            tab.setAttribute("aria-controls", group.id);

            if (icon) {
                var iconEl = document.createElement("i");
                iconEl.className = icon.className;
                iconEl.setAttribute("aria-hidden", "true");
                tab.appendChild(iconEl);
            }
            var label = document.createElement("span");
            if (title) {
                label.textContent = title.textContent.trim();
                if (title.getAttribute("data-i18n")) label.setAttribute("data-i18n", title.getAttribute("data-i18n"));
            }
            tab.appendChild(label);
            var badge = document.createElement("span");
            badge.className = "cert-tab-count";
            badge.textContent = count;
            tab.appendChild(badge);

            tab.addEventListener("click", function () {
                activate(i);
            });
            tab.addEventListener("keydown", function (event) {
                var next = null;
                if (event.key === "ArrowRight") next = document.documentElement.dir === "rtl" ? i - 1 : i + 1;
                if (event.key === "ArrowLeft") next = document.documentElement.dir === "rtl" ? i + 1 : i - 1;
                if (next === null) return;
                event.preventDefault();
                next = (next + groups.length) % groups.length;
                activate(next);
                tabs[next].focus();
            });
            tabList.appendChild(tab);
            return tab;
        });

        function activate(index) {
            groups.forEach(function (group, i) {
                var on = i === index;
                group.classList.toggle("is-active", on);
                tabs[i].classList.toggle("is-active", on);
                tabs[i].setAttribute("aria-selected", on ? "true" : "false");
                tabs[i].tabIndex = on ? 0 : -1;
            });
        }

        grid.parentNode.insertBefore(tabList, grid);
        grid.classList.add("cert-tabs-ready");
        activate(0);
    });
});

/* Soft animations: sections fade up as they scroll into view, numbers count up,
   and the home hero eases in on load. Respects the visitor's "reduce motion" setting,
   and everything stays visible if this script does not run. */
(function () {
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !("IntersectionObserver" in window)) return;

    var root = document.documentElement;
    root.classList.add("anim-ready");

    document.addEventListener("DOMContentLoaded", function () {
        var selectors = [
            "main section .kicker",
            "main section .section-title",
            "main section .section-lead",
            ".sector-tile",
            ".vm-card",
            ".about-card",
            ".stats-row > div",
            ".value-item",
            ".faq-tabs",
            ".contact-card",
            ".contact-icon",
            ".cert-tabs",
            ".roadmap-step",
            ".accred-panel",
            ".accred-point",
            ".news-card",
            ".cert-detail-card",
            ".cert-aside"
        ];

        var items = [];
        document.querySelectorAll(selectors.join(",")).forEach(function (el) {
            if (el.closest(".hero-section") || el.closest(".faq-panel") || el.closest(".cert-group")) return;
            if (items.indexOf(el) !== -1) return;
            items.push(el);
        });

        items.forEach(function (el) {
            var siblings = Array.prototype.filter.call(el.parentElement.children, function (c) {
                return items.indexOf(c) !== -1;
            });
            var i = Math.min(siblings.indexOf(el), 5);
            el.style.setProperty("--reveal-delay", i * 60 + "ms");
            el.classList.add("reveal");
        });

        /* Photos that wipe in */
        document.querySelectorAll("#about .overflow-hidden, main > section:first-child .rounded-\\[2rem\\]").forEach(function (el) {
            if (el.closest(".hero-section") || !el.querySelector("img")) return;
            el.classList.add("reveal-img");
            items.push(el);
        });

        var io = new IntersectionObserver(
            function (entries) {
                entries.forEach(function (entry) {
                    if (!entry.isIntersecting) return;
                    entry.target.classList.add("is-visible");
                    io.unobserve(entry.target);
                });
            },
            { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }
        );
        items.forEach(function (el) {
            io.observe(el);
        });

        /* Count the stats up once they appear (ends on the exact original text) */
        document.querySelectorAll(".stat-value").forEach(function (el) {
            var original = el.textContent.trim();
            var match = original.match(/^(\d+)(.*)$/);
            if (!match) return;
            var target = parseInt(match[1], 10);
            var suffix = match[2];
            var statIo = new IntersectionObserver(function (entries) {
                if (!entries[0].isIntersecting) return;
                statIo.disconnect();
                var start = null;
                function step(ts) {
                    if (start === null) start = ts;
                    var p = Math.min((ts - start) / 1400, 1);
                    var eased = 1 - Math.pow(1 - p, 3);
                    el.textContent = Math.round(target * eased) + suffix;
                    el.classList.toggle("is-counting", p < 1);
                    if (p < 1) requestAnimationFrame(step);
                    else el.textContent = original;
                }
                requestAnimationFrame(step);
            }, { threshold: 0.6 });
            statIo.observe(el);
        });

        /* Gold reading-progress line */
        var bar = document.createElement("div");
        bar.className = "scroll-progress";
        bar.setAttribute("aria-hidden", "true");
        document.body.appendChild(bar);
        var ticking = false;
        var parallaxImgs = Array.prototype.slice.call(document.querySelectorAll(".reveal-img img"));
        function onFrame() {
            ticking = false;
            var max = document.documentElement.scrollHeight - window.innerHeight;
            bar.style.setProperty("--progress", max > 0 ? (window.scrollY / max).toFixed(4) : 0);
            parallaxImgs.forEach(function (img) {
                var r = img.parentElement.getBoundingClientRect();
                if (r.bottom < 0 || r.top > window.innerHeight) return;
                var offset = (r.top + r.height / 2 - window.innerHeight / 2) / window.innerHeight;
                img.style.setProperty("--parallax", (offset * -24).toFixed(1) + "px");
            });
        }
        window.addEventListener(
            "scroll",
            function () {
                if (!ticking) {
                    ticking = true;
                    requestAnimationFrame(onFrame);
                }
            },
            { passive: true }
        );
        onFrame();

        /* Header gets a soft shadow once the page is scrolled */
        var header = document.querySelector(".site-header");
        if (header) {
            var onScroll = function () {
                header.classList.toggle("is-scrolled", window.scrollY > 12);
            };
            window.addEventListener("scroll", onScroll, { passive: true });
            onScroll();
        }
    });
})();


/* Phones: turn stacked card groups into swipe rows with dots, nudge each row once
   so visitors notice they can swipe, and add a back-to-top button. */
document.addEventListener("DOMContentLoaded", function () {
    var phone = window.matchMedia("(max-width: 639px)");
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    var cardTypes = [".about-card", ".sector-card", ".accred-point"];
    var rows = [];
    cardTypes.forEach(function (sel) {
        document.querySelectorAll(sel).forEach(function (card) {
            var parent = card.parentElement;
            if (!parent || rows.indexOf(parent) !== -1) return;
            var kids = Array.prototype.slice.call(parent.children);
            var same = kids.filter(function (k) {
                return k.matches(sel);
            });
            if (same.length >= 2 && same.length === kids.length) rows.push(parent);
        });
    });
    rows.forEach(function (row) {
        row.classList.add("m-swipe");
    });
    document.querySelectorAll(".sectors-grid, .roadmap-list").forEach(function (row) {
        rows.push(row);
    });

    rows.forEach(function (row) {
        var cards = Array.prototype.slice.call(row.children);
        var dots = document.createElement("div");
        dots.className = "swipe-dots";
        dots.setAttribute("aria-hidden", "true");
        cards.forEach(function () {
            dots.appendChild(document.createElement("span"));
        });
        row.parentNode.insertBefore(dots, row.nextSibling);

        function update() {
            var box = row.getBoundingClientRect();
            var center = box.left + box.width / 2;
            var best = 0;
            var bestDist = Infinity;
            cards.forEach(function (c, i) {
                var r = c.getBoundingClientRect();
                var d = Math.abs(r.left + r.width / 2 - center);
                if (d < bestDist) {
                    bestDist = d;
                    best = i;
                }
            });
            Array.prototype.forEach.call(dots.children, function (dot, i) {
                dot.classList.toggle("is-active", i === best);
            });
        }
        row.addEventListener("scroll", function () {
            requestAnimationFrame(update);
        }, { passive: true });
        update();

        if (!reduce && "IntersectionObserver" in window) {
            var nudged = false;
            var io = new IntersectionObserver(function (entries) {
                if (nudged || !entries[0].isIntersecting || !phone.matches) return;
                if (row.scrollWidth <= row.clientWidth + 4) return;
                nudged = true;
                io.disconnect();
                var dir = document.documentElement.dir === "rtl" ? -1 : 1;
                setTimeout(function () {
                    row.scrollBy({ left: 60 * dir, behavior: "smooth" });
                    setTimeout(function () {
                        row.scrollBy({ left: -60 * dir, behavior: "smooth" });
                    }, 550);
                }, 700);
            }, { threshold: 0.6 });
            io.observe(row);
        }
    });

    /* Back to top */
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "to-top";
    btn.setAttribute("aria-label", document.documentElement.lang === "en" ? "Back to top" : "العودة إلى الأعلى");
    btn.innerHTML = '<i class="fa-solid fa-arrow-up" aria-hidden="true"></i>';
    btn.addEventListener("click", function () {
        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    });
    document.body.appendChild(btn);
    window.addEventListener("scroll", function () {
        btn.classList.toggle("is-shown", window.scrollY > window.innerHeight * 1.2);
    }, { passive: true });
});
