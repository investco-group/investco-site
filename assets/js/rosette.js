/* Six-petal rosette: each petal is one INVESTCO company.
   Hover or focus a company to light its petal (and, on the home page, show its
   one-line description). Clicking a petal opens that company's page. */
(function () {
    "use strict";

    function init(ros) {
        var labels = Array.prototype.slice.call(ros.querySelectorAll(".ros-label"));
        var petals = Array.prototype.slice.call(ros.querySelectorAll(".ros-petal, .ros-bead"));
        var caps = Array.prototype.slice.call(ros.querySelectorAll(".ros-cap"));
        var tiles = ros.classList.contains("ros-map")
            ? Array.prototype.slice.call(document.querySelectorAll(".sector-tile"))
            : [];

        function light(i) {
            /* on the spinning wheel, "nothing hovered" means the company under the pointer */
            if (i === null && ros.dataset.selected !== undefined) i = ros.dataset.selected;
            ros.classList.toggle("has-focus", i !== null);
            petals.forEach(function (p) {
                p.classList.toggle("is-lit", String(i) === p.getAttribute("data-petal"));
            });
            labels.forEach(function (l) {
                l.classList.toggle("is-lit", String(i) === l.getAttribute("data-petal"));
            });
            tiles.forEach(function (tile) {
                var link = i === null ? null : ros.querySelector('.ros-label[data-petal="' + i + '"]');
                tile.classList.toggle("is-lit-by-map", !!link && link.getAttribute("href") === tile.getAttribute("href"));
            });
            caps.forEach(function (c) {
                var key = c.getAttribute("data-cap");
                c.classList.toggle("is-shown", i === null ? key === "-1" : key === String(i));
            });
        }

        labels.forEach(function (l) {
            var i = l.getAttribute("data-petal");
            l.addEventListener("pointerenter", function () { if (!ros.classList.contains("is-wheel")) light(i); });
            l.addEventListener("focus", function () { if (!ros.classList.contains("is-wheel")) light(i); });
            l.addEventListener("blur", function () { light(null); });
        });

        ros.querySelectorAll(".ros-petal").forEach(function (p) {
            var i = p.getAttribute("data-petal");
            var link = ros.querySelector('.ros-label[data-petal="' + i + '"]');
            p.addEventListener("pointerenter", function () { if (!ros.classList.contains("is-wheel")) light(i); });
            p.addEventListener("click", function () {
                if (link) window.location.href = link.getAttribute("href");
            });
        });

        ros.querySelector(".ros-figure").addEventListener("pointerleave", function () { light(null); });
        ros._light = light;

        /* Home map: hovering a company card lights its petal too */
        if (ros.classList.contains("ros-map")) {
            document.querySelectorAll(".sector-tile").forEach(function (tile) {
                var href = tile.getAttribute("href");
                var link = ros.querySelector('.ros-label[href="' + href + '"]');
                if (!link) return;
                var i = link.getAttribute("data-petal");
                tile.addEventListener("pointerenter", function () { if (!ros.classList.contains("is-wheel")) light(i); });
                tile.addEventListener("pointerleave", function () { light(null); });
            });
        }
    }

    document.addEventListener("DOMContentLoaded", function () {
        document.querySelectorAll("[data-rosette]").forEach(init);

        /* The company map draws itself the first time it scrolls into view */
        var maps = document.querySelectorAll(".ros-map");
        if (!maps.length) return;
        if (!("IntersectionObserver" in window)) {
            maps.forEach(function (m) { m.classList.add("is-inview"); });
            return;
        }
        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (e) {
                if (e.isIntersecting) {
                    e.target.classList.add("is-inview");
                    io.unobserve(e.target);
                }
            });
        }, { threshold: 0.35 });
        maps.forEach(function (m) {
            m.classList.add("will-draw");
            io.observe(m);
        });
    });
})();
