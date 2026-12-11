import { ClubSpec } from '../golf/Clubs';
import { LieType } from '../course/Course';
import { WindState } from '../golf/BallPhysics';
import { CharacterId } from '../character/Golfer';

export type SwingPhase = 'idle' | 'charging' | 'locked';

export interface SwingResult {
  powerRatio: number;
  accuracyOffset: number;
  isPangya: boolean;
  skillBoost: boolean;
}

export class HudController {
  private readonly root: HTMLElement;
  private readonly strokeEl: HTMLElement;
  private readonly distEl: HTMLElement;
  private readonly lieEl: HTMLElement;
  private readonly windSpeedEl: HTMLElement;
  private readonly windArrowEl: HTMLElement;
  private readonly clubBadgeEl: HTMLElement;
  private readonly maxDistLabelEl: HTMLElement;
  private readonly midDistLabelEl: HTMLElement;
  private readonly powerFillEl: HTMLElement;
  private readonly powerPctEl: HTMLElement;
  private readonly swingBarEl: HTMLElement;
  private readonly bannerEl: HTMLElement;
  private readonly ballWidgetEl: HTMLElement;
  private readonly ballHitDotEl: HTMLElement;
  private readonly caddyBubbleEl: HTMLElement;
  private readonly resultsModalEl: HTMLElement;
  private readonly resultsTitleEl: HTMLElement;
  private readonly resultsStrokesEl: HTMLElement;
  private readonly resultsParDiffEl: HTMLElement;
  private readonly restartBtnEl: HTMLButtonElement;
  private readonly skillBtnEl: HTMLButtonElement;
  private readonly skillCountEl: HTMLElement;
  private readonly infoBtnEl: HTMLButtonElement;
  private readonly pauseBtnEl: HTMLButtonElement;
  private readonly infoModalEl: HTMLElement;
  private readonly pauseModalEl: HTMLElement;

  public phase: SwingPhase = 'idle';
  public isPaused = false;
  private charge = 0;
  private chargeDir = 1;

  public spinY = 0;
  public curveX = 0;
  private skillCharges = 2;
  private skillActive = false;

  public onSwingStart?: () => void;
  public onSwingComplete?: (result: SwingResult) => void;
  public onRestart?: () => void;
  public onCharacterSelect?: (id: CharacterId) => void;

