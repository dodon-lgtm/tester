const IMG = { player: null, e1: null, e2: null, es: null, b1: null, b2: null, b3: null, b4: null, mn: null, bg: null };

// === KONFIGURASI AUDIO GAME ===
const BGM = new Audio('assets/bgm.mp3'); // ◄ Pastikan file audio berada di folder yang benar
BGM.loop = true; // ◄ Membuat musik otomatis mengulang terus saat habis
BGM.volume = 0.4; // ◄ Mengatur volume musik latar (0.0 sampai 1.0) agar tidak terlalu keras

function playSound(src, vol = 0.5) {
    const sound = new Audio(src);
    sound.volume = vol;
    sound.play().catch(err => console.log("Audio play blocked:", err));
}

// === LOCAL STORAGE FUNCTIONS ===
function saveProgress() {
    const data = {
        highScore: G.highScore,
        coins: G.coins,
        ownedSkins: G.ownedSkins,
        skin: G.skin
    };
    localStorage.setItem('aspace_save', JSON.stringify(data));
}

// Melakukan pembacaan data save
function loadProgress() {
    const saved = localStorage.getItem('aspace_save');
    if (saved) {
        const data = JSON.parse(saved);
        G.highScore = data.highScore || 0;
        G.coins = data.coins || 0;
        G.ownedSkins = data.ownedSkins || ['s0'];
        G.skin = data.skin || 's0';
    }
}

function triggerImg(k) { document.getElementById('fi-' + k).click(); }

function loadImg(k, inp) {
    if (!inp.files[0]) return;
    const r = new FileReader();
    r.onload = e => {
        IMG[k] = e.target.result;
        const th = document.getElementById('th-' + k);
        th.src = e.target.result; th.style.display = 'block';
        if (k === 'bg') { document.getElementById('ga').style.backgroundImage = `url(${e.target.result})`; document.getElementById('ga').style.backgroundSize = 'cover'; }
    };
    r.readAsDataURL(inp.files[0]);
}

function makeSprite(key, fallback, size) {
    if (IMG[key]) {
        const el = document.createElement('img');
        el.src = IMG[key]; el.style.width = size + 'px'; el.style.height = size + 'px';
        el.style.objectFit = 'contain'; el.style.display = 'block';
        el.style.pointerEvents = 'none'; el.style.userSelect = 'none';
        return el;
    }
    const el = document.createElement('span');
    el.textContent = fallback; el.style.fontSize = size + 'px';
    el.style.lineHeight = '1'; el.style.display = 'block';
    return el;
}



const SHOP_PU = [
    { id: 'double', name: 'Double', ico: '⚡', cost: 15, dur: 8 },
    { id: 'rapid', name: 'Rapid', ico: '💥', cost: 20, dur: 6 },
    { id: 'shield', name: 'Shield', ico: '🛡', cost: 25, dur: 10 },
    { id: 'triple', name: 'Triple', ico: '🌟', cost: 35, dur: 7 },
];

const BOSSES = {
    1: { fb: '👾', size: 120, hp: 20, spd: 2.5, name: 'OVERLORD VRAK', imgKey: 'b1' },
    2: { fb: '🤖', size: 120, hp: 30, spd: 3, name: 'MECH GOLIATH', imgKey: 'b2' },
    3: { fb: '🐉', size: 120, hp: 40, spd: 3.5, name: 'VOID DRAGON', imgKey: 'b3' },
    4: { fb: '☠️', size: 120, hp: 60, spd: 2, name: 'DEATH EMPEROR', imgKey: 'b4', minions: true },
};

