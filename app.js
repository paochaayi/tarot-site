/* 塔罗小馆 app.js：抽牌算法移植自 skill 的 scripts/draw.py + 页面交互 */
(function () {
  "use strict";

  /* ── 牌库（与 draw.py 一致）── */
  var MAJORS = ("愚者 魔术师 女祭司 女皇 皇帝 教皇 恋人 战车 力量 隐士 命运之轮 正义 " +
    "倒吊人 死神 节制 恶魔 高塔 星星 月亮 太阳 审判 世界").split(" ");
  var SUITS = { "权杖": "火", "圣杯": "水", "宝剑": "风", "星币": "土" };
  var RANKS = "一 二 三 四 五 六 七 八 九 十 侍从 骑士 皇后 国王".split(" ");
  var MINORS = [];
  Object.keys(SUITS).forEach(function (s) { RANKS.forEach(function (r) { MINORS.push(s + r); }); });
  var ELEMENTS = { 愚者: "风", 魔术师: "风", 女祭司: "水", 女皇: "土", 皇帝: "火", 教皇: "土", 恋人: "风", 战车: "水", 力量: "火", 隐士: "土", 命运之轮: "火", 正义: "风", 倒吊人: "水", 死神: "水", 节制: "火", 恶魔: "土", 高塔: "火", 星星: "风", 月亮: "水", 太阳: "火", 审判: "火", 世界: "土" };
  MINORS.forEach(function (c) { ELEMENTS[c] = SUITS[c.slice(0, 2)]; });
  var CARDS = MAJORS.concat(MINORS);

  /* ── 牌阵（与 draw.py 一致：位置, 是否关键位, 是否正位加权）── */
  var SPREADS = {
    single: { name: "单张牌", pos: [["当前指引", 1, 0]] },
    three: { name: "三牌阵", pos: [["过去", 0, 0], ["现在", 1, 0], ["未来", 0, 1]] },
    diamond: { name: "五牌阵", pos: [["核心", 1, 0], ["根源", 0, 0], ["阻力", 0, 0], ["潜力", 0, 0], ["建议", 1, 1]] },
    moon: { name: "月亮牌阵", pos: [["新月意图", 1, 0], ["上弦行动", 0, 0], ["满月觉察", 1, 0], ["下弦释放", 0, 0]] },
    horseshoe: { name: "马蹄形", pos: [["远期过去", 0, 0], ["近期过去", 0, 0], ["当前", 1, 0], ["近期未来", 0, 0], ["外部影响", 1, 0], ["建议", 0, 1], ["结果", 1, 1]] },
    celtic: { name: "凯尔特十字", pos: [["核心", 1, 0], ["交叉", 0, 0], ["意识目标", 0, 0], ["根基过去", 0, 0], ["近期过去", 1, 0], ["近期未来", 0, 0], ["自我", 0, 0], ["环境", 0, 0], ["希望与恐惧", 0, 0], ["结果", 1, 1]] },
  };

  /* 位置参考解读提示 */
  var POS_HINT = {
    "当前指引": "此刻最值得你看见的讯息。",
    "过去": "已经发生的影响，正在塑造此刻的你。",
    "现在": "你当下的真实状态。",
    "未来": "能量趋势，不是定论——你的选择会改变它。",
    "核心": "整件事的核心所在。",
    "根源": "表面之下的深层根源。",
    "阻力": "挡住你的力量。",
    "潜力": "还没被你用起来的资源。",
    "建议": "牌给出的、本周可执行的下一步。",
    "新月意图": "值得种下的意图种子。",
    "上弦行动": "需要你采取行动的地方。",
    "满月觉察": "需要你如实看见的真相。",
    "下弦释放": "需要放下与释放的部分。",
    "远期过去": "较远的过去埋下的伏笔。",
    "近期过去": "最近刚发生的来路。",
    "当前": "此刻的能量状态。",
    "近期未来": "接下来短期的走向。",
    "外部影响": "环境与他人带来的影响。",
    "结果": "若维持现状，能量将流向的方向。",
    "交叉": "横在核心之上、助推或阻碍的力量。",
    "意识目标": "你头脑里认定的目标。",
    "根基过去": "地基与过去的沉淀。",
    "自我": "你如何看待自己、如何呈现自己。",
    "环境": "你身处的环境氛围。",
    "希望与恐惧": "内心深处的期待与担忧。",
  };

  var TIME = { morning: ["火", "风"], afternoon: ["水", "土"], night: ["major"] };
  var TIME_NAME = { morning: "morning · 晨", afternoon: "afternoon · 昼", night: "night · 夜" };

  /* 指示物：三堆牌，各自守护 */
  var SIG_TYPES = {
    数字: { pile: 1, ph: "写下你想到的数字（如 7）" },
    物品: { pile: 2, ph: "写下你身边的物品（如钥匙、戒指）" },
    食物: { pile: 3, ph: "写下你喜欢的食物（如苹果）" },
  };

  /* ── 随机与种子（Web 版：crypto 随机源 + 哈希种子，可复现）── */
  function cyrb128(str) {
    var h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
    for (var i = 0, k; i < str.length; i++) {
      k = str.charCodeAt(i);
      h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
      h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
      h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
      h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
    }
    h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
    h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
    h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
    h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
    h1 ^= h2 ^ h3 ^ h4; h2 ^= h1; h3 ^= h1; h4 ^= h1;
    return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function makeSeed(question, salt) {
    var randBytes = "";
    if (window.crypto && crypto.getRandomValues) {
      var buf = new Uint8Array(32); crypto.getRandomValues(buf);
      randBytes = Array.prototype.join.call(buf, ",");
    }
    var s = cyrb128(randBytes + Date.now().toString() + question + "||" + salt);
    return (s[0] * 4294967296 + s[1]) >>> 0;
  }
  function getTimeFactor() {
    var h = new Date().getHours();
    return h >= 6 && h < 12 ? "morning" : h < 18 ? "afternoon" : "night";
  }
  function weight(card, key, boosted) {
    var major = MAJORS.indexOf(card) !== -1;
    var base = (parseInt(key, 10) && major) ? 60 / 28 : 1.0;
    var hit = (boosted.indexOf("major") !== -1 && major) || (boosted.indexOf(ELEMENTS[card]) !== -1);
    return base * (hit ? 1.08 : 1.0);
  }
  function drawCards(spreadKey, question, seed, timeFactor, salt) {
    var cfg = SPREADS[spreadKey];
    var finalSeed = seed == null ? makeSeed(question, salt || "") : seed;
    var finalFactor = timeFactor || getTimeFactor();
    var rng = mulberry32(finalSeed);
    var pool = CARDS.slice();
    var boosted = TIME[finalFactor];
    var cards = [];
    cfg.pos.forEach(function (item) {
      var name = item[0], key = item[1], upright = item[2];
      var total = 0, w = [];
      pool.forEach(function (c) { var x = weight(c, key, boosted); w.push(x); total += x; });
      var r = rng() * total, picked = null, acc = 0;
      for (var i = 0; i < pool.length; i++) { acc += w[i]; if (r < acc) { picked = pool[i]; break; } }
      pool.splice(pool.indexOf(picked), 1);
      cards.push({
        position: name,
        card: picked,
        orientation: rng() < (upright ? 0.7 : 0.6) ? "正位" : "逆位",
        is_major: MAJORS.indexOf(picked) !== -1,
      });
    });
    return { seed: finalSeed, spread: spreadKey, spread_name: cfg.name, question: question, time_factor: finalFactor, cards: cards };
  }

  /* ── 牌义查找 ── */
  var DATA = window.CARDS_DATA || [];
  function cardInfo(name) {
    for (var i = 0; i < DATA.length; i++) if (DATA[i].n === name) return DATA[i];
    return null;
  }
  var ELEM_NAME = { 火: "火 · 行动/创造", 水: "水 · 情感/关系", 风: "风 · 思维/冲突", 土: "土 · 身体/金钱/技能" };
  var ELEM_COLOR = { 火: "#f59f00", 水: "#3bc9db", 风: "#9775fa", 土: "#69db7c" };

  /* ── 状态 ── */
  var state = { spread: "single", question: "", sig: { type: null, value: "" }, draw: null, flipped: 0, total: 0 };

  /* ── DOM ── */
  function $(id) { return document.getElementById(id); }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function renderSpreadChips() {
    var box = $("spread-chips");
    box.innerHTML = "";
    Object.keys(SPREADS).forEach(function (k) {
      var btn = el("button", "chip" + (state.spread === k ? " active" : ""), SPREADS[k].name);
      btn.onclick = function () {
        state.spread = k;
        renderSpreadChips();
      };
      box.appendChild(btn);
    });
  }

  function renderSigChips() {
    var box = $("sig-chips");
    box.innerHTML = "";
    Object.keys(SIG_TYPES).forEach(function (k) {
      var btn = el("button", "chip" + (state.sig.type === k ? " active" : ""), k);
      btn.onclick = function () {
        if (state.sig.type === k) {
          state.sig.type = null;
          state.sig.value = "";
        } else {
          state.sig.type = k;
          state.sig.value = "";
        }
        renderSigChips();
      };
      box.appendChild(btn);
    });
    var input = $("sig-value");
    if (state.sig.type) {
      input.hidden = false;
      input.placeholder = SIG_TYPES[state.sig.type].ph;
    } else {
      input.hidden = true;
      input.value = "";
    }
  }

  function renderCards() {
    var d = state.draw, area = $("result-area"), grid = $("cards-grid"), meta = $("draw-meta");
    grid.innerHTML = "";
    state.flipped = 0; state.total = d.cards.length;
    meta.innerHTML = "";
    meta.appendChild(el("span", "meta-chip", "牌阵：" + d.spread_name));
    meta.appendChild(el("span", "meta-chip", "时段：" + TIME_NAME[d.time_factor]));
    if (state.sig.type) {
      meta.appendChild(el("span", "meta-chip", "指示物：" + state.sig.type + (state.sig.value ? " · " + state.sig.value : "") + "（第 " + SIG_TYPES[state.sig.type].pile + " 堆）"));
    } else {
      meta.appendChild(el("span", "meta-chip", "指示物：未选"));
    }
    meta.appendChild(el("span", "meta-chip", "seed：" + d.seed));
    if (d.question) meta.appendChild(el("span", "meta-chip", "问题：" + d.question));

    d.cards.forEach(function (c, i) {
      var info = cardInfo(c.card);
      var cardEl = el("div", "card");
      cardEl.style.setProperty("--i", i);
      cardEl.innerHTML =
        '<div class="card-inner">' +
        '<div class="card-face card-back"><span class="back-star">✦</span></div>' +
        '<div class="card-face card-front" style="--ec:' + ELEM_COLOR[info.el] + '">' +
        '<span class="front-el">' + info.el + '</span>' +
        '<span class="front-name">' + c.card + '</span>' +
        '<span class="front-ori ' + (c.orientation === "逆位" ? "rev" : "") + '">' + c.orientation + '</span>' +
        '</div></div>';
      cardEl.onclick = function () {
        if (!cardEl.classList.contains("flipped")) {
          cardEl.classList.add("flipped");
          state.flipped++;
          updateHint();
        } else {
          scrollToInterp(i);
        }
      };
      grid.appendChild(cardEl);
    });
    area.hidden = false;
    area.scrollIntoView({ behavior: "smooth", block: "start" });
    updateHint();
    renderSummary();
    renderInterps();
    renderConclusion();
  }

  function updateHint() {
    var h = $("flip-hint");
    if (state.flipped < state.total) {
      h.textContent = "轻触牌面翻开（" + state.flipped + "/" + state.total + "），点已翻开的牌可跳转到对应解读";
    } else {
      h.textContent = "已全部翻开 ✦ 牌意与参考解读见下方，结论在最后";
    }
  }

  function scrollToInterp(i) {
    var item = document.getElementById("interp-" + i);
    if (!item) return;
    item.scrollIntoView({ behavior: "smooth", block: "center" });
    item.classList.remove("flash");
    void item.offsetWidth;
    item.classList.add("flash");
  }

  function renderSummary() {
    var list = $("summary-list");
    list.innerHTML = "";
    state.draw.cards.forEach(function (c, i) {
      var li = el("li", "summary-item");
      var posSpan = el("span", "sum-pos", c.position);
      var nameSpan = el("span", "sum-name", c.card + " · " + c.orientation);
      li.appendChild(posSpan); li.appendChild(nameSpan);
      li.onclick = function () { scrollToInterp(i); };
      list.appendChild(li);
    });
  }

  function renderInterps() {
    var box = $("interp-list");
    box.innerHTML = "";
    state.draw.cards.forEach(function (c, i) {
      var info = cardInfo(c.card);
      var isUp = c.orientation === "正位";
      var item = el("div", "interp-item");
      item.id = "interp-" + i;

      var head = el("div", "interp-head");
      head.appendChild(el("span", "interp-pos", c.position));
      head.appendChild(el("span", "interp-name", c.card + " · " + c.orientation));
      item.appendChild(head);

      var arc = info.arc === "major" ? "大阿卡纳 · " + info.stage : info.suit + " · " + info.num;
      item.appendChild(el("p", "interp-meta", arc + " ｜ " + ELEM_NAME[info.el]));

      var meaning = el("p", "interp-meaning");
      var ml = el("span", "interp-label" + (isUp ? "" : " rev"), "牌意 · " + c.orientation);
      meaning.appendChild(ml);
      meaning.appendChild(document.createTextNode(isUp ? info.up : info.down));
      item.appendChild(meaning);

      var ref = el("p", "interp-ref");
      var rl = el("span", "interp-label", "参考解读");
      ref.appendChild(rl);
      ref.appendChild(document.createTextNode((POS_HINT[c.position] || "该位置的讯息。") + info.interp));
      item.appendChild(ref);

      box.appendChild(item);
    });
  }

  var EL_SUIT = { 火: "权杖·行动", 水: "圣杯·情感", 风: "宝剑·思维", 土: "星币·现实" };
  var EL_HINT = { 火: "行动与热情", 水: "情感与表达", 风: "思考与沟通", 土: "现实与根基" };

  function renderConclusion() {
    var d = state.draw, cards = d.cards, box = $("conclusion-body");
    box.innerHTML = "";
    var elCount = { 火: 0, 水: 0, 风: 0, 土: 0 };
    var majors = 0;
    cards.forEach(function (c) {
      if (c.is_major) majors++;
      elCount[cardInfo(c.card).el]++;
    });
    var total = cards.length;
    var parts = [];

    if (total >= 3) {
      var dominant = Object.keys(elCount).filter(function (e) { return elCount[e] >= 3; });
      if (dominant.length) {
        parts.push("本阵以「" + dominant.map(function (e) { return EL_SUIT[e] + "（" + elCount[e] + " 张）"; }).join("、") + "」为主导，这段时间的主旋律是" + dominant.map(function (e) { return EL_SUIT[e]; }).join("与") + "。");
      } else {
        parts.push("四元素分布较均衡，局面由多种能量共同推动，宜多线观照。");
      }
      var absent = Object.keys(elCount).filter(function (e) { return elCount[e] === 0; });
      if (absent.length) {
        parts.push("「" + absent.map(function (e) { return EL_SUIT[e]; }).join("」「") + "」能量缺席，是被忽视的部分：记得补上" + absent.map(function (e) { return EL_HINT[e]; }).join("与") + "。");
      }
    } else {
      parts.push("小牌阵以抽中的牌为镜，聚焦当下这一件事即可，不必展开全局。");
    }

    var ratio = majors / total;
    if (ratio > 0.5) parts.push("大阿卡纳过半（" + majors + "/" + total + "），这局带重大转折的气息，重要的议题正在展开，值得认真对待。");
    else if (ratio >= 0.3) parts.push("大阿卡纳占比 " + Math.round(ratio * 100) + "%，命运与选择并存——既有趋势，也有你可把握的主动。");
    else parts.push("大阿卡纳较少（" + majors + "/" + total + "），这局主要由日常选择主导，主动权在你手里。");

    var advice = null, result = null;
    cards.forEach(function (c) {
      if (!advice && (c.position === "建议" || c.position === "上弦行动" || c.position === "当前指引")) advice = c;
      if (!result && c.position === "结果") result = c;
    });
    if (advice) {
      parts.push("行动出口（" + advice.position + "位 · " + advice.card + " " + advice.orientation + "）：" + cardInfo(advice.card).interp);
    }
    if (result) {
      var ri = cardInfo(result.card);
      parts.push("趋势（若维持现状 · 结果位 · " + result.card + " " + result.orientation + "）：" + (result.orientation === "正位" ? ri.up : ri.down) + " 这不是定论——你的选择会改变流向。");
    }
    parts.push("牌面反映的是当下能量，不是既定的命运。主权在你：从最小的一步开始，走向就会不同。");

    parts.forEach(function (t) { box.appendChild(el("p", "conclusion-p", t)); });
  }

  /* ── 事件 ── */
  function onDraw() {
    var q = $("question").value.trim();
    state.question = q;
    var salt = "";
    if (state.sig.type) {
      var st = SIG_TYPES[state.sig.type];
      salt = "sig:" + state.sig.type + ":" + state.sig.value.trim() + ":pile" + st.pile;
    }
    state.draw = drawCards(state.spread, q, null, null, salt);
    renderCards();
  }

  function init() {
    renderSpreadChips();
    renderSigChips();
    $("draw-btn").onclick = onDraw;
    $("question").addEventListener("keydown", function (e) {
      if (e.key === "Enter") onDraw();
    });
    $("sig-value").addEventListener("input", function () {
      state.sig.value = $("sig-value").value.trim();
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