  constructor(container: HTMLElement) {
    container.innerHTML = `
      <div id="hud">
        <div class="hud-top">
          <div class="top-left-cluster">
            <div class="hole-pills-row">
              <div class="hole-pill active" style="width:auto;padding:0 10px;">HOLE 1 • PAR 4</div>
              <div class="pt-badge">
                <span class="pt-icon">ST</span>
                <span id="hud-stroke-text">Stroke 1</span>
              </div>
            </div>
            <div class="portraits-col">
              <button class="portrait-card active" data-char="HANA">HANA</button>
              <button class="portrait-card p2" data-char="NURI">NURI</button>
              <button class="portrait-card p3" data-char="ARIN">ARIN</button>
            </div>
          </div>

          <div class="top-right-cluster">
            <button class="circle-icon-btn" id="btn-info" title="วิธีเล่น">i</button>
            <div class="wind-box">
              <div class="wind-arrow-gold" id="hud-wind-arrow">▲</div>
              <div class="wind-text" id="hud-wind-speed">1m/s</div>
            </div>
            <button class="circle-icon-btn" id="btn-pause" title="หยุดชั่วคราว / เริ่มใหม่">||</button>
          </div>
        </div>

        <div class="mid-hud">
          <div class="pin-distance-tag">
            <div class="pin-dist-main" id="hud-dist">245.0m</div>
            <div class="pin-dist-sub" id="hud-lie">TEE</div>
          </div>
          <div class="caddy-bubble" id="caddy-bubble">Not so much wind in action.</div>
        </div>

        <div class="hud-bottom">
          <div class="bottom-left-skills">
            <button class="skill-btn" id="btn-skill" title="กดเพื่อใช้ Power Shot (+20% แรงตี)">SKILL</button>
            <div class="special-orb" id="skill-count" title="จำนวนครั้งที่ใช้ได้">2</div>
          </div>

          <div class="center-gauge-area">
            <div class="gauge-hint" id="power-pct">กด Space ค้างเพื่อชาร์จพลัง แล้วปล่อยเพื่อตี!</div>
            <div class="swing-bar-container" id="swing-bar">
              <div class="swing-track">
                <div class="power-fill" id="power-fill"></div>
                <div class="swing-ticks">
                  <span></span><span></span><span></span><span></span><span></span>
                  <span></span><span></span><span></span><span></span>
                </div>
              </div>
            </div>
            <div class="gauge-labels">
              <span id="gauge-max-label">240m</span>
              <span id="gauge-mid-label">120m</span>
              <span>0m</span>
            </div>
          </div>

          <div class="bottom-right-ball">
            <div class="club-pill" id="hud-club-badge">1W</div>
            <div class="ball-widget" id="ball-widget" title="คลิกเพื่อปรับ Spin / Curve">
              <span class="pangya-ball-logo">PANGYA</span>
              <div class="ball-hit-dot" id="ball-hit-dot"></div>
            </div>
          </div>
        </div>
      </div>

      <div id="banner">NICE SHOT!</div>

      <div id="results-modal">
        <div class="results-card">
          <div class="results-badge">HOLE 1 CLEAR! • PAR 4</div>
          <div class="results-title" id="results-title">BIRDIE!</div>
          <div class="results-stats">
            <div class="results-stat-item">
              <span class="results-stat-label">จำนวนครั้งที่ตี</span>
              <span class="results-stat-val" id="results-strokes">3</span>
            </div>
            <div class="results-stat-item">
              <span class="results-stat-label">คะแนน (Score)</span>
              <span class="results-stat-val" id="results-par-diff">-1</span>
            </div>
          </div>
          <button class="restart-btn" id="btn-restart">เริ่มใหม่ (Play Again)</button>
        </div>
      </div>

      <div class="overlay-modal" id="info-modal">
        <div class="results-card">
          <div class="results-badge">HOW TO PLAY</div>
          <div class="results-title" style="font-size:28px;">วิธีเล่น Pangya 3D</div>
          <div class="overlay-list">
            • <b>A / D</b> หรือ <b>← / →</b> : เล็งทิศทางซ้าย-ขวา<br/>
            • <b>กด Space ค้าง</b> : ชาร์จพลัง -> <b>ปล่อย</b> เพื่อตีลูก<br/>
            • <b>ปุ่ม SKILL</b> : เพิ่มพลังตี +20% (ใช้ได้ 2 ครั้ง/หลุม)<br/>
            • <b>คลิกที่ลูกบอลขวาล่าง</b> : ปรับ Spin / Curve<br/>
            • <b>คลิก HANA / NURI / ARIN</b> : เปลี่ยนตัวละคร<br/>
            • <b>ปุ่ม R</b> : รีเซ็ตหลุมใหม่
          </div>
          <button class="restart-btn" id="btn-close-info">เข้าใจแล้ว (Close)</button>
        </div>
      </div>

      <div class="overlay-modal" id="pause-modal">
        <div class="results-card">
          <div class="results-badge">PAUSED</div>
          <div class="results-title" style="font-size:30px;">หยุดเกมชั่วคราว</div>
          <div class="btn-row">
            <button class="secondary-btn" id="btn-resume">เล่นต่อ</button>
            <button class="restart-btn" id="btn-pause-restart">เริ่มใหม่</button>
          </div>
        </div>
      </div>
    `;

    this.root = container;
    this.strokeEl = this.root.querySelector('#hud-stroke-text')!;
    this.distEl = this.root.querySelector('#hud-dist')!;
    this.lieEl = this.root.querySelector('#hud-lie')!;
    this.windSpeedEl = this.root.querySelector('#hud-wind-speed')!;
    this.windArrowEl = this.root.querySelector('#hud-wind-arrow')!;
    this.clubBadgeEl = this.root.querySelector('#hud-club-badge')!;
    this.maxDistLabelEl = this.root.querySelector('#gauge-max-label')!;
    this.midDistLabelEl = this.root.querySelector('#gauge-mid-label')!;
    this.powerFillEl = this.root.querySelector('#power-fill')!;
    this.powerPctEl = this.root.querySelector('#power-pct')!;
    this.swingBarEl = this.root.querySelector('#swing-bar')!;
    this.bannerEl = this.root.querySelector('#banner')!;
    this.ballWidgetEl = this.root.querySelector('#ball-widget')!;
    this.ballHitDotEl = this.root.querySelector('#ball-hit-dot')!;
    this.caddyBubbleEl = this.root.querySelector('#caddy-bubble')!;
    this.resultsModalEl = this.root.querySelector('#results-modal')!;
    this.resultsTitleEl = this.root.querySelector('#results-title')!;
    this.resultsStrokesEl = this.root.querySelector('#results-strokes')!;
    this.resultsParDiffEl = this.root.querySelector('#results-par-diff')!;
    this.restartBtnEl = this.root.querySelector('#btn-restart')!;
    this.skillBtnEl = this.root.querySelector('#btn-skill')!;
    this.skillCountEl = this.root.querySelector('#skill-count')!;
    this.infoBtnEl = this.root.querySelector('#btn-info')!;
    this.pauseBtnEl = this.root.querySelector('#btn-pause')!;
    this.infoModalEl = this.root.querySelector('#info-modal')!;
    this.pauseModalEl = this.root.querySelector('#pause-modal')!;

    this.setupInteractiveButtons();
    this.setupBallWidget();
    this.setupMouseSwing();
  }

