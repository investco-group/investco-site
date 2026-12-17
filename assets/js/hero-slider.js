/* Hero media slider: plays the introduction video, then shows the group logo slide, and repeats. */
document.addEventListener("DOMContentLoaded", function () {
    var slider = document.getElementById("heroSlider");
    if (!slider) {
        return;
    }

    var slides = Array.prototype.slice.call(slider.querySelectorAll(".hero-slide"));
    var dots = Array.prototype.slice.call(slider.querySelectorAll("[data-slider-dot]"));
    var prevButton = slider.querySelector(".hero-slider-prev");
    var nextButton = slider.querySelector(".hero-slider-next");
    var soundButton = slider.querySelector(".hero-slide-sound");
    var playButton = slider.querySelector(".hero-slide-playpause");
    var fullscreenButton = slider.querySelector(".hero-slide-fullscreen");
    var video = slider.querySelector("video");

    if (slides.length < 2) {
        return;
    }

    var LOGO_DURATION = 6000;
    /* Phones and tablets use the browser's own video controls (pause, sound, fullscreen, speed);
       the custom round buttons are hidden there by CSS. */
    var nativeControlsQuery = window.matchMedia("(max-width: 767px), (pointer: coarse)");

    function useNativeControls() {
        return nativeControlsQuery.matches;
    }

    function applyControlsMode() {
        if (video) {
            video.controls = useNativeControls();
        }
    }
    var current = 0;
    var timer = null;

    function clearTimer() {
        if (timer !== null) {
            window.clearTimeout(timer);
            timer = null;
        }
    }

    function videoIsActive() {
        return !!video && slides[current].contains(video);
    }

    function startActiveVideo() {
        if (!video || !videoIsActive()) {
            return;
        }
        try {
            video.currentTime = 0;
        } catch (error) {
            /* metadata is not ready yet */
        }
        var playResult = video.play();
        if (playResult && typeof playResult.catch === "function") {
            playResult.catch(function () {
                /* autoplay was blocked; the video frame stays visible */
            });
        }
    }

    function pauseHiddenVideo() {
        if (video && !videoIsActive() && !video.paused) {
            video.pause();
        }
    }

    function goTo(index) {
        clearTimer();
        current = (index + slides.length) % slides.length;

        slides.forEach(function (slide, slideIndex) {
            var active = slideIndex === current;
            slide.classList.toggle("is-active", active);
            slide.setAttribute("aria-hidden", active ? "false" : "true");
        });

        dots.forEach(function (dot, dotIndex) {
            var active = dotIndex === current;
            dot.classList.toggle("is-active", active);
            if (active) {
                dot.setAttribute("aria-current", "true");
            } else {
                dot.removeAttribute("aria-current");
            }
        });

        if (videoIsActive()) {
            startActiveVideo();
        } else {
            pauseHiddenVideo();
            timer = window.setTimeout(function () {
                goTo(current + 1);
            }, LOGO_DURATION);
        }
    }

    if (video) {
        video.addEventListener("ended", function () {
            if (videoIsActive()) {
                goTo(current + 1);
            }
        });
    }

    if (prevButton) {
        prevButton.addEventListener("click", function () {
            goTo(current - 1);
        });
    }

    if (nextButton) {
        nextButton.addEventListener("click", function () {
            goTo(current + 1);
        });
    }

    dots.forEach(function (dot, dotIndex) {
        dot.addEventListener("click", function () {
            if (dotIndex === current) {
                return;
            }
            goTo(dotIndex);
        });
    });

    if (soundButton && video) {
        soundButton.addEventListener("click", function () {
            video.muted = !video.muted;
            soundButton.setAttribute("aria-pressed", video.muted ? "true" : "false");
            var icon = soundButton.querySelector("i");
            if (icon) {
                icon.className = video.muted ? "fa-solid fa-volume-xmark" : "fa-solid fa-volume-high";
            }
            if (!video.muted && video.paused && videoIsActive()) {
                var playResult = video.play();
                if (playResult && typeof playResult.catch === "function") {
                    playResult.catch(function () {
                        /* autoplay was blocked */
                    });
                }
            }
        });
    }

    function updatePlayButton() {
        if (!playButton || !video) {
            return;
        }
        var playIcon = playButton.querySelector("i");
        if (playIcon) {
            playIcon.className = video.paused ? "fa-solid fa-play" : "fa-solid fa-pause";
        }
        playButton.setAttribute("aria-pressed", video.paused ? "true" : "false");
    }

    if (playButton && video) {
        playButton.addEventListener("click", function () {
            if (!videoIsActive()) {
                return;
            }
            if (video.paused) {
                var resumeResult = video.play();
                if (resumeResult && typeof resumeResult.catch === "function") {
                    resumeResult.catch(function () {
                        /* autoplay was blocked */
                    });
                }
            } else {
                video.pause();
            }
        });
        video.addEventListener("play", updatePlayButton);
        video.addEventListener("pause", updatePlayButton);
        updatePlayButton();
    }

    function resetFullscreenControls() {
        if (!video) {
            return;
        }
        var fullscreenElement = document.fullscreenElement || document.webkitFullscreenElement;
        if (!fullscreenElement) {
            video.controls = useNativeControls();
        }
    }

    if (fullscreenButton && video) {
        fullscreenButton.addEventListener("click", function () {
            video.controls = true;
            var fullscreenPromise = null;
            if (typeof video.requestFullscreen === "function") {
                fullscreenPromise = video.requestFullscreen();
            } else if (typeof video.webkitRequestFullscreen === "function") {
                fullscreenPromise = video.webkitRequestFullscreen();
            } else if (typeof video.msRequestFullscreen === "function") {
                fullscreenPromise = video.msRequestFullscreen();
            } else if (typeof video.webkitEnterFullscreen === "function") {
                video.webkitEnterFullscreen();
            } else {
                video.controls = false;
                return;
            }
            if (fullscreenPromise && typeof fullscreenPromise.catch === "function") {
                fullscreenPromise.catch(function () {
                    video.controls = false;
                });
            }
        });
        document.addEventListener("fullscreenchange", resetFullscreenControls);
        document.addEventListener("webkitfullscreenchange", resetFullscreenControls);
        video.addEventListener("webkitendfullscreen", function () {
            video.controls = useNativeControls();
        });
    }

    applyControlsMode();
    if (typeof nativeControlsQuery.addEventListener === "function") {
        nativeControlsQuery.addEventListener("change", applyControlsMode);
    } else if (typeof nativeControlsQuery.addListener === "function") {
        nativeControlsQuery.addListener(applyControlsMode);
    }

    goTo(0);
});
