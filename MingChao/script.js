(function() {
    "use strict";

    /* ================= 用户系统 ================= */
    const USERS_KEY = "wuwa_users_v1";
    const SESSION_KEY = "wuwa_session_user";
    const LAST_CRED_KEY = "wuwa_last_credentials";

    const seedUsers = [
        { username: "admin", password: "wuwa2026", role: "admin", nickname: "站长" }
    ];

    let users = [];
    let currentUser = null;

    function loadUsers() {
        try {
            const raw = localStorage.getItem(USERS_KEY);
            if (raw) {
                const arr = JSON.parse(raw);
                if (Array.isArray(arr) && arr.length) return arr;
            }
        } catch (e) {}
        const seed = seedUsers.map(u => ({...u}));
        try { localStorage.setItem(USERS_KEY, JSON.stringify(seed)); } catch (e) {}
        return seed;
    }

    function saveUsers() {
        try { localStorage.setItem(USERS_KEY, JSON.stringify(users)); } catch (e) {}
    }

    function isAdmin() {
        return !!(currentUser && currentUser.role === "admin");
    }

    function loadSession() {
        try {
            const s = sessionStorage.getItem(SESSION_KEY);
            if (s) {
                const u = JSON.parse(s);
                const found = users.find(x => x.username === u.username);
                if (found) {
                    currentUser = {
                        username: found.username,
                        role: found.role,
                        nickname: found.nickname || found.username
                    };
                    return true;
                }
            }
        } catch (e) {}
        return false;
    }

    function saveSession(user) {
        try {
            sessionStorage.setItem(SESSION_KEY, JSON.stringify({ username: user.username }));
        } catch (e) {}
    }

    function clearSession() {
        try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
    }

    function saveLastCredentials(username, password) {
        try {
            localStorage.setItem(LAST_CRED_KEY, JSON.stringify({ username, password }));
        } catch (e) {}
    }

    function loadLastCredentials() {
        try {
            const raw = localStorage.getItem(LAST_CRED_KEY);
            if (raw) return JSON.parse(raw);
        } catch (e) {}
        return null;
    }

    const authOverlay = document.getElementById("authOverlay");

    function showAuthOverlay() {
        authOverlay.classList.remove("hidden");
        fillLastCredentials();
        switchAuthTab("login");
    }

    function hideAuthOverlay() {
        authOverlay.classList.add("hidden");
    }

    function fillLastCredentials() {
        const cred = loadLastCredentials();
        if (cred && cred.username) {
            document.getElementById("loginUsername").value = cred.username;
            document.getElementById("loginPassword").value = cred.password || "";
        }
    }

    function switchAuthTab(tab) {
        document.querySelectorAll(".auth-tab").forEach(t => {
            t.classList.toggle("active", t.dataset.tab === tab);
        });
        const loginForm = document.getElementById("loginForm");
        const registerForm = document.getElementById("registerForm");
        if (tab === "login") {
            loginForm.style.display = "";
            registerForm.style.display = "none";
        } else {
            loginForm.style.display = "none";
            registerForm.style.display = "";
        }
    }

    document.querySelectorAll(".auth-tab").forEach(tab => {
        tab.addEventListener("click", () => switchAuthTab(tab.dataset.tab));
    });

    document.getElementById("loginForm").addEventListener("submit", e => {
        e.preventDefault();
        const username = document.getElementById("loginUsername").value.trim();
        const password = document.getElementById("loginPassword").value;
        if (!username || !password) return;

        const found = users.find(u => u.username.toLowerCase() === username.toLowerCase());
        if (!found) {
            alert("用户不存在，请先注册");
            return;
        }
        if (found.password !== password) {
            alert("密码错误");
            return;
        }

        currentUser = {
            username: found.username,
            role: found.role,
            nickname: found.nickname || found.username
        };
        saveSession(currentUser);
        saveLastCredentials(username, password);
        hideAuthOverlay();
        updateUserUI();
        render();
    });

    document.getElementById("registerForm").addEventListener("submit", e => {
        e.preventDefault();
        const username = document.getElementById("regUsername").value.trim();
        const password = document.getElementById("regPassword").value;
        const password2 = document.getElementById("regPassword2").value;

        if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) {
            alert("用户名需为 3-20 位字母、数字或下划线");
            return;
        }
        if (password.length < 4) {
            alert("密码至少 4 位");
            return;
        }
        if (password !== password2) {
            alert("两次输入的密码不一致");
            return;
        }
        if (users.some(u => u.username.toLowerCase() === username.toLowerCase())) {
            alert("用户名已被注册，请换一个");
            return;
        }

        const newUser = {
            username,
            password,
            role: "customer",
            nickname: username
        };
        users.push(newUser);
        saveUsers();

        // 注册后自动登录
        currentUser = {
            username: newUser.username,
            role: newUser.role,
            nickname: newUser.nickname
        };
        saveSession(currentUser);
        saveLastCredentials(username, password);
        hideAuthOverlay();
        updateUserUI();
        render();

        document.getElementById("registerForm").reset();
    });

    document.getElementById("logoutBtn").addEventListener("click", () => {
        if (!confirm("确定退出登录吗？")) return;
        clearSession();
        currentUser = null;
        updateUserUI();
        viewRoot.innerHTML = "";
        showAuthOverlay();
    });

    function updateUserUI() {
        const badge = document.getElementById("userBadge");
        const addBtn = document.getElementById("btnAdd");
        if (!badge) return;

        if (!currentUser) {
            badge.textContent = "未登录";
            badge.classList.remove("owner");
            if (addBtn) addBtn.style.display = "none";
            return;
        }

        if (isAdmin()) {
            badge.textContent = "管理员 · " + currentUser.username;
            badge.classList.add("owner");
            if (addBtn) addBtn.style.display = "";
        } else {
            badge.textContent = "用户 · " + currentUser.username;
            badge.classList.remove("owner");
            if (addBtn) addBtn.style.display = "none";
        }
    }

    /* ================= 数据种子 ================= */
    const seedCharacters = [
        { id:"feixue", name:"绯雪", role:"main", tier:"T0.5", img:"", video:"", hasImg:false, hasVideo:false,
          echo:"雪落无声之愿五件套", team:"绯琳千（绯雪+琳奈+千咲）", weapon:"专武灼霜必备",
          tags:["冷凝主C","太刀","霜渐效应","T0.5"] },
        { id:"aemeath", name:"爱弥斯", role:"main", tier:"T0", img:"", video:"", hasImg:false, hasVideo:false,
          echo:"长路启航之星五件套", team:"爱琳莫（震谐队）/ 三火队", weapon:"专武优先，暴击暴伤词条",
          tags:["热熔主C","双形态","震谐","T0"] },
        { id:"cartethyia", name:"卡提希娅", role:"main", tier:"T0", img:"", video:"", hasImg:false, hasVideo:false,
          echo:"愿戴荣光之旅五件套", team:"卡夏千 / 卡散千", weapon:"专武提升显著",
          tags:["气动主C","风蚀","上限高","T0"] },
        { id:"lynne", name:"琳奈", role:"sub", tier:"T0", img:"", video:"", hasImg:false, hasVideo:false,
          echo:"轻云出月五件套（通用）/ 逆光跃彩之约", team:"日月琳 / 爱琳莫 / 绯琳千", weapon:"专武优先，四星过渡",
          tags:["泛用副C","全增伤","解放拐","T0"] },
        { id:"shorekeeper", name:"守岸人", role:"support", tier:"T0", img:"", video:"", hasImg:false, hasVideo:false,
          echo:"隐世回光五件套；毕业：生命50000+，共鸣效率230%+", team:"几乎适配所有队伍", weapon:"",
          tags:["通用奶妈","暴击加成","T0"] },
        { id:"augusta", name:"奥古斯塔", role:"main", tier:"T0", img:"", video:"", hasImg:false, hasVideo:false,
          echo:"对应属性套43311", team:"奥古斯塔+尤诺+琳奈（新日月队）", weapon:"专武 > 常驻五星",
          tags:["日月队","爆发主C","T0"] },
        { id:"iuno", name:"尤诺", role:"sub", tier:"T0", img:"", video:"", hasImg:false, hasVideo:false,
          echo:"轻云出月 / 属性套", team:"奥古斯塔+尤诺+琳奈", weapon:"专武优先",
          tags:["日月队","谕女","副C","T0"] },
        { id:"phrolova", name:"弗洛洛", role:"main", tier:"T0", img:"", video:"", hasImg:false, hasVideo:false,
          echo:"湮灭套43311", team:"弗洛洛+坎特蕾拉+守岸人", weapon:"专武优先，暴伤建议270%+",
          tags:["暗队","常青树","大世界","T0"] },
        { id:"lily", name:"莉莉", role:"support", tier:"T0", img:"", video:"", hasImg:false, hasVideo:false,
          echo:"辅助套；注意：能量需求260%+", team:"Unison队 / 通用辅助", weapon:"",
          tags:["3.8新辅","Unison","T0"] },
        { id:"sigrika", name:"西格莉卡", role:"main", tier:"T0", img:"", video:"", hasImg:false, hasVideo:false,
          echo:"听唤语义之愿", team:"气动队 / 海墟特化", weapon:"专武优先",
          tags:["气动主C","海墟真神","T0"] },
        { id:"qiuyuan", name:"秋原", role:"sub", tier:"T0", img:"", video:"", hasImg:false, hasVideo:false,
          echo:"属性套 / 轻云", team:"Unison体系", weapon:"专武优先",
          tags:["电系副C","Unison","T0"] },
        { id:"camellya", name:"椿", role:"main", tier:"T1", img:"", video:"", hasImg:false, hasVideo:false,
          echo:"湮灭套43311", team:"椿散守 / 椿洛维", weapon:"专武优先",
          tags:["近战大C","旋转输出","T1"] },
        { id:"jinhsi", name:"今汐", role:"main", tier:"T1", img:"", video:"", hasImg:false, hasVideo:false,
          echo:"浮星祛暗五件套", team:"今汐+折枝+维里奈", weapon:"专武毕业暴击65-80%",
          tags:["衍射主C","对单极强","T1"] },
        { id:"verina", name:"维里奈", role:"support", tier:"T1", img:"", video:"", hasImg:false, hasVideo:false,
          echo:"隐世回光五件套；特点：延奏增伤 + 复活甲", team:"通用治疗位", weapon:"",
          tags:["衍射奶妈","增伤","T1"] },
        { id:"sanhua", name:"散华", role:"sub", tier:"T1", img:"", video:"", hasImg:false, hasVideo:false,
          echo:"轻云出月五件套；六命全队加攻", team:"通用副C / 新手过渡", weapon:"",
          tags:["四星战神","冰系副C","T1"] },
        { id:"zani", name:"赞妮", role:"main", tier:"T1", img:"", video:"", hasImg:false, hasVideo:false,
          echo:"命理崩毁之弦", team:"赞菲守 / 赞菲光", weapon:"专武优先",
          tags:["光噪主C","T1"] }
    ];

    let characters = [];
    let roleFilter = "all";
    let tierFilter = "all";
    let searchQuery = "";
    let currentView = "chars";

    const STORAGE_KEY = "wuwa_guide_characters_v1";

    /* ================= IndexedDB ================= */
    const DB_NAME = "wuwa_media_db";
    const STORE = "media";
    let dbPromise = null;

    function openDB() {
        if (!dbPromise) {
            dbPromise = new Promise((resolve, reject) => {
                if (!window.indexedDB) { reject(new Error("当前浏览器不支持 IndexedDB")); return; }
                const req = indexedDB.open(DB_NAME, 1);
                req.onupgradeneeded = () => {
                    const db = req.result;
                    if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
                };
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => reject(req.error || new Error("IndexedDB 打开失败"));
            });
        }
        return dbPromise;
    }

    async function mediaSet(key, blob) {
        const db = await openDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE, "readwrite");
            tx.objectStore(STORE).put(blob, key);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    }

    async function mediaGet(key) {
        const db = await openDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE, "readonly");
            const req = tx.objectStore(STORE).get(key);
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    }

    async function mediaDel(key) {
        const db = await openDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE, "readwrite");
            tx.objectStore(STORE).delete(key);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    }

    const urlCache = new Map();

    function invalidateMediaUrl(id, type) {
        const k = id + ":" + type;
        if (urlCache.has(k)) {
            try { URL.revokeObjectURL(urlCache.get(k)); } catch (e) {}
            urlCache.delete(k);
        }
    }

    async function loadMediaUrl(id, type) {
        const k = id + ":" + type;
        if (urlCache.has(k)) return;
        try {
            const blob = await mediaGet(k);
            if (blob) urlCache.set(k, URL.createObjectURL(blob));
        } catch (e) {}
    }

    async function ensureMediaUrls(list) {
        const tasks = [];
        for (const c of list) {
            if (c.hasImg) tasks.push(loadMediaUrl(c.id, "img"));
            if (c.hasVideo) tasks.push(loadMediaUrl(c.id, "video"));
        }
        await Promise.all(tasks);
    }

    /* ================= 数据迁移 / 存取 ================= */
    function migrateChar(c) {
        if (!c) return c;
        if (!c.echo && !c.team && c.desc) {
            const parts = String(c.desc).split(/[｜|]/).map(s => s.trim()).filter(Boolean);
            let echo = "", team = "", weapon = "";
            const rest = [];
            parts.forEach(p => {
                if (/^声骸[:：]/.test(p)) echo = p.replace(/^声骸[:：]\s*/, "");
                else if (/^配队[:：]/.test(p)) team = p.replace(/^配队[:：]\s*/, "");
                else if (/^武器[:：]/.test(p)) weapon = p.replace(/^武器[:：]\s*/, "");
                else rest.push(p);
            });
            if (!echo && !team && !weapon) echo = c.desc;
            else if (rest.length) echo = (echo ? echo + "；" : "") + rest.join("；");
            c.echo = echo; c.team = team; c.weapon = weapon;
            delete c.desc;
        }
        if (typeof c.echo !== "string") c.echo = "";
        if (typeof c.team !== "string") c.team = "";
        if (typeof c.weapon !== "string") c.weapon = "";
        if (typeof c.img !== "string") c.img = "";
        if (typeof c.video !== "string") c.video = "";
        if (typeof c.hasImg !== "boolean") c.hasImg = false;
        if (typeof c.hasVideo !== "boolean") c.hasVideo = false;
        return c;
    }

    function loadFromStorage() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    characters = parsed.map(migrateChar);
                    saveToStorage();
                    return;
                }
            }
        } catch (e) {}
        characters = seedCharacters.map(c => ({...c}));
        saveToStorage();
    }

    function saveToStorage() {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(characters)); } catch (e) {}
    }

    function roleLabel(role) {
        return role === "main" ? "主C" : role === "sub" ? "副C" : "辅助";
    }

    function tierClass(tier) {
        const t = String(tier || "").toUpperCase();
        if (t === "T0") return "t0";
        if (t === "T0.5") return "t05";
        if (t === "T1") return "t1";
        if (t === "T2") return "t2";
        if (t === "T3") return "t3";
        if (t === "T4") return "t4";
        if (t === "T5") return "t5";
        return "t2";
    }

    function getFiltered() {
        return characters.filter(c => {
            if (roleFilter !== "all" && c.role !== roleFilter) return false;
            if (tierFilter !== "all") {
                const ct = String(c.tier || "").toUpperCase();
                const ft = String(tierFilter).toUpperCase();
                if (ct !== ft) return false;
            }
            if (searchQuery) {
                const q = searchQuery.toLowerCase();
                const haystack = [
                    c.name, roleLabel(c.role),
                    c.echo, c.team, c.weapon,
                    (c.tags || []).join(" ")
                ].join(" ").toLowerCase();
                if (!haystack.includes(q)) return false;
            }
            return true;
        });
    }

    function escapeHtml(s) {
        return String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
    }
    function escapeAttr(s) {
        return escapeHtml(s).replace(/`/g, "&#96;");
    }
    function formatSize(bytes) {
        if (bytes < 1024) return bytes + " B";
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
        if (bytes < 1024 * 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + " MB";
        return (bytes / 1024 / 1024 / 1024).toFixed(2) + " GB";
    }

    const viewRoot = document.getElementById("viewRoot");

    function ownerActionsHtml(id) {
        if (!isAdmin()) return "";
        return `<div class="char-actions">
            <button type="button" class="edit-btn" data-id="${escapeAttr(id)}">编辑</button>
            <button type="button" class="danger delete-btn" data-id="${escapeAttr(id)}">删除</button>
        </div>`;
    }

    let renderToken = 0;

    async function render() {
        if (!currentUser) return;

        const token = ++renderToken;
        const list = getFiltered();
        await ensureMediaUrls(list);
        if (token !== renderToken) return;
        if (currentView === "chars") renderChars(list);
        else if (currentView === "echoes") renderEchoes(list);
        else if (currentView === "teams") renderTeams(list);
        else renderVideos(list);
        bindCardEvents();
    }

    function getImgSrc(c) {
        if (c.hasImg) {
            const u = urlCache.get(c.id + ":img");
            if (u) return u;
        }
        if (c.img) return c.img;
        return "";
    }

    function getVideoSrc(c) {
        if (c.hasVideo) {
            const u = urlCache.get(c.id + ":video");
            if (u) return u;
        }
        if (c.video) return c.video;
        return "";
    }

    function renderChars(list) {
        if (list.length === 0) {
            viewRoot.innerHTML = `<div class="char-grid"><div class="empty-state">没有匹配的角色。${isAdmin() ? '试试调整搜索词或筛选条件，或者点击“添加角色”扩充图鉴。' : '试试调整搜索词或筛选条件。'}</div></div>`;
            return;
        }
        const html = list.map(c => {
            const imgSrc = getImgSrc(c);
            const videoSrc = getVideoSrc(c);

            const imgHtml = imgSrc
                ? `<img src="${escapeAttr(imgSrc)}" alt="${escapeAttr(c.name)}" loading="lazy" onerror="this.style.display='none'; this.parentNode.querySelector('.placeholder')?.remove(); this.parentNode.insertAdjacentHTML('beforeend','<div class=\\'placeholder\\'>?</div>')">`
                : '<div class="placeholder">?</div>';

            const playBtn = videoSrc
                ? `<button type="button" class="play-btn" data-id="${escapeAttr(c.id)}" title="播放视频">▶</button>`
                : '';

            const tagsHtml = (c.tags || []).map(t => `<span>${escapeHtml(t)}</span>`).join("");
            const weaponVal = c.weapon ? escapeHtml(c.weapon) : "—";

            return `
            <article class="char-card" data-id="${escapeAttr(c.id)}">
                <div class="char-visual">
                    ${imgHtml}
                    ${playBtn}
                    <span class="char-tier-badge ${tierClass(c.tier)}">${escapeHtml(c.tier || "—")}</span>
                </div>
                <div class="char-body">
                    <div class="char-head">
                        <span class="char-name">${escapeHtml(c.name)}</span>
                        <span class="char-role ${c.role}">${roleLabel(c.role)}</span>
                    </div>
                    <div class="char-meta">
                        <div class="row"><span class="key">武器</span><span class="val ${c.weapon ? '' : 'empty'}">${weaponVal}</span></div>
                    </div>
                    <div class="char-tags">${tagsHtml}</div>
                    ${ownerActionsHtml(c.id)}
                </div>
            </article>`;
        }).join("");
        viewRoot.innerHTML = `<div class="char-grid">${html}</div>`;
    }

    function renderEchoes(list) {
        if (list.length === 0) {
            viewRoot.innerHTML = '<div class="info-grid"><div class="empty-state">没有匹配的声骸方案。试试调整搜索或筛选条件。</div></div>';
            return;
        }
        const html = list.map(c => {
            const avatarSrc = getImgSrc(c);
            const avatar = avatarSrc
                ? `<img src="${escapeAttr(avatarSrc)}" alt="${escapeAttr(c.name)}" loading="lazy" onerror="this.style.display='none'; this.parentNode.textContent='${escapeAttr((c.name || "?").slice(0, 1))}'">`
                : escapeHtml((c.name || "?").slice(0, 1));
            return `
            <article class="info-card" data-id="${escapeAttr(c.id)}">
                <div class="info-head">
                    <div class="info-avatar">${avatar}</div>
                    <div class="info-title">
                        <div class="name-row">
                            <span class="char-name">${escapeHtml(c.name)}</span>
                            <span class="char-role ${c.role}">${roleLabel(c.role)}</span>
                        </div>
                    </div>
                    <span class="char-tier-badge ${tierClass(c.tier)}">${escapeHtml(c.tier || "—")}</span>
                </div>
                <div class="info-content">
                    <div class="info-label">声骸方案</div>
                    <div class="info-text ${c.echo ? '' : 'empty'}">${c.echo ? escapeHtml(c.echo) : "暂无声骸方案"}</div>
                </div>
                ${ownerActionsHtml(c.id)}
            </article>`;
        }).join("");
        viewRoot.innerHTML = `<div class="info-grid">${html}</div>`;
    }

    function renderTeams(list) {
        if (list.length === 0) {
            viewRoot.innerHTML = '<div class="info-grid"><div class="empty-state">没有匹配的配队方案。试试调整搜索或筛选条件。</div></div>';
            return;
        }
        const html = list.map(c => {
            const avatarSrc = getImgSrc(c);
            const avatar = avatarSrc
                ? `<img src="${escapeAttr(avatarSrc)}" alt="${escapeAttr(c.name)}" loading="lazy" onerror="this.style.display='none'; this.parentNode.textContent='${escapeAttr((c.name || "?").slice(0, 1))}'">`
                : escapeHtml((c.name || "?").slice(0, 1));
            return `
            <article class="info-card" data-id="${escapeAttr(c.id)}">
                <div class="info-head">
                    <div class="info-avatar">${avatar}</div>
                    <div class="info-title">
                        <div class="name-row">
                            <span class="char-name">${escapeHtml(c.name)}</span>
                            <span class="char-role ${c.role}">${roleLabel(c.role)}</span>
                        </div>
                    </div>
                    <span class="char-tier-badge ${tierClass(c.tier)}">${escapeHtml(c.tier || "—")}</span>
                </div>
                <div class="info-content">
                    <div class="info-label team-label">配队方案</div>
                    <div class="info-text ${c.team ? '' : 'empty'}">${c.team ? escapeHtml(c.team) : "暂无配队方案"}</div>
                </div>
                ${ownerActionsHtml(c.id)}
            </article>`;
        }).join("");
        viewRoot.innerHTML = `<div class="info-grid">${html}</div>`;
    }

    function renderVideos(list) {
        const withVideo = list.filter(c => getVideoSrc(c));
        if (withVideo.length === 0) {
            const hint = isAdmin()
                ? "在「角色图鉴」中编辑任意角色，上传本地视频或填写视频 URL 后，这里就会显示。"
                : "当前没有可展示的视频。管理员可在角色图鉴中上传。";
            viewRoot.innerHTML = `
                <div class="video-grid">
                    <div class="empty-state">
                        还没有可展示的视频。<br>${hint}
                        <br>
                        <button type="button" class="empty-action" id="gotoCharsBtn">去角色图鉴</button>
                    </div>
                </div>`;
            const gotoBtn = document.getElementById("gotoCharsBtn");
            if (gotoBtn) {
                gotoBtn.addEventListener("click", () => {
                    document.querySelectorAll(".view-tab").forEach(b => b.classList.remove("active"));
                    const t = document.querySelector('.view-tab[data-view="chars"]');
                    if (t) t.classList.add("active");
                    currentView = "chars";
                    render();
                });
            }
            return;
        }

        const html = withVideo.map(c => {
            const src = getVideoSrc(c);
            const sourceLabel = c.hasVideo ? "本地视频" : "外链视频";
            const sourceClass = c.hasVideo ? "" : "external";
            return `
            <article class="video-card" data-id="${escapeAttr(c.id)}">
                <div class="video-wrap">
                    <video src="${escapeAttr(src)}" preload="metadata" playsinline muted></video>
                    <button type="button" class="video-play-overlay" data-id="${escapeAttr(c.id)}" title="播放视频">
                        <span class="icon">▶</span>
                    </button>
                    <span class="char-tier-badge ${tierClass(c.tier)}">${escapeHtml(c.tier || "—")}</span>
                </div>
                <div class="video-info">
                    <div class="video-head">
                        <span class="char-name">${escapeHtml(c.name)}</span>
                        <span class="char-role ${c.role}">${roleLabel(c.role)}</span>
                    </div>
                    <div class="video-source ${sourceClass}">${sourceLabel}</div>
                    ${ownerActionsHtml(c.id)}
                </div>
            </article>`;
        }).join("");
        viewRoot.innerHTML = `<div class="video-grid">${html}</div>`;
    }

    function bindCardEvents() {
        if (isAdmin()) {
            viewRoot.querySelectorAll(".edit-btn").forEach(btn => {
                btn.addEventListener("click", () => openModal(btn.dataset.id));
            });

            viewRoot.querySelectorAll(".delete-btn").forEach(btn => {
                btn.addEventListener("click", async () => {
                    if (!isAdmin()) return;
                    if (!confirm("确定删除这个角色吗？已上传的图片和视频也会一并删除。")) return;
                    const id = btn.dataset.id;
                    const c = characters.find(x => x.id === id);
                    try {
                        if (c && c.hasImg) { await mediaDel(id + ":img"); invalidateMediaUrl(id, "img"); }
                        if (c && c.hasVideo) { await mediaDel(id + ":video"); invalidateMediaUrl(id, "video"); }
                    } catch (e) {}
                    characters = characters.filter(x => x.id !== id);
                    saveToStorage();
                    render();
                });
            });
        }

        viewRoot.querySelectorAll(".play-btn, .video-play-overlay").forEach(btn => {
            btn.addEventListener("click", (e) => {
                e.stopPropagation();
                const c = characters.find(x => x.id === btn.dataset.id);
                if (!c) return;
                const src = getVideoSrc(c);
                if (src) openVideo(src);
            });
        });
    }

    document.getElementById("searchInput").addEventListener("input", e => {
        searchQuery = e.target.value.trim();
        render();
    });

    document.getElementById("filterPills").addEventListener("click", e => {
        const btn = e.target.closest(".filter-pill");
        if (!btn) return;
        document.querySelectorAll(".filter-pill").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        roleFilter = btn.dataset.filter;
        render();
    });

    document.getElementById("tierFilter").addEventListener("change", e => {
        tierFilter = e.target.value;
        render();
    });

    document.getElementById("viewTabs").addEventListener("click", e => {
        const btn = e.target.closest(".view-tab");
        if (!btn) return;
        document.querySelectorAll(".view-tab").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        currentView = btn.dataset.view;
        render();
    });

    const overlay = document.getElementById("modalOverlay");
    const modalTitle = document.getElementById("modalTitle");
    const form = document.getElementById("charForm");

    const fImgFile = document.getElementById("fImgFile");
    const fVideoFile = document.getElementById("fVideoFile");
    const imgFileHint = document.getElementById("imgFileHint");
    const videoFileHint = document.getElementById("videoFileHint");
    const imgPreview = document.getElementById("imgPreview");
    const btnClearImgFile = document.getElementById("btnClearImgFile");
    const btnClearVideoFile = document.getElementById("btnClearVideoFile");

    let pendingImgFile = null;
    let pendingVideoFile = null;
    let removeImg = false;
    let removeVideo = false;

    function resetFileState() {
        pendingImgFile = null;
        pendingVideoFile = null;
        removeImg = false;
        removeVideo = false;
        fImgFile.value = "";
        fVideoFile.value = "";
        imgPreview.style.display = "none";
        imgPreview.src = "";
    }

    function openModal(editId) {
        if (!isAdmin()) { alert("仅管理员可以编辑"); return; }

        const isEdit = !!editId;
        modalTitle.textContent = isEdit ? "编辑角色" : "添加角色";
        document.getElementById("editId").value = isEdit ? editId : "";

        resetFileState();

        if (isEdit) {
            const c = characters.find(x => x.id === editId);
            if (!c) return;
            document.getElementById("fName").value = c.name || "";
            document.getElementById("fRole").value = c.role || "main";
            document.getElementById("fTier").value = c.tier || "T1";
            document.getElementById("fImg").value = c.img || "";
            document.getElementById("fVideo").value = c.video || "";
            document.getElementById("fEcho").value = c.echo || "";
            document.getElementById("fTeam").value = c.team || "";
            document.getElementById("fWeapon").value = c.weapon || "";
            document.getElementById("fTags").value = (c.tags || []).join(", ");

            imgFileHint.textContent = c.hasImg ? "已有本地图片（可重新选择覆盖）" : "未选择文件";
            videoFileHint.textContent = c.hasVideo ? "已有本地视频（可重新选择覆盖）" : "未选择文件";
        } else {
            form.reset();
            document.getElementById("fTier").value = "T1";
            imgFileHint.textContent = "未选择文件";
            videoFileHint.textContent = "未选择文件";
        }
        overlay.classList.add("open");
    }

    function closeModal() { overlay.classList.remove("open"); }

    document.getElementById("btnAdd").addEventListener("click", () => openModal(null));
    document.getElementById("btnCancel").addEventListener("click", closeModal);
    overlay.addEventListener("click", e => { if (e.target === overlay) closeModal(); });

    fImgFile.addEventListener("change", () => {
        const file = fImgFile.files[0];
        if (file) {
            pendingImgFile = file;
            removeImg = false;
            imgFileHint.textContent = "已选择：" + file.name + "（" + formatSize(file.size) + "）";
            const url = URL.createObjectURL(file);
            imgPreview.src = url;
            imgPreview.style.display = "block";
            imgPreview.onload = () => { try { URL.revokeObjectURL(url); } catch (e) {} };
        } else {
            pendingImgFile = null;
            imgPreview.style.display = "none";
            imgPreview.src = "";
            imgFileHint.textContent = "未选择文件";
        }
    });

    fVideoFile.addEventListener("change", () => {
        const file = fVideoFile.files[0];
        if (file) {
            pendingVideoFile = file;
            removeVideo = false;
            videoFileHint.textContent = "已选择：" + file.name + "（" + formatSize(file.size) + "）";
        } else {
            pendingVideoFile = null;
            videoFileHint.textContent = "未选择文件";
        }
    });

    btnClearImgFile.addEventListener("click", () => {
        pendingImgFile = null;
        fImgFile.value = "";
        removeImg = true;
        imgPreview.style.display = "none";
        imgPreview.src = "";
        imgFileHint.textContent = "已标记清除（保存后生效）";
    });

    btnClearVideoFile.addEventListener("click", () => {
        pendingVideoFile = null;
        fVideoFile.value = "";
        removeVideo = true;
        videoFileHint.textContent = "已标记清除（保存后生效）";
    });

    form.addEventListener("submit", async e => {
        e.preventDefault();
        if (!isAdmin()) { alert("仅管理员可以修改"); return; }

        const name = document.getElementById("fName").value.trim();
        if (!name) return;

        const editId = document.getElementById("editId").value;
        const existing = editId ? characters.find(c => c.id === editId) : null;
        const id = existing ? existing.id : ("custom_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6));

        let hasImg = existing ? !!existing.hasImg : false;
        let hasVideo = existing ? !!existing.hasVideo : false;

        try {
            if (pendingImgFile) {
                await mediaSet(id + ":img", pendingImgFile);
                hasImg = true;
                invalidateMediaUrl(id, "img");
            } else if (removeImg && existing) {
                await mediaDel(id + ":img");
                hasImg = false;
                invalidateMediaUrl(id, "img");
            }

            if (pendingVideoFile) {
                await mediaSet(id + ":video", pendingVideoFile);
                hasVideo = true;
                invalidateMediaUrl(id, "video");
            } else if (removeVideo && existing) {
                await mediaDel(id + ":video");
                hasVideo = false;
                invalidateMediaUrl(id, "video");
            }
        } catch (err) {
            console.error("媒体保存失败", err);
            alert("媒体保存失败：" + (err && err.message ? err.message : "请检查浏览器存储权限或剩余空间"));
        }

        const payload = {
            name,
            role: document.getElementById("fRole").value,
            tier: document.getElementById("fTier").value,
            img: document.getElementById("fImg").value.trim(),
            video: document.getElementById("fVideo").value.trim(),
            echo: document.getElementById("fEcho").value.trim(),
            team: document.getElementById("fTeam").value.trim(),
            weapon: document.getElementById("fWeapon").value.trim(),
            tags: document.getElementById("fTags").value.split(/[,，]/).map(s => s.trim()).filter(Boolean),
            hasImg,
            hasVideo
        };

        if (existing) {
            Object.assign(existing, payload);
        } else {
            characters.push({ id, ...payload });
        }

        saveToStorage();
        closeModal();
        render();
    });

    const videoModal = document.getElementById("videoModal");
    const videoPlayer = document.getElementById("videoPlayer");
    const videoClose = document.getElementById("videoClose");

    function openVideo(src) {
        videoPlayer.src = src;
        videoModal.classList.add("open");
        const p = videoPlayer.play();
        if (p && p.catch) p.catch(() => {});
    }

    function closeVideo() {
        videoPlayer.pause();
        videoPlayer.removeAttribute("src");
        videoPlayer.load();
        videoModal.classList.remove("open");
    }

    videoClose.addEventListener("click", closeVideo);
    videoModal.addEventListener("click", e => {
        if (e.target === videoModal) closeVideo();
    });

    /* ================= 初始化 ================= */
    users = loadUsers();
    loadFromStorage();

    if (loadSession()) {
        hideAuthOverlay();
        updateUserUI();
        render();
    } else {
        showAuthOverlay();
        updateUserUI();
    }

    window.resetGuideData = function() {
        if (!isAdmin()) { alert("仅管理员可操作"); return; }
        if (confirm("确定恢复为初始角色列表？自定义添加的角色和已上传的媒体将被清除。")) {
            localStorage.removeItem(STORAGE_KEY);
            (async () => {
                try {
                    const db = await openDB();
                    const tx = db.transaction(STORE, "readwrite");
                    tx.objectStore(STORE).clear();
                    tx.oncomplete = () => {
                        urlCache.forEach(u => { try { URL.revokeObjectURL(u); } catch (e) {} });
                        urlCache.clear();
                        characters = seedCharacters.map(c => ({...c}));
                        saveToStorage();
                        render();
                    };
                } catch (e) {
                    characters = seedCharacters.map(c => ({...c}));
                    saveToStorage();
                    render();
                }
            })();
        }
    };
})()