  private setupInteractiveButtons(): void {
    // Character selector portraits
    const cards = this.root.querySelectorAll('.portrait-card');
    cards.forEach((card) => {
      card.addEventListener('click', () => {
        cards.forEach((c) => c.classList.remove('active'));
        card.classList.add('active');
        const id = (card as HTMLElement).dataset.char as CharacterId;
        this.onCharacterSelect?.(id);
      });
    });

    // SKILL button (+20% Power Shot)
    this.skillBtnEl.addEventListener('click', () => {
      if (this.phase !== 'idle' || this.skillCharges <= 0) return;
      this.skillActive = !this.skillActive;
      this.skillBtnEl.classList.toggle('active', this.skillActive);
      if (this.skillActive) {
        this.showBanner('POWER SHOT READY!', 1000);
      }
    });

    // Info modal
    this.infoBtnEl.addEventListener('click', () => {
      this.infoModalEl.classList.add('show');
      this.isPaused = true;
    });
    this.root.querySelector('#btn-close-info')!.addEventListener('click', () => {
      this.infoModalEl.classList.remove('show');
      this.isPaused = false;
    });

    // Pause modal
    this.pauseBtnEl.addEventListener('click', () => {
      this.pauseModalEl.classList.add('show');
      this.isPaused = true;
    });
    this.root.querySelector('#btn-resume')!.addEventListener('click', () => {
      this.pauseModalEl.classList.remove('show');
      this.isPaused = false;
    });
    this.root.querySelector('#btn-pause-restart')!.addEventListener('click', () => {
      this.pauseModalEl.classList.remove('show');
      this.isPaused = false;
      this.onRestart?.();
    });

    // Results restart
    this.restartBtnEl.addEventListener('click', () => {
      this.hideResults();
      this.onRestart?.();
    });
  }

