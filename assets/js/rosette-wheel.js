/* The company rosette as a wheel you can spin (Emil Kowalski gesture rules).
   - Drag with the mouse or a finger: the wheel follows the pointer 1:1 (no easing while held).
   - Let go: it keeps the speed you threw it with, slows down, and settles with a small
     spring so one company sits under the gold pointer at the top.
   - Catch it at any time: grabbing again stops it where it is.
   - A short tap on a company name still opens its page; arrow keys turn it one company.
   The wheel turns the drawing; the names move round with it but always stay upright. */
(function () {
    "use strict";

    var STEP = 60; // six companies
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function initWheel(ros) {
        var fig = ros.querySelector(".ros-figure");
        var svg = ros.querySelector(".ros-svg");
        var labels = Array.prototype.slice.call(ros.querySelectorAll(".ros-label"));
        if (!fig || !svg || !labels.length) return;

        // label distance from centre, % of the box: inside the band on the seal,
        // outside the drawing on the rosette (which CSS draws a little smaller)
        var R = ros.classList.contains("is-seal") ? 30.33 : 44;
        var angle = 0; // degrees, clockwise
        var raf = null;
        var drag = null;
        var dragged = false;
        var selected = -1;

        ros.classList.add("is-wheel");
        fig.setAttribute("tabindex", "0");
        fig.setAttribute("role", "group");
        fig.setAttribute("aria-roledescription", "wheel");

        var pointer = document.createElement("span");
        pointer.className = "ros-pointer";
        pointer.setAttribute("aria-hidden", "true");
        fig.appendChild(pointer);

        function norm(a) {
            return ((a % 360) + 360) % 360;
        }

        function render() {
            svg.style.transform = "rotate(" + angle + "deg)";
            labels.forEach(function (l, i) {
                var a = ((-90 + STEP * i + angle) * Math.PI) / 180;
                l.style.left = 50 + R * Math.cos(a) + "%";
                l.style.top = 50 + R * Math.sin(a) + "%";
            });
            // the company closest to the top pointer
            var top = Math.round(norm(-angle) / STEP) % 6;
            if (top !== selected) {
                selected = top;
                ros.dataset.selected = String(top);
                if (ros._light) ros._light(null);
                // only the shown "learn more" link can be reached with the keyboard
                ros.querySelectorAll(".ros-cap").forEach(function (c) {
                    var more = c.querySelector(".ros-cap-more");
                    if (more) more.setAttribute("tabindex", c.getAttribute("data-cap") === String(top) ? "0" : "-1");
                });
            }
        }

        function stop() {
            if (raf !== null) cancelAnimationFrame(raf);
            raf = null;
        }

        /* release: momentum, then a light spring onto the nearest company */
        function settle(velocity) {
            stop();
            var v = reduce ? 0 : velocity; // degrees per ms
            var last = performance.now();
            var friction = 0.0032; // per ms
            var phase = Math.abs(v) > 0.02 ? "coast" : "snap";
            var target = null;

            function frame(now) {
                var dt = Math.min(32, now - last);
                last = now;
                if (phase === "coast") {
                    angle += v * dt;
                    v *= Math.exp(-friction * dt);
                    if (Math.abs(v) < 0.06) phase = "snap";
                } else {
                    if (target === null) target = Math.round(angle / STEP) * STEP;
                    // spring: stiffness 0.00028/ms^2, damping 0.032/ms (a little bounce)
                    var force = (target - angle) * 0.00028 - v * 0.032;
                    v += force * dt;
                    angle += v * dt;
                    if (Math.abs(target - angle) < 0.05 && Math.abs(v) < 0.002) {
                        angle = target;
                        render();
                        raf = null;
                        return;
                    }
                }
                render();
                raf = requestAnimationFrame(frame);
            }
            if (reduce) {
                angle = Math.round(angle / STEP) * STEP;
                render();
                return;
            }
            raf = requestAnimationFrame(frame);
        }

        function pointerAngle(e) {
            var r = fig.getBoundingClientRect();
            return (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI;
        }

        fig.addEventListener("pointerdown", function (e) {
            if (e.button !== undefined && e.button !== 0) return;
            stop(); // catch it mid-spin
            drag = {
                id: e.pointerId,
                startX: e.clientX,
                startY: e.clientY,
                last: pointerAngle(e),
                samples: [{ t: performance.now(), a: angle }]
            };
            dragged = false;
        });

        fig.addEventListener("pointermove", function (e) {
            if (!drag || e.pointerId !== drag.id) return;
            if (!dragged) {
                if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 6) return;
                dragged = true;
                ros.classList.add("is-dragging");
                try { fig.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
            }
            var a = pointerAngle(e);
            var d = a - drag.last;
            if (d > 180) d -= 360;
            if (d < -180) d += 360;
            drag.last = a;
            angle += d; // 1:1 with the pointer
            var now = performance.now();
            drag.samples.push({ t: now, a: angle });
            while (drag.samples.length > 2 && now - drag.samples[0].t > 90) drag.samples.shift();
            render();
        });

        function release(e) {
            if (!drag || (e && e.pointerId !== drag.id)) return;
            var s = drag.samples;
            var v = 0;
            if (dragged && s.length > 1) {
                var first = s[0];
                var last = s[s.length - 1];
                var dt = last.t - first.t;
                if (dt > 0 && performance.now() - last.t < 80) v = (last.a - first.a) / dt;
            }
            v = Math.max(-2.2, Math.min(2.2, v));
            drag = null;
            ros.classList.remove("is-dragging");
            if (dragged) settle(v);
        }

        fig.addEventListener("pointerup", release);
        fig.addEventListener("pointercancel", release);

        // a drag is not a click: don't open a company page at the end of a spin.
        // A click on a company name turns that company to the pointer; a click on the
        // name that is already under the pointer opens its page.
        fig.addEventListener(
            "click",
            function (e) {
                if (dragged) {
                    e.preventDefault();
                    e.stopPropagation();
                    dragged = false;
                    return;
                }
                var label = e.target.closest ? e.target.closest(".ros-label") : null;
                if (!label) return;
                var i = Number(label.getAttribute("data-petal"));
                if (i === selected) return; // already at the top: follow the link
                e.preventDefault();
                e.stopPropagation();
                spinTo(i);
            },
            true
        );

        function spinTo(i) {
            var delta = norm(-STEP * i - angle);
            if (delta > 180) delta -= 360;
            turnTo(angle + delta);
        }

        // clicking a petal (not a name) spins that company to the pointer
        ros.querySelectorAll(".ros-petal").forEach(function (p) {
            p.addEventListener(
                "click",
                function (e) {
                    e.stopImmediatePropagation();
                    if (dragged) return;
                    spinTo(Number(p.getAttribute("data-petal")));
                },
                true
            );
        });

        function turnTo(a) {
            stop();
            if (reduce) {
                angle = a;
                render();
                return;
            }
            var from = angle;
            var start = performance.now();
            var dur = Math.min(700, 260 + Math.abs(a - from) * 2.2);
            function frame(now) {
                var p = Math.min(1, (now - start) / dur);
                var eased = 1 - Math.pow(1 - p, 4); // strong ease-out
                angle = from + (a - from) * eased;
                render();
                raf = p < 1 ? requestAnimationFrame(frame) : null;
            }
            raf = requestAnimationFrame(frame);
        }

        fig.addEventListener("keydown", function (e) {
            var rtl = document.documentElement.dir === "rtl";
            if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                e.preventDefault();
                var dir = e.key === "ArrowRight" ? 1 : -1;
                if (rtl) dir = -dir;
                turnTo(Math.round(angle / STEP) * STEP + dir * STEP);
            }
        });

        render();
    }

    document.addEventListener("DOMContentLoaded", function () {
        document.querySelectorAll(".ros-map[data-wheel]").forEach(initWheel);
    });
})();
