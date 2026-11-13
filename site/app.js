/* building stuff. Languages, the greeting, the tenth language. The scene lives in scene7.js. Vanilla, no dependencies. */
(function () {
  "use strict";
  var I = window.I18N, T = I.T;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s) { return document.querySelector(s); };
  var toastT;
  function toast(msg) {
    var t = $("#toast"); t.textContent = msg; t.classList.add("on");
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove("on"); }, 4200);
  }

  /* ---------- language ---------- */
  var sel = $("#lang"), prev = "en";
  function setLang(l, save) {
    if (l !== "tok") prev = l;
    I.apply(l);
    if (l !== "tok") sel.value = l;
    if (save) I.keep("lang", l === "tok" ? undefined : l);
  }
  sel.addEventListener("change", function () { setLang(sel.value, true); });

  /* the greeting goes around his languages; five quick taps open the tenth */
  var greet = $("#greet"), order = ["en", "fr", "es", "it", "ru", "ar", "ja", "zh", "id"], gi = 0, taps = [];
  function showGreet(l) {
    greet.classList.add("flip");
    setTimeout(function () { greet.textContent = T[l].greet; greet.lang = l; greet.dir = I.RTL[l] ? "rtl" : "ltr"; greet.classList.remove("flip"); }, reduce ? 0 : 250);
  }
  function enterToki() { setLang("tok"); greet.textContent = "toki"; greet.lang = "tok"; greet.dir = "ltr"; toast(T.tok.found); }
  greet.addEventListener("click", function () {
    if (I.lang === "tok") { setLang(prev); return; }
    var now = Date.now(); taps = taps.filter(function (t) { return now - t < 1600; }); taps.push(now);
    if (taps.length >= 5) { taps = []; enterToki(); return; }
    gi = (gi + 1) % order.length; showGreet(order[gi]);
  });
  if (!reduce) setInterval(function () {
    if (I.lang === "tok" || document.hidden) return;
    gi = (gi + 1) % order.length; showGreet(order[gi]);
  }, 2400);

  /* typing t-o-k-i opens the tenth language */
  var typed = "";
  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
    var tg = e.target.tagName; if (tg === "SELECT" || tg === "INPUT" || tg === "TEXTAREA") return;
    typed = (typed + e.key.toLowerCase()).slice(-4);
    if (typed === "toki" && I.lang !== "tok") enterToki();
  });

  setLang(I.lang, false);
  if (I.lang === "tok") { greet.textContent = "toki"; greet.lang = "tok"; } else showGreet(I.lang);
  gi = Math.max(0, order.indexOf(I.lang));

  /* the bar stays out of the scene's way until you scroll */
  var bar = $(".bar");
  function solid() { bar.classList.toggle("solid", scrollY > 40); }
  window.addEventListener("scroll", solid, { passive: true }); solid();

  console.log("%cbuilding stuff.", "font:800 28px system-ui;color:#ff8f52", "\nYou opened the console. Nothing is minified, help yourself. Click the scene: most of them will go.");
})();
