// Through the Ages — HUD.
// DOM overlay: instruments always visible (altitude, speed, heading,
// throttle, fuel, integrity), mission objective, event messages.
// The look follows the era: brass + serif for the old planes, steel +
// monospace for the war years.

export function createHud(root) {
  const el = document.createElement('div');
  el.id = 'hud';
  el.innerHTML = `
    <div class="hud-top">
      <div class="hud-plane"><span id="hud-plane-name"></span><span id="hud-era-name"></span></div>
      <div class="hud-mission"><span id="hud-objective"></span><span id="hud-rings"></span></div>
      <div class="hud-bars">
        <div class="hud-bar"><label>FUEL</label><div class="bar"><div id="hud-fuel" class="fill fuel"></div></div></div>
        <div class="hud-bar"><label>HULL</label><div class="bar"><div id="hud-hull" class="fill hull"></div></div></div>
      </div>
    </div>
    <div id="hud-message"></div>
    <div class="hud-bottom">
      <div class="hud-gauge"><label>THROTTLE</label><div class="vbar"><div id="hud-throttle" class="vfill"></div></div></div>
      <div class="hud-inst">
        <div class="inst"><span class="inst-val" id="hud-alt">0</span><span class="inst-unit">m ALT</span></div>
        <div class="inst"><span class="inst-val" id="hud-spd">0</span><span class="inst-unit">km/h</span></div>
        <div class="inst"><span class="inst-val" id="hud-hdg">090</span><span class="inst-unit">HDG</span></div>
      </div>
      <div class="hud-timer"><span id="hud-time">0:00</span><span id="hud-score"></span></div>
    </div>
  `;
  root.appendChild(el);

  const $ = (id) => el.querySelector('#' + id);
  let messageTimer = null;

  function compass(heading) {
    const deg = (heading * 180) / Math.PI;
    const c = Math.round((90 - deg + 360) % 360);
    return String(c).padStart(3, '0');
  }

  function update(flight, mission) {
    const s = flight.state;
    $('hud-alt').textContent = String(Math.max(0, Math.round(s.pos.y)));
    $('hud-spd').textContent = String(Math.round(s.speed * 3.6));
    $('hud-hdg').textContent = compass(s.heading);
    $('hud-throttle').style.height = Math.round(s.throttle * 100) + '%';
    $('hud-fuel').style.width = Math.round(s.fuel) + '%';
    $('hud-hull').style.width = Math.round(s.integrity) + '%';
    const t = Math.floor(s.time);
    $('hud-time').textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
    if (mission) {
      $('hud-rings').textContent =
        mission.totalRings > 0 ? `Rings ${mission.ringsHit}/${mission.totalRings}` : '';
      $('hud-score').textContent = mission.scoreText || '';
    }
  }

  function setMission(planeName, eraName, objective, style) {
    $('hud-plane-name').textContent = planeName;
    $('hud-era-name').textContent = eraName;
    $('hud-objective').textContent = objective;
    el.className = style;
  }

  function message(text, ms = 2600) {
    const m = $('hud-message');
    m.textContent = text;
    m.classList.add('show');
    if (messageTimer) clearTimeout(messageTimer);
    messageTimer = setTimeout(() => m.classList.remove('show'), ms);
  }

  function hide() {
    el.style.display = 'none';
  }

  function show() {
    el.style.display = '';
  }

  return { update, setMission, message, hide, show, el };
}