  private setupMouseSwing(): void {
    this.swingBarEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.startCharge();
    });
    window.addEventListener('pointerup', () => {
      if (this.phase === 'charging') {
        this.releaseSwing();
      }
    });
  }

  private setupBallWidget(): void {
    this.ballWidgetEl.addEventListener('click', (e) => {
      const rect = this.ballWidgetEl.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      const len = Math.hypot(nx, ny);
      const clampedX = len > 0.75 ? (nx / len) * 0.75 : nx;
      const clampedY = len > 0.75 ? (ny / len) * 0.75 : ny;

      this.curveX = clampedX;
      this.spinY = -clampedY;
      this.ballHitDotEl.style.left = `${50 + clampedX * 42}%`;
      this.ballHitDotEl.style.top = `${50 + clampedY * 42}%`;
    });
  }

  public resetSkills(): void {
    this.skillCharges = 2;
    this.skillActive = false;
    this.skillCountEl.textContent = '2';
    this.skillBtnEl.classList.remove('active');
    this.skillBtnEl.disabled = false;
  }

  public setAutoClub(club: ClubSpec): void {
    this.clubBadgeEl.textContent = club.name;
    this.maxDistLabelEl.textContent = `${club.maxYardage}m`;
    this.midDistLabelEl.textContent = `${Math.round(club.maxYardage / 2)}m`;
  }

  public getPowerProgress(): number {
    return this.phase === 'charging' ? this.charge : 0;
  }

  public setCaddyVisible(visible: boolean, windSpeed?: number): void {
    this.caddyBubbleEl.style.display = visible ? 'block' : 'none';
    if (visible && windSpeed !== undefined) {
      this.caddyBubbleEl.textContent =
        windSpeed < 3.5
          ? 'Not so much wind in action.'
          : 'Watch out for the strong wind!';
    }
  }

  public updateInfo(stroke: number, distMeters: number, lie: LieType, wind: WindState): void {
    this.strokeEl.textContent = `Stroke ${stroke}`;
    this.distEl.textContent = `${distMeters.toFixed(1)}m`;
    this.lieEl.textContent = lie.toUpperCase();
    this.windSpeedEl.textContent = `${wind.speed.toFixed(1)}m/s`;
    const deg = (wind.angleRad * 180) / Math.PI;
    this.windArrowEl.style.transform = `rotate(${deg}deg)`;
  }

  public showBanner(text: string, durationMs = 1500): void {
    this.bannerEl.textContent = text;
    this.bannerEl.classList.add('show');
    window.setTimeout(() => {
      this.bannerEl.classList.remove('show');
    }, durationMs);
  }

  public showResults(title: string, strokes: number, par: number): void {
    const diff = strokes - par;
    this.resultsTitleEl.textContent = title;
    this.resultsStrokesEl.textContent = `${strokes}`;
    this.resultsParDiffEl.textContent =
      diff === 0 ? 'E (PAR)' : diff > 0 ? `+${diff}` : `${diff}`;
    this.resultsModalEl.classList.add('show');
  }

  public hideResults(): void {
    this.resultsModalEl.classList.remove('show');
  }

  public setLocked(locked: boolean): void {
    if (locked) {
      this.phase = 'locked';
    } else {
      this.resetBar();
    }
  }

  public resetBar(): void {
    this.phase = 'idle';
    this.charge = 0;
    this.chargeDir = 1;
    this.powerFillEl.style.width = '0%';
    this.powerPctEl.textContent = 'กด Space ค้างเพื่อชาร์จพลัง แล้วปล่อยเพื่อตี!';
  }

  public startCharge(): void {
    if (this.isPaused || this.phase !== 'idle') return;
    this.phase = 'charging';
    this.charge = 0.08;
    this.chargeDir = 1;
    this.onSwingStart?.();
  }

  public releaseSwing(): void {
    if (this.phase !== 'charging') return;
    const powerRatio = Math.max(0.15, this.charge);
    this.phase = 'locked';

    const usedSkill = this.skillActive;
    if (usedSkill) {
      this.skillCharges = Math.max(0, this.skillCharges - 1);
      this.skillCountEl.textContent = String(this.skillCharges);
      this.skillActive = false;
      this.skillBtnEl.classList.remove('active');
      this.skillBtnEl.disabled = this.skillCharges <= 0;
    }

    const isPangya = powerRatio >= 0.85 && powerRatio <= 0.96;
    if (usedSkill) {
      this.showBanner('POWER SHOT!');
    } else if (isPangya) {
      this.showBanner('PANGYA!');
    }

    this.onSwingComplete?.({
      powerRatio,
      accuracyOffset: 0,
      isPangya,
      skillBoost: usedSkill,
    });
  }

  public update(dt: number): void {
    if (this.isPaused || this.phase !== 'charging') return;

    const chargeSpeed = 1.0;
    this.charge += this.chargeDir * chargeSpeed * dt;
    if (this.charge >= 1) {
      this.charge = 1;
      this.chargeDir = -1;
    } else if (this.charge <= 0.08) {
      this.charge = 0.08;
      this.chargeDir = 1;
    }

    const pct = Math.round(this.charge * 100);
    this.powerFillEl.style.width = `${pct}%`;
    this.powerPctEl.textContent = `POWER: ${pct}% (ปล่อย Space เพื่อตี!)`;
  }
}