// === VARIASI SENJATA MUSUH SESUAI LEVEL ===
const ETYPES = [
    { fb: '👽', hp: 1, size: 90, weapon: 'single', spd: 2.5, sc: 10, cn: 2, imgKey: 'e1' }, // Lvl 1-2: Tembak 1 Peluru
    { fb: '🛸', hp: 1, size: 90, weapon: 'double', spd: 3.2, sc: 15, cn: 2, imgKey: 'e2' }, // Lvl 1-2: Tembak 2 Peluru Berdampingan
    { fb: '💀', hp: 2, size: 90, weapon: 'spread', spd: 2.2, sc: 25, cn: 4, imgKey: 'es' }, // Lvl 3-4: Tembakan Area (3 Arah)
    { fb: '🔮', hp: 2, size: 90, weapon: 'laser', spd: 1.8, sc: 30, cn: 4, imgKey: 'es' }  // Lvl 3-4: Peluru Laser Cepat Beruntun
];

function getETypes(lvl) {
    if (lvl <= 2) {
        return [ETYPES[0], ETYPES[1]]; // Hanya musuh ber-senjata ringan
    } else if (lvl <= 4) {
        return [ETYPES[2], ETYPES[3]]; // Hanya musuh ber-senjata berat (Area & Laser)
    } else {
        return ETYPES; // Level 5 ke atas: Semua tipe musuh dicampur keluar bersamaan
    }
}

let G = {
    running: false, over: false,
    score: 0,
    highScore: 0,
    coins: 0, hp: 10, level: 1,
    px: 185, py: 560,
    bossActive: false, bossEl: null, bossHp: 0, bossMaxHp: 0, bossDir: 1, bossMvInt: null, bossMnInt: null, bossPhase: 0, bossX: 180,
    enemies: [], bullets: [], ebullets: [], pudrops: [],
    spawnInt: null, loopInt: null,
    cooldown: false,
    double: false, rapid: false, shield: false, triple: false,
    puT: { double: 0, shield: 0, rapid: 0, triple: 0 }, puI: {},
    skin: 's0', ownedSkins: ['s0'],
    bossTriggered: {},

    // Pelacak progress internal di dalam level berjalan
    enemiesKilledThisLevel: 0,
    enemiesRequiredForBoss: 8 // Jumlah musuh biasa yang harus dihancurkan sebelum Boss keluar
};

const ga = document.getElementById('ga');
const playerEl = document.getElementById('player');
const keys = {};

loadProgress();

