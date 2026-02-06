(function () {
  "use strict";

  // ===== Runtime config =====
  var cfg = window.APP_CONFIG || {};
  var ga4Id = cfg.ga4MeasurementId || "";
  var pixelId = cfg.metaPixelId || "";

  // GA4 / Pixel init (if loaded)
  if (ga4Id && window.gtag) {
    window.gtag("config", ga4Id);
  }
  if (pixelId && window.fbq) {
    window.fbq("init", pixelId);
    window.fbq("track", "PageView");
  }

  // ===== Helpers =====
  function $(selector, root) {
    return (root || document).querySelector(selector);
  }
  function $all(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }
  function showToast(message) {
    var toast = $("#toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(showToast.t);
    showToast.t = setTimeout(function () {
      toast.classList.remove("show");
    }, 1800);
  }
  function setMsg(el, text, type) {
    if (!el) return;
    el.textContent = text;
    el.classList.remove("ok", "err");
    if (type) el.classList.add(type);
  }
  function isEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
  }
  function serializeForm(form) {
    var fd = new FormData(form);
    var out = {};
    fd.forEach(function (v, k) {
      out[k] = String(v).trim();
    });
    return out;
  }
  function trackEvent(name, params) {
    if (window.gtag) {
      window.gtag("event", name, params || {});
    }
  }
  function trackPixel(eventName, params) {
    if (window.fbq) {
      window.fbq("track", eventName, params || {});
    }
  }

  // ===== Mobile nav =====
  var menuBtn = $("#menuBtn");
  var mobileNav = $("#mobileNav");
  if (menuBtn && mobileNav) {
    menuBtn.addEventListener("click", function () {
      mobileNav.classList.toggle("show");
    });
    $all("a[href^='#']", mobileNav).forEach(function (a) {
      a.addEventListener("click", function () {
        mobileNav.classList.remove("show");
      });
    });
  }

  // ===== FAQ =====
  $all(".faq-q").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var item = btn.closest(".faq-item");
      if (item) item.classList.toggle("active");
    });
  });

  // ===== Modal control =====
  function openModal(id) {
    var m = document.getElementById(id);
    if (!m) return;
    m.classList.add("show");
    m.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeAllModals() {
    $all(".modal.show").forEach(function (m) {
      m.classList.remove("show");
      m.setAttribute("aria-hidden", "true");
    });
    document.body.style.overflow = "";
  }

  $all(".js-open-modal").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var target = btn.getAttribute("data-modal");
      openModal(target);

      var ctaText = btn.textContent.trim();
      trackEvent("cta_click", {
        cta_text: ctaText,
        location: target || "unknown"
      });
      trackPixel("Lead", {
        content_name: ctaText,
        content_category: "CTA"
      });
    });
  });

  $all(".js-close-modal").forEach(function (el) {
    el.addEventListener("click", closeAllModals);
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeAllModals();
  });

  // ===== Formspree submit =====
  // TODO: 替换成你自己的 Formspree endpoint
  var FORMSPREE_ENDPOINT = "https://formspree.io/f/xojnaglg";

  async function submitLead(endpoint, payload) {
    var leadType = endpoint.indexOf("trial") > -1 ? "trial" : "demo";

    var body = {
      lead_type: leadType,
      page_url: window.location.href,
      user_agent: navigator.userAgent,
      submitted_at: new Date().toISOString(),
      ...payload
    };

    var res = await fetch(FORMSPREE_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      body: JSON.stringify(body)
    });

    if (!res.ok) {
      var text = await res.text();
      throw new Error(text || "提交失败");
    }

    return res.json().catch(function () {
      return { ok: true };
    });
  }

  // ===== Trial form =====
  var trialForm = $("#trialForm");
  var trialMsg = $("#trialMsg");

  if (trialForm) {
    trialForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      var data = serializeForm(trialForm);

      if (!data.name || !data.company || !isEmail(data.email)) {
        setMsg(trialMsg, "请填写完整信息并检查邮箱格式。", "err");
        return;
      }

      setMsg(trialMsg, "提交中...", "");
      try {
        await submitLead("/api/leads/trial", {
          name: data.name,
          email: data.email,
          company: data.company,
          volume: data.volume || "",
          source: data.source || "trial_modal"
        });

        setMsg(trialMsg, "提交成功，我们会尽快联系你。", "ok");
        trialForm.reset();
        showToast("试用申请提交成功");

        trackEvent("generate_lead", {
          form_type: "trial",
          method: "website_form"
        });
        trackPixel("Lead", {
          content_name: "Trial Form",
          status: "submitted"
        });
      } catch (err) {
        setMsg(trialMsg, "提交失败，请稍后重试。", "err");
      }
    });
  }

  // ===== Demo form =====
  var demoForm = $("#demoForm");
  var demoMsg = $("#demoMsg");

  if (demoForm) {
    demoForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      var data = serializeForm(demoForm);

      if (!data.name || !data.phone || !data.goal || !isEmail(data.email)) {
        setMsg(demoMsg, "请填写完整信息并检查邮箱格式。", "err");
        return;
      }

      setMsg(demoMsg, "提交中...", "");
      try {
        await submitLead("/api/leads/demo", {
          name: data.name,
          email: data.email,
          phone: data.phone,
          goal: data.goal,
          source: data.source || "demo_modal"
        });

        setMsg(demoMsg, "预约成功，我们将在1个工作日内联系你。", "ok");
        demoForm.reset();
        showToast("演示预约提交成功");

        trackEvent("generate_lead", {
          form_type: "demo",
          method: "website_form"
        });
        trackPixel("Schedule", {
          content_name: "Demo Booking",
          status: "submitted"
        });
      } catch (err) {
        setMsg(demoMsg, "提交失败，请稍后重试。", "err");
      }
    });
  }

  // ===== Optional section view tracking =====
  var seen = {};
  var sections = $all("section[id]");
  if ("IntersectionObserver" in window && sections.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var id = entry.target.id;
        if (!id || seen[id]) return;
        seen[id] = true;
        trackEvent("section_view", { section_id: id });
      });
    }, { threshold: 0.35 });

    sections.forEach(function (s) {
      io.observe(s);
    });
  }
})();
