(function () {
  const APP_PAGES = ["index.html", "community.html", "live.html", "videocall.html"];
  const SKIP_SPLASH_KEY = "skip_splash_once";

  const STORAGE_KEYS = {
    name: "astra_session_user_name",
    legacyName: "current_user_name",
    skillswapUser: "skillswap_current_user",
    loggedUser: "skillswap_logged_user",
    activeUser: "active_user",
    royalUser: "royal_user_name",
    supabaseUser: "supabase_username",
    profileId: "astra_session_profile_id",
    legacyProfileId: "current_profile_id",
    userUuid: "royal_user_uuid",
    userId: "current_user_id",
    loggedOut: "astra_explicit_logout"
  };

  function getUrlParam(key) {
    try {
      const val = new URLSearchParams(window.location.search).get(key);
      return val ? decodeURIComponent(val).trim() : "";
    } catch (_) {
      return "";
    }
  }

  function isExplicitlyLoggedOut() {
    try {
      return localStorage.getItem(STORAGE_KEYS.loggedOut) === "1";
    } catch (_) {
      return false;
    }
  }

  function persistUserEverywhere(name, profileId = "") {
    const cleanName = String(name || "").trim();
    let pid = String(profileId || "").trim();

    if (!pid) {
      try {
        pid = String(
          localStorage.getItem(STORAGE_KEYS.profileId) ||
          localStorage.getItem(STORAGE_KEYS.legacyProfileId) ||
          localStorage.getItem(STORAGE_KEYS.userUuid) ||
          localStorage.getItem(STORAGE_KEYS.userId) ||
          ""
        ).trim();
      } catch (_) {}
    }

    if (!cleanName && !pid) return;

    try {
      localStorage.removeItem(STORAGE_KEYS.loggedOut);

      if (cleanName) {
        localStorage.setItem(STORAGE_KEYS.name, cleanName);
        localStorage.setItem(STORAGE_KEYS.legacyName, cleanName);
        localStorage.setItem(STORAGE_KEYS.skillswapUser, cleanName);
        localStorage.setItem(STORAGE_KEYS.loggedUser, cleanName);
        localStorage.setItem(STORAGE_KEYS.activeUser, cleanName);
        localStorage.setItem(STORAGE_KEYS.royalUser, cleanName);
        localStorage.setItem(STORAGE_KEYS.supabaseUser, cleanName);
      }

      if (pid) {
        localStorage.setItem(STORAGE_KEYS.profileId, pid);
        localStorage.setItem(STORAGE_KEYS.legacyProfileId, pid);
        localStorage.setItem(STORAGE_KEYS.userUuid, pid);
        localStorage.setItem(STORAGE_KEYS.userId, pid);
      }
    } catch (_) {}

    if (window.AndroidSession && typeof window.AndroidSession.saveSession === "function") {
      try {
        window.AndroidSession.saveSession(cleanName, pid);
      } catch (_) {}
    }
  }

  function getActiveUserName() {
    const fromUrl = getUrlParam("user") || getUrlParam("username") || getUrlParam("name");
    const fromUrlPid = getUrlParam("profile_id") || getUrlParam("uid");

    if (fromUrl) {
      persistUserEverywhere(fromUrl, fromUrlPid);
      return fromUrl;
    }

    if (isExplicitlyLoggedOut()) {
      return "";
    }

    let stored = "";
    try {
      stored =
        (localStorage.getItem(STORAGE_KEYS.name) || "").trim() ||
        (localStorage.getItem(STORAGE_KEYS.legacyName) || "").trim() ||
        (localStorage.getItem(STORAGE_KEYS.skillswapUser) || "").trim() ||
        (localStorage.getItem(STORAGE_KEYS.loggedUser) || "").trim() ||
        (localStorage.getItem(STORAGE_KEYS.activeUser) || "").trim() ||
        (localStorage.getItem(STORAGE_KEYS.royalUser) || "").trim() ||
        (localStorage.getItem(STORAGE_KEYS.supabaseUser) || "").trim();
    } catch (_) {}

    if (stored) {
      persistUserEverywhere(stored, fromUrlPid);
      return stored;
    }

    if (window.AndroidSession && typeof window.AndroidSession.getSavedUser === "function") {
      try {
        const androidName = String(window.AndroidSession.getSavedUser() || "").trim();
        if (androidName) {
          persistUserEverywhere(androidName, fromUrlPid);
          return androidName;
        }
      } catch (_) {}
    }

    return "";
  }

  function getActiveProfileId() {
    const fromUrlPid = getUrlParam("profile_id") || getUrlParam("uid");
    if (fromUrlPid) return fromUrlPid;

    if (isExplicitlyLoggedOut()) return "";

    let storedPid = "";
    try {
      storedPid = (
        localStorage.getItem(STORAGE_KEYS.profileId) ||
        localStorage.getItem(STORAGE_KEYS.legacyProfileId) ||
        localStorage.getItem(STORAGE_KEYS.userUuid) ||
        localStorage.getItem(STORAGE_KEYS.userId) ||
        ""
      ).trim();
    } catch (_) {}

    if (storedPid) return storedPid;

    if (window.AndroidSession && typeof window.AndroidSession.getSavedProfileId === "function") {
      try {
        return String(window.AndroidSession.getSavedProfileId() || "").trim();
      } catch (_) {}
    }

    return "";
  }

  function getCurrentLoggedUser() {
    const name = getActiveUserName();
    const profileId = getActiveProfileId();
    if (!name && !profileId) return null;
    return name;
  }

  function syncUiElements(name) {
    const resolvedName = name !== undefined ? String(name || "") : getActiveUserName();

    document.querySelectorAll("[data-user-name-input], #displayNameInput, #userNameInput, #profileNameInput").forEach((el) => {
      if (document.activeElement !== el) {
        el.value = resolvedName;
      }
    });

    document.querySelectorAll("[data-user-name-label], #currentUserLabel, .current-user-name").forEach((el) => {
      el.textContent = resolvedName;
    });
  }

  function isHomeTarget(targetPage) {
    return /(?:^|\/|#)index\.html(?:$|\?|#)/i.test(String(targetPage || ""));
  }

  function buildPageUrlWithSession(targetPage, extraParams = {}) {
    const url = new URL(targetPage, window.location.href);
    const activeName = getActiveUserName();
    const activePid = getActiveProfileId();

    if (activeName && !url.searchParams.get("user")) {
      url.searchParams.set("user", activeName);
    }
    if (activePid && !url.searchParams.get("profile_id")) {
      url.searchParams.set("profile_id", activePid);
    }
    if (isHomeTarget(targetPage)) {
      url.searchParams.set("nosplash", "1");
    }
    Object.entries(extraParams).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") {
        url.searchParams.set(k, String(v));
      }
    });
    return url.toString();
  }

  function markSkipSplash() {
    try {
      localStorage.setItem(SKIP_SPLASH_KEY, "1");
      sessionStorage.setItem(SKIP_SPLASH_KEY, "1");
      sessionStorage.setItem("skip_splash", "1");
      sessionStorage.setItem("astra_skip_splash", "1");
    } catch (_) {}
  }

  function navigateToAppPage(targetPage, extraParams = {}) {
    if (isHomeTarget(targetPage)) {
      markSkipSplash();
    }
    window.location.href = buildPageUrlWithSession(targetPage, extraParams);
  }

  function navigateHome(extraParams = {}) {
    navigateToAppPage("./index.html", Object.assign({ nosplash: "1" }, extraParams));
  }

  function setActiveUserName(name, profileId = "") {
    persistUserEverywhere(name, profileId);
    const resolved = getActiveUserName();
    syncUiElements(resolved);
    if (typeof window.userName !== "undefined" && resolved) {
      window.userName = resolved;
    }
    return resolved;
  }

  function returnToIndexHome() {
    const current = getActiveUserName();
    if (current) persistUserEverywhere(current, getActiveProfileId());

    if (typeof window.isRecOn !== "undefined" && window.isRecOn && typeof window.toggleRoomRecord === "function") {
      try { window.toggleRoomRecord(); } catch (_) {}
    }
    if (typeof window.currentStream !== "undefined" && window.currentStream) {
      try { window.currentStream.getTracks().forEach((t) => t.stop()); } catch (_) {}
      window.currentStream = null;
    }
    if (typeof window.roomChannel !== "undefined" && window.roomChannel && typeof window.supabaseClient !== "undefined" && window.supabaseClient) {
      try { window.supabaseClient.removeChannel(window.roomChannel); } catch (_) {}
      window.roomChannel = null;
    }

    navigateHome();
  }

  function detectTargetPageFromElement(el) {
    if (!el) return "";
    const dataTarget = (
      el.getAttribute("data-page") ||
      el.getAttribute("data-go") ||
      el.getAttribute("data-href") ||
      el.getAttribute("data-target") ||
      ""
    ).trim();

    if (dataTarget) {
      const matchedData = APP_PAGES.find((p) => dataTarget.toLowerCase().includes(p));
      if (matchedData) return "./" + matchedData;
    }

    const idAndClass = ((el.id || "") + " " + (el.className || "")).toLowerCase();
    const text = (el.innerText || "").toLowerCase();

    if (idAndClass.includes("community") || text.includes("community") || text.includes("مجتمع")) {
      return "./community.html";
    }
    if (idAndClass.includes("videocall") || idAndClass.includes("video-call") || text.includes("videocall") || text.includes("video call") || text.includes("اتصال مرئي")) {
      return "./videocall.html";
    }
    if (idAndClass.includes("live") || text.includes("royal live") || text.includes("البث المباشر")) {
      return "./live.html";
    }
    return "";
  }

  document.addEventListener("DOMContentLoaded", () => {
    const activeName = getActiveUserName();
    syncUiElements(activeName);

    document.addEventListener("input", (e) => {
      const target = e.target;
      if (target && target.matches("[data-user-name-input], #displayNameInput, #userNameInput, #profileNameInput")) {
        const val = target.value.trim();
        if (val) {
          persistUserEverywhere(val);
          syncUiElements(val);
        }
      }
    });

    document.addEventListener("click", (e) => {
      const anchor = e.target.closest("a[href]");
      if (anchor) {
        const rawHref = (anchor.getAttribute("href") || "").trim();
        if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("javascript:")) return;

        const isInternalAppPage = APP_PAGES.some((page) => rawHref.toLowerCase().includes(page));
        if (isInternalAppPage) {
          if (isHomeTarget(rawHref)) {
            markSkipSplash();
          }
          anchor.href = buildPageUrlWithSession(anchor.href);
        }
        return;
      }

      const clickable = e.target.closest("button, [role='button'], [data-page], [data-go], [data-href], .nav-btn, .menu-item, .card-btn");
      if (!clickable) return;

      const targetPage = detectTargetPageFromElement(clickable);
      if (targetPage && !targetPage.includes("index.html")) {
        // نترك فرصة للكود الأصلي أولاً، وإذا لم يبدأ انتقال خلال مهلة قصيرة ننفّذ الانتقال الآمن
        const beforeUrl = window.location.href;
        setTimeout(() => {
          if (window.location.href === beforeUrl) {
            navigateToAppPage(targetPage);
          }
        }, 120);
      }
    });
  });

  window.getActiveUserName = getActiveUserName;
  window.getActiveProfileId = getActiveProfileId;
  window.getCurrentLoggedUser = getCurrentLoggedUser;
  window.setActiveUserName = setActiveUserName;
  window.returnToIndexHome = returnToIndexHome;

  window.AstraSession = {
    getName: getActiveUserName,
    getProfileId: getActiveProfileId,
    getUser: getCurrentLoggedUser,
    setUser: (name, profileId = "") => {
      persistUserEverywhere(name, profileId);
      syncUiElements(getActiveUserName());
    },
    sync: syncUiElements,
    urlFor: buildPageUrlWithSession,
    go: navigateToAppPage,
    goHome: navigateHome
  };
})();
