(function() {
  "use strict";
  var Ie = new Intl.NumberFormat("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), ze = new Intl.NumberFormat("ro-RO", { maximumFractionDigits: 0 });
  function ve(e) {
    return e.replace(/^(-?\d+)(?=,|$)/, function(t) {
      return t.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    });
  }
  function B(e) {
    return ve(Ie.format(Number(e) || 0).replace(/\s/g, "")) + " cr.";
  }
  function T(e) {
    return ve(ze.format(Number(e) || 0).replace(/\s/g, ""));
  }
  function b(e) {
    return String(e ?? "").replace(/[&<>"']/g, function(t) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[t];
    });
  }
  function qe(e) {
    var t = Math.max(0, Math.round((Date.now() - e) / 6e4));
    if (t < 1) return "acum";
    if (t < 60) return "acum " + t + " min";
    var a = Math.round(t / 60);
    return a < 24 ? "acum " + a + " h" : "acum " + Math.round(a / 24) + " z";
  }
  function q(e, t) {
    try {
      if (t === void 0) return localStorage.getItem(e);
      localStorage.setItem(e, t);
    } catch {
    }
    return null;
  }
  function S() {
    return window.VGapp;
  }
  function pe() {
    var e = /[?&]ref=([A-Za-z0-9_-]{3,24})/.exec(location.hash);
    e && q("vg-ref", e[1]);
  }
  pe(), addEventListener("hashchange", pe), q("vg-speed") || q("vg-speed", String(Z())), q("cg-speed", "1");
  var m = { target: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></svg>', gift: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="8" width="18" height="13" rx="2"/><path d="M3 12h18M12 8v13M12 8c-2-4-6-4-6-1.5S10 8 12 8zm0 0c2-4 6-4 6-1.5S14 8 12 8z"/></svg>', check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>', share: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.3M8.2 13.2l7.6 4.3"/></svg>', trophy: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4a3 3 0 0 0 4 4M16 6h4a3 3 0 0 1-4 4M12 13v4M8 21h8M9 17h6v4H9z"/></svg>', star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.2 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/></svg>', lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>', crown: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8l4.5 4L12 4l4.5 8L21 8l-2 11H5z"/></svg>', coins: '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="9" cy="7" rx="6" ry="3"/><path d="M3 7v4c0 1.7 2.7 3 6 3s6-1.3 6-3V7M3 11v4c0 1.7 2.7 3 6 3 1 0 2-.1 2.8-.4"/><ellipse cx="16" cy="15" rx="5" ry="2.5"/><path d="M11 15v3c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5v-3"/></svg>', chevron: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>', back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>', info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>', play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>', menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>', close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>', spin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 0 1-14.2 5M4 12a8 8 0 0 1 14.2-5"/><path d="M18 3v4h-4M6 21v-4h4"/></svg>' }, Le = ["#C98A4B", "#C9D1DC", "#F0C970", "#9FE3E0", "#B9A6FF"];
  function je(e) {
    var t = e && e.live || [];
    if (!t.length) return "";
    var a = t.map(function(n) {
      return "<li><b>" + b(n.name) + "</b> a câștigat <strong>" + B(n.amount) + "</strong> la " + b(n.game) + ' <span class="vgMult">×' + String(n.mult).replace(".", ",") + "</span><small>" + qe(n.at) + "</small></li>";
    }).join("");
    return '<section class="vgLive" aria-labelledby="vgLiveTitle"><h2 id="vgLiveTitle" class="vgLiveTitle"><span class="vgDot" aria-hidden="true"></span>Live</h2><div class="vgTrack"><ul class="vgRun">' + a + '</ul><ul class="vgRun" aria-hidden="true">' + a + "</ul></div></section>";
  }
  function Re(e, t, a, n) {
    if (!t || !t.length || !a) return "";
    var r = {};
    (e.board || []).concat(e.live || []).forEach(function(s) {
      r[s.game] = (r[s.game] || 0) + 1;
    });
    var i = e.user && e.user.favorites || [], o = t.slice().sort(function(s, l) {
      return (r[n[l]] || 0) - (r[n[s]] || 0) || t.indexOf(s) - t.indexOf(l);
    }).slice(0, 8);
    return '<section class="vgPopular" aria-labelledby="vgPopTitle"><div class="browseHead"><h2 id="vgPopTitle">Jocuri populare</h2><a class="textLink" href="#/catalog">Vezi tot ' + m.chevron + '</a></div><div class="vgRail">' + o.map(function(s, l) {
      var u = r[n[s]] && l < 2 ? '<span class="vgTag hot">HOT</span>' : "";
      return '<div class="vgRailItem">' + u + a(s, { fav: i.indexOf(s) >= 0, eager: l < 3 }) + "</div>";
    }).join("") + "</div></section>";
  }
  function Pe(e) {
    var t = e && e.user;
    if (!t) return '<section class="vgCta"><span class="vgCtaIcon" aria-hidden="true">' + m.gift + '</span><div><b>10.000 de credite cadou</b><small>Le primești când îți faci cont. Fără bani reali.</small></div><a class="btn gold small" href="#/cont-nou">Creează cont</a></section>';
    if (!t.bonusReady || t.excludedUntil) return "";
    var a = t.bonusStreak || 0, n = a % 7 + 1;
    return '<section class="vgCta"><span class="vgCtaIcon red" aria-hidden="true">' + m.gift + "</span><div><b>Bonusul zilnic e gata</b><small>Ziua " + n + " din 7" + (n === 7 ? " · premiu dublu azi" : " · ziua 7 e dublă") + '</small></div><button type="button" class="btn gold small" data-bonus>Ia-l</button></section>';
  }
  function fe(e, t) {
    if (!e || !e.missions || !e.missions.length) return "";
    var a = e.missions.filter(function(n) {
      return !n.claimed;
    }).length;
    return '<section class="vgMissions' + (t ? " compact" : "") + '" aria-labelledby="vgMisTitle' + (t ? "L" : "P") + '"><div class="vgHead"><h2 id="vgMisTitle' + (t ? "L" : "P") + '">' + m.target + "Misiuni zilnice</h2><small>" + (a ? a + (a === 1 ? " rămasă" : " rămase") : "Gata pe azi") + '</small></div><ul class="vgMisList">' + e.missions.map(function(n) {
      var r = Math.round(n.progress / n.goal * 100);
      return '<li class="' + (n.claimed ? "claimed" : n.done ? "ready" : "") + '"><div class="vgMisText"><b>' + b(n.title) + '</b><div class="vgBar" role="progressbar" aria-valuemin="0" aria-valuemax="' + n.goal + '" aria-valuenow="' + n.progress + '" aria-label="' + b(n.title) + '"><i style="width:' + r + '%"></i></div><small>' + T(n.progress) + " / " + T(n.goal) + "</small></div>" + (n.claimed ? '<span class="vgDone">' + m.check + "Primit</span>" : n.done ? '<button type="button" class="btn gold small" data-vg-claim="' + n.id + '">+' + T(n.reward) + "</button>" : '<span class="vgReward">+' + T(n.reward) + "</span>") + "</li>";
    }).join("") + "</ul></section>";
  }
  var ae = [1e3, 500, 250];
  function He(e) {
    var t = e && e.prev, a = e && e.user, n = "", r = t && a && t.top ? t.top.filter(function(o) {
      return o.name === a.name;
    })[0] : null;
    if (r && t.claimed.indexOf(a.name) < 0) {
      var i = t.top.indexOf(r) + 1;
      n += '<section class="vgPrize" aria-labelledby="vgPrizeTitle"><span class="vgMedal m' + i + '" aria-hidden="true">' + i + '</span><div><h2 id="vgPrizeTitle">Locul ' + i + ' săptămâna trecută!</h2><p>Ai fost printre cei mai mari câștigători. Premiul tău te așteaptă.</p></div><button type="button" class="btn gold" data-vg-prize>Ia ' + B(r.prize) + "</button></section>";
    }
    return n + '<p class="vgPrizes">' + m.trophy + "<span>Premii în fiecare luni: <b>locul 1 · " + T(ae[0]) + " cr.</b>, locul 2 · " + T(ae[1]) + " cr., locul 3 · " + T(ae[2]) + " cr.</span></p>";
  }
  function Ve(e) {
    return !e || !e.vip ? "" : '<span class="vgVipPill" style="--vip:' + Le[e.vip.level] + '">' + m.crown + "VIP " + b(e.vip.name) + "</span>";
  }
  function Fe(e) {
    return '<section class="vgSold" aria-label="Sold"><small>Sold</small><b class="num">' + B(e.balance) + '</b><div class="vgSoldBtns"><a class="btn red" href="#/casierie">Casierie</a><a class="btn outline" href="#/profil/credite">Istoric</a></div></section>';
  }
  function bt(e) {
    var t = e.vip;
    if (!t) return "";
    if (!t.next) return '<section class="vgVipBar"><div><b>Nivel maxim: ' + b(t.name) + '</b><span>100%</span></div><div class="vgBar"><i style="width:100%"></i></div></section>';
    var a = Math.min(100, Math.floor(t.wagered / t.next.at * 100));
    return '<section class="vgVipBar"><div><b>Spre VIP ' + b(t.next.name) + "</b><span>" + a + '%</span></div><div class="vgBar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + a + '" aria-label="Progres VIP"><i style="width:' + a + '%"></i></div><small>' + T(Math.floor(t.wagered)) + " / " + T(t.next.at) + " credite jucate. Fiecare rotire te apropie.</small></section>";
  }
  function Ne(e) {
    if (e.excludedUntil) return "";
    var t = e.bonusStreak || 0, a = e.bonusReady, n = a ? t % 7 + 1 : 0, r = "";
    a && t >= 7 && (t = 0);
    for (var i = 1; i <= 7; i++) {
      var o = i <= t ? "done" : i === n ? "today" : "", s = i <= t ? m.check : i === n ? "Azi" : i === 7 ? "×2" : "";
      r += '<li class="' + o + (i === 7 ? " seven" : "") + '"><small>Z' + i + "</small><span>" + s + "</span></li>";
    }
    return '<section class="vgWeek" aria-labelledby="vgWeekTitle"><div class="vgHead"><h2 id="vgWeekTitle">' + m.gift + "Bonus zilnic</h2><small>" + (a ? "Ziua " + n + " din 7" : "Revino mâine") + '</small></div><ol class="vgDays">' + r + "</ol>" + (a ? '<button type="button" class="btn gold wide" data-bonus>Revendică bonusul de azi</button>' : '<p class="fine">Ai luat bonusul de azi. Intră zilnic: ziua 7 îți dublează premiul.</p>') + "</section>";
  }
  function De(e) {
    if (!e || !e.ref) return "";
    var t = e.ref;
    return '<section class="vgInvite" aria-labelledby="vgInvTitle"><div class="vgHead"><h2 id="vgInvTitle">' + m.gift + "Invită un prieten</h2><small>" + (t.refs ? t.refs + (t.refs === 1 ? " prieten adus" : " prieteni aduși") : "Bonus pentru amândoi") + "</small></div><p>După ce prietenul joacă " + T(t.need) + " de credite, primiți fiecare <b>" + B(t.reward) + '</b>.</p><div class="vgLink"><code>' + b(ge(e)) + '</code><button type="button" class="btn gold small" data-vg-share>' + m.share + "Trimite</button></div>" + (t.by ? '<p class="fine">Ai venit prin invitația lui ' + b(t.by) + (t.paid ? ", iar bonusul a fost primit." : ". Bonusul vine după primele " + T(t.need) + " credite jucate.") + "</p>" : "") + "</section>";
  }
  function ge(e) {
    return location.origin + "/#/cont-nou?ref=" + encodeURIComponent(e.name);
  }
  function Oe(e) {
    if (!e || !e.stats) return "";
    var t = e.stats, a = e.vip && e.vip.level || 0, n = e.ref && e.ref.refs || 0, r = [["Prima rotire", "Fă prima rotire", t.spins >= 1], ["Jucător fidel", "100 de rotiri", t.spins >= 100], ["Maratonist", "1.000 de rotiri", t.spins >= 1e3], ["Explorator", "5 jocuri încercate", t.titles >= 5], ["Colecționar", "15 jocuri încercate", t.titles >= 15], ["Primul 100", "Câștig de 100 cr.", t.best >= 100], ["Lovitura mare", "Câștig de 1.000 cr.", t.best >= 1e3], ["Curajos", "Primul dublaj", t.doubles >= 1], ["VIP Argint", "Nivelul Argint", a >= 1], ["VIP Aur", "Nivelul Aur", a >= 2], ["Gazdă bună", "Un prieten adus", n >= 1]], i = r.filter(function(o) {
      return o[2];
    }).length;
    return '<section class="vgBadges" aria-labelledby="vgBadgeTitle"><div class="vgHead"><h2 id="vgBadgeTitle">' + m.trophy + "Realizări</h2><small>" + i + " din " + r.length + "</small></div><ul>" + r.map(function(o) {
      return '<li class="' + (o[2] ? "got" : "") + '"><span class="vgBadgeIcon" aria-hidden="true">' + (o[2] ? m.star : m.lock) + "</span><b>" + o[0] + "</b><small>" + o[1] + '</small><span class="sr">' + (o[2] ? "obținută" : "blocată") + "</span></li>";
    }).join("") + "</ul></section>";
  }
  function Z() {
    var e = Number(q("vg-speed") || q("cg-speed"));
    return e >= 1 && e <= 3 ? e : 1;
  }
  function V() {
    return q("cg-sound") === "off";
  }
  function U() {
    return q("vg-music") !== "off";
  }
  function ne(e) {
    var t = Z();
    return '<div class="vgSeg ' + (e || "") + '" role="group" aria-label="Viteza rolelor">' + [">", ">>", ">>>"].map(function(a, n) {
      return '<button type="button" data-vg-speed="' + (n + 1) + '" aria-pressed="' + (t === n + 1) + '" aria-label="Viteza ' + ["normală", "rapidă", "turbo"][n] + '">' + b(a) + "</button>";
    }).join("") + "</div>";
  }
  function We() {
    return '<section class="vgSettings" aria-labelledby="vgSetTitle"><h2 class="sectionTitle" id="vgSetTitle">Setări de joc</h2><div class="vgSetList"><div class="vgSetRow"><span>Viteza rolelor</span>' + ne() + '</div><div class="vgSetRow"><span>Sunetul jocurilor</span><button type="button" class="switch" role="switch" aria-checked="' + !V() + '" aria-label="Sunetul jocurilor" data-vg-sound><span></span></button></div><div class="vgSetRow"><span>Muzică de fundal</span><button type="button" class="switch" role="switch" aria-checked="' + U() + '" aria-label="Muzică de fundal" data-vg-music><span></span></button></div></div></section>';
  }
  var me = [["gold", "Aur"], ["ruby", "Rubin"], ["silver", "Argint"], ["bronze", "Bronz"]];
  function Ge(e) {
    return e = e || {}, '<div class="vgJpAdmin"><p class="hint">Valoarea de acum a fiecărui jackpot. „Resetează” îl aduce înapoi la valoarea de pornire de mai jos.</p><ul>' + me.map(function(t) {
      return "<li><span>" + t[1] + '</span><b data-vg-jpv="' + t[0] + '">' + B((e[t[0]] || 0) / 100) + '</b><button type="button" class="btn outline small" data-vg-jpreset="' + t[0] + '">Resetează</button></li>';
    }).join("") + '</ul><button type="button" class="btn red small" data-vg-jpreset="all">Resetează toate jackpoturile</button><p class="vgJpMsg" role="status"></p></div>';
  }
  window.VGX = { live: je, popular: Re, bonus: Pe, lobby: function(e) {
    return fe(e && e.user, true) + He(e);
  }, badge: Ve, profile: function(e) {
    return Fe(e) + Ne(e) + fe(e, false);
  }, profileMid: function(e) {
    return De(e) + Oe(e) + We();
  }, jpAdmin: Ge };
  function be() {
    var e = Z();
    document.querySelectorAll("[data-vg-speed]").forEach(function(a) {
      a.setAttribute("aria-pressed", String(Number(a.dataset.vgSpeed) === e));
    });
    var t = document.getElementById("playerSpeed");
    t && (t.textContent = [">", ">>", ">>>"][e - 1], t.dataset.speed = e);
  }
  document.addEventListener("click", function(e) {
    var t = e.target;
    if (t.closest) {
      var a = t.closest("[data-vg-claim]");
      if (a) {
        a.disabled = true;
        var n = S();
        n.api({ action: "missionClaim", id: a.dataset.vgClaim }).then(function(h) {
          n.state().user = h, n.render(), n.toast("Recompensa a intrat în sold."), re(document.body, 22);
        }).catch(function(h) {
          a.disabled = false, n.toast(h.message);
        });
        return;
      }
      if (a = t.closest("[data-vg-prize]"), a) {
        a.disabled = true;
        var r = S();
        r.api({ action: "boardPrize" }).then(function(h) {
          r.state().user = h;
          var H = r.state().prev;
          H && H.claimed.push(h.name), r.render(), r.toast("Premiul a intrat în sold. Felicitări!"), re(document.body, 30), ye(2);
        }).catch(function(h) {
          a.disabled = false, r.toast(h.message);
        });
        return;
      }
      if (a = t.closest("[data-vg-share]"), a) {
        var i = S().state().user;
        if (!i) return;
        var o = ge(i), s = "Hai pe Vegas Games! Ne jucăm sloturi cu credite virtuale și primim amândoi bonus.";
        navigator.share ? navigator.share({ title: "Vegas Games", text: s, url: o }).catch(function() {
        }) : navigator.clipboard && navigator.clipboard.writeText(o).then(function() {
          S().toast("Linkul a fost copiat.");
        });
        return;
      }
      if (a = t.closest("[data-vg-speed]"), a) {
        q("vg-speed", a.dataset.vgSpeed), q("cg-speed", "1"), be();
        return;
      }
      if (a = t.closest("[data-vg-sound]"), a) {
        var l = V();
        q("cg-sound", l ? "on" : "off"), a.setAttribute("aria-checked", String(l)), W();
        return;
      }
      if (a = t.closest("[data-vg-music]"), a) {
        var u = !U();
        q("vg-music", u ? "on" : "off"), a.setAttribute("aria-checked", String(u)), W();
        return;
      }
      if (a = t.closest("[data-vg-menu]"), a) {
        at();
        return;
      }
      if (a = t.closest("[data-vg-gsound]"), a) {
        var g = I(), f = g && g.getElementById("sound-btn"), y = V();
        f && f.click(), V() === y && q("cg-sound", y ? "on" : "off"), a.setAttribute("aria-checked", String(!V()));
        return;
      }
      if (t.closest(".vgMenu") ? t.closest("[data-vg-info],[data-vg-back]") && X() : X(), a = t.closest("[data-vg-back]"), a) {
        var M = document.getElementById("playerClose");
        M && M.click();
        return;
      }
      if (a = t.closest("[data-vg-fav]"), a) {
        var F = document.getElementById("playerFav");
        F && (F.click(), setTimeout(le, 400));
        return;
      }
      if (a = t.closest("[data-vg-info]"), a) {
        tt();
        return;
      }
      if (a = t.closest("[data-vg-jpreset]"), a) {
        e.preventDefault();
        var C = a.dataset.vgJpreset, j = a.closest(".vgJpAdmin"), E = j && j.querySelector(".vgJpMsg");
        if (!a.dataset.armed) {
          a.dataset.armed = "1", a.dataset.label = a.textContent, a.textContent = "Sigur? Apasă din nou", setTimeout(function() {
            a.dataset.armed && (delete a.dataset.armed, a.textContent = a.dataset.label);
          }, 4e3);
          return;
        }
        delete a.dataset.armed, a.textContent = a.dataset.label, a.disabled = true, S().api({ action: "jackpotReset", tier: C }).then(function(h) {
          me.forEach(function(Ce) {
            var Ee = j.querySelector('[data-vg-jpv="' + Ce[0] + '"]');
            Ee && h.pools && (Ee.textContent = B(h.pools[Ce[0]] / 100));
          });
          var H = S().state();
          H.jackpot && h.pools && (H.jackpot.pools = h.pools), E && (E.textContent = C === "all" ? "Toate jackpoturile au fost resetate." : "Jackpotul a fost resetat.");
        }).catch(function(h) {
          E && (E.textContent = h.message);
        }).finally(function() {
          a.disabled = false;
        });
        return;
      }
      if (a = t.closest("[data-vg-pick]"), a) {
        var R = I(), w = R && R.querySelector(".cg-double[open]");
        if (w) {
          if (a.dataset.vgPick === "collect") {
            var P = w.querySelector('[data-choice="collect"]');
            P && P.click();
          } else w.classList.add("vgShow");
          $();
        }
        return;
      }
      if (a = t.closest("[data-vg-bet]"), a) {
        var d = I(), v = d && d.getElementById("bet-" + a.dataset.vgBet);
        v && !v.disabled && v.click();
        return;
      }
      if (a = t.closest("[data-vg-spin]"), a) {
        p.left > 0 && z();
        var k = K();
        if (k && k.busy && !k.dbl) {
          Y = true, ue();
          return;
        }
        var x = I(), N = x && (x.getElementById("spin-btn") || x.getElementById("spin"));
        N && !N.disabled && (N.click(), ue());
        return;
      }
      if (a = t.closest("[data-vg-auto-n]"), a) {
        vt(Number(a.dataset.vgAutoN));
        return;
      }
      if (a = t.closest("[data-vg-auto]"), a) {
        p.left > 0 ? z() : dt(a);
        return;
      }
      if (a = t.closest("[data-vg-betv-n]"), a) {
        ut(Number(a.dataset.vgBetvN)), _();
        return;
      }
      if (a = t.closest("[data-vg-betpick]"), a) {
        J(), lt(a);
        return;
      }
      t.closest(".vgBetMenu") || _(), t.closest(".vgAutoMenu") || J();
    }
  }), document.addEventListener("dblclick", function(e) {
    e.target.closest && e.target.closest("#player") && e.preventDefault();
  });
  var D = null;
  function he(e, t, a, n) {
    if (!V()) try {
      D = D || new (window.AudioContext || window.webkitAudioContext)();
      var r = D.currentTime + t, i = D.createOscillator(), o = D.createGain();
      i.type = "triangle", i.frequency.setValueAtTime(e, r), o.gain.setValueAtTime(n, r), o.gain.exponentialRampToValueAtTime(1e-3, r + a), i.connect(o), o.connect(D.destination), i.start(r), i.stop(r + a + 0.05);
    } catch {
    }
  }
  function ye(e) {
    [523, 659, 784, 1046, 1318, 1568].slice(0, 3 + e).forEach(function(a, n) {
      he(a, n * 0.09, 0.35, 0.08);
    });
    for (var t = 0; t < 6 + e * 4; t++) he(1800 + Math.random() * 1600, 0.3 + t * 0.07, 0.08, 0.03);
  }
  function re(e, t) {
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      var a = document.createElement("div");
      a.className = "vgCoins", a.setAttribute("aria-hidden", "true");
      for (var n = 0; n < t; n++) {
        var r = document.createElement("i");
        r.style.left = Math.random() * 100 + "%", r.style.animationDelay = (Math.random() * 0.8).toFixed(2) + "s", r.style.animationDuration = (1.4 + Math.random() * 1.2).toFixed(2) + "s", r.style.setProperty("--s", (0.6 + Math.random() * 0.7).toFixed(2)), a.appendChild(r);
      }
      e.appendChild(a), setTimeout(function() {
        a.remove();
      }, 3400);
    }
  }
  function _e(e, t) {
    var a = t >= 50 ? 3 : t >= 15 ? 2 : 1, n = document.getElementById("player");
    if (!(!n || !n.open)) {
      var r = n.querySelector(".vgWin");
      r && r.remove();
      var i = document.createElement("div");
      i.className = "vgWin l" + a, i.setAttribute("role", "status"), i.innerHTML = '<div class="vgWinCard"><small>' + ["Câștig mare", "Super câștig", "Mega câștig"][a - 1] + '</small><b class="vgWinAmt">' + B(0) + "</b><span>×" + String(Math.round(t * 10) / 10).replace(".", ",") + " din miză</span></div>", n.appendChild(i), re(i, 18 + a * 14), ye(a);
      var o = i.querySelector(".vgWinAmt"), s = performance.now(), l = 900 + a * 400;
      (function u(g) {
        var f = Math.min(1, (g - s) / l), y = 1 - Math.pow(1 - f, 3);
        o.textContent = B(e * y), f < 1 && requestAnimationFrame(u);
      })(s), setTimeout(function() {
        i.classList.add("out"), setTimeout(function() {
          i.remove();
        }, 300);
      }, 2600 + a * 600);
    }
  }
  var ie = false, c = { ctx: null, master: null, bus: null, dry: null, noise: null, timer: 0, next: 0, bar: 0 }, A = 60 / 96, ht = A * 2 / 3, Me = [{ r: 38, ep: [65, 69, 72, 76], sc: [74, 77, 81, 84, 86] }, { r: 43, ep: [65, 69, 71, 76], sc: [74, 79, 83, 86, 88] }, { r: 36, ep: [64, 67, 71, 74], sc: [72, 76, 79, 83, 84] }, { r: 45, ep: [61, 67, 70, 73], sc: [73, 76, 79, 82, 85] }, { r: 38, ep: [65, 69, 72, 76], sc: [74, 77, 81, 84, 86] }, { r: 43, ep: [65, 69, 71, 76], sc: [74, 79, 83, 86, 88] }, { r: 40, ep: [62, 67, 71, 74], sc: [76, 79, 83, 86, 88] }, { r: 45, ep: [61, 67, 70, 76], sc: [73, 76, 79, 81, 85] }], Je = [[0, 3, 7, 10], [0, 4, 7, 10], [0, 4, 7, 11], [0, 4, 7, 10], [0, 3, 7, 10], [0, 4, 7, 10], [0, 3, 7, 10], [0, 4, 7, 10]], Ze = [[[0, 1.4], [2 + 2 / 3, 1.1]], [[1 + 2 / 3, 1], [3, 0.9]], [[0, 0.6], [1 + 2 / 3, 0.6], [3 + 2 / 3, 1.2]], [[0.67, 1.2], [2, 0.5], [3, 1]]];
  function Q(e) {
    return 440 * Math.pow(2, (e - 69) / 12);
  }
  function L(e) {
    return e[Math.floor(Math.random() * e.length)];
  }
  function Ue() {
    var e = c.ctx = new (window.AudioContext || window.webkitAudioContext)();
    c.master = e.createGain(), c.master.gain.value = 0;
    var t = e.createDynamicsCompressor(), a = e.createBiquadFilter();
    a.type = "lowpass", a.frequency.value = 7e3, c.master.connect(t), t.connect(a), a.connect(e.destination), c.dry = e.createGain(), c.dry.gain.value = 0.9, c.dry.connect(c.master);
    for (var n = e.createConvolver(), r = Math.floor(e.sampleRate * 2.4), i = e.createBuffer(2, r, e.sampleRate), o = 0; o < 2; o++) for (var s = i.getChannelData(o), l = 0; l < r; l++) s[l] = (Math.random() * 2 - 1) * Math.pow(1 - l / r, 3);
    n.buffer = i;
    var u = e.createGain();
    u.gain.value = 0.32, n.connect(u), u.connect(c.master), c.bus = e.createGain(), c.bus.connect(c.dry), c.bus.connect(n), c.verb = n;
    for (var g = e.createBuffer(1, e.sampleRate, e.sampleRate), f = g.getChannelData(0), y = 0; y < f.length; y++) f[y] = Math.random() * 2 - 1;
    c.noise = g;
  }
  function O(e, t, a, n, r, i, o) {
    e.gain.setValueAtTime(1e-4, t), e.gain.linearRampToValueAtTime(a, t + n), e.gain.exponentialRampToValueAtTime(Math.max(1e-4, a * i), t + n + r), e.gain.exponentialRampToValueAtTime(1e-4, t + o);
  }
  function Qe(e, t, a) {
    var n = c.ctx, r = n.createOscillator(), i = n.createOscillator(), o = n.createGain(), s = n.createBiquadFilter(), l = n.createGain();
    r.type = "sine", i.type = "triangle", r.frequency.value = i.frequency.value = Q(t), l.gain.value = 0.35, s.type = "lowpass", s.frequency.value = 650, r.connect(s), i.connect(l), l.connect(s), s.connect(o), o.connect(c.dry), O(o, e, 0.34, 0.012, 0.2, 0.35, a), r.start(e), i.start(e), r.stop(e + a + 0.05), i.stop(e + a + 0.05);
  }
  function Xe(e, t, a, n) {
    var r = c.ctx, i = Q(t), o = r.createOscillator(), s = r.createOscillator(), l = r.createGain(), u = r.createGain();
    o.frequency.value = i, s.frequency.value = i, l.gain.setValueAtTime(i * 1.4 * n, e), l.gain.exponentialRampToValueAtTime(i * 0.12, e + 0.7), s.connect(l), l.connect(o.frequency), o.connect(u), u.connect(c.bus), O(u, e, 0.05 * n, 6e-3, 0.45, 0.4, a), o.start(e), s.start(e), o.stop(e + a + 0.05), s.stop(e + a + 0.05);
  }
  function $e(e, t, a) {
    var n = c.ctx, r = Q(t), i = n.createOscillator(), o = n.createOscillator(), s = n.createGain(), l = n.createGain(), u = n.createOscillator(), g = n.createGain();
    i.frequency.value = r, o.frequency.value = r * 4, s.gain.value = 0.12, u.frequency.value = 5.5, g.gain.value = 0.35, u.connect(g);
    var f = n.createGain();
    f.gain.value = 1, g.connect(f.gain), i.connect(l), o.connect(s), s.connect(l), l.connect(f), f.connect(c.bus), O(l, e, a, 4e-3, 0.25, 0.45, 1.8), [i, o, u].forEach(function(y) {
      y.start(e), y.stop(e + 1.9);
    });
  }
  function oe(e, t) {
    var a = c.ctx, n = a.createBufferSource(), r = a.createBiquadFilter(), i = a.createGain();
    n.buffer = c.noise, n.connect(r), r.connect(i), i.connect(c.dry), t === "ride" ? (r.type = "highpass", r.frequency.value = 7e3, O(i, e, 0.028, 2e-3, 0.08, 0.3, 0.35), n.start(e, Math.random() * 0.5), n.stop(e + 0.4)) : (r.type = "bandpass", r.frequency.value = 2400, r.Q.value = 0.6, O(i, e, 0.016, 0.06, 0.12, 0.5, 0.32), n.start(e, Math.random() * 0.5), n.stop(e + 0.36));
  }
  function Ke(e) {
    var t = L([84, 86, 88, 91]);
    [0, 4, 7, 12].forEach(function(a, n) {
      var r = c.ctx, i = r.createOscillator(), o = r.createGain();
      i.frequency.value = Q(t + a), i.type = "sine", i.connect(o), o.connect(c.verb), O(o, e + n * 0.09, 0.02, 3e-3, 0.2, 0.3, 0.9), i.start(e + n * 0.09), i.stop(e + n * 0.09 + 1);
    });
  }
  function Ye(e, t) {
    var a = Me[t % 8], n = Me[(t + 1) % 8], r = Je[t % 8], i = [a.r, a.r + L([r[1], r[2]]), a.r + L([r[2], r[3], 12]), n.r + L([-1, 1, 7, -5])];
    i.forEach(function(u, g) {
      Qe(e + g * A, u, A * 0.95);
    }), L(Ze).forEach(function(u) {
      var g = 0.7 + Math.random() * 0.3;
      a.ep.forEach(function(f) {
        Xe(e + u[0] * A + Math.random() * 0.012, f, u[1] * A + 0.4, g);
      });
    }), [0, 1, 1 + 2 / 3, 2, 3, 3 + 2 / 3].forEach(function(u) {
      oe(e + u * A, "ride");
    }), oe(e + A, "brush"), oe(e + 3 * A, "brush");
    for (var o = Math.random() < 0.35 ? 0 : 1 + Math.floor(Math.random() * 3), s = [0, 0.67, 1, 1.67, 2, 2.67, 3, 3.67], l = 0; l < o; l++) $e(e + L(s) * A, L(a.sc), 0.035 + Math.random() * 0.02);
    Math.random() < 0.22 && Ke(e + L([1, 2, 3]) * A);
  }
  function xe() {
    var e = c.ctx;
    for (c.next < e.currentTime && (c.next = e.currentTime + 0.1); c.next < e.currentTime + 0.8; ) Ye(c.next, c.bar++), c.next += 4 * A;
  }
  function W() {
    var e = document.getElementById("player"), t = !!(e && e.open), a = ie && U() && !document.hidden;
    if (a && !c.ctx) try {
      Ue();
    } catch {
      return;
    }
    if (c.ctx) {
      var n = c.ctx;
      a ? (n.state !== "running" && n.resume().catch(function() {
      }), c.timer || (c.next = n.currentTime + 0.15, c.timer = setInterval(xe, 120), xe()), c.master.gain.setTargetAtTime(t ? 0.3 : 0.75, n.currentTime, 0.5)) : (clearInterval(c.timer), c.timer = 0, c.master.gain.setTargetAtTime(0, n.currentTime, 0.15), setTimeout(function() {
        !c.timer && n.state === "running" && n.suspend().catch(function() {
        });
      }, 600));
    }
  }
  addEventListener("pointerdown", function() {
    ie || (ie = true, W());
  }, { passive: true }), document.addEventListener("visibilitychange", W);
  var Se = null;
  function et() {
    var e = /#\/(?:joaca|demo)\/([a-z0-9-]+)/.exec(location.hash);
    return e ? e[1] : null;
  }
  function se(e) {
    var t = et();
    t && (Se || (Se = import("/lobby.js"))).then(function(a) {
      var n = a.slugs.indexOf(t);
      n >= 0 && e(a, n);
    }).catch(function() {
    });
  }
  function le() {
    var e = document.getElementById("playerFav"), t = document.querySelector("[data-vg-fav]");
    e && t && t.setAttribute("aria-pressed", e.getAttribute("aria-pressed") || "false");
  }
  function tt() {
    var e = document.getElementById("player"), t = e && e.querySelector(".vgInfo");
    if (t) {
      t.remove();
      return;
    }
    se(function(a, n) {
      var r = a.rules(n), i = document.createElement("div");
      i.className = "vgInfo", i.setAttribute("role", "dialog"), i.setAttribute("aria-label", "Reguli " + a.games[n]), i.innerHTML = '<div class="vgInfoCard"><div class="vgInfoHead"><h2>' + b(a.games[n]) + '</h2><button type="button" class="vgIconBtn" data-vg-info aria-label="Închide regulile">' + m.close + '</button></div><div class="vgChips">' + (r.chips || []).map(function(o) {
        return "<span>" + b(o) + "</span>";
      }).join("") + "</div><p>" + b([r.text || ""].flat(9).join(" ")) + "</p></div>", e.appendChild(i);
    });
  }
  function X() {
    var e = document.querySelector("#player .vgMenu"), t = document.querySelector(".vgMenuBtn");
    e && e.remove(), t && t.setAttribute("aria-expanded", "false");
  }
  function at() {
    var e = document.getElementById("player");
    if (e) {
      if (e.querySelector(".vgMenu")) {
        X();
        return;
      }
      var t = function(r, i, o, s) {
        return '<div class="vgMenuRow"><span><b>' + r + "</b><small>" + i + '</small></span><button type="button" class="switch" role="switch" aria-checked="' + s + '" aria-label="' + r + '" ' + o + "><span></span></button></div>";
      }, a = document.createElement("div");
      a.className = "vgMenu", a.setAttribute("role", "dialog"), a.setAttribute("aria-label", "Setări joc"), a.innerHTML = '<div class="vgMenuHead"><b>Setări</b><button type="button" class="vgIconBtn" data-vg-menu aria-label="Închide setările">' + m.close + "</button></div>" + t("Muzică de fundal", "Muzica lounge din aplicație", "data-vg-music", U()) + t("Sunetul jocului", "Rolele, câștigurile și efectele", "data-vg-gsound", !V()) + '<div class="vgMenuRow"><span><b>Viteza rolelor</b><small>Normală, rapidă sau turbo</small></span>' + ne() + '</div><button type="button" class="vgMenuLink" data-vg-info>Reguli și plăți' + m.chevron + '</button><button type="button" class="vgMenuLink" data-vg-back>Înapoi în lobby' + m.chevron + "</button>", e.appendChild(a);
      var n = e.querySelector(".vgMenuBtn");
      n && n.setAttribute("aria-expanded", "true");
    }
  }
  function nt(e) {
    var t = e.querySelector(".vgPHead");
    t || (t = document.createElement("header"), t.className = "vgPHead", t.innerHTML = '<button type="button" class="vgIconBtn" data-vg-back aria-label="Înapoi în lobby">' + m.back + '</button><div class="vgPTitle"><b></b><small></small></div><button type="button" class="vgIconBtn" data-vg-fav aria-pressed="false" aria-label="Adaugă la favorite">' + m.star + '</button><button type="button" class="vgIconBtn" data-vg-info aria-label="Reguli și plăți">' + m.info + "</button>", e.appendChild(t));
    var a = S() && S().state() || {}, n = a.jackpot && a.jackpot.pools ? a.jackpot.pools.gold / 100 : null;
    t.querySelector("small").textContent = "", se(function(r, i) {
      t.querySelector("b").textContent = r.games[i];
    }), le(), e.querySelector(".vgMenuBtn") || e.insertAdjacentHTML("beforeend", '<button type="button" class="vgIconBtn vgMenuBtn" data-vg-menu aria-expanded="false" aria-label="Setări joc">' + m.menu + "</button>"), rt(e);
  }
  function rt(e) {
    var t = e.querySelector(".vgDeck");
    if (!t) {
      t = document.createElement("section"), t.className = "vgDeck", t.setAttribute("aria-label", "Comenzi joc"), t.innerHTML = '<div class="vgMeters"><div class="vgMeter"><small data-vg-bal-l>Sold</small><b data-vg-bal>…</b></div><div class="vgMeter"><small>Câștig</small><b data-vg-win>0,00</b></div></div><div class="vgCtl"><div class="vgBet"><small>Miză</small><div class="vgBetRow"><button type="button" class="vgRound" data-vg-bet="down" aria-label="Scade miza">−</button><button type="button" class="vgBetV" data-vg-betpick aria-haspopup="true" aria-label="Alege miza"><b data-vg-betv>…</b></button><button type="button" class="vgRound" data-vg-bet="up" aria-label="Mărește miza">+</button></div></div><button type="button" class="vgSpin" data-vg-spin aria-label="Rotește">' + m.spin + '</button><div class="vgAutoBox"><small>Auto</small><div class="vgAutoWrap"><button type="button" class="vgAuto" data-vg-auto aria-pressed="false"></button></div></div></div>' + ne("inDeck") + '<div class="vgPick" role="group" aria-label="Câștig: încasezi sau dublezi"><p>Ai câștigat <b data-vg-pickv></b></p><div><button type="button" class="vgPickBtn collect" data-vg-pick="collect">Încasează</button><button type="button" class="vgPickBtn double" data-vg-pick="double">Dublează</button></div></div>', e.appendChild(t);
      var a = function() {
        e.style.setProperty("--deck-h", t.offsetHeight + "px");
      };
      window.ResizeObserver && new ResizeObserver(a).observe(t), a();
    }
    te(), be(), $();
  }
  function G(e, t) {
    e && e.textContent !== t && (e.textContent = t);
  }
  function ce(e, t, a) {
    if (e) {
      e.style.fontSize = t + "px";
      for (var n = t, r = 0; e.scrollWidth > e.clientWidth + 1 && n > a && r++ < 20; ) n -= 1, e.style.fontSize = n + "px";
    }
  }
  function $() {
    var e = document.getElementById("player"), t = e && e.querySelector(".vgDeck"), a = I();
    if (!(!t || !a)) {
      var n = function(x) {
        return a.getElementById(x);
      }, r = n("m-balance") || n("balance"), i = n("m-win") || n("win"), o = n("m-bet"), s = n("bet-up"), l = n("bet-down"), u = n("spin-btn") || n("spin"), g = r && r.parentNode.querySelector(".meter-label,small");
      G(t.querySelector("[data-vg-bal-l]"), g ? g.textContent.trim() : "Sold");
      var f = t.querySelector("[data-vg-bal]");
      G(f, r ? r.textContent.trim() : "…");
      var y = t.querySelector("[data-vg-win]"), M = i ? i.textContent.trim() : "0,00";
      G(y, M), y.classList.toggle("pos", /[1-9]/.test(M));
      var F = t.querySelector("[data-vg-betv]"), C = o ? Number(o.textContent.trim().replace(/\s/g, "").replace(/\.(?=\d{3}\b)/g, "").replace(",", ".")) : NaN;
      G(F, C > 0 ? B(C).replace(" cr.", "") : o ? o.textContent.trim() : "…"), t.querySelector('[data-vg-bet="up"]').disabled = !s || s.disabled, t.querySelector('[data-vg-bet="down"]').disabled = !l || l.disabled;
      var j = t.querySelector("[data-vg-betpick]");
      j.disabled = !s || !l || s.disabled && l.disabled, j.disabled && _();
      var E = t.querySelector("[data-vg-spin]"), R = K();
      E.disabled = !u || u.disabled && !(R && R.busy && !R.dbl), E.classList.toggle("busy", !!(u && (u.hasAttribute("data-stop") || s && l && s.disabled && l.disabled)));
      var w = a.querySelector(".cg-double[open]");
      a.querySelectorAll(".cg-double.vgShow:not([open])").forEach(function(x) {
        x.classList.remove("vgShow");
      });
      var P = !!w && !w.classList.contains("vgShow") && !(p.left > 0);
      if (t.classList.toggle("picking", P), P) {
        var d = w.querySelector(".amount");
        G(t.querySelector("[data-vg-pickv]"), d ? d.textContent.trim() : M);
      }
      var v = n("gameinfo"), k = !!(w && w.classList.contains("vgShow") || a.querySelector("#rules[open]") || v && !v.hidden);
      e.classList.toggle("vgFull", k), ce(f, 20, 12), ce(y, 20, 12), ce(F, 17, 11);
    }
  }
  function we(e) {
    var t = e.querySelector(".vgSide");
    t && t.remove(), e.classList.remove("vgWide"), !(!e.open || innerWidth < 1200) && se(function(a, n) {
      if (e.open) {
        var r = a.edition(n), i = a.rules(n), o = S() && S().state() || {}, s = o.jackpot && o.jackpot.pools || {}, l = [["gold", "Aur"], ["ruby", "Rubin"], ["silver", "Argint"], ["bronze", "Bronz"]], u = (o.live || []).slice(0, 6), g = document.createElement("aside");
        g.className = "vgSide", g.setAttribute("aria-label", "Despre joc"), g.innerHTML = '<img class="vgSideArt" src="' + b(r.cover || r.art) + '" alt=""><p class="vgSideType">' + b(r.type) + "</p><h2>" + b(a.games[n]) + '</h2><div class="vgChips">' + (i.chips || []).map(function(f) {
          return "<span>" + b(f) + "</span>";
        }).join("") + '</div><p class="vgSideText">' + b([i.text || ""].flat(9).join(" ")) + '</p><h3>Jackpot Vegas</h3><ul class="vgSideJp">' + l.map(function(f) {
          return '<li class="' + f[0] + '"><span>' + f[1] + "</span><b>" + B((s[f[0]] || 0) / 100) + "</b></li>";
        }).join("") + "</ul>" + (u.length ? '<h3>Câștiguri live</h3><ul class="vgSideWins">' + u.map(function(f) {
          return "<li><b>" + b(f.name) + "</b><span>" + b(f.game) + " · ×" + String(f.mult).replace(".", ",") + "</span><strong>" + B(f.amount) + "</strong></li>";
        }).join("") + "</ul>" : ""), e.appendChild(g), e.classList.add("vgWide");
      }
    });
  }
  var p = { left: 0, phase: "idle", t: 0, timer: 0 };
  function I() {
    var e = document.getElementById("gameFrame");
    try {
      return e && e.contentDocument;
    } catch {
      return null;
    }
  }
  function K() {
    var e = I();
    if (!e) return null;
    var t = e.getElementById("spin-btn") || e.getElementById("spin"), a = e.getElementById("bet-up"), n = e.getElementById("bet-down");
    if (!t) return null;
    var r = e.defaultView, i = e.getElementById("gameinfo"), o = e.getElementById("fs-panel");
    return { spin: t, busy: !!(a && n && a.disabled && n.disabled || t.hasAttribute("data-stop") || r && r.cgPending), dbl: e.querySelector(".cg-double[open]"), blocked: !!(e.querySelector("#rules[open]") || i && !i.hidden || document.querySelector("#player .vgInfo")), free: !!(o && !o.hidden), off: t.disabled || t.hasAttribute("data-retry") };
  }
  function it(e) {
    if (e.__vgWarp) return e.__vgWarp;
    var t = e.performance, a = t.now.bind(t), n = e.Date, r = n.now.bind(n), i = 1, o = a(), s = o, l = r() - o;
    function u() {
      return s + (a() - o) * i;
    }
    var g = e.setTimeout.bind(e), f = e.clearTimeout.bind(e), y = e.requestAnimationFrame.bind(e), M = /* @__PURE__ */ new Map(), F = 1e7;
    function C(d, v) {
      v.real = g(function() {
        j(d);
      }, Math.max(0, (v.due - u()) / i));
    }
    function j(d) {
      var v = M.get(d);
      if (v) {
        var k = v.due - u();
        if (k > 0.5) {
          C(d, v);
          return;
        }
        v.every != null ? (v.due = Math.max(v.due + v.every, u()), C(d, v)) : M.delete(d);
        try {
          typeof v.fn == "function" ? v.fn.apply(e, v.args) : (0, e.eval)(String(v.fn));
        } catch (x) {
          setTimeout(function() {
            throw x;
          });
        }
      }
    }
    function E(d, v, k, x) {
      var N = ++F, h = Math.max(0, Number(v) || 0), H = { fn: d, args: k, due: u() + h, every: x ? Math.max(4, h) : null };
      return M.set(N, H), C(N, H), N;
    }
    e.setTimeout = function(d, v) {
      return E(d, v, [].slice.call(arguments, 2), false);
    }, e.setInterval = function(d, v) {
      return E(d, v, [].slice.call(arguments, 2), true);
    }, e.clearTimeout = e.clearInterval = function(d) {
      var v = M.get(d);
      v ? (f(v.real), M.delete(d)) : f(d);
    }, e.requestAnimationFrame = function(d) {
      return y(function() {
        d(u());
      });
    };
    try {
      t.now = u;
    } catch {
    }
    try {
      var R = e.Element.prototype.animate;
      e.Element.prototype.animate = function() {
        var d = R.apply(this, arguments);
        try {
          i !== 1 && (d.playbackRate = i);
        } catch {
        }
        return d;
      };
    } catch {
    }
    function w() {
      try {
        e.document.getAnimations().forEach(function(d) {
          d.playbackRate !== i && (d.playbackRate = i);
        });
      } catch {
      }
    }
    var P = { get k() {
      return i;
    }, set: function(d) {
      if (d = d > 0 ? d : 1, d !== i) {
        var v = a();
        s = u(), o = v, i = d, M.forEach(function(k, x) {
          f(k.real), C(x, k);
        }), w();
      }
    }, anims: w };
    return e.__vgWarp = P, P;
  }
  var Y = false, ee = 0;
  function ue() {
    var e = document.getElementById("gameFrame"), t;
    try {
      t = e && e.contentWindow;
    } catch {
      t = null;
    }
    var a = t && t.__vgWarp;
    if (a) {
      var n = K(), r = !!(n && n.busy && !n.dbl);
      r || (Y = false), a.set(r ? Y ? 100 : Z() === 3 ? 3.5 : Z() === 2 ? 2 : 1 : 1), t.__vgDt = a.k > 2 ? 20 : 1, a.k !== 1 && a.anims();
    }
  }
  function ot(e) {
    try {
      it(e.contentWindow);
    } catch {
      return;
    }
    Y = false, clearInterval(ee), ee = setInterval(ue, 40);
  }
  function te() {
    var e = document.querySelector(".vgAuto");
    if (e) {
      var t = p.left > 0;
      e.setAttribute("aria-pressed", String(t)), e.innerHTML = t ? '<span class="vgAutoStop" aria-hidden="true"></span><span>' + p.left + "</span>" : e.closest(".vgDeck") ? m.play : "Auto", e.setAttribute("aria-label", t ? "Oprește rotirile automate. Mai sunt " + p.left + "." : "Rotiri automate");
    }
  }
  var st = [1, 2, 3, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200];
  function ke(e) {
    return e ? Number(e.textContent.trim().replace(/\s/g, "").replace(/[^0-9,.\-]/g, "").replace(/\.(?=\d{3}\b)/g, "").replace(",", ".")) : NaN;
  }
  function de() {
    var e = I();
    return ke(e && e.getElementById("m-bet"));
  }
  function _() {
    var e = document.querySelector(".vgBetMenu");
    e && e.remove();
    var t = document.querySelector("[data-vg-betpick]");
    t && t.setAttribute("aria-expanded", "false");
  }
  function lt(e) {
    if (document.querySelector(".vgBetMenu")) {
      _();
      return;
    }
    var t = I();
    if (t) {
      var a = de(), n = ke(t.getElementById("m-balance") || t.getElementById("balance")), r = document.createElement("div");
      r.className = "vgBetMenu", r.setAttribute("role", "group"), r.setAttribute("aria-label", "Alege miza"), r.innerHTML = "<p>Alege miza</p><div>" + st.map(function(i) {
        return '<button type="button" data-vg-betv-n="' + i + '" aria-pressed="' + (i === a) + '"' + (n >= 0 && i > n && i !== a ? " disabled" : "") + ">" + ct(i) + "</button>";
      }).join("") + "</div>", e.closest(".vgBet").appendChild(r), e.setAttribute("aria-expanded", "true");
    }
  }
  function ct(e) {
    return String(e);
  }
  function ut(e) {
    var t = I();
    if (t) {
      for (var a = 0; a < 30; a++) {
        var n = de();
        if (!(n > 0) || n === e) break;
        var r = t.getElementById(n < e ? "bet-up" : "bet-down");
        if (!r || r.disabled || (r.click(), de() === n)) break;
      }
      $();
    }
  }
  function J() {
    var e = document.querySelector(".vgAutoMenu");
    e && e.remove();
  }
  function dt(e) {
    if (document.querySelector(".vgAutoMenu")) {
      J();
      return;
    }
    var t = document.createElement("div");
    t.className = "vgAutoMenu", t.setAttribute("role", "group"), t.setAttribute("aria-label", "Câte rotiri automate"), t.innerHTML = "<p>Rotiri automate</p><div>" + [10, 25, 50, 100].map(function(a) {
      return '<button type="button" data-vg-auto-n="' + a + '">' + a + "</button>";
    }).join("") + "</div>", e.parentNode.appendChild(t);
  }
  function z(e) {
    J(), !(!p.left && !p.timer) && (p.left = 0, clearInterval(p.timer), p.timer = 0, te(), e && S() && S().toast(e));
  }
  function vt(e) {
    J(), e > 0 && (p.left = e, p.phase = "idle", p.t = 0, clearInterval(p.timer), p.timer = setInterval(Be, 120), te(), Be());
  }
  function Be() {
    var e = document.getElementById("player");
    if (!e || !e.open) return z();
    var t = K();
    if (t) {
      var a = performance.now();
      if (t.blocked) return z("Rotirile automate s-au oprit.");
      if (t.dbl) {
        var n = t.dbl.querySelector('[data-choice="collect"]');
        n && !n.disabled && a - (p.c || 0) > 900 && (p.c = a, n.click()), p.phase = "idle", p.t = a;
        return;
      }
      if (p.phase === "wait") {
        if (t.busy) {
          p.phase = "spin";
          return;
        }
        return a - p.t > 3e3 ? z("Rotirile automate s-au oprit. Verifică soldul și miza.") : void 0;
      }
      if (p.phase === "spin") {
        t.busy || (p.phase = "idle", p.t = a, p.left <= 0 && !t.free && z());
        return;
      }
      if (!(t.busy || t.off || e.querySelector(".vgWin")) && !(a - p.t < 500)) {
        if (!t.free) {
          if (p.left <= 0) return z();
          p.left--;
        }
        p.phase = "wait", p.t = a, t.spin.click(), (p.left > 0 || t.free) && te();
      }
    }
  }
  var pt = "*{-webkit-tap-highlight-color:transparent!important}html,body{touch-action:manipulation!important}:focus:not(:focus-visible){outline:none!important}#hud-bar{background:none!important;border-color:transparent!important;box-shadow:none!important}#hud-bar>.meter,#hud-bar>.bet-stepper,#spin-btn,#spin,#bets{display:none!important}body #app #hud-bar{grid-template-rows:auto!important;min-height:0!important;padding:0!important}#hud-message:empty{display:none!important}#info-btn,#sound-btn{visibility:hidden!important;pointer-events:none!important}.cg-double[open]:not(.vgShow){visibility:hidden!important}.cg-double:not(.vgShow)::backdrop{background:transparent!important}.cg-double header{display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;gap:6px!important;text-align:center!important}.cg-double header>*{margin:0!important;max-width:100%}.cg-double header small{letter-spacing:.24em!important}.cg-double .round-step{white-space:nowrap!important;padding:4px 12px!important}.cg-double .status,.cg-double .balance,.cg-double .detail{color:#f3e9d2!important;opacity:1!important;text-shadow:none!important}.cg-double .detail{font-size:13px!important;line-height:1.4!important}#reels .cell{min-width:0!important}#app.fitted{justify-content:center!important}body>main:has(> #reels){min-height:100vh;min-height:100dvh;box-sizing:border-box;align-content:center}";
  function Te(e) {
    var t = e.defaultView, a = e.getElementById("app");
    if (!(!t || !a || !a.classList.contains("fitted"))) {
      var n = t.getComputedStyle(a), r = (parseFloat(n.paddingTop) || 0) + (parseFloat(n.paddingBottom) || 0) + 24, i = 0;
      [].forEach.call(a.children, function(u) {
        var g = t.getComputedStyle(u);
        g.display === "none" || g.position === "fixed" || g.position === "absolute" || (r += u.offsetHeight, i++);
      }), r += Math.max(0, i - 1) * (parseFloat(n.rowGap) || 0);
      var o = t.innerWidth, s = t.innerHeight, l = Math.min(o / 390, s / r);
      l > 0 && (a.style.setProperty("--fit-h", s / l + "px"), a.style.transform = "translate(" + (o - 390 * l) / 2 + "px, 0px) scale(" + l + ")");
    }
  }
  function ft(e) {
    var t;
    try {
      t = e.contentDocument;
    } catch {
      return;
    }
    if (!(!t || !t.head || t.getElementById("vgGameCss"))) {
      ot(e), t.addEventListener("dblclick", function(s) {
        s.preventDefault();
      }), t.addEventListener("pointerdown", function() {
        var s = K();
        s && s.busy && !s.dbl && (Y = true, ue());
      }, true);
      var a = t.createElement("style");
      a.id = "vgGameCss", a.textContent = pt, t.head.appendChild(a);
      var n = 0, r = function() {
        cancelAnimationFrame(n), n = requestAnimationFrame($);
      };
      new MutationObserver(r).observe(t.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["disabled", "data-stop", "hidden", "open"] }), t.defaultView.addEventListener("resize", r);
      var i = function() {
        setTimeout(function() {
          Te(t);
        }, 0);
      };
      t.defaultView.addEventListener("resize", i), t.defaultView.visualViewport && t.defaultView.visualViewport.addEventListener("resize", i);
      var o = t.getElementById("app");
      o && new MutationObserver(i).observe(o, { attributes: true, attributeFilter: ["class"] }), [0, 300, 1e3, 2500].forEach(function(s) {
        setTimeout(function() {
          Te(t);
        }, s);
      }), r();
    }
  }
  function gt(e) {
    var t = e.querySelector(".vgInfo");
    t && t.remove(), e.open || (z(), X(), _(), clearInterval(ee), ee = 0), e.open ? (e.classList.add("vgHead"), nt(e)) : e.classList.remove("vgHead"), we(e), W();
  }
  function mt(e) {
    e.addEventListener("load", function() {
      z(), ft(e);
      try {
        var t = e.contentWindow;
        if (!t || t.__vgHooked) return;
        t.__vgHooked = true;
        var a = t.fetch.bind(t);
        t.fetch = function(n, r) {
          var i = a(n, r);
          try {
            var o = String(n && n.url || n);
            /\/api\/game\/spin/.test(o) && i.then(function(s) {
              return s.clone().json();
            }).then(function(s) {
              if (!(!s || s.replayed || !(s.winCents > 0) || !s.costCents)) {
                var l = s.winCents / s.costCents;
                l >= 5 && setTimeout(function() {
                  _e(s.winCents / 100, l);
                }, [1900, 1100, 600][Z() - 1]);
              }
            }).catch(function() {
            });
          } catch {
          }
          return i;
        };
      } catch {
      }
    });
  }
  function Ae() {
    var e = document.getElementById("player"), t = document.getElementById("gameFrame");
    if (t && mt(t), !!e) {
      new MutationObserver(function() {
        gt(e);
      }).observe(e, { attributes: true, attributeFilter: ["open"] }), addEventListener("resize", function() {
        if (e.open) {
          var n = innerWidth >= 1200;
          n !== e.classList.contains("vgWide") && we(e);
        }
      });
      var a = document.getElementById("playerFav");
      a && new MutationObserver(le).observe(a, { attributes: true, attributeFilter: ["aria-pressed"] });
    }
  }
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", Ae) : Ae();
})();
