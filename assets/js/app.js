/* Handles navigation toggles, mobile menu, language switching, and contact form submission. */

/*
 * CONTACT FORM
 * Messages are delivered to info@investco-group.com through Web3Forms
 * (https://web3forms.com, free plan: 250 messages a month). The access key below
 * is public by design: it can only send messages to that one inbox.
 * If the service does not confirm within 15 seconds, the visitor sees an error
 * with the email and phone, so an enquiry is never lost silently.
 */
var WEB3FORMS_KEY = "c78029fc-db27-48c9-861f-4c2f2b2a76e0";
var FORM_ENDPOINT = "https://api.web3forms.com/submit";
var FORM_TIMEOUT_MS = 15000;

window.MessagesSystem = {
    submit: function (fields, formEl) {
        var payload = {};
        fields.forEach(function (field) {
            payload[field.label] = field.value;
        });
        payload.access_key = WEB3FORMS_KEY;
        payload.subject = "INVESTCO GROUP website enquiry - " + formEl.name.value;
        payload.from_name = "INVESTCO GROUP website";
        payload.replyto = formEl.email.value;
        payload.botcheck = formEl._honey ? formEl._honey.value : "";
        payload.page = window.location.href;

        var controller = typeof AbortController === "function" ? new AbortController() : null;
        var timer = controller
            ? setTimeout(function () {
                  controller.abort();
              }, FORM_TIMEOUT_MS)
            : null;

        return fetch(FORM_ENDPOINT, {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify(payload),
            signal: controller ? controller.signal : undefined,
        })
            .then(function (res) {
                return res.json().catch(function () {
                    return {};
                }).then(function (data) {
                    return { success: res.ok && data.success === true };
                });
            })
            .finally(function () {
                if (timer) {
                    clearTimeout(timer);
                }
            });
    },
};

document.addEventListener("DOMContentLoaded", function () {
    if (window.I18N) {
        window.I18N.init();
    }

    var navOpenButton = document.getElementById("navOpenButton");
    var navCloseButton = document.getElementById("navCloseButton");
    var navOverlay = document.getElementById("navOverlay");
    var navCloseLinks = document.querySelectorAll(".nav-close-link");
    var contactForm = document.getElementById("contactForm");
    var langToggles = document.querySelectorAll(".lang-toggle");

    function msg(key, fallback) {
        if (window.I18N) {
            var value = window.I18N.t(key);
            if (value) {
                return value;
            }
        }
        return fallback;
    }

    function showStatus(type, message) {
        var status = document.querySelector('[data-form-status="contact"]');
        if (!status) {
            return;
        }
        status.textContent = message;
        status.classList.remove("success", "error");
        status.classList.add(type);
    }

    function setSubmitting(isSubmitting) {
        if (!contactForm) {
            return;
        }
        var button = contactForm.querySelector('button[type="submit"]');
        if (!button) {
            return;
        }
        button.disabled = isSubmitting;
        button.textContent = isSubmitting ? msg("form.sending", "جارٍ الإرسال...") : msg("form.submit", "إرسال");
    }

    function submitContactForm(formEl) {
        if (!formEl) {
            return;
        }
        if (!formEl.checkValidity()) {
            formEl.reportValidity();
            return;
        }
        if (!window.MessagesSystem || typeof window.MessagesSystem.submit !== "function") {
            showStatus("error", msg("form.unavailable", "خدمة التواصل غير متاحة حاليًا، يرجى المحاولة لاحقًا."));
            return;
        }

        setSubmitting(true);

        var fields = [
            { label: msg("form.name", "الاسم"), value: formEl.name.value, type: "text" },
            { label: msg("form.email", "البريد الإلكتروني"), value: formEl.email.value, type: "email" },
        ];
        if (formEl.phone && formEl.phone.value) {
            fields.push({ label: msg("form.phone", "رقم الهاتف"), value: formEl.phone.value, type: "tel" });
        }
        fields.push({ label: msg("form.message", "الرسالة"), value: formEl.message.value, type: "textarea" });

        window.MessagesSystem.submit(fields, formEl)
            .then(function (response) {
                if (response && response.success) {
                    formEl.reset();
                    showStatus("success", msg("form.success", "شكرًا لك! تم استلام رسالتك وسنتواصل معك قريبًا."));
                } else {
                    showStatus(
                        "error",
                        response && response.error ? response.error : msg("form.error", "تعذّر إرسال رسالتك، يرجى المحاولة مرة أخرى."),
                    );
                }
            })
            .catch(function () {
                showStatus("error", msg("form.networkError", "حدثت مشكلة في الاتصال، يرجى المحاولة مرة أخرى."));
            })
            .finally(function () {
                setSubmitting(false);
            });
    }

    function openNav() {
        if (!navOverlay) {
            return;
        }
        navOverlay.classList.add("is-open");
        navOverlay.setAttribute("aria-hidden", "false");
        document.body.style.overflow = "hidden";
    }

    function closeNav() {
        if (!navOverlay) {
            return;
        }
        navOverlay.classList.remove("is-open");
        navOverlay.setAttribute("aria-hidden", "true");
        document.body.style.overflow = "";
    }

    function toggleLanguage() {
        if (!window.I18N) {
            return;
        }
        window.I18N.set(window.I18N.get() === "ar" ? "en" : "ar");
        var button = contactForm ? contactForm.querySelector('button[type="submit"]') : null;
        if (button && !button.disabled) {
            button.textContent = msg("form.submit", "إرسال");
        }
    }

    if (contactForm) {
        contactForm.addEventListener("submit", function (event) {
            event.preventDefault();
            submitContactForm(event.currentTarget);
        });
    }

    if (navOpenButton) {
        navOpenButton.addEventListener("click", openNav);
    }

    if (navCloseButton) {
        navCloseButton.addEventListener("click", closeNav);
    }

    navCloseLinks.forEach(function (link) {
        link.addEventListener("click", closeNav);
    });

    langToggles.forEach(function (button) {
        button.addEventListener("click", toggleLanguage);
    });

    var navDropdowns = document.querySelectorAll(".nav-dropdown");

    function closeDropdowns() {
        navDropdowns.forEach(function (dropdown) {
            dropdown.classList.remove("is-open");
            var toggle = dropdown.querySelector(".nav-dropdown-toggle");
            if (toggle) {
                toggle.setAttribute("aria-expanded", "false");
            }
        });
    }

    navDropdowns.forEach(function (dropdown) {
        var toggle = dropdown.querySelector(".nav-dropdown-toggle");
        if (!toggle) {
            return;
        }
        toggle.addEventListener("click", function (event) {
            event.preventDefault();
            var willOpen = !dropdown.classList.contains("is-open");
            closeDropdowns();
            if (willOpen) {
                dropdown.classList.add("is-open");
                toggle.setAttribute("aria-expanded", "true");
            }
        });
    });

    document.addEventListener("click", function (event) {
        var insideDropdown = false;
        navDropdowns.forEach(function (dropdown) {
            if (dropdown.contains(event.target)) {
                insideDropdown = true;
            }
        });
        if (!insideDropdown) {
            closeDropdowns();
        }
    });

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape") {
            closeDropdowns();
            closeNav();
        }
    });

    document.querySelectorAll("[data-scroll-target]").forEach(function (link) {
        link.addEventListener("click", function (event) {
            var targetId = link.getAttribute("data-scroll-target");
            var target = targetId ? document.getElementById(targetId) : null;
            if (!target) {
                return;
            }
            event.preventDefault();
            target.scrollIntoView({ behavior: "smooth", block: "start" });
        });
    });
});
