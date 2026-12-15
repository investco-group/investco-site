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

    /* Classic roulette "tick" made in the browser (no sound file), plus the pointer's kick.
       Sound starts only after the visitor touches the wheel, and can be muted. */
    function makeTicker(ros, pointer) {
        var ctx = null;
        var last = 0;
        var noise = null;
        var muted = false;
        try { muted = window.localStorage.getItem("investco_wheel_sound") === "off"; } catch (e) { /* ignore */ }

        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ros-sound";
        ros.appendChild(btn);
        function paint() {
            btn.setAttribute("aria-pressed", muted ? "false" : "true");
            btn.setAttribute("aria-label", muted ? "تشغيل صوت العجلة" : "كتم صوت العجلة");
            btn.innerHTML = '<i class="fa-solid ' + (muted ? "fa-volume-xmark" : "fa-volume-high") + '" aria-hidden="true"></i>';
        }
        paint();
        btn.addEventListener("click", function () {
            muted = !muted;
            try { window.localStorage.setItem("investco_wheel_sound", muted ? "off" : "on"); } catch (e) { /* ignore */ }
            paint();
        });

        function wake() {
            if (muted) return;
            try {
                if (!ctx) {
                    var AC = window.AudioContext || window.webkitAudioContext;
                    if (AC) ctx = new AC();
                }
                if (ctx && ctx.state === "suspended") ctx.resume();
            } catch (e) { ctx = null; }
        }

        function tick(dir) {
            var now = performance.now();
            pointer.classList.remove("kick-l", "kick-r");
            void pointer.offsetWidth;
            pointer.classList.add(dir > 0 ? "kick-r" : "kick-l");
            if (muted || !ctx || now - last < 26) return;
            last = now;
            /* classic roulette clack: a very short burst of filtered noise (the peg striking
               the pointer) over a tiny low knock (the wooden body), varied a little each time */
            var t = ctx.currentTime;
            if (!noise) {
                noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.04), ctx.sampleRate);
                var d = noise.getChannelData(0);
                for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
            }
            var src = ctx.createBufferSource();
            src.buffer = noise;
            src.playbackRate.value = 0.9 + Math.random() * 0.25;
            var band = ctx.createBiquadFilter();
            band.type = "bandpass";
            band.frequency.value = 2600 + Math.random() * 700;
            band.Q.value = 1.4;
            var g1 = ctx.createGain();
            g1.gain.setValueAtTime(0.0001, t);
            g1.gain.exponentialRampToValueAtTime(0.55, t + 0.0015);
            g1.gain.exponentialRampToValueAtTime(0.0001, t + 0.022);
            src.connect(band).connect(g1).connect(ctx.destination);
            src.start(t);
            src.stop(t + 0.03);

            var knock = ctx.createOscillator();
            var g2 = ctx.createGain();
            knock.type = "sine";
            knock.frequency.setValueAtTime(420, t);
            knock.frequency.exponentialRampToValueAtTime(180, t + 0.02);
            g2.gain.setValueAtTime(0.0001, t);
            g2.gain.exponentialRampToValueAtTime(0.16, t + 0.002);
            g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
            knock.connect(g2).connect(ctx.destination);
            knock.start(t);
            knock.stop(t + 0.035);
        }

        return { tick: tick, wake: wake };
    }

    function initWheel(ros) {
        var fig = ros.querySelector(".ros-figure");
        var svg = ros.querySelector(".ros-svg");
        var labels = Array.prototype.slice.call(ros.querySelectorAll(".ros-label"));
        if (!fig || !svg || !labels.length) return;

        // label distance from centre, % of the box
        var prize = ros.classList.contains("is-prize");
        var R = prize ? 26.5 : 44;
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

        /* prize wheel: a peg passes the pointer every 20 degrees -> "tick" */
        var sound = makeTicker(ros, pointer);
        var pegIndex = Math.floor((angle - 10) / 20);

        function render() {
            svg.style.transform = "rotate(" + angle + "deg)";
            if (sound) {
                var idx = Math.floor((angle - 10) / 20);
                if (idx !== pegIndex) {
                    sound.tick(idx > pegIndex ? 1 : -1);
                    pegIndex = idx;
                }
            }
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
            if (sound) sound.wake();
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
            if (sound) sound.wake();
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
