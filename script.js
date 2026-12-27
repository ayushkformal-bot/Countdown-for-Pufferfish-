(() => {
  "use strict";
  const content = window.CAPSULE_CONTENT || {};
  const $ = (id) => document.getElementById(id);
  // 00:00 on 1 January 2027 in India Standard Time = 18:30 UTC on 31 Dec 2026.
  const TARGET_UTC_MS = Date.UTC(2026, 11, 31, 18, 30, 0);
  let finaleStarted = false, celebrationRevealed = false;
  let audioContext = null, musicOn = false, externalAudio = null;
  let animationFrame = null, particles = [], launchers = [];
  let finaleInterval = null, celebrationTimers = [];

  // Mysterious opening: the visitor chooses to unseal the capsule.
  const introGate = $("introGate"), openCapsule = $("openCapsule");
  if (introGate && openCapsule) {
    document.body.classList.add("gate-locked");
    const openGate = () => {
      introGate.classList.add("gate-opened");
      document.body.classList.remove("gate-locked");
      window.setTimeout(() => introGate.remove(), 950);
    };
    openCapsule.addEventListener("click", openGate);
    openCapsule.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") openGate(); });
  }

  // Small messages from the familiar cartoon friends.
  const characterMessage = $("characterMessage");
  document.querySelectorAll(".character-sticker").forEach(sticker => {
    sticker.addEventListener("click", () => {
      if (!characterMessage) return;
      characterMessage.textContent = sticker.dataset.message || "A little hello from the gang!";
      characterMessage.classList.remove("message-pop"); void characterMessage.offsetWidth;
      characterMessage.classList.add("message-pop", "message-visible");
      sticker.classList.remove("sticker-bounce"); void sticker.offsetWidth;
      sticker.classList.add("sticker-bounce");
      window.setTimeout(() => sticker.classList.remove("sticker-bounce"), 650);
    });
  });

  // Personal content is editable in content.js.
  const heroHeading = document.querySelector(".hero-copy h1");
  if (heroHeading) heroHeading.innerHTML = `HAPPY NEW YEAR,<br><em>${escapeHTML(content.recipient || "Vanya")}!</em>`;
  const celebrationHeading = $("celebrationContent")?.querySelector("h2");
  if (celebrationHeading) celebrationHeading.innerHTML = `HAPPY NEW YEAR,<br><em>${escapeHTML(content.recipient || "Vanya")}!</em>`;
  const dedication = document.querySelector(".dedication-copy");
  if (dedication && content.dedication) dedication.textContent = content.dedication;
  const signoff = document.querySelector(".dedication-signoff");
  if (signoff && content.closingWish) signoff.textContent = content.closingWish;
  const signature = document.querySelector(".signature");
  if (signature) signature.textContent = "— " + (content.creator || "Ayush");
  const secretNote = $("secretNote");
  if (secretNote && content.secretNote) secretNote.textContent = content.secretNote;
  const footerMessage = document.querySelector(".footer p");
  if (footerMessage && content.footerMessage) footerMessage.textContent = content.footerMessage;

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }

  // Countdown. The cinematic finale begins exactly three seconds before midnight.
  function updateCountdown() {
    const remaining = Math.max(0, TARGET_UTC_MS - Date.now());
    const total = Math.ceil(remaining / 1000);
    const days = Math.floor(total / 86400);
    const hours = Math.floor((total % 86400) / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    $("days").textContent = String(days).padStart(2, "0");
    $("hours").textContent = String(hours).padStart(2, "0");
    $("minutes").textContent = String(minutes).padStart(2, "0");
    $("seconds").textContent = String(seconds).padStart(2, "0");
    if (remaining <= 3000 && !finaleStarted) beginFinale();
    if (remaining === 0) revealNewYear();
  }

  // Scrapbook cards: prompts are deliberately editable, not fabricated memories.
  const memoryGrid = $("memoryGrid");
  if (memoryGrid && Array.isArray(content.memories)) {
    const symbols = ["✿", "☻", "✧", "☼", "♡", "✳"];
    memoryGrid.innerHTML = content.memories.map((m, i) => `
      <article class="memory-card ${m.theme === "lilac" ? "card-lilac" : m.theme === "cream" ? "card-cream" : "card-blue"}">
        <span class="tape ${m.theme === "lilac" ? "tape-lilac" : m.theme === "cream" ? "tape-gold" : ""}"></span>
        <span class="card-number">${escapeHTML(m.label || `MEMORY ${String(i+1).padStart(2,"0")}`)}</span>
        <div class="memory-doodle">${symbols[i % symbols.length]}</div>
        <h3>${escapeHTML(m.title || "A little memory")}</h3>
        <p>${escapeHTML(m.description || "")}</p>
        <span class="card-foot">${escapeHTML(m.footer || "kept with care")}</span>
      </article>`).join("");
  }

  // Optional timeline: it remains absent until Ayush adds real entries in content.js.
  const timelineWrap = $("timelineWrap"), timelineList = $("timelineList");
  if (timelineWrap && timelineList && Array.isArray(content.timeline)) {
    const entries = content.timeline.filter(item => {
      const title = String(item.title || "").trim(), note = String(item.note || "").trim();
      return title && !title.startsWith("[") && note && !note.startsWith("[");
    });
    if (entries.length) {
      timelineList.innerHTML = entries.map(item => `<article class="timeline-entry"><span>${escapeHTML(item.date || "A LITTLE MEMORY")}</span><h4>${escapeHTML(item.title)}</h4><p>${escapeHTML(item.note)}</p></article>`).join("");
      timelineWrap.hidden = false;
    }
  }

  // User-added photos and accessible lightbox.
  const photoGrid = $("photoGrid");
  if (photoGrid && Array.isArray(content.photos)) {
    photoGrid.innerHTML = content.photos.map((photo, i) => {
      const hasPhoto = photo.src && photo.src.trim();
      return `<figure class="photo-placeholder ${i === 0 ? "photo-tall" : ""}">
        ${hasPhoto ? `<button class="photo-open" type="button" aria-label="Open photograph ${i+1}"><img src="${escapeHTML(photo.src)}" alt="${escapeHTML(photo.caption || "A memory")}" loading="lazy"></button>` : `<div class="photo-art art-${["one","two","three"][i%3]}"><span>${["✿","☁","✧","♡"][i%4]}</span></div>`}
        <figcaption><strong>${escapeHTML(photo.caption || `Photo ${i+1}`)}</strong><small>${escapeHTML(photo.date || "")}</small></figcaption>
      </figure>`;
    }).join("");
    photoGrid.querySelectorAll(".photo-open").forEach(btn => btn.addEventListener("click", () => {
      const img = btn.querySelector("img"); openLightbox(img.src, img.alt);
    }));
  }
  function openLightbox(src, alt) {
    const overlay = document.createElement("div");
    overlay.className = "lightbox"; overlay.setAttribute("role", "dialog"); overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "Photograph viewer");
    overlay.innerHTML = `<button type="button" aria-label="Close photograph" class="lightbox-close">×</button><img src="${src}" alt="${escapeHTML(alt)}">`;
    document.body.appendChild(overlay);
    const close = () => overlay.remove();
    overlay.addEventListener("click", e => { if (e.target === overlay || e.target.closest(".lightbox-close")) close(); });
    document.addEventListener("keydown", function esc(e) { if (e.key === "Escape") { close(); document.removeEventListener("keydown", esc); } });
    overlay.querySelector("button").focus();
  }
  const lightboxStyle = document.createElement("style");
  lightboxStyle.textContent = `.photo-open{display:block;width:100%;padding:0;border:0;background:none;cursor:zoom-in}.photo-open img{display:block;width:100%;height:235px;object-fit:cover}.photo-placeholder:not(.photo-tall) .photo-open img{height:190px}.lightbox{position:fixed;inset:0;z-index:80;background:#08172bed;display:grid;place-items:center;padding:35px}.lightbox img{max-width:min(100%,1000px);max-height:85vh;object-fit:contain;box-shadow:0 20px 70px #0008}.lightbox-close{position:absolute;top:18px;right:22px;border:1px solid #ffffff66;background:#ffffff18;color:white;border-radius:50%;width:40px;height:40px;font-size:25px;cursor:pointer}`;
  document.head.appendChild(lightboxStyle);

  // Little hidden notes.
  $("secretButton")?.addEventListener("click", () => {
    const note = $("secretNote"), isHidden = note.hidden;
    note.hidden = !isHidden; $("secretButton").setAttribute("aria-expanded", String(isHidden));
    $("secretButton").innerHTML = isHidden ? "A little note, just for you <span>♡</span>" : "Psst… one tiny extra note <span>♡</span>";
  });
  $("puffSecretButton")?.addEventListener("click", () => {
    const note = $("puffSecret"), hidden = note.hidden;
    note.hidden = !hidden; note.classList.toggle("puff-note-open", !hidden);
  });

  // Optional soft background music, started only after the visitor presses the sound button.
  async function toggleMusic() {
    if (musicOn) {
      if (externalAudio) externalAudio.pause();
      if (audioContext) await audioContext.suspend();
      musicOn = false; $("musicLabel").textContent = "Sound off"; $("musicToggle").setAttribute("aria-pressed", "false"); return;
    }
    try {
      if (content.musicSrc) {
        if (!externalAudio) { externalAudio = new Audio(content.musicSrc); externalAudio.loop = true; externalAudio.volume = .22; }
        await externalAudio.play();
      } else {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) throw new Error("Audio unavailable");
        if (!audioContext) createDreamyMusic(AudioCtx);
        await audioContext.resume();
      }
      musicOn = true; $("musicLabel").textContent = "Sound on"; $("musicToggle").setAttribute("aria-pressed", "true");
      if (audioContext && audioContext._startLoop) audioContext._startLoop();
    } catch (err) { $("musicLabel").textContent = "Audio unavailable"; window.setTimeout(() => $("musicLabel").textContent = "Sound off", 1800); }
  }
  function createDreamyMusic(AudioCtx) {
    audioContext = new AudioCtx();
    const master = audioContext.createGain(); master.gain.value = .045; master.connect(audioContext.destination);
    const notes = [261.63,329.63,392,493.88,392,329.63,293.66,349.23];
    let index = 0;
    const playNext = () => {
      if (!musicOn || audioContext.state !== "running") return;
      const osc = audioContext.createOscillator(), gain = audioContext.createGain();
      osc.type = "sine"; osc.frequency.value = notes[index++ % notes.length];
      const now = audioContext.currentTime; gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(.42, now + .12); gain.gain.linearRampToValueAtTime(0, now + 1.05);
      osc.connect(gain); gain.connect(master); osc.start(now); osc.stop(now + 1.1);
      window.setTimeout(playNext, 1120);
    };
    audioContext._startLoop = playNext;
  }
  $("musicToggle")?.addEventListener("click", toggleMusic);

  // Cinematic 3–2–1 and grand midnight reveal.
  const overlay = $("celebration"), canvas = $("fireworksCanvas"), ctx = canvas.getContext("2d");
  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr); canvas.height = Math.floor(window.innerHeight * dpr);
    canvas.style.width = window.innerWidth + "px"; canvas.style.height = window.innerHeight + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeCanvas(); window.addEventListener("resize", resizeCanvas);

  const palette = ["#d7efff", "#8bc5ff", "#b9b8ff", "#ffffff", "#f6e8ff", "#75e0e8", "#ffe6ad"];
  function burst(x, y, count = 90, power = 5.5) {
    for (let i=0; i<count; i++) {
      const angle = Math.PI * 2 * i / count + Math.random() * .08;
      const speed = .7 + Math.random() * power;
      particles.push({x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,gravity:.035+Math.random()*.025,life:70+Math.random()*50,max:120,size:1.3+Math.random()*3.2,color:palette[Math.floor(Math.random()*palette.length)],spark:Math.random()>.72});
    }
  }
  function launchFirework() {
    const x = window.innerWidth * (.12 + Math.random() * .76);
    const y = window.innerHeight * (.12 + Math.random() * .42);
    launchers.push({x, y:window.innerHeight+10, target:y, vx:(Math.random()-.5)*1.1, speed:7+Math.random()*3, color:palette[Math.floor(Math.random()*palette.length)]});
  }
  function renderFireworks() {
    if (!overlay.classList.contains("active")) { animationFrame = null; return; }
    ctx.clearRect(0,0,window.innerWidth,window.innerHeight);
    if (celebrationRevealed && Math.random() < .105) launchFirework();
    launchers = launchers.filter(r => r.y > r.target);
    launchers.forEach(r => {
      r.x += r.vx; r.y -= r.speed;
      ctx.fillStyle = r.color; ctx.shadowBlur = 14; ctx.shadowColor = r.color;
      ctx.beginPath(); ctx.arc(r.x,r.y,2.4,0,Math.PI*2); ctx.fill(); ctx.shadowBlur = 0;
      if (r.y <= r.target) burst(r.x,r.y,65+Math.floor(Math.random()*45),6.4);
    });
    particles = particles.filter(p => p.life > 0);
    particles.forEach(p => {
      p.x += p.vx; p.y += p.vy; p.vy += p.gravity; p.vx *= .991; p.life--;
      ctx.globalAlpha = Math.max(0,p.life/p.max); ctx.fillStyle = p.color;
      if (p.spark) { ctx.fillRect(p.x,p.y,p.size*.65,p.size*2.8); }
      else { ctx.beginPath(); ctx.arc(p.x,p.y,p.size,0,Math.PI*2); ctx.fill(); }
    });
    ctx.globalAlpha = 1;
    animationFrame = requestAnimationFrame(renderFireworks);
  }
  function makeStars() {
    const holder = $("celebrationStars"); holder.innerHTML = "";
    for (let i=0;i<75;i++) {
      const star = document.createElement("span"); star.className = "celebration-star";
      star.textContent = i%4===0 ? "✦" : i%4===1 ? "·" : i%4===2 ? "✧" : "＋";
      star.style.left = Math.random()*100+"%"; star.style.top = Math.random()*100+"%";
      star.style.fontSize = (7+Math.random()*22)+"px"; star.style.animationDelay = Math.random()*2.5+"s";
      holder.appendChild(star);
    }
  }
  function beginFinale() {
    if (finaleStarted) return;
    finaleStarted = true;
    overlay.classList.add("active", "finale-counting"); overlay.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden"; makeStars();
    if (!animationFrame) renderFireworks();
    const number = $("finaleNumber");
    let last = 4;
    const tick = () => {
      const remaining = Math.max(0, TARGET_UTC_MS - Date.now());
      const next = Math.max(1, Math.ceil(remaining / 1000));
      if (remaining > 0 && next !== last) {
        last = next; number.textContent = String(next);
        number.classList.remove("number-pulse"); void number.offsetWidth; number.classList.add("number-pulse");
        burst(window.innerWidth*.5, window.innerHeight*.43, 24, 2.7);
      }
      if (remaining <= 0) { clearInterval(finaleInterval); finaleInterval = null; revealNewYear(); }
    };
    number.textContent = "3"; number.classList.add("number-pulse");
    burst(window.innerWidth*.5, window.innerHeight*.42, 30, 3.1);
    finaleInterval = window.setInterval(tick, 35);
  }
  function revealNewYear() {
    if (celebrationRevealed) return;
    celebrationRevealed = true;
    overlay.classList.remove("finale-counting"); overlay.classList.add("new-year-revealed");
    $("countdownFinale").setAttribute("aria-hidden", "true");
    $("celebrationContent").setAttribute("aria-hidden", "false");
    $("countdownCaption").textContent = "A brand-new year is here";
    $("days").textContent = "00"; $("hours").textContent = "00"; $("minutes").textContent = "00"; $("seconds").textContent = "00";
    // A bright white-blue flash, then multiple timed sky-wide bursts.
    overlay.classList.add("midnight-flash");
    burst(window.innerWidth*.5, window.innerHeight*.42, 210, 8.5);
    burst(window.innerWidth*.18, window.innerHeight*.34, 105, 7.4);
    burst(window.innerWidth*.82, window.innerHeight*.32, 105, 7.4);
    const sequence = [
      [250, () => { burst(window.innerWidth*.5, window.innerHeight*.25, 150, 8); launchFirework(); }],
      [750, () => { burst(window.innerWidth*.28, window.innerHeight*.26, 105, 7.2); burst(window.innerWidth*.72, window.innerHeight*.22, 105, 7.2); }],
      [1450, () => { for(let i=0;i<4;i++) launchFirework(); }],
      [2600, () => { burst(window.innerWidth*.5, window.innerHeight*.18, 130, 8); }],
      [4200, () => { for(let i=0;i<3;i++) launchFirework(); }]
    ];
    sequence.forEach(([delay, fn]) => celebrationTimers.push(window.setTimeout(fn, delay)));
    window.setTimeout(() => overlay.classList.remove("midnight-flash"), 850);
  }
  function closeCelebration() {
    overlay.classList.remove("active", "finale-counting", "new-year-revealed", "midnight-flash");
    overlay.setAttribute("aria-hidden", "true"); document.body.style.overflow = "";
    if (animationFrame) cancelAnimationFrame(animationFrame); animationFrame = null;
    if (finaleInterval) clearInterval(finaleInterval); finaleInterval = null;
    celebrationTimers.forEach(clearTimeout); celebrationTimers = [];
    particles = []; launchers = [];
  }
  $("closeCelebration")?.addEventListener("click", closeCelebration);
  document.addEventListener("keydown", e => { if (e.key === "Escape" && overlay.classList.contains("active") && celebrationRevealed) closeCelebration(); });

  // Start only after every finale dependency has been initialized. This also
  // handles visitors who open the page during the final three seconds.
  updateCountdown();
  window.setInterval(updateCountdown, 100);
})();
