/* 阿瓦隆動畫。只負責「演出」，不碰遊戲資料；拿掉這個檔案遊戲仍可正常玩。 */
window.FX = (() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');          // 手機開了「減少動態效果」
  const on = () => !calm.matches && !document.hidden && !!Element.prototype.animate;
  const layer = () => document.getElementById('fx');
  const running = new Set(), timers = new Set();
  const INK = 'cubic-bezier(.25,.6,.3,1)', DROP = 'cubic-bezier(.7,0,.9,.5)', SETTLE = 'cubic-bezier(.22,.7,.25,1)', GLIDE = 'cubic-bezier(.45,.05,.35,1)';

  function play(el, frames, opt){
    const a = el.animate(frames, {fill:'backwards', ...opt});
    running.add(a); a.finished.catch(() => {}).then(() => running.delete(a));
    return a;
  }
  /* must：跳過時也要執行（用來放行流程），其餘直接取消 */
  function later(ms, fn, must){ const t = [setTimeout(() => { timers.delete(t); fn() }, ms), fn, must]; timers.add(t) }
  function add(cls, x, y, w, h = w){
    const e = document.createElement('div'); e.className = cls;
    e.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`; layer().append(e); return e;
  }
  const buzz = ms => { try { navigator.vibrate?.(ms) } catch {} };      // iPhone 不支援，會自動略過
  /* 全部直接跳到結尾 */
  function skip(){ const due = [...timers]; timers.clear(); due.forEach(([id, fn, must]) => { clearTimeout(id); if (must) fn() }); [...running].forEach(a => a.effect.getComputedTiming().endTime === Infinity ? a.cancel() : a.finish()); layer().replaceChildren() }

  /* 階段卷軸：由中間往兩側展開，字像墨水滲進紙裡 */
  function banner(el){
    const paper = el.querySelector('.paper'), text = [...paper.children];
    if (!on()) return void paper.animate([{opacity:0}, {opacity:1}], 150);
    const half = el.offsetWidth / 2, t = {duration:400, easing:SETTLE};
    play(paper, [{clipPath:'inset(0 50%)'}, {clipPath:'inset(0 0)'}], t);
    play(el.querySelector('.l'), [{transform:`translateX(${half}px)`}, {transform:'none'}], t);
    play(el.querySelector('.r'), [{transform:`translateX(${-half}px)`}, {transform:'none'}], t);
    text.forEach((e, i) => play(e, [{opacity:0, filter:'blur(4px)'}, {opacity:.55, filter:'blur(1.5px)', offset:.45}, {opacity:1, filter:'blur(0)'}], {duration:300, delay:90 + i * 50, easing:INK}));
  }

  /* 準備完成：卡片縮小飛進底部卡槽 */
  function stow(from, slot){
    if (!on()) return;
    const to = slot.getBoundingClientRect(), box = slot.closest('section'), k = 54 / from.width;
    const cx = to.x + to.width / 2 - from.x - from.width / 2, cy = to.y + to.height / 2 - from.y - from.height / 2;
    const card = add('flying', from.x, from.y, from.width, from.height); box.classList.add('stowing');
    play(card, [
      {transform:'none', easing:'ease-out'},
      {transform:'translateY(-10px) scale(1.02)', offset:.16, easing:GLIDE},
      {transform:`translate(${cx * .55}px,${cy * .45}px) rotate(-9deg) scale(${(1 + k) / 2.3})`, offset:.6, easing:GLIDE},
      {transform:`translate(${cx}px,${cy}px) rotate(-5deg) scale(${k})`}
    ], {duration:640}).finished.finally(() => { card.remove(); box.classList.remove('stowing') });
  }

  /* 蓋火漆：印章壓下、輕震、提起後留下蠟封。顏色與選擇無關 */
  function stamp(el){
    if (!on()) return void el.animate([{opacity:0}, {opacity:1}], 150);
    const b = el.getBoundingClientRect(), d = b.width * .92, x = b.x + (b.width - d) / 2, y = b.y + (b.height - d) / 2, hit = 190;
    const shade = add('press-shadow', x - 6, y - 2, d + 12), tool = add('press', x, y, d);
    play(shade, [{transform:'translate(16px,34px) scale(1.5)', opacity:0, easing:DROP}, {transform:'none', opacity:.9, offset:.36, easing:'linear'}, {transform:'none', opacity:.9, offset:.54, easing:'ease-out'}, {transform:'translate(12px,26px) scale(1.4)', opacity:0}], {duration:530, fill:'both'});
    play(tool, [{transform:'translateY(-46px) scale(1.7)', opacity:0, easing:DROP}, {transform:'translateY(-40px) scale(1.6)', opacity:1, offset:.14, easing:DROP}, {transform:'scale(1)', opacity:1, offset:.36, easing:'linear'}, {transform:'scale(.97)', opacity:1, offset:.54, easing:'ease-out'}, {transform:'translateY(-30px) scale(1.45)', opacity:0}], {duration:530, fill:'both'}).finished.finally(() => { tool.remove(); shade.remove() });
    play(el, [{transform:'scale(.55)', opacity:0}, {transform:'scale(1.1,1.06)', opacity:1, offset:.35}, {transform:'none', opacity:1}], {duration:300, delay:hit - 20, easing:SETTLE});
    play(document.getElementById('app'), [{transform:'none'}, {transform:'translate(0,3px)'}, {transform:'translate(-1.5px,-1px)'}, {transform:'translate(1px,1px)'}, {transform:'none'}], {duration:170, delay:hit});
    later(hit, () => buzz(22));
  }

  /* 任務翻牌：飛到中央、洗牌、排開、逐張翻。失敗牌排在最後 */
  async function reveal(box){
    const cards = [...box.querySelectorAll('.qcard')], n = cards.length; if (!on() || !n) return;
    const area = box.getBoundingClientRect(), mid = area.x + area.width / 2;
    const FLY = 360, SHUF = 270, ROUNDS = 3, SPREAD = 340, FLIP = 400, GAP = 470;
    const big = Math.min(1.4, 88 / cards[0].offsetWidth);                  // 洗牌時靠近一點，排開後回到原大小
    const spread = FLY + SHUF * ROUNDS, first = spread + SPREAD + 120;
    const starts = cards.map((c, i) => first + i * GAP + (i === n - 1 ? 330 : 0)), total = starts[n - 1] + FLIP + 260;
    const mixes = Array.from({length:ROUNDS + 1}, () => cards.map((_, i) => i).sort(() => Math.random() - .5));
    const all = [];
    cards.forEach((c, i) => {
      const r = c.getBoundingClientRect(), home = mid - r.x - r.width / 2, a = 2 * Math.PI * i / n + .6;
      const at = k => home + (mixes[k][i] - (n - 1) / 2) * 7, turn = k => (mixes[k][i] - (n - 1) / 2) * 2.5;
      const f = [{offset:0, transform:`translate(${home + Math.sin(a) * 190}px,${Math.cos(a) * 170}px) rotate(${Math.sin(a) * 28}deg) scale(${big})`, opacity:0, zIndex:i, easing:SETTLE},
        {offset:FLY / total, transform:`translate(${at(0)}px,0) rotate(${turn(0)}deg) scale(${big})`, opacity:1, zIndex:mixes[0][i], easing:GLIDE}];
      for (let k = 1; k <= ROUNDS; k++){
        const side = mixes[k][i] % 2 ? 1 : -1, t = FLY + SHUF * (k - 1);
        f.push({offset:(t + SHUF * .5) / total, transform:`translate(${home + side * (30 * big + mixes[k][i] * 5)}px,${side * 4}px) rotate(${side * 7}deg) scale(${big})`, opacity:1, zIndex:mixes[k][i], easing:GLIDE},
          {offset:(t + SHUF) / total, transform:`translate(${at(k)}px,0) rotate(${turn(k)}deg) scale(${big})`, opacity:1, zIndex:mixes[k][i], easing:GLIDE});
      }
      f.push({offset:(spread + SPREAD) / total, transform:'none', opacity:1, zIndex:i}, {offset:1, transform:'none', opacity:1, zIndex:i});
      all.push(play(c, f, {duration:total}));
      const s = starts[i] / total, e = (starts[i] + FLIP) / total, back = 'rotateY(180deg)';
      all.push(play(c.querySelector('.flip'), [{offset:0, transform:back}, {offset:s, transform:back, easing:GLIDE},
        {offset:(s + e) / 2, transform:'translateY(-9px) rotateY(90deg) scale(1.07)', easing:SETTLE}, {offset:e, transform:'rotateY(0deg)'}, {offset:1, transform:'rotateY(0deg)'}], {duration:total}));
      const bad = c.classList.contains('bad'), rest = getComputedStyle(c.querySelector('.aura')).opacity;
      all.push(play(c.querySelector('.aura'), [{offset:0, opacity:0}, {offset:(s + e) / 2, opacity:0, easing:'ease-out'}, {offset:e, opacity:1, easing:'ease-in-out'}, {offset:1, opacity:rest}], {duration:total}));
      if (bad) later(starts[i] + FLIP * .6, () => { buzz(30); embers(c) });
    });
    await Promise.allSettled(all.map(a => a.finished));
  }
  /* 開票：依座位順序，一個個蓋上深藍或暗紅火漆 */
  async function tally(marks){
    if (!on() || !marks.length) return;
    const gap = Math.min(90, 640 / marks.length), all = [...marks].map((m, i) => play(m, [
      {transform:'translateY(-14px) scale(2)', opacity:0, easing:DROP}, {transform:'scale(.92)', opacity:1, offset:.6, easing:SETTLE}, {transform:'none', opacity:1}], {duration:260, delay:120 + i * gap}));
    later(120 + (marks.length - 1) * gap + 156, () => buzz(18));
    await Promise.allSettled(all.map(a => a.finished));
    await new Promise(r => later(140, r, true));
  }
  /* 失敗牌邊緣的幾點餘燼 */
  function embers(card){
    const r = card.getBoundingClientRect();
    for (let i = 0; i < 7; i++){
      const e = add('ember', r.x + r.width * (i / 6), r.y + r.height * (.25 + Math.random() * .7), 3 + Math.random() * 2);
      play(e, [{transform:'none', opacity:0}, {transform:`translate(${(Math.random() - .5) * 14}px,-14px)`, opacity:.9, offset:.25}, {transform:`translate(${(Math.random() - .5) * 26}px,${-34 - Math.random() * 22}px) scale(.4)`, opacity:0}],
        {duration:620 + Math.random() * 260, delay:i * 25, easing:'ease-out', fill:'both'}).finished.finally(() => e.remove());
    }
  }

  /* 水面漣漪：在水鏡裡一圈圈往外擴 */
  function ripple(el, n = 3, ms = 1200){
    if (!on() || !el) return;
    const water = el.querySelector('.water');
    for (let i = 0; i < n; i++){
      const w = document.createElement('i'); w.className = 'wave'; water.append(w);
      play(w, [{transform:'scale(.06)', opacity:0}, {transform:'scale(.35)', opacity:.75, offset:.22}, {transform:'scale(1.12)', opacity:0}], {duration:ms, delay:i * 190, easing:'cubic-bezier(.2,.6,.4,1)', fill:'both'}).finished.finally(() => w.remove());
    }
  }
  /* 水鏡從中央展開 */
  function mirror(el){
    if (!on()) return void el.animate([{opacity:0}, {opacity:1}], 150);
    play(el, [{clipPath:'circle(0% at 50% 50%)', transform:'scale(.72)', opacity:.4}, {clipPath:'circle(52% at 50% 50%)', transform:'none', opacity:1}], {duration:720, easing:SETTLE});
    play(el.nextElementSibling, [{opacity:0}, {opacity:1}], {duration:400, delay:620});
    ripple(el, 4);
  }
  /* 關閉後化為水波消散 */
  function dissolve(b){
    if (!on()) return;
    const g = add('mirror', b.x, b.y, b.width); g.innerHTML = '<span class="water"></span>';
    ripple(g, 2, 560);
    play(g, [{transform:'none', opacity:1}, {transform:'scale(1.14)', opacity:0}], {duration:600, easing:'ease-out', fill:'both'}).finished.finally(() => g.remove());
  }

  /* 刺殺蓄力：古銅刻度環邊轉滿邊收緊。回傳的函式在放開時呼叫 */
  function charge(face, ms){
    if (!Element.prototype.animate) return;
    const b = face.getBoundingClientRect(), d = b.width + 34, still = calm.matches;
    const g = add('gauge', b.x + b.width / 2 - d / 2, b.y + b.height / 2 - d / 2, d);
    g.innerHTML = '<svg viewBox="0 0 100 100" style="width:100%;height:100%;transform:rotate(-90deg)"><circle class="rail" cx="50" cy="50" r="44" pathLength="100"/><circle class="fill" cx="50" cy="50" r="44" pathLength="100" stroke-dasharray="100 100"/><circle class="cut" cx="50" cy="50" r="44" pathLength="108" stroke-dasharray=".9 2.1"/></svg>';
    play(g.querySelector('.fill'), [{strokeDashoffset:100}, {strokeDashoffset:0}], {duration:ms, easing:'linear', fill:'both'});
    if (!still) play(g, [{transform:'scale(1.42) rotate(-24deg)', opacity:0}, {transform:'scale(1.3) rotate(-16deg)', opacity:1, offset:.16}, {transform:'none', opacity:1}], {duration:ms, easing:'cubic-bezier(.4,0,.7,1)', fill:'both'});
    let full = false; const t = setTimeout(() => { full = true; buzz(24); if (!still && g.isConnected) play(g, [{transform:'none'}, {transform:'scale(.95)'}, {transform:'none'}], {duration:620, iterations:Infinity, easing:'ease-in-out'}) }, ms);
    return go => { clearTimeout(t); g.getAnimations().forEach(a => a.pause()); const a = g.animate(go ? [{opacity:1, transform:'none'}, {opacity:0, transform:'scale(.7)'}] : [{opacity:1}, {opacity:0}], {duration:go ? 160 : 220, fill:'forwards'}); a.finished.finally(() => { g.getAnimations().forEach(x => x.cancel()); g.remove() }) };
  }

  /* 斬落：畫面一暗、刀光劃過，再翻開目標的角色牌 */
  async function fate(card){
    if (!on()) return;
    const total = 2500, r = card.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2, L = Math.hypot(innerWidth, innerHeight) * 1.1;
    const dusk = add('dusk', 0, 0, innerWidth, innerHeight), blades = [['blade trail', 12, 60], ['blade', 3, 0]].map(([c, h, wait]) => [add(c, cx - L / 2, cy - h / 2, L, h), wait]);
    const gone = [play(dusk, [{opacity:0}, {opacity:.86, offset:.22}, {opacity:.7, offset:.45}, {opacity:0}], {duration:560, fill:'both', easing:'ease-out'}).finished.finally(() => dusk.remove())];
    blades.forEach(([e, wait]) => gone.push(play(e, [{transform:'rotate(-32deg) translateX(-55%) scaleX(.15)', opacity:0}, {transform:'rotate(-32deg) scaleX(1)', opacity:1, offset:.42}, {transform:'rotate(-32deg) translateX(8%) scaleX(1)', opacity:0}], {duration:360, delay:110 + wait, fill:'both', easing:'cubic-bezier(.2,.8,.3,1)'}).finished.finally(() => e.remove())));
    later(200, () => buzz([28, 40, 55]));
    play(document.getElementById('app'), [{transform:'none'}, {transform:'translate(4px,-3px)'}, {transform:'translate(-3px,2px)'}, {transform:'none'}], {duration:190, delay:210});
    const back = 'rotateY(180deg)', all = [
      play(card, [{transform:'none'}, {transform:'translate(5px,3px) rotate(2.4deg)', offset:.4}, {transform:'none'}], {duration:420, delay:220, easing:'ease-out'}),
      play(card.querySelector('.flip'), [{offset:0, transform:back}, {offset:.31, transform:back, easing:GLIDE}, {offset:.44, transform:'translateY(-14px) rotateY(90deg) scale(1.06)', easing:SETTLE}, {offset:.58, transform:'rotateY(0deg)'}, {offset:1, transform:'rotateY(0deg)'}], {duration:total}),
      play(card.querySelector('.aura'), [{opacity:0}, {opacity:0, offset:.4}, {opacity:.9, offset:.6}, {opacity:.5}], {duration:total})];
    await Promise.allSettled(all.map(a => a.finished));
  }
  /* 勝利橫幅緩緩展開 */
  function hero(el){
    if (!on()) return void el.animate([{opacity:0}, {opacity:1}], 150);
    play(el, [{clipPath:'inset(0 48%)', opacity:.3}, {clipPath:'inset(0 0)', opacity:1}], {duration:820, easing:SETTLE});
    [...el.children].forEach((e, i) => play(e, [{opacity:0, filter:'blur(5px)'}, {opacity:1, filter:'blur(0)'}], {duration:620, delay:420 + i * 160, easing:INK}));
  }

  /* 玩法說明：古卷由中間往上下展開；內容捲到眼前時才各自登場 */
  let watch = null;
  const ink = (e, delay = 0) => play(e, [{opacity:0, filter:'blur(5px)'}, {opacity:.55, filter:'blur(1.5px)', offset:.45}, {opacity:1, filter:'blur(0)'}], {duration:460, delay, easing:INK});
  const press = (e, delay = 0) => play(e, [{transform:'translateY(-14px) scale(2)', opacity:0, easing:DROP}, {transform:'scale(.92)', opacity:1, offset:.6, easing:SETTLE}, {transform:'none', opacity:1}], {duration:280, delay});
  const ENTER = {
    ink, stamp:press, mirror:e => { play(e, [{clipPath:'circle(0% at 50% 50%)'}, {clipPath:'circle(60% at 50% 50%)'}], {duration:720, easing:SETTLE}); ripple(e, 4) },
    flip(e, delay){ play(e.querySelector('.flip'), [{transform:'rotateY(180deg)', easing:GLIDE}, {transform:'translateY(-8px) rotateY(90deg) scale(1.05)', offset:.5, easing:SETTLE}, {transform:'rotateY(0deg)'}], {duration:620, delay:delay + 160}) },
    saga(e){ play(e, [{clipPath:'inset(0 49%)'}, {clipPath:'inset(0 0)'}], {duration:760, easing:SETTLE}); play(e.querySelector('.view'), [{transform:'scale(1.16)'}, {transform:'none'}], {duration:1500, easing:'ease-out'}); ink(e.querySelector('.say'), 380); e.querySelectorAll('.wax').forEach((w, i) => press(w, 720 + i * 150)) },
    flow(e){                                                          // 墨線一段段畫下去，徽章跟著蓋上
      let t = 80; e.querySelectorAll('[data-pop],[data-way],text.s').forEach(g => {
        if (g.matches('[data-pop]')){ g.style.transformBox = 'fill-box'; g.style.transformOrigin = 'center'; play(g, [{transform:'scale(1.3)', opacity:0}, {transform:'scale(.97)', opacity:1, offset:.65}, {transform:'none', opacity:1}], {duration:300, delay:t, easing:SETTLE}); t += 130 }
        else if (g.matches('[data-way]')){ play(g.firstElementChild, [{strokeDasharray:'1 1', strokeDashoffset:1}, {strokeDasharray:'1 1', strokeDashoffset:0}], {duration:190, delay:t, easing:'linear'}); play(g.lastElementChild, [{opacity:0}, {opacity:1}], {duration:80, delay:t + 170}); t += 110 }
        else play(g, [{opacity:0}, {opacity:1}], {duration:240, delay:t}) });
    }
  };
  function guide(tome){
    watch?.disconnect(); if (!on()) return void tome.animate([{opacity:0}, {opacity:1}], 150);
    const half = tome.offsetHeight / 2 - 12, t = {duration:720, easing:SETTLE};
    play(tome.querySelector('.sheet'), [{clipPath:'inset(50% 0)'}, {clipPath:'inset(0 0)'}], t);
    play(tome.querySelector('.a'), [{transform:`translateY(${half}px)`}, {transform:'none'}], t); play(tome.querySelector('.b'), [{transform:`translateY(${-half}px)`}, {transform:'none'}], t);
    tome.querySelectorAll('.toc span').forEach((e, i) => play(e, [{clipPath:'polygon(0 0,100% 0,100% 0,50% 0,0 0)'}, {clipPath:'polygon(0 0,100% 0,100% 100%,50% 78%,0 100%)'}], {duration:300, delay:480 + i * 55, easing:SETTLE}));
    const items = tome.querySelectorAll('[data-in]'); items.forEach(e => e.style.opacity = 0);   // 只在動畫可用時才先藏起來
    watch = new IntersectionObserver(l => { let k = 0; l.forEach(({isIntersecting, target:e}) => { if (!isIntersecting) return; watch.unobserve(e); e.style.opacity = ''; if (on()) ENTER[e.dataset.in](e, k++ * 110) }) }, {root:tome.querySelector('.pages'), rootMargin:'0px 200px -8% 0px'});
    later(360, () => tome.isConnected && items.forEach(e => watch.observe(e)), true);
  }
  async function furl(tome){                                          // 收卷
    watch?.disconnect(); if (!on() || !tome) return;
    const half = tome.offsetHeight / 2 - 12, t = {duration:300, easing:GLIDE, fill:'both'};
    const all = [play(tome.querySelector('.sheet'), [{clipPath:'inset(0 0)'}, {clipPath:'inset(50% 0)'}], t), play(tome.querySelector('.a'), [{transform:'none'}, {transform:`translateY(${half}px)`}], t), play(tome.querySelector('.b'), [{transform:'none'}, {transform:`translateY(${-half}px)`}], t)];
    await Promise.allSettled(all.map(a => a.finished)); later(60, () => all.forEach(a => a.cancel()), true);
  }
  /* 夜晚的光環一個個亮起；換人數時徽章翻面、火漆重蓋 */
  const halo = l => on() && l.forEach((e, i) => play(e, [{filter:'brightness(.45)'}, {filter:'none'}], {duration:520, delay:i * 90, easing:'ease-out'}));
  function muster(e){ if (!on()) return; e.querySelectorAll('.wax').forEach((w, i) => press(w, i * 35)); e.querySelectorAll('.track svg').forEach((m, i) => play(m, [{transform:'rotateY(180deg) scale(.8)'}, {transform:'none'}], {duration:420, delay:i * 60, easing:SETTLE})) }

  /* 終局微粒：最多 24 顆，慢慢上升。每秒畫 30 次，離開或切到背景就停 */
  let side = null, frame = 0;
  function motes(who){
    if (calm.matches) who = null;
    if (who === side) return; side = who;
    const cv = document.getElementById('motes'); cancelAnimationFrame(frame); cv.hidden = !who; if (!who) return;
    const c = cv.getContext('2d'), k = Math.min(2, devicePixelRatio || 1), evil = who === 'evil';
    let W, H; const fit = () => { W = cv.clientWidth; H = cv.clientHeight; if (cv.width !== W * k || cv.height !== H * k){ cv.width = W * k; cv.height = H * k } };
    const dot = document.createElement('canvas'); dot.width = dot.height = 32; const d = dot.getContext('2d'), g = d.createRadialGradient(16, 16, 0, 16, 16, 16);
    (evil ? [[0, 'rgba(214,92,46,1)'], [.35, 'rgba(158,38,24,.75)'], [1, 'rgba(110,16,12,0)']] : [[0, 'rgba(240,206,128,1)'], [.35, 'rgba(196,146,62,.7)'], [1, 'rgba(160,110,40,0)']]).forEach(([o, col]) => g.addColorStop(o, col));
    d.fillStyle = g; d.fillRect(0, 0, 32, 32); fit();
    const R = (a, b) => a + Math.random() * (b - a), born = (p, any) => Object.assign(p, {x:R(0, W), y:any ? R(0, H) : H + 10, v:R(9, evil ? 26 : 19), r:R(1.6, evil ? 3.4 : 3.9), a:R(.22, .5), w:R(6, 16), f:R(.25, .6), o:R(0, 6.3)});
    const all = Array.from({length:24}, () => born({}, true)); let last = 0;
    const draw = now => {
      frame = requestAnimationFrame(draw); if (now - last < 32) return;
      const dt = Math.min(.1, (now - last) / 1000); last = now; fit(); c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H);
      for (const p of all){
        p.y -= p.v * dt; if (p.y < -10) born(p);
        const s = now / 1000, glow = evil ? .6 + .4 * Math.sin(s * 2.1 + p.o) : .78 + .22 * Math.sin(s * .9 + p.o);
        c.globalAlpha = p.a * glow * Math.min(1, (H - p.y + 10) / 90, (p.y + 10) / 160); const q = p.r * 2;
        c.drawImage(dot, p.x + Math.sin(s * p.f + p.o) * p.w - q, p.y - q, q * 2, q * 2);
      }
    };
    frame = requestAnimationFrame(draw);
  }
  return {on, skip, banner, stow, stamp, reveal, tally, ripple, mirror, dissolve, charge, fate, hero, motes, guide, furl, halo, muster};
})();