// Starfield Background Animation
(function () {
    const c = document.getElementById('starCanvas'), ctx = c.getContext('2d');
    const stars = Array.from({ length: 100 }, () => ({ x: Math.random() * 400, y: Math.random() * 620, r: Math.random() * 1.2 + .2, s: Math.random() * .5 + .3 }));
    function draw() {
        ctx.clearRect(0, 0, 400, 620);
        stars.forEach(s => {
            s.y += s.s; if (s.y > 620) { s.y = 0; s.x = Math.random() * 400; }
            ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255,255,255,${.3 + Math.random() * .1})`; ctx.fill();
        });
        requestAnimationFrame(draw);
    }
    draw();
})();

function renderHP() {
    const r = document.getElementById('hpRow'); r.innerHTML = '';
    for (let i = 0; i < 10; i++) { const h = document.createElement('span'); h.className = 'hrt' + (i >= G.hp ? ' off' : ''); h.textContent = '♥'; r.appendChild(h); }
}

const SKINS = [
    { id: 's0', name: 'Fighter', ico: '🚀', cost: 0, className: 'skin-s0' },
    { id: 's1', name: 'Falcon', ico: '🛸', cost: 50, className: 'skin-s1' },
    { id: 's2', name: 'Demon', ico: '👾', cost: 80, className: 'skin-s2' },
    { id: 's3', name: 'Phantom', ico: '🛩', cost: 120, className: 'skin-s3' },
    { id: 's4', name: 'Titan', ico: '⚡', cost: 200, className: 'skin-s4' },
    { id: 's5', name: 'Divine', ico: '✨', cost: 350, className: 'skin-s5' },
];

function renderPlayer() {
    const skin = SKINS.find(s => s.id === G.skin);
    playerEl.innerHTML = '';
    playerEl.className = ''; // Reset class player terlebih dahulu

    // Cek apakah skin memiliki konfigurasi Class CSS
    if (skin && skin.className) {
        playerEl.classList.add('has-css-skin', skin.className);
    } else {
        // Fallback: Jika class CSS tidak ditemukan, gunakan emoji bawaan seperti semula
        const sp = makeSprite('player', skin ? skin.ico : '🚀', 28);
        playerEl.appendChild(sp);
    }

    playerEl.style.left = G.px + 'px';
    playerEl.style.top = G.py + 'px';
    playerEl.style.filter = G.shield ? 'drop-shadow(0 0 8px #00ccff)' : 'none';
}

document.addEventListener('keydown', e => {
    if (!G.running || G.over) return;
    keys[e.code] = true;
    if (e.code === 'Space') { e.preventDefault(); tryShoot(); }
});
document.addEventListener('keyup', e => keys[e.code] = false);
setInterval(() => { if (keys['Space'] && G.running && !G.over) tryShoot(); }, 50);

function tryShoot() {
    if (G.cooldown) return;
    G.cooldown = true;
    spawnBullets();
    // === EFEK SUARA TEMBAKAN ===
    playSound('assets/laser.mp3', 0.1); // Volume agak dikecilkan (0.2) biar tidak bising
    // ===========================
    setTimeout(() => G.cooldown = false, G.rapid ? 110 : 210);
}

function spawnBullets() {
    const cx = G.px + 12;
    if (G.triple) { [cx - 12, cx, cx + 12].forEach(x => mkBullet(x, G.py, -10)); }
    else if (G.double) { [cx - 7, cx + 7].forEach(x => mkBullet(x, G.py, -10)); }
    else mkBullet(cx, G.py, -10);
}

function mkBullet(x, y, dy) {
    const el = document.createElement('div'); el.className = 'bullet';
    el.style.left = x + 'px'; el.style.top = y + 'px'; ga.appendChild(el);
    G.bullets.push({ el, x, y, dy, dead: false });
}

// MODIFIKASI: Menambahkan parameter dx agar peluru musuh bisa bergerak miring/menyebar
function mkEBullet(x, y, dx = 0, dy = 4, isLaser = false) {
    const el = document.createElement('div'); el.className = 'ebullet';
    if (isLaser) {
        el.style.background = '#ff7700';
        el.style.boxShadow = '0 0 6px #ff7700';
        el.style.height = '18px'; // Visual peluru laser dibuat lebih panjang
    }
    el.style.left = x + 'px'; el.style.top = y + 'px'; ga.appendChild(el);
    G.ebullets.push({ el, x, y, dx, dy, dead: false });
}

function spawnEnemy() {
    if (!G.running || G.over || G.bossActive) return;

    // Jangan spawn musuh biasa jika target jumlah kill penentu Boss sudah tercapai
    if (G.enemiesKilledThisLevel >= G.enemiesRequiredForBoss) return;

    const types = getETypes(G.level);
    const t = types[Math.floor(Math.random() * types.length)];
    const el = document.createElement('div'); el.className = 'enemy-el';
    const x = Math.random() * 355;
    el.style.left = x + 'px'; el.style.top = '-30px';
    const sp = makeSprite(t.imgKey, t.fb, 24); el.appendChild(sp);
    ga.appendChild(el);
    G.enemies.push({
        el, x, y: -30, hp: t.hp, weapon: t.weapon,
        spd: t.spd + (G.level - 1) * 0.2,
        sc: t.sc, cn: t.cn, dead: false,
        stimer: Math.floor(Math.random() * 40)
    });
}

function spawnMinion() {
    if (!G.running || G.over) return;
    const el = document.createElement('div'); el.className = 'enemy-el';
    const x = Math.random() * 340;
    el.style.left = x + 'px'; el.style.top = '20px';
    const sp = makeSprite('mn', '💀', 20); el.appendChild(sp);
    ga.appendChild(el);
    G.enemies.push({ el, x, y: 20, hp: 1, weapon: 'single', spd: 2, sc: 15, cn: 3, dead: false, stimer: Math.floor(Math.random() * 40), minion: true });
}

function tryDropPU(x, y) {
    if (Math.random() > .28) return;
    const ids = ['double', 'rapid', 'shield', 'triple'];
    const t = ids[Math.floor(Math.random() * ids.length)];
    const fb = { double: '⚡', rapid: '💥', shield: '🛡', triple: '🌟' };
    const el = document.createElement('div'); el.className = 'pu-drop';
    el.style.left = x + 'px'; el.style.top = y + 'px'; el.textContent = fb[t];
    ga.appendChild(el);
    G.pudrops.push({ el, x, y, type: t, dead: false });
}

function spawnBoss(lvl) {
    G.bossActive = true; G.bossPhase = 0;
    const cfg = BOSSES[Math.min(lvl, 4)];
    G.bossHp = cfg.hp; G.bossMaxHp = cfg.hp;
    document.getElementById('bossSec').style.display = 'block';
    document.getElementById('bossBar').style.width = '100%';
    
    const el = document.createElement('div'); 
    el.className = 'boss-el';
    el.style.left = '180px'; el.style.top = '15px';
    
    // === LOGIKA BARU: MEMUAT GAMBAR BOSS DARI CSS ===
    if (cfg.imgKey) {
        // Mengatur ukuran kotak Boss sesuai konfigurasi database BOSSES
        el.style.width = cfg.size + 'px';
        el.style.height = cfg.size + 'px';
        // Menambahkan class dasar dan class skin spesifik (misal: boss-skin-b1)
        el.classList.add('has-css-boss', 'boss-skin-' + cfg.imgKey);
    } else {
        // Fallback: Jika tidak ada imgKey, pakai emoji bawaan
        const sp = makeSprite(cfg.imgKey, cfg.fb, cfg.size); 
        el.appendChild(sp);
    }
    // ===============================================

    ga.appendChild(el); G.bossEl = el;
    showBanner('⚠ ' + cfg.name, '#ff3050');

    let bspd = cfg.spd;
    let minX = 0;
    let maxX = 400 - cfg.size;
    G.bossX = 180;

    // ... (sisa kode G.bossMvInt dan setInterval di bawahnya biarkan tetap sama) ...
    G.bossMvInt = setInterval(() => {
        if (!G.bossActive || !G.bossEl) return;
        G.bossX += bspd * G.bossDir;
        if (G.bossX <= minX) { G.bossX = minX; G.bossDir = 1; } 
        else if (G.bossX >= maxX) { G.bossX = maxX; G.bossDir = -1; }
        G.bossEl.style.left = G.bossX + 'px';

        if (Math.random() < (G.bossPhase ? .07 : .03)) {
            if (G.bossPhase === 1 || lvl >= 3) {
                mkEBullet(G.bossX + cfg.size / 2, G.bossEl.offsetTop + cfg.size, -1.5, 4);
                mkEBullet(G.bossX + cfg.size / 2, G.bossEl.offsetTop + cfg.size, 0, 4.5);
                mkEBullet(G.bossX + cfg.size / 2, G.bossEl.offsetTop + cfg.size, 1.5, 4);
            } else {
                mkEBullet(G.bossX + cfg.size / 2, G.bossEl.offsetTop + cfg.size, 0, 4.5);
            }
        }
    }, 20);

    if (cfg.minions) G.bossMnInt = setInterval(() => { if (G.bossActive) { spawnMinion(); spawnMinion(); } }, 4200);
}

function defeatBoss() {
    if (G.bossEl) { G.bossEl.remove(); G.bossEl = null; }
    clearInterval(G.bossMvInt); clearInterval(G.bossMnInt);
    G.bossActive = false;
    document.getElementById('bossSec').style.display = 'none';
    G.enemies.forEach(e => { if (!e.dead) { e.dead = true; e.el.remove(); } });
    G.enemies = [];

    // === LOGIKA BARU: TAMBAH NYAWA +3 SETELAH BOSS KALAH ===
    // Menggunakan Math.min agar jika nyawa ditambah 3, hasilnya tidak akan pernah melampaui batas maks (10)
    G.hp = Math.min(10, G.hp + 3);
    renderHP(); // Gambar ulang hati di layar agar nyawa barunya langsung kelihatan
    // ====================================================

    G.score += 200; G.coins += 30;
    saveProgress();
    updHUD();

    // Memberitahu pemain lewat banner kalau mereka dapat bonus HP
    showBanner('🏆 BOSS DOWN! HP +3 & +200pts', '#ffaa00');
    setTimeout(() => nextLevel(), 2200);
}

function nextLevel() {
    G.level++;
    G.enemiesKilledThisLevel = 0; // Reset hitungan bunuh musuh untuk level baru
    document.getElementById('levelDisp').textContent = G.level;
    showBanner('▶ LEVEL ' + G.level, '#00d4ff');
    clearInterval(G.spawnInt);

    const ivl = Math.max(500, 1000 - (G.level - 1) * 80);
    G.spawnInt = setInterval(() => { if (!G.bossActive) spawnEnemy(); }, ivl);
}

function gameLoop() {
    if (!G.running || G.over) return;
    if (keys['ArrowLeft']) G.px = Math.max(0, G.px - 4);
    if (keys['ArrowRight']) G.px = Math.min(368, G.px + 4);
    renderPlayer();
    moveBullets(); moveEBullets(); moveEnemies(); movePUDrops();
    checkPUPickup(); checkBossTrigger();
}

function moveBullets() {
    G.bullets = G.bullets.filter(b => {
        if (b.dead) { b.el.remove(); return false; }
        b.y += b.dy; b.el.style.top = b.y + 'px';
        if (b.y < -10) { b.el.remove(); return false; }

        if (G.bossActive && G.bossEl) {
            const bx = G.bossX, by = G.bossEl.offsetTop;
            const cfg = BOSSES[Math.min(G.level, 4)];
            if (b.x > bx && b.x < bx + cfg.size && b.y > by && b.y < by + cfg.size) {
                G.bossHp--; expl(bx + cfg.size / 2, by + cfg.size / 2); b.dead = true; b.el.remove();
                const p = G.bossHp / G.bossMaxHp;
                document.getElementById('bossBar').style.width = (p * 100) + '%';
                document.getElementById('bossBar').style.background = p > .5 ? '#ff1040' : p > .25 ? '#ff7000' : '#ffaa00';
                if (p <= .5 && G.bossPhase === 0) { G.bossPhase = 1; showMsg('⚡ BOSS ENRAGED', '#ff3050'); }
                if (G.bossHp <= 0) defeatBoss();
                return false;
            }
        }
        for (let i = G.enemies.length - 1; i >= 0; i--) {
            const e = G.enemies[i]; if (e.dead) continue;
            if (b.x > e.x && b.x < e.x + 24 && b.y > e.y && b.y < e.y + 24) {
                e.hp--;
                if (e.hp <= 0) {
                    expl(e.x, e.y);
                    tryDropPU(e.x, e.y);
                    e.dead = true;
                    e.el.remove();
                    G.score += e.sc;
                    G.coins += e.cn;

                    // MODIFIKASI: Hanya hitung kill jika Boss belum aktif dan bukan berasal dari minion Boss
                    if (!G.bossActive && !e.minion) {
                        G.enemiesKilledThisLevel++;
                    }

                    saveProgress();
                    updHUD();
                    G.enemies.splice(i, 1);
                }
                b.dead = true; b.el.remove(); return false;
            }
        }
        return true;
    });
}

// MODIFIKASI: Mendukung kalkulasi pergerakan menyamping (b.dx) untuk tembakan menyebar musuh
function moveEBullets() {
    G.ebullets = G.ebullets.filter(b => {
        if (b.dead) { b.el.remove(); return false; }
        b.y += b.dy;
        b.x += b.dx;
        b.el.style.top = b.y + 'px';
        b.el.style.left = b.x + 'px';

        if (b.y > 640 || b.x < -10 || b.x > 410) { b.el.remove(); return false; }
        if (b.x > G.px && b.x < G.px + 28 && b.y > G.py && b.y < G.py + 28) {
            b.el.remove();
            if (G.shield) { deactivPU('shield'); showMsg('🛡 Shield blocked!', '#00ccff'); }
            else loseHP();
            return false;
        }
        return true;
    });
}

// MODIFIKASI: Implementasi variasi tembakan senjata musuh biasa
function moveEnemies() {
    G.enemies = G.enemies.filter(e => {
        if (e.dead) { e.el.remove(); return false; }
        e.y += e.spd; e.el.style.top = e.y + 'px'; e.x = parseFloat(e.el.style.left);

        // Logika Menembak Musuh
        if (e.weapon) {
            e.stimer++;

            // Aturan penembakan berdasarkan tipe senjata musuh
            if (e.weapon === 'single' && e.stimer > 70) {
                e.stimer = 0;
                mkEBullet(e.x + 10, e.y + 22, 0, 4);
            }
            else if (e.weapon === 'double' && e.stimer > 75) {
                e.stimer = 0;
                mkEBullet(e.x + 2, e.y + 22, 0, 4.2);
                mkEBullet(e.x + 18, e.y + 22, 0, 4.2);
            }
            else if (e.weapon === 'spread' && e.stimer > 85) { // TEMBAKAN AREA
                e.stimer = 0;
                mkEBullet(e.x + 10, e.y + 22, -1.2, 3.5); // Kiri miring
                mkEBullet(e.x + 10, e.y + 22, 0, 4);    // Tengah lurus
                mkEBullet(e.x + 10, e.y + 22, 1.2, 3.5);  // Kanan miring
            }
            else if (e.weapon === 'laser' && e.stimer > 90) { // TEMBAKAN LASER CEPAT BERUNTUN
                e.stimer = 0;
                // Menembakkan 2 peluru super cepat berurutan dengan jeda singkat
                mkEBullet(e.x + 10, e.y + 22, 0, 7.5, true);
                setTimeout(() => {
                    if (G.running && !G.over && !e.dead) {
                        mkEBullet(e.x + 10, e.y + 22, 0, 7.5, true);
                    }
                }, 140);
            }
        }

        if (e.y > 640) { e.el.remove(); return false; }
        if (e.x > G.px - 18 && e.x < G.px + 28 && e.y > G.py - 10 && e.y < G.py + 28) {
            expl(e.x, e.y); e.el.remove();
            if (G.shield) { deactivPU('shield'); showMsg('🛡 Shield blocked!', '#00ccff'); }
            else loseHP();
            return false;
        }
        return true;
    });
}

function movePUDrops() {
    G.pudrops = G.pudrops.filter(p => {
        if (p.dead) { p.el.remove(); return false; }
        p.y += 1.3; p.el.style.top = p.y + 'px';
        if (p.y > 640) { p.el.remove(); return false; }
        return true;
    });
}

function checkPUPickup() {
    G.pudrops = G.pudrops.filter(p => {
        if (p.x > G.px - 16 && p.x < G.px + 28 && p.y > G.py - 16 && p.y < G.py + 28) {
            activPU(p.type, 8); p.dead = true; p.el.remove(); return false;
        }
        return true;
    });
}

// MODIFIKASI: Boss terpicu secara adil berdasarkan pencapaian jumlah musuh hancur di level tersebut
function checkBossTrigger() {
    if (G.enemiesKilledThisLevel >= G.enemiesRequiredForBoss && !G.bossActive && !G.bossTriggered[G.level]) {
        G.bossTriggered[G.level] = true;

        // Bersihkan seluruh sisa musuh biasa yang masih ada di layar sebelum memanggil Boss
        G.enemies.forEach(e => { if (!e.dead) { e.dead = true; e.el.remove(); } });
        G.enemies = [];

        spawnBoss(G.level);
    }
}

function loseHP() {
    G.hp--; renderHP();
    ga.style.outline = '3px solid #ff2040';
    setTimeout(() => ga.style.outline = 'none', 300);
    if (G.hp <= 0) endGame();
}

function endGame() {
    G.over = true; G.running = false;
    BGM.pause();
    clearInterval(G.spawnInt); clearInterval(G.loopInt); clearInterval(G.bossMvInt); clearInterval(G.bossMnInt);
    if (G.score > G.highScore) G.highScore = G.score;
    saveProgress();
    document.getElementById('endScore').textContent = 'Score: ' + G.score + ' | High Score: ' + G.highScore + ' | Coins: ' + G.coins;
    document.getElementById('endOv').classList.add('show');
}

function startGame() {
    document.getElementById('startOv').classList.remove('show');
    G.running = true; G.over = false; G.score = 0; G.level = 1; G.hp = 10; G.px = 185; G.py = 560;
    G.bossActive = false; G.bossTriggered = {}; G.enemiesKilledThisLevel = 0;

    // === MAINKAN MUSIK LATAR ===
    BGM.currentTime = 0; // Ulang musik dari awal
    BGM.play().catch(err => console.log("BGM ditahan browser sebelum interaksi:", err));
    // ===========================

    G.enemies.forEach(e => e.el.remove()); G.bullets.forEach(b => b.el.remove());
    G.ebullets.forEach(b => b.el.remove()); G.pudrops.forEach(p => p.el.remove());
    G.enemies = []; G.bullets = []; G.ebullets = []; G.pudrops = [];

    clearInterval(G.spawnInt); clearInterval(G.loopInt); clearInterval(G.bossMvInt); clearInterval(G.bossMnInt);
    document.getElementById('bossSec').style.display = 'none';
    document.getElementById('levelDisp').textContent = G.level;

    renderPlayer(); renderHP(); updHUD();
    G.spawnInt = setInterval(() => { if (!G.bossActive) spawnEnemy(); }, 900);
    G.loopInt = setInterval(gameLoop, 16);
}

function activPU(type, dur) {
    clearInterval(G.puI[type]); G.puT[type] = dur;
    document.getElementById('pt-' + type).classList.add('on');
    document.getElementById('bs-' + type).classList.add('on');
    if (type === 'double') G.double = true;
    if (type === 'rapid') G.rapid = true;
    if (type === 'shield') G.shield = true;
    if (type === 'triple') { G.triple = true; G.double = false; }
    showMsg({ double: '⚡ DOUBLE!', rapid: '💥 RAPID!', shield: '🛡 SHIELD!', triple: '🌟 TRIPLE!' }[type], '#00cc66');
    G.puI[type] = setInterval(() => {
        G.puT[type]--;
        document.getElementById('bt-' + type).textContent = G.puT[type] + 's';
        if (G.puT[type] <= 0) deactivPU(type);
    }, 1000);
}

function deactivPU(type) {
    clearInterval(G.puI[type]); G.puT[type] = 0;
    document.getElementById('pt-' + type).classList.remove('on');
    document.getElementById('bs-' + type).classList.remove('on');
    document.getElementById('bt-' + type).textContent = '-';
    if (type === 'double') G.double = false;
    if (type === 'rapid') G.rapid = false;
    if (type === 'shield') G.shield = false;
    if (type === 'triple') { G.triple = false; }
}

function expl(x, y) {
    const el = document.createElement('div'); el.className = 'expl';
    el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.position = 'absolute';
    el.textContent = ['💥', '✨', '🔥'][Math.floor(Math.random() * 3)];
    playSound('assets/explode.mp3', 0.4);
    ga.appendChild(el); setTimeout(() => el.remove(), 350);
}

function updHUD() {
    document.getElementById('scoreDisp').textContent = G.score;
    document.getElementById('coinsDisp').textContent = G.coins;
    document.getElementById('levelDisp').textContent = G.level;
    document.getElementById('spCoins').textContent = G.coins;
}

let bt, mt;
function showBanner(t, c) {
    const el = document.getElementById('banner');
    el.textContent = t; el.style.color = c || '#ffaa00'; el.style.display = 'block';
    clearTimeout(bt); bt = setTimeout(() => el.style.display = 'none', 2400);
}

function showMsg(t, c) {
    const el = document.getElementById('msg');
    el.textContent = t; el.style.color = c || '#00cc66'; el.style.display = 'block';
    clearTimeout(mt); mt = setTimeout(() => el.style.display = 'none', 1400);
}

let shopOpen = false;
function toggleShop() {
    shopOpen = !shopOpen;
    const sp = document.getElementById('shopPanel');
    const rp = document.getElementById('rp');
    if (shopOpen) {
        document.getElementById('spCoins').textContent = G.coins;
        buildShop();
        sp.classList.add('open');
        // rp.style.visibility = 'hidden'; // ◄ HAPUS ATAU BERI DOSGARI (COMMENT) PADA BARIS INI
    }
    else {
        sp.classList.remove('open');
        // rp.style.visibility = 'visible'; // ◄ HAPUS ATAU BERI DOSGARI (COMMENT) PADA BARIS INI
    }
}

function buildShop() {
    const skinsDiv = document.getElementById('spSkins');
    skinsDiv.innerHTML = '';
    SKINS.forEach(s => {
        const div = document.createElement('div');
        div.className = 'si' + (G.skin === s.id ? ' sel' : '') + (G.ownedSkins.includes(s.id) ? ' owned' : '');
        div.onclick = () => buySkin(s);
        div.innerHTML = `<div class="si-ico">${s.ico}</div><div class="si-info"><div class="si-name">${s.name}</div><div class="si-cost ${s.cost === 0 ? 'free' : ''}">${G.ownedSkins.includes(s.id) ? (G.skin === s.id ? 'EQUIPPED' : 'OWNED') : '🪙 ' + s.cost}</div></div>`;
        skinsDiv.appendChild(div);
    });

    const puDiv = document.getElementById('spPU');
    puDiv.innerHTML = '';
    SHOP_PU.forEach(p => {
        const div = document.createElement('div');
        div.className = 'si';
        div.onclick = () => buyPU(p);
        div.innerHTML = `<div class="si-ico">${p.ico}</div><div class="si-info"><div class="si-name">${p.name}</div><div class="si-cost">🪙 ${p.cost}</div></div>`;
        puDiv.appendChild(div);
    });
}

function buySkin(s) {
    // Jika sudah punya, langsung pakai skinnya
    if (G.ownedSkins.includes(s.id)) {
        G.skin = s.id;
        saveProgress();
        buildShop();
        renderPlayer(); // Langsung ganti pesawat pemain di layar game
        return;
    }

    // Jika belum punya dan koin cukup
    if (G.coins >= s.cost) {
        G.coins -= s.cost;
        G.ownedSkins.push(s.id);
        G.skin = s.id;

        saveProgress(); // Menyimpan pembelian & skin aktif ke Local Storage
        updHUD(); // Memperbarui jumlah koin di sidebar kiri permainan
        buildShop();
        renderPlayer();
        showMsg('🚀 SKIN ACTIVATED!', '#ffaa00');
    }
    else {
        showMsg('❌ NOT ENOUGH COINS', '#ff3050');
    }
}

function buyPU(p) {
    if (G.coins >= p.cost) { G.coins -= p.cost; saveProgress(); updHUD(); activPU(p.id, p.dur); showMsg('🛒 PURCHASED ' + p.name, '#00cc66'); }
    else { showMsg('❌ NOT ENOUGH COINS', '#ff3050'); }
}