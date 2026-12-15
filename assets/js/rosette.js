/* Six-petal rosette: each petal is one INVESTCO company.
   Hover or focus a company to light its petal (and, on the home page, show its
   one-line description). Clicking a petal opens that company's page. */
(function () {
    "use strict";

    function init(ros) {
        var labels = Array.prototype.slice.call(ros.querySelectorAll(".ros-label"));
        var petals = Array.prototype.slice.call(ros.querySelectorAll(".ros-petal, .ros-bead"));
        var caps = Array.prototype.slice.call(ros.querySelectorAll(".ros-cap"));

        function light(i) {
            ros.classList.toggle("has-focus", i !== null);
            petals.forEach(function (p) {
                p.classList.toggle("is-lit", String(i) === p.getAttribute("data-petal"));
            });
            labels.forEach(function (l) {
                l.classList.toggle("is-lit", String(i) === l.getAttribute("data-petal"));
            });
            caps.forEach(function (c) {
                var key = c.getAttribute("data-cap");
                c.classList.toggle("is-shown", i === null ? key === "-1" : key === String(i));
            });
        }

        labels.forEach(function (l) {
            var i = l.getAttribute("data-petal");
            l.addEventListener("pointerenter", function () { light(i); });
            l.addEventListener("focus", function () { light(i); });
            l.addEventListener("blur", function () { light(null); });
        });

        ros.querySelectorAll(".ros-petal").forEach(function (p) {
            var i = p.getAttribute("data-petal");
            var link = ros.querySelector('.ros-label[data-petal="' + i + '"]');
            p.addEventListener("pointerenter", function () { light(i); });
            p.addEventListener("click", function () {
                if (link) window.location.href = link.getAttribute("href");
            });
        });

        ros.querySelector(".ros-figure").addEventListener("pointerleave", function () { light(null); });
    }

    document.addEventListener("DOMContentLoaded", function () {
        document.querySelectorAll("[data-rosette]").forEach(init);
    });
})